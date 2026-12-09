import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { IRODORI_DATASET } from '../data/irodoriDataset';
import { tokenizeFormula } from './formulaTokenizer';
import {
  buildRubySegments,
  extractFuriganaReading,
  getPlainSpeechText,
  stripFuriganaMarkup,
} from './furiganaConverter';
import {
  MAX_QUIZ_SESSION_QUESTIONS,
  conjugationVariants,
  countQuizBankSize,
  enumerateQuestionSpecs,
  findApplyTargets,
  findClozeTarget,
  formatChapterSelectionLabel,
  generateQuizQuestions,
} from './quizGenerator';
import type { BookId, ChapterNumber, QuizFocus } from '../types/bunpou';
import { mergeProgressSets, normalizeDisjointSets } from './bunpouSync';

const DATASET = IRODORI_DATASET;

test('loads all 3 official Irodori books (Pemula, Dasar 1, Dasar 2) and all 52 grammar chapters with zero truncation', () => {
  assert.equal(DATASET.books.length, 3);
  assert.deepEqual(
    DATASET.books.map(b => b.id),
    ['introductory', 'elementary1', 'elementary2']
  );
  assert.deepEqual(
    DATASET.books.map(b => b.shortTitle),
    ['Pemula', 'Dasar 1', 'Dasar 2']
  );
  assert.deepEqual(
    DATASET.books.map(b => b.japaneseSubtitle),
    ['いろどり 入門', 'いろどり 初級1', 'いろどり 初級2']
  );

  // Pemula: 第3課〜第18課 (16 chapters)
  const pemula = DATASET.books[0];
  assert.equal(pemula.chapters.length, 16);
  for (let ch = 3; ch <= 18; ch++) {
    const found = pemula.chapters.find(c => c.chapterNumber === ch);
    assert.ok(found, `Pemula missing Bab ${ch}`);
    assert.ok(found.patterns.length > 0, `Pemula Bab ${ch} should have at least 1 pattern`);
  }

  // Dasar 1 & Dasar 2: 第1課〜第18課 (18 chapters each)
  for (const book of [DATASET.books[1], DATASET.books[2]]) {
    assert.equal(book.chapters.length, 18, `Book ${book.id} should have 18 chapters`);
    for (let ch = 1; ch <= 18; ch++) {
      const found = book.chapters.find(c => c.chapterNumber === ch);
      assert.ok(found, `Book ${book.id} missing Bab ${ch}`);
      assert.ok(
        found.patterns.length > 0,
        `Book ${book.id} Bab ${ch} should have at least 1 pattern`
      );
    }
  }

  const totalChapters = DATASET.books.reduce((sum, b) => sum + b.chapters.length, 0);
  assert.equal(totalChapters, 52);
  assert.equal(DATASET.allPatterns.length, 264);
  assert.equal(DATASET.abbreviations.length, 16);
});

test('every pattern has valid Firestore pattern ID, clean formulas, 0 bare Kanji, 0 Katakana ruby, and fixed dataset typos', () => {
  const idRegex = /^(introductory|elementary1|elementary2)-bab-([1-9]|1[0-8])-p[1-9][0-9]?$/;
  const seenIds = new Set<string>();

  for (const p of DATASET.allPatterns) {
    assert.match(p.id, idRegex, `Invalid pattern ID: ${p.id}`);
    assert.ok(!seenIds.has(p.id), `Duplicate pattern ID: ${p.id}`);
    seenIds.add(p.id);

    assert.ok(p.title.trim().length > 0, `Empty title on ${p.id}`);
    assert.ok(p.formulas.length > 0, `No formulas on ${p.id}`);
    for (const f of p.formulas) {
      assert.ok(
        !f.includes('{') && !f.includes('}'),
        `Unstripped ruby markup in formula on ${p.id}: ${f}`
      );
    }
    assert.ok(p.functionText.trim().length > 0, `Empty functionText on ${p.id}`);
    assert.ok(
      p.examples.length >= 3,
      `Expected >= 3 examples on ${p.id}, got ${p.examples.length}`
    );
    for (const ex of p.examples) {
      assert.ok(ex.japanese.trim().length > 0, `Empty Japanese example on ${p.id}`);
      assert.ok(
        ex.translation.trim().length > 0,
        `Missing Indonesian translation on ${p.id}: ${ex.japanese}`
      );

      // Verify zero bare Kanji outside {漢字|かな}
      const withoutRuby = ex.japanese.replace(/\{[^{}|]+\|[^{}|]+\}/g, '');
      assert.ok(
        !/[\u4e00-\u9faf\u3400-\u4dbf]/.test(withoutRuby),
        `Bare kanji without furigana in ${p.id}: ${ex.japanese}`
      );

      // Verify zero Katakana-only bases wrapped in ruby
      const rubyTokens = [...ex.japanese.matchAll(/\{([^{}|]+)\|([^{}|]+)\}/g)];
      for (const m of rubyTokens) {
        assert.ok(
          !/^[\u30a0-\u30ffー]+$/.test(m[1]),
          `Katakana should not have furigana ruby in ${p.id}: ${m[0]}`
        );
      }
    }
  }

  // Regression checks for the 3 fixed dataset typos
  const pemulaBab16P2 = DATASET.allPatterns.find(p => p.id === 'introductory-bab-16-p2');
  assert.ok(pemulaBab16P2);
  assert.ok(!pemulaBab16P2.marugotoRef?.includes('可能①'));

  const dasar2Bab11P2 = DATASET.allPatterns.find(p => p.id === 'elementary2-bab-11-p2');
  assert.ok(dasar2Bab11P2);
  assert.equal(dasar2Bab11P2.title, 'ナA-すぎます');

  const dasar2Bab16P1 = DATASET.allPatterns.find(p => p.id === 'elementary2-bab-16-p1');
  assert.ok(dasar2Bab16P1);
  assert.ok(dasar2Bab16P1.formulas[0].includes('急げ・集まれ'));
  assert.ok(dasar2Bab16P1.formulas[0].includes('逃げろ・見ろ'));
});

test('formula tokenizer classifies official Irodori notation (N, V, イA, ナA, S（普通形）, slots, particles)', () => {
  const tokens1 = tokenizeFormula('N1 + は + N2 + です (Positif)');
  assert.equal(tokens1.find(t => t.text === 'N1')?.kind, 'noun');
  assert.equal(tokens1.find(t => t.text === 'は')?.kind, 'particle');
  assert.equal(tokens1.find(t => t.text === '(Positif)')?.kind, 'note');

  const tokens2 = tokenizeFormula('V-て + ください');
  assert.equal(tokens2.find(t => t.text === 'V-て')?.kind, 'verb');

  const tokens3 = tokenizeFormula('イA-く + て + ... / ナA + で + ...');
  assert.equal(tokens3.find(t => t.text === 'イA-く')?.kind, 'adj');
  assert.equal(tokens3.find(t => t.text === 'ナA')?.kind, 'adj');

  const tokens4 = tokenizeFormula('S（普通形） + かもしれません');
  assert.equal(tokens4.find(t => t.text === 'S（普通形）')?.kind, 'plain');

  const tokens5 = tokenizeFormula('【場所】 + から + 来ました');
  assert.equal(tokens5.find(t => t.text === '【場所】')?.kind, 'noun');
});

test('furigana converter parses inline {漢字|かな} ruby markup without homonym corruption', () => {
  const raw = '{東京|とうきょう}に {住|す}んでいます。';
  const segments = buildRubySegments(raw);
  assert.deepEqual(segments, [
    { text: '東京', reading: 'とうきょう' },
    { text: 'に ' },
    { text: '住', reading: 'す' },
    { text: 'んでいます。' },
  ]);

  // Plain hiragana must stay plain hiragana (no legacy dictionary homonym replacement)
  assert.deepEqual(buildRubySegments('あついですね'), [{ text: 'あついですね' }]);

  assert.equal(stripFuriganaMarkup(raw), '東京に 住んでいます。');
  assert.equal(extractFuriganaReading(raw), 'とうきょうに すんでいます。');
  assert.equal(getPlainSpeechText(raw), '東京に住んでいます。');
});

test('quiz generator preserves Furigana in cloze, matches exact example translation, and does not leak pattern title', () => {
  const clozeQuestions = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'elementary1',
    chapters: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    focus: 'cloze',
    count: 15,
    seed: 2026,
  });

  assert.ok(clozeQuestions.length >= 10);
  let sawRubyPreserved = false;

  for (const q of clozeQuestions) {
    assert.equal(q.type, 'cloze');
    assert.ok(q.japanesePrompt?.includes('（　　）'), `Missing blank in ${q.id}`);
    // Prompt must not leak pattern.title directly
    assert.ok(
      !q.prompt.includes(`pola "${q.pattern.title}"`),
      `Cloze prompt leaked pattern title on ${q.id}: ${q.prompt}`
    );

    const matchedExample = q.pattern.examples.find(ex => ex.japanese === q.japaneseFull);
    assert.ok(matchedExample, `Could not find matched example for ${q.id}`);
    assert.ok(
      q.prompt.includes(matchedExample.translation),
      `Cloze translation hint did not match blanked example on ${q.id}`
    );
    assert.ok(
      q.promptWithoutTranslation && !q.promptWithoutTranslation.includes(matchedExample.translation),
      `Cloze promptWithoutTranslation should hide Indonesian translation on ${q.id}`
    );

    if (q.japanesePrompt && /\{[^{}|]+\|[^{}|]+\}/.test(q.japanesePrompt)) {
      sawRubyPreserved = true;
    }
  }
  assert.ok(sawRubyPreserved, 'Expected cloze sentences to preserve {漢字|かな} ruby furigana');

  // Verify findClozeTarget returns the exact matched example translation when matching example index > 0
  const syntheticPattern = {
    ...DATASET.allPatterns[0],
    formulas: ['V-て + みます'],
    examples: [
      { japanese: '{今日|きょう}は{休|やす}みです。', translation: 'Hari ini libur.', raw: '' },
      {
        japanese: 'この{料理|りょうり}を{食|た}べてみます。',
        translation: 'Saya coba makan masakan ini.',
        raw: '',
      },
    ],
  };
  const target = findClozeTarget(syntheticPattern);
  assert.ok(target);
  assert.equal(target.answer, 'てみます');
  assert.equal(target.translation, 'Saya coba makan masakan ini.');
  assert.ok(target.blankedSentence.includes('{料理|りょうり}'));
  assert.ok(target.blankedSentence.includes('（　　）'));
});

test('quiz generator builds 10 valid questions across all 3 books including Pemula Bab 3-18', () => {
  const pemulaChapters = [3, 4, 5, 6, 7, 8, 9, 10];
  const pemulaBank = countQuizBankSize(DATASET.allPatterns, {
    bookId: 'introductory',
    chapters: pemulaChapters,
    focus: 'mixed',
  });
  assert.ok(pemulaBank >= 10);

  const pemulaQuestions = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'introductory',
    chapters: pemulaChapters,
    focus: 'mixed',
    count: 10,
    seed: 42,
  });
  assert.equal(pemulaQuestions.length, 10);
  for (const q of pemulaQuestions) {
    assert.equal(q.pattern.bookId, 'introductory');
    assert.ok(pemulaChapters.includes(q.pattern.chapterNumber));
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `Duplicate options in ${q.id}`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
  }

  assert.equal(formatChapterSelectionLabel([1, 2, 3, 5], 18), 'Bab 1–3, 5');
  assert.equal(
    formatChapterSelectionLabel([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], 16),
    'Semua Bab (3–18)'
  );
  assert.equal(
    formatChapterSelectionLabel(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
      18
    ),
    'Semua Bab (1–18)'
  );
});

test('all 769 generated quiz questions (formula, function, cloze) across all 3 books have zero answer spoilers', () => {
  const jpCharRe = /[ぁ-んァ-ヶ一-龠]/;
  const metalangBan = new Set([
    '他動詞',
    '自動詞',
    '普通形',
    '辞書形',
    '可能形',
    '受身形',
    '読み方',
    '書き方',
    'はい',
    'いいえ',
  ]);

  const getFormulaHead = (f: string) => {
    const s = f.trim();
    if (/^V|^Kel\.I/.test(s)) return 'V';
    if (/^N/.test(s)) return 'N';
    if (/^(?:イA|ナA)/.test(s)) return 'A';
    return 'OTHER';
  };

  const formulaQs = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'all',
    focus: 'formula',
    count: 'all',
    seed: 2026,
  });
  assert.equal(formulaQs.length, 264);
  for (const q of formulaQs) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `Duplicate formula options on ${q.id}`);
    assert.equal(
      q.japanesePrompt,
      undefined,
      `Formula question must not show unblanked Japanese sentence before answering: ${q.id}`
    );
    assert.ok(
      !jpCharRe.test(q.prompt),
      `Formula prompt leaked Japanese characters on ${q.id}: ${q.prompt}`
    );
    assert.ok(
      !/dibaca\s+["“]/i.test(q.prompt) && !(q.promptWithoutTranslation ?? q.prompt).includes('""'),
      `Formula prompt leaked pronunciation/quote artifact on ${q.id}: ${q.prompt}`
    );
    for (const opt of q.options) {
      assert.ok(
        !/\([^)]*[a-z]{3,}[^)]*\)/.test(opt),
        `Formula option leaked Indonesian parenthetical explanation on ${q.id}: ${opt}`
      );
      const strippedOpt = opt.replace(
        /akar\s+ます|coret\s+[いる]|tanpa\s+[なだ]|F\.Biasa|Kel\.I+|vokal\s+[a-z→]+|\b[a-z]→[a-z]\b/gi,
        ''
      );
      assert.ok(
        !/[a-z]{3,}/i.test(strippedOpt),
        `Formula option leaked Indonesian hint in full-width parens/prefix on ${q.id}: ${opt}`
      );
    }

    const ansHead = getFormulaHead(q.options[q.correctIndex]);
    const distHeads = q.options.filter((_, i) => i !== q.correctIndex).map(getFormulaHead);
    const promptLower = (q.promptWithoutTranslation ?? q.prompt).toLowerCase();
    assert.ok(
      !(/kata kerja|verba/i.test(promptLower) && ansHead === 'V' && !distHeads.includes('V')) &&
        !(/kata benda|nomina/i.test(promptLower) && ansHead === 'N' && !distHeads.includes('N')) &&
        !(/kata sifat|adjektiva/i.test(promptLower) && ansHead === 'A' && !distHeads.includes('A')),
      `Formula question has trivial word-class giveaway on ${q.id}: ${JSON.stringify(q.options)}`
    );
  }

  const funcQs = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'all',
    focus: 'function',
    count: 'all',
    seed: 2026,
  });
  assert.equal(funcQs.length, 264);
  for (const q of funcQs) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `Duplicate function options on ${q.id}`);
    for (const opt of q.options) {
      assert.ok(
        !jpCharRe.test(opt),
        `Function option leaked Japanese characters on ${q.id}: ${opt}`
      );
      assert.ok(
        !/dibaca\s+["“]/i.test(opt) && !opt.includes('""'),
        `Function option leaked pronunciation artifact on ${q.id}: ${opt}`
      );
    }

    const ans = q.options[q.correctIndex];
    const dists = q.options.filter((_, i) => i !== q.correctIndex);
    if (/^partikel\b/i.test(ans)) {
      assert.ok(
        dists.some(d => /partikel/i.test(d)),
        `Function question has particle giveaway on ${q.id}: ${q.pattern.shortPattern}`
      );
    }
    if (/[か？?]$/.test(q.pattern.shortPattern.trim())) {
      const isQ = (t: string) =>
        /tanya|pertanyaan|menanyakan|mengajak|ajakan|meminta|menawarkan/i.test(t);
      if (isQ(ans)) {
        assert.ok(
          dists.some(isQ),
          `Function question has question-mark giveaway on ${q.id}: ${q.pattern.shortPattern}`
        );
      }
    }
  }

  const clozeQs = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'all',
    focus: 'cloze',
    count: 'all',
    seed: 2026,
  });
  assert.ok(clozeQs.length >= 255);
  for (const q of clozeQs) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `Duplicate cloze options on ${q.id}`);
    const ans = q.options[q.correctIndex];
    const plainBlanked = stripFuriganaMarkup(q.japanesePrompt ?? '');
    assert.ok(
      !plainBlanked.includes('楽（　　）かった') && !plainBlanked.includes('つか（　　）い'),
      `Cloze sliced mid-word on ${q.id}: ${plainBlanked}`
    );
    if (ans.length >= 2) {
      assert.ok(
        !plainBlanked.includes(ans),
        `Cloze blanked sentence still contained unblanked answer "${ans}" on ${q.id}: ${plainBlanked}`
      );
    }

    const blankIdx = plainBlanked.indexOf('（　　）');
    const before = blankIdx > 0 ? plainBlanked.slice(Math.max(0, blankIdx - 2), blankIdx) : '';
    const after = blankIdx >= 0 ? plainBlanked.slice(blankIdx + 4, blankIdx + 8) : '';

    for (let i = 0; i < q.options.length; i++) {
      const opt = q.options[i];
      assert.ok(!metalangBan.has(opt), `Cloze leaked metalanguage "${opt}" on ${q.id}`);
      if (i === q.correctIndex) continue;
      assert.ok(
        !(before.endsWith('て') && opt.startsWith('て')) &&
          !(before.endsWith('で') && opt.startsWith('で')) &&
          !(after.startsWith('です') && opt.endsWith('です')) &&
          !(after.startsWith('ます') && opt.endsWith('ます')) &&
          !(after.startsWith('か') && opt.endsWith('か')),
        `Cloze distractor "${opt}" causes obvious adjacent duplicate on ${q.id}: ${plainBlanked}`
      );
    }
  }
});

test('expanded quiz bank: every book & every focus has bank > 0 and exact parity between countQuizBankSize and generateQuizQuestions(count: all)', () => {
  const books: BookId[] = ['introductory', 'elementary1', 'elementary2'];
  const focuses: QuizFocus[] = ['mixed', 'cloze', 'apply', 'identify', 'formula', 'function'];
  assert.equal(MAX_QUIZ_SESSION_QUESTIONS, 100);

  for (const bookId of books) {
    for (const focus of focuses) {
      const bankSize = countQuizBankSize(DATASET.allPatterns, { bookId, focus });
      assert.ok(bankSize > 0, `Expected bankSize > 0 for ${bookId}/${focus}`);

      const generated = generateQuizQuestions(DATASET.allPatterns, {
        bookId,
        focus,
        count: 'all',
        seed: 2026,
      });
      assert.equal(
        generated.length,
        bankSize,
        `countQuizBankSize (${bankSize}) !== generateQuizQuestions(all) (${generated.length}) for ${bookId}/${focus}`
      );

      // Verify zero duplicate (patternId, type, variant) in any full session
      const seenKeys = new Set<string>();
      for (const q of generated) {
        const key = `${q.pattern.id}::${q.type}::${q.variant ?? 0}`;
        assert.ok(!seenKeys.has(key), `Duplicate spec ${key} in ${bookId}/${focus}`);
        seenKeys.add(key);
      }
    }
  }

  // Round-robin guarantee: 20 mixed questions from Pemula (82 patterns) must spread across 20 distinct patterns
  const rrSample = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'introductory',
    focus: 'mixed',
    count: 20,
    seed: 1234,
  });
  assert.equal(rrSample.length, 20);
  const distinctPatterns = new Set(rrSample.map(q => q.pattern.id));
  assert.equal(distinctPatterns.size, 20, 'Round 1 should spread across 20 distinct patterns before repeating');
});

test('chapter filter strictly scopes all quiz types (including identify, apply, and multi-variant cloze) to selected chapters', () => {
  const cases: Array<{ bookId: BookId; chapters: ChapterNumber[] }> = [
    { bookId: 'introductory', chapters: [3, 7, 15] },
    { bookId: 'elementary1', chapters: [2, 9, 14] },
    { bookId: 'elementary2', chapters: [1, 6, 18] },
  ];
  const focuses: QuizFocus[] = ['mixed', 'cloze', 'apply', 'identify', 'formula', 'function'];

  for (const { bookId, chapters } of cases) {
    const allowedSet = new Set(chapters);
    for (const focus of focuses) {
      const bankSize = countQuizBankSize(DATASET.allPatterns, { bookId, chapters, focus });
      const qs = generateQuizQuestions(DATASET.allPatterns, {
        bookId,
        chapters,
        focus,
        count: 'all',
        seed: 77,
      });
      assert.equal(qs.length, bankSize, `Bank mismatch for filtered ${bookId}/${focus}`);
      for (const q of qs) {
        assert.equal(q.pattern.bookId, bookId);
        assert.ok(
          allowedSet.has(q.pattern.chapterNumber),
          `Question ${q.id} leaked outside chapters [${chapters.join(',')}]: Bab ${q.pattern.chapterNumber}`
        );
      }
    }
  }
});

test('all identify and apply questions across all 3 books have 4 unique options, valid answers, ruby preservation, and zero spoilers', () => {
  const metalangBan = new Set([
    '他動詞',
    '自動詞',
    '普通形',
    '辞書形',
    '可能形',
    '受身形',
    '読み方',
    '書き方',
    'はい',
    'いいえ',
  ]);

  // 1. Identify ("Tebak Rumus")
  const identifyQs = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'all',
    focus: 'identify',
    count: 'all',
    seed: 2026,
  });
  assert.ok(identifyQs.length >= 700, `Expected >= 700 identify questions, got ${identifyQs.length}`);
  for (const q of identifyQs) {
    assert.equal(q.type, 'identify');
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `Duplicate identify options on ${q.id}`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.japanesePrompt && q.japanesePrompt.length > 0, `Missing sentence on ${q.id}`);
    assert.ok(
      !q.prompt.includes(q.pattern.title) && !q.prompt.includes(q.pattern.shortPattern),
      `Identify prompt leaked pattern title/shortPattern on ${q.id}: ${q.prompt}`
    );
    for (const opt of q.options) {
      assert.ok(
        !/\([^)]*[a-z]{3,}[^)]*\)/.test(opt),
        `Identify option leaked Indonesian hint on ${q.id}: ${opt}`
      );
    }
  }

  // 2. Apply ("Lengkapi Kalimat — Terapkan Rumus")
  const applyQs = generateQuizQuestions(DATASET.allPatterns, {
    bookId: 'all',
    focus: 'apply',
    count: 'all',
    seed: 2026,
  });
  assert.ok(applyQs.length >= 200, `Expected >= 200 apply questions, got ${applyQs.length}`);
  let sawApplyRuby = false;

  for (const q of applyQs) {
    assert.equal(q.type, 'apply');
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4, `Duplicate apply options on ${q.id}`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.ok(q.japanesePrompt?.includes('（　　）'), `Missing blank in apply question ${q.id}`);
    if (/\{[^{}|]+\|[^{}|]+\}/.test(q.japanesePrompt ?? '')) {
      sawApplyRuby = true;
    }

    const ans = q.options[q.correctIndex];
    assert.ok(ans.length >= 2, `Apply answer should not be a 1-char particle on ${q.id}: "${ans}"`);
    const plainBlanked = stripFuriganaMarkup(q.japanesePrompt ?? '');
    assert.ok(
      !plainBlanked.includes(ans),
      `Apply blanked sentence leaked answer "${ans}" on ${q.id}: ${plainBlanked}`
    );
    assert.ok(
      !q.prompt.includes(ans),
      `Apply prompt leaked answer "${ans}" on ${q.id}: ${q.prompt}`
    );

    const blankIdx = plainBlanked.indexOf('（　　）');
    const before = blankIdx > 0 ? plainBlanked.slice(Math.max(0, blankIdx - 2), blankIdx) : '';
    const after = blankIdx >= 0 ? plainBlanked.slice(blankIdx + 4, blankIdx + 8) : '';
    for (let i = 0; i < q.options.length; i++) {
      const opt = q.options[i];
      assert.ok(!metalangBan.has(opt), `Apply leaked metalanguage "${opt}" on ${q.id}`);
      if (i === q.correctIndex) continue;
      assert.ok(
        !(before.endsWith('て') && opt.startsWith('て')) &&
          !(before.endsWith('で') && opt.startsWith('で')) &&
          !(after.startsWith('です') && opt.endsWith('です')) &&
          !(after.startsWith('ます') && opt.endsWith('ます')),
        `Apply distractor "${opt}" caused adjacent duplicate on ${q.id}: ${plainBlanked}`
      );
    }
  }
  assert.ok(sawApplyRuby, 'Expected apply questions to preserve {漢字|かな} furigana ruby');

  // Direct unit check on conjugationVariants & findApplyTargets & enumerateQuestionSpecs determinism
  const variantsIte = conjugationVariants('いて', '書', 'ください');
  assert.ok(variantsIte.length >= 3, `Expected >= 3 conjugation variants for いて, got ${variantsIte.length}`);
  assert.ok(!variantsIte.includes('いて'));
  const specsA = enumerateQuestionSpecs(DATASET.allPatterns.slice(0, 10), 'mixed', DATASET.allPatterns);
  const specsB = enumerateQuestionSpecs(DATASET.allPatterns.slice(0, 10), 'mixed', DATASET.allPatterns);
  assert.deepEqual(specsA, specsB, 'enumerateQuestionSpecs must be pure and deterministic');
  assert.ok(DATASET.allPatterns.some(p => findApplyTargets(p).length > 0));
});

test('Flashcard 3D flip CSS classes match FlashcardPanel and Space key stops propagation', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const panel = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/FlashcardPanel.tsx'),
    'utf8'
  );

  for (const cls of ['perspective-1200', 'card-flip-inner', 'is-flipped', 'card-face', 'card-face-front', 'card-face-back']) {
    assert.ok(css.includes(`.${cls}`), `src/index.css missing .${cls}`);
    assert.ok(panel.includes(cls), `FlashcardPanel.tsx missing class ${cls}`);
  }
  assert.match(css, /transform-style:\s*preserve-3d;/);
  assert.match(css, /-webkit-transform-style:\s*preserve-3d;/);
  assert.match(css, /backface-visibility:\s*hidden;/);
  assert.match(css, /-webkit-backface-visibility:\s*hidden;/);
  assert.match(css, /transform:\s*rotateY\(180deg\);/);
  assert.match(css, /\.card-flip-inner\.is-flipped\s+\.card-face-front[\s\S]*visibility:\s*hidden;/);
  assert.match(panel, /e\.stopPropagation\(\);/);
  assert.match(panel, /select-text/);
  assert.doesNotMatch(panel, /select-none/);
  assert.match(panel, /window\.getSelection/);
});

test('progress sets normalize disjointly and merge cloud + local without mastered/hard overlap', () => {
  const validIds = new Set(
    DATASET.allPatterns.filter(p => p.bookId === 'introductory').map(p => p.id)
  );
  const p1 = 'introductory-bab-3-p1';
  const p2 = 'introductory-bab-4-p1';
  const p3 = 'introductory-bab-5-p1';

  const normalized = normalizeDisjointSets([p1, 'invalid-id'], [p1, p2], validIds);
  assert.deepEqual([...normalized.mastered], [p1]);
  assert.deepEqual([...normalized.hard], [p2]);

  const merged = mergeProgressSets(
    new Set([p1]),
    new Set([p2]),
    new Set([p2]),
    new Set([p3]),
    validIds
  );
  assert.ok(merged.mastered.has(p1));
  assert.ok(merged.mastered.has(p2));
  assert.ok(!merged.hard.has(p2));
  assert.ok(merged.hard.has(p3));
});

test('Modal focus effect depends only on [open], Flashcard Space shortcut excludes buttons/links, and cloud sync guards races', () => {
  const modalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Modal.tsx'), 'utf8');
  assert.match(modalSrc, /onCloseRef\.current = onClose;/);
  assert.match(modalSrc, /\}, \[open\]\);/);

  const deckSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/hooks/useFlashcardDeck.ts'),
    'utf8'
  );
  assert.match(deckSrc, /button, a, summary/);
  assert.match(deckSrc, /\[role="button"\]/);

  const syncSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/hooks/useCloudProgressSync.ts'),
    'utf8'
  );
  assert.match(syncSrc, /if \(isSwitchingUser\)\s*\{\s*clearPendingWriteTimers\(\);/);
  assert.match(syncSrc, /Promise\.all\(/);
  assert.match(syncSrc, /syncEpochRef\.current !== myEpoch/);
  assert.match(syncSrc, /triggerQuizHistoryResync/);
  assert.match(syncSrc, /const latestLocal = booksProgressRef\.current\[bookId\];/);

  const quizSyncSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/hooks/useQuizHistorySync.ts'),
    'utf8'
  );
  assert.match(quizSyncSrc, /syncNonce/);

  const panelSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/FlashcardPanel.tsx'),
    'utf8'
  );
  assert.match(panelSrc, /if \(e\.target !== e\.currentTarget\) return;/);

  const setupSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/quiz/QuizSetupView.tsx'),
    'utf8'
  );
  assert.match(setupSrc, /id="inputManualQuizCount"/);
  assert.match(setupSrc, /type="text"/);
  assert.match(setupSrc, /onStartQuiz\(resolved\)/);
  assert.match(syncSrc, /scheduleBookProgressWrite\(u, bookId\);/);

  const headerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AppHeader.tsx'),
    'utf8'
  );
  assert.match(headerSrc, /id="btnToggleTranslation"/);

  const liveTrackerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/hooks/useLiveActivityTracker.ts'),
    'utf8'
  );
  assert.match(liveTrackerSrc, /!progressReady \|\| !quizHistoryReady/);

  const authActionsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/hooks/useAuthActions.ts'),
    'utf8'
  );
  assert.match(authActionsSrc, /const wasEmailVerified = Boolean\(auth\.currentUser\?\.emailVerified\);/);
  assert.match(authActionsSrc, /onAfterSignOut\(wasEmailVerified\);/);

  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /detachUnverifiedCloudSession\(\)/);
  assert.match(appSrc, /progressReady:\s*cloudSync\.progressReady/);
  assert.match(appSrc, /quizHistoryReady:\s*cloudSync\.quizHistoryReady/);

  const detailModalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/admin/UserDetailMonitorModal.tsx'),
    'utf8'
  );
  assert.match(detailModalSrc, /Jawaban Diklik Siswa:/);
  assert.match(detailModalSrc, /Kunci Jawaban Benar:/);
  assert.match(detailModalSrc, /Sudah Hafal/);
  assert.match(detailModalSrc, /Belum Hafal/);
});

