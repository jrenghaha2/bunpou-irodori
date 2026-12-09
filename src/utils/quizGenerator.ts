import type {
  BookId,
  BunpouPattern,
  QuizFocus,
  QuizQuestion,
  QuizQuestionType,
} from '../types/bunpou';

export const ABC_LABELS = ['A', 'B', 'C', 'D'] as const;
export const MAX_QUIZ_SESSION_QUESTIONS = 100;
const MAX_VARIANTS_PER_TYPE = 10; // Single-digit variant 0..9 for compact Firestore token regex [0-4](\.[0-9])?
const MAX_IDENTIFY_VARIANTS = 3;

export interface QuestionSpec {
  patternId: string;
  type: QuizQuestionType;
  variant: number;
}

export interface ClozeTarget {
  blankedSentence: string;
  answer: string;
  fullSentence: string;
  translation: string;
  beforeText: string;
  afterText: string;
  exampleIndex: number;
}

export function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function calculateQuizScore(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function formatChapterSelectionLabel(chapters: readonly number[], totalChapters = 18): string {
  const unique = [...new Set(chapters)].sort((a, b) => a - b);
  if (unique.length === 0) return 'Belum pilih bab';
  if (unique.length >= totalChapters) {
    const first = unique[0];
    const last = unique[unique.length - 1];
    return `Semua Bab (${first}–${last})`;
  }
  if (unique.length === 1) return `Bab ${unique[0]}`;

  // Group contiguous ranges cleanly, e.g. Bab 1–3, 5
  const ranges: string[] = [];
  let start = unique[0];
  let prev = unique[0];
  for (let i = 1; i < unique.length; i++) {
    const cur = unique[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = cur;
      prev = cur;
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return `Bab ${ranges.join(', ')}`;
}

function seededShuffle<T>(items: readonly T[], seed?: number): T[] {
  const arr = [...items];
  let s = (seed ?? Math.floor(Math.random() * 1_000_000)) >>> 0;
  const nextRand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const GENERIC_SINGLE_PARTICLES = new Set([
  'は',
  'が',
  'を',
  'に',
  'で',
  'へ',
  'と',
  'も',
  'の',
  'や',
  'か',
  'ね',
  'よ',
  'し',
  'ば',
]);

const CORE_CASE_PARTICLES = new Set(['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'や']);

/**
 * Pure linguistic metalanguage / slot labels that appear in formula notation
 * and must NEVER be selected as cloze targets or distractors.
 */
const FORMULA_METALANGUAGE = new Set([
  '他動詞',
  '自動詞',
  '普通形',
  '辞書形',
  '可能形',
  '受身形',
  '使役形',
  '意向形',
  '命令形',
  '禁止形',
  'ない形',
  'て形',
  'た形',
  '丁寧体',
  '普通体',
  '否定文',
  '肯定文',
  '疑問詞',
  '疑問表現',
  '感情表現',
  '乗り物',
  '場所',
  '時間',
  '期間',
  '回数',
  '人数',
  '数量',
  '食べ物',
  '飲み物',
  '読み方',
  '書き方',
  '建物',
  '作品',
  '道具',
  '所有物',
  '体の一部',
  '事故',
  '病気',
  '台風',
  '渋滞',
  '結果',
  '気持ち',
  '理由',
  '原因',
  '話題',
  'まとめ',
  'はい',
  'いいえ',
  '人',
  '物',
  '私',
  '時',
  '国',
  '店',
  '部屋',
  '料理',
  'スポーツ',
  '言葉',
]);

/**
 * Generic standalone verb endings that should NOT overshadow a pattern's true particle
 * when the pattern's primary grammar point is clearly a particle (e.g. NをV-ます, 【場所】へ行きます).
 */
const GENERIC_AUX_ENDINGS = new Set(['です', 'ます', 'ました', 'ません', '行きます', '来ます', '帰ります']);

/**
 * Synonym/interchangeable groups where two options could BOTH produce a valid sentence
 * under the same grammar rule; never pair them as answer + distractor in `apply`.
 */
const EQUIVALENT_FORM_GROUPS: readonly (readonly string[])[] = [
  ['じゃない', 'ではない'],
  ['じゃなくて', 'ではなくて'],
  ['じゃないです', 'ではないです', 'じゃありません', 'ではありません'],
  ['じゃなかった', 'ではなかった'],
  ['じゃなかったです', 'ではなかったです', 'じゃありませんでした', 'ではありませんでした'],
  ['なくちゃ', 'なきゃ'],
  ['なければならない', 'なければなりません', 'なくてはいけない', 'なくてはいけません'],
  ['ている', 'てる'],
  ['ていた', 'てた'],
  ['ています', 'てます'],
  ['ていました', 'てました'],
  ['てしまう', 'ちゃう'],
  ['てしまった', 'ちゃった'],
  ['でしまう', 'じゃう'],
  ['でしまった', 'じゃった'],
  ['けど', 'けれど', 'けれども'],
  ['くらい', 'ぐらい'],
  ['だれか', '誰か'],
  ['なにか', '何か'],
  ['だれでも', '誰でも'],
  ['なんでも', '何でも'],
  ['なにも', '何も'],
  ['だれも', '誰も'],
  ['かもしれない', 'かもしれません'],
  ['だろう', 'でしょう'],
];

function areEquivalentForms(a: string, b: string): boolean {
  if (a === b) return true;
  for (const group of EQUIVALENT_FORM_GROUPS) {
    if (group.includes(a) && group.includes(b)) return true;
  }
  return false;
}

interface RubySpan {
  plainStart: number;
  plainEnd: number;
  rawStart: number;
  rawEnd: number;
}

const JP_CHAR_RE = /[ぁ-んァ-ヶ一-龠]/;
const ALLOWED_CONJUGATION_GLOSS_RE =
  /^(?:akar\s+ます|coret\s+い|tanpa\s+な|tanpa\s+だ|普通形|辞書形|可能形|受身形|ない形|て形|た形|丁寧体|普通体|他動詞|自動詞|は|に|と|が|を|の|で|も|など)$/i;

function stripRubyInline(text: string): string {
  return text.replace(/\{([^{}|]+)\|[^{}|]+\}/g, '$1');
}

/**
 * Strips Indonesian semantic hints/translations from a formula (both half-width `(...)` and
 * full-width `（...）`, plus leading Indonesian labels like `Pertanyaan negatif:` / `Sopan/Aturan:`)
 * while preserving genuine Japanese structural/conjugation notation (`普通形`, `辞書形`, `akar ます`,
 * `coret い`, `tanpa な`, `tanpa だ`) so formula quiz options never spoil the meaning.
 */
export function formatCleanFormula(raw: string): string {
  let s = raw.trim();

  // Strip leading Indonesian descriptive prefixes like "Pertanyaan negatif: " or "Sopan/Aturan: " or "他動詞: "
  s = s.replace(
    /^(?:(?:Non-lampau|Lampau|Pertanyaan\s+negatif|Sopan\/Aturan|Paralel\/sejalan|Kontras\/berlawanan|Positif|Negatif|Kasual|Formal|Halus|Akrab|Bentuk\s+[A-Za-z-]+|他動詞|自動詞)(?:\s*\([^)]*\))?)\s*:\s*/i,
    ''
  );

  // Remove half-width parenthetical Indonesian explanations/glosses (containing >= 2 lowercase Latin letters)
  s = s.replace(/\s*\([^)]*[a-z]{2,}[^)]*\)/g, '');

  // Clean full-width parenthetical notes `（...）`: keep only structural conjugation notation
  s = s.replace(/（([^）]*)[）]?/g, (full, inner: string) => {
    const trimmedInner = inner.trim();
    if (!trimmedInner) return '';
    if (ALLOWED_CONJUGATION_GLOSS_RE.test(trimmedInner)) {
      return `（${trimmedInner}）`;
    }
    if (/[a-z]{2,}/i.test(trimmedInner)) {
      const keptParts = trimmedInner
        .split(/[・;；/／]/)
        .map(part => part.trim())
        .filter(
          part =>
            part.length > 0 &&
            (ALLOWED_CONJUGATION_GLOSS_RE.test(part) ||
              (/^[ぁ-んァ-ヶ一-龠ー]+$/.test(part) &&
                /(?:形|体|動詞|は|に|と|が|を|の|で|も|など)$/.test(part)) ||
              /^(?:N[0-9]?|V[0-9]?|イA|ナA|S[0-9]?)(?:[^A-Za-z]|$)/.test(part))
        );
      if (keptParts.length > 0) {
        return `（${keptParts.join('・')}）`;
      }
      return '';
    }
    return full;
  });

  // Remove trailing top-level em-dash / en-dash Indonesian descriptions
  s = s.replace(/\s+[—–]\s+[A-Za-z].*$/, '');
  return s.replace(/\(\s*\)/g, '').replace(/（\s*）/g, '').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Produces a natural, spoiler-free Indonesian functional description by removing or replacing
 * Japanese script tokens and pronunciation hints (`dibaca "o"`) that would otherwise leak
 * the exact pattern or particle answer.
 */
export function sanitizeIndonesianClue(text: string): string {
  const sentences = text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  const cleanSentences = sentences.filter(s => !JP_CHAR_RE.test(s));
  let base = cleanSentences.join(' ').trim();
  if (base.length < 28) {
    base = text.trim();
  }

  base = base
    .replace(/\s*[（(]\s*dibaca\s+["“][^"”]+["”]\s*[）)]/gi, '')
    .replace(/\s*[（(]\s*dibaca\s+[^()（）]+[）)]/gi, '');

  if (JP_CHAR_RE.test(base)) {
    base = base
      .replace(
        /(?:(?:[A-Za-z0-9]+[-・])|(?:[〜～「『【]))*[ぁ-んァ-ヶ一-龠ー]+(?:[A-Za-z0-9ぁ-んァ-ヶ一-龠ー\-・〜～／/→=？！?!」』】])*\s*\(([^()ぁ-んァ-ヶ一-龠]*[a-z]{2,}[^()ぁ-んァ-ヶ一-龠]*)\)/g,
        '"$1"'
      )
      .replace(/[（(][^()（）]*[ぁ-んァ-ヶ一-龠][^()（）]*[）)]/g, '')
      .replace(
        /\b(Partikel|partikel|Kata kerja|kata kerja|Kata keterangan|kata keterangan|Kata bantu|kata bantu|Kata sifat|kata sifat|Pola|pola|Bentuk|bentuk|Akhiran|akhiran|Ungkapan|ungkapan)\s+[A-Za-z0-9\-・〜～／/]*[ぁ-んァ-ヶ一-龠ー][A-Za-z0-9ぁ-んァ-ヶ一-龠ー\-・〜～／/→=？！?!「」『』【】]*/g,
        '$1 ini'
      )
      .replace(
        /(?:(?:[A-Za-z0-9]+[-・])|(?:[〜～「『【]))*[ぁ-んァ-ヶ一-龠ー]+(?:[A-Za-z0-9ぁ-んァ-ヶ一-龠ー\-・〜～／/→=？！?!」』】])*/g,
        'pola ini'
      )
      .replace(/(?:pola ini\s*(?:\/|／|・|→|,|\s+dan\s+|\s+atau\s+)\s*)+pola ini/g, 'pola ini')
      .replace(
        /\b(Partikel|partikel|Kata kerja|kata kerja|Kata keterangan|kata keterangan|Kata bantu|kata bantu|Kata sifat|kata sifat|Pola|pola|Bentuk|bentuk|Akhiran|akhiran|Ungkapan|ungkapan)\s+ini\s*(?:\/|／|→)\s*pola ini/g,
        '$1 ini'
      )
      .replace(/["「]pola ini["」]/g, 'pola ini')
      .replace(/\s*\(dibaca\s+"[^"]+"\)/gi, '')
      .replace(/\bdibaca\s+"[^"]+"\s+dan\s+/gi, '')
      .replace(/""/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,;:!?])/g, '$1')
      .replace(/\(\s*\)/g, '')
      .trim();
  }

  if (base.length > 0) {
    base = base.charAt(0).toUpperCase() + base.slice(1);
  }
  return base;
}

function parseRubySpans(rubySentence: string): { spans: RubySpan[]; plain: string } {
  const spans: RubySpan[] = [];
  let plain = '';
  const rubyRegex = /\{([^{}|]+)\|([^{}|]+)\}/g;
  let lastRawIdx = 0;
  let match: RegExpExecArray | null;

  const pushPlainChars = (text: string, startRaw: number) => {
    for (let i = 0; i < text.length; i++) {
      spans.push({
        plainStart: plain.length,
        plainEnd: plain.length + 1,
        rawStart: startRaw + i,
        rawEnd: startRaw + i + 1,
      });
      plain += text[i];
    }
  };

  while ((match = rubyRegex.exec(rubySentence)) !== null) {
    if (match.index > lastRawIdx) {
      pushPlainChars(rubySentence.slice(lastRawIdx, match.index), lastRawIdx);
    }
    const base = match[1];
    spans.push({
      plainStart: plain.length,
      plainEnd: plain.length + base.length,
      rawStart: match.index,
      rawEnd: match.index + match[0].length,
    });
    plain += base;
    lastRawIdx = match.index + match[0].length;
  }

  if (lastRawIdx < rubySentence.length) {
    pushPlainChars(rubySentence.slice(lastRawIdx), lastRawIdx);
  }

  return { spans, plain };
}

/**
 * Finds all non-overlapping occurrences of `target` in a sentence containing `{漢字|かな}` ruby markup
 * without slicing halfway through a single ruby token, and blanks either the unique match or all
 * occurrences so the answer never appears unblanked elsewhere in the same prompt.
 */
function blankSentencePreservingRuby(
  rubySentence: string,
  target: string,
  blankAllOccurrences: boolean
): {
  blankedSentence: string;
  matchCount: number;
  beforeText: string;
  afterText: string;
  plainStart: number;
  plainEnd: number;
} | null {
  const { spans, plain } = parseRubySpans(rubySentence);
  if (plain.length <= target.length + 3) return null;

  const rawRanges: { start: number; end: number; plainStart: number; plainEnd: number }[] = [];
  let searchFrom = 0;
  while (searchFrom <= plain.length - target.length) {
    const idx = plain.indexOf(target, searchFrom);
    if (idx === -1) break;

    const matchEnd = idx + target.length;
    const startSpan = spans.find(s => s.plainStart === idx);
    const endSpan = spans.find(s => s.plainEnd === matchEnd);

    let boundaryValid = true;
    if (target === 'し') {
      const nextChar = plain[matchEnd] ?? '';
      boundaryValid = nextChar === '、' || nextChar === '。' || nextChar === '' || nextChar === 'ね';
    } else if (target === 'よ' || target === 'ね' || target === 'か') {
      const nextChar = plain[matchEnd] ?? '';
      boundaryValid =
        nextChar === '。' ||
        nextChar === '？' ||
        nextChar === '?' ||
        nextChar === '！' ||
        nextChar === '' ||
        nextChar === '、' ||
        nextChar === 'ね';
    } else if (target === 'ば') {
      const nextChar = plain[matchEnd] ?? '';
      boundaryValid = nextChar === '、' || nextChar === 'い' || nextChar === 'よ';
    }

    if (startSpan && endSpan && boundaryValid) {
      rawRanges.push({
        start: startSpan.rawStart,
        end: endSpan.rawEnd,
        plainStart: idx,
        plainEnd: matchEnd,
      });
      searchFrom = matchEnd;
    } else {
      searchFrom = idx + 1;
    }
  }

  if (rawRanges.length === 0) return null;

  const rangesToBlank = blankAllOccurrences ? rawRanges : [rawRanges[0]];
  let blankedSentence = '';
  let cursor = 0;
  for (const r of rangesToBlank) {
    blankedSentence += rubySentence.slice(cursor, r.start) + '（　　）';
    cursor = r.end;
  }
  blankedSentence += rubySentence.slice(cursor);

  const firstRange = rangesToBlank[0];
  const beforeText = plain.slice(Math.max(0, firstRange.plainStart - 4), firstRange.plainStart);
  const afterText = plain.slice(firstRange.plainEnd, firstRange.plainEnd + 6);

  return {
    blankedSentence,
    matchCount: rawRanges.length,
    beforeText,
    afterText,
    plainStart: firstRange.plainStart,
    plainEnd: firstRange.plainEnd,
  };
}

function expandConjugatedForms(token: string): string[] {
  const forms = [token];
  if (token.endsWith('ます') && token.length >= 3) {
    const stem = token.slice(0, -2);
    forms.push(`${stem}ました`, `${stem}ません`, `${stem}ましょう`, `${stem}ませんでした`);
  } else if (token.endsWith('です') && token.length >= 3) {
    const stem = token.slice(0, -2);
    forms.push(`${stem}でした`, `${stem}ですか`, `${stem}でしたか`);
  } else if (token.endsWith('います') && token.length >= 4) {
    const stem = token.slice(0, -3);
    forms.push(`${stem}いました`, `${stem}いません`, `${stem}いますか`);
  }
  return forms;
}

function extractCoreParticleFocus(pattern: BunpouPattern): string | null {
  const sp = pattern.shortPattern.trim();
  const f0 = formatCleanFormula(pattern.formulas[0] ?? '');

  const sentenceEndParticle = sp.match(/^S(?:（[^）]*）)?([かねよ])[？?！!]?$/);
  if (sentenceEndParticle) return sentenceEndParticle[1];

  const explicitMatch = f0.match(
    /^(?:N[12]?|【[^】]+】)\s*\+\s*([はがをにでへともや])\s*\+\s*(?:V-ます|N[12]?|行きます|来ます|帰ります|あります|います|どうですか)/
  );
  if (explicitMatch && sp.includes(explicitMatch[1])) {
    if (
      !/(?:たい|ません|ましょう|ください|すぎ|やすい|にくい|ながら|つもり|はず|そう|みたい|かもしれ)/.test(
        sp
      )
    ) {
      return explicitMatch[1];
    }
  }
  return null;
}

function extractPatternClozeCandidates(pattern: BunpouPattern): string[] {
  const primaryCandidates: string[] = [];
  const particleCandidates: string[] = [];
  const weakSingleCharCandidates: string[] = [];

  const coreParticle = extractCoreParticleFocus(pattern);

  for (const formula of pattern.formulas) {
    const cleaned = formula
      .replace(/\([^)]*\)/g, ' ')
      .replace(/（[^）]*）/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/【[^】]*】/g, ' ')
      .replace(/F\.Biasa|イA|ナA|Kel\.I+|V[0-9]*|N[0-9]*|A[0-9]*|S[0-9]*/g, ' ')
      .trim();

    const plusSegments = cleaned
      .split(/[+＋]/)
      .map(seg =>
        seg
          .replace(/^[〜～\-－\s「」『』]+|[〜～\-－\s？?！!。、…・,.「」『』]+$/g, '')
          .trim()
      )
      .filter(Boolean);

    for (let i = 0; i < plusSegments.length - 1; i++) {
      const a = plusSegments[i];
      const b = plusSegments[i + 1];
      if (
        /^[ぁ-んァ-ヶ一-龠ー]+$/.test(a) &&
        /^[ぁ-んァ-ヶ一-龠ー]+$/.test(b) &&
        !FORMULA_METALANGUAGE.has(a) &&
        !FORMULA_METALANGUAGE.has(b)
      ) {
        const joined = `${a}${b}`;
        if (joined.length >= 3 && joined.length <= 10) {
          primaryCandidates.push(joined);
        }
      }
    }

    const parts = cleaned
      .split(/[+＋/／、・。…\s=＝→<>＜＞|｜「」『』？?！!,:;]+/)
      .map(p => p.replace(/^[〜～\-－]+|[〜～\-－]+$/g, '').trim())
      .filter(
        p =>
          p.length >= 1 &&
          p.length <= 12 &&
          /^[ぁ-んァ-ヶ一-龠ー]+$/.test(p) &&
          !FORMULA_METALANGUAGE.has(p)
      );

    for (const part of parts) {
      if (part.length === 1) {
        if (GENERIC_SINGLE_PARTICLES.has(part)) {
          particleCandidates.push(part);
        } else if (['て', 'た', 'く', 'い', 'な', 'る', 'だ', '回'].includes(part)) {
          weakSingleCharCandidates.push(part);
        }
      } else {
        for (const variant of expandConjugatedForms(part)) {
          primaryCandidates.push(variant);
        }
      }
    }
  }

  const spCleaned = pattern.shortPattern
    .replace(/（[^）]*）|\([^)]*\)|【[^】]*】/g, ' ')
    .replace(/イA|ナA|V[0-9]*|N[0-9]*|S[0-9]*/g, ' ')
    .split(/[+＋/／、・。…\s=＝→「」『』？?！!]+/)
    .map(p => p.replace(/^[〜～\-－]+|[〜～\-－]+$/g, '').trim())
    .filter(
      p =>
        p.length >= 2 &&
        p.length <= 12 &&
        /^[ぁ-んァ-ヶ一-龠ー]+$/.test(p) &&
        !FORMULA_METALANGUAGE.has(p)
    );
  for (const part of spCleaned) {
    for (const variant of expandConjugatedForms(part)) {
      primaryCandidates.push(variant);
    }
  }

  const sortBySpecificity = (list: string[]) =>
    Array.from(new Set(list)).sort((a, b) => {
      const genericPenaltyA = GENERIC_AUX_ENDINGS.has(a) ? -8 : 0;
      const genericPenaltyB = GENERIC_AUX_ENDINGS.has(b) ? -8 : 0;
      const scoreA = (a.length >= 2 && a.length <= 8 ? a.length + 12 : a.length) + genericPenaltyA;
      const scoreB = (b.length >= 2 && b.length <= 8 ? b.length + 12 : b.length) + genericPenaltyB;
      return scoreB - scoreA;
    });

  const nonGenericPrimary = primaryCandidates.filter(c => !GENERIC_AUX_ENDINGS.has(c));
  const genericPrimary = primaryCandidates.filter(c => GENERIC_AUX_ENDINGS.has(c));

  const orderedCandidates: string[] = [];
  if (coreParticle) orderedCandidates.push(coreParticle);
  orderedCandidates.push(...sortBySpecificity(nonGenericPrimary));
  orderedCandidates.push(...sortBySpecificity(particleCandidates));
  orderedCandidates.push(...sortBySpecificity(genericPrimary));
  orderedCandidates.push(...Array.from(new Set(weakSingleCharCandidates)));

  return Array.from(new Set(orderedCandidates));
}

/**
 * Returns ALL valid, deduplicated cloze targets across ALL examples of `pattern` (capped at 10).
 * Variant 0 preserves exact backward-compatible priority with legacy `findClozeTarget`.
 */
export function findClozeTargets(pattern: BunpouPattern): ClozeTarget[] {
  const dedupedCandidates = extractPatternClozeCandidates(pattern);
  const results: ClozeTarget[] = [];
  const seenBlanked = new Set<string>();
  const rangesPerExample = new Map<number, { start: number; end: number; answer: string }[]>();

  const tryAdd = (
    exIdx: number,
    example: { japanese: string; translation: string },
    cand: string,
    blankAll: boolean
  ) => {
    if (results.length >= MAX_VARIANTS_PER_TYPE) return;
    const blanked = blankSentencePreservingRuby(example.japanese, cand, blankAll);
    if (!blanked) return;
    if (!blankAll && blanked.matchCount !== 1) return;

    const plainBlanked = stripRubyInline(blanked.blankedSentence);
    // Reject mid-word accidental slices & ensure multi-char answers never remain unblanked
    if (cand.length >= 2 && plainBlanked.includes(cand)) return;
    if (plainBlanked.includes('楽（　　）かった') || plainBlanked.includes('つか（　　）い')) return;
    if (seenBlanked.has(blanked.blankedSentence)) return;

    const existingRanges = rangesPerExample.get(exIdx) ?? [];
    // Limit to 2 distinct non-overlapping cloze targets per example so variants stay meaningfully different
    if (existingRanges.length >= 2) return;
    const overlaps = existingRanges.some(
      r =>
        r.answer === cand ||
        (blanked.plainStart < r.end && blanked.plainEnd > r.start)
    );
    if (overlaps) return;

    seenBlanked.add(blanked.blankedSentence);
    existingRanges.push({
      start: blanked.plainStart,
      end: blanked.plainEnd,
      answer: cand,
    });
    rangesPerExample.set(exIdx, existingRanges);

    results.push({
      blankedSentence: blanked.blankedSentence,
      answer: cand,
      fullSentence: example.japanese,
      translation: example.translation,
      beforeText: blanked.beforeText,
      afterText: blanked.afterText,
      exampleIndex: exIdx,
    });
  };

  // Pass 1: Clean single-occurrence targets across all candidates & examples
  for (const cand of dedupedCandidates) {
    for (let exIdx = 0; exIdx < pattern.examples.length; exIdx++) {
      const example = pattern.examples[exIdx];
      if (!example || !example.japanese) continue;
      tryAdd(exIdx, example, cand, false);
    }
  }

  // Pass 2: Fallback for repeated patterns (e.g. とか…とか, し…し) by blanking all occurrences
  for (const cand of dedupedCandidates) {
    for (let exIdx = 0; exIdx < pattern.examples.length; exIdx++) {
      const example = pattern.examples[exIdx];
      if (!example || !example.japanese) continue;
      tryAdd(exIdx, example, cand, true);
    }
  }

  return results;
}

export function findClozeTarget(pattern: BunpouPattern): ClozeTarget | null {
  return findClozeTargets(pattern)[0] ?? null;
}

// ============================================================================
// Apply ("Lengkapi Kalimat — Terapkan Rumus") Target Finder & Rule-Based Variants
// ============================================================================

/**
 * Conjugation endings ordered from longest to shortest so greedy scanning captures
 * complete conjugated inflection chunks (e.g., `られなくて`, `ませんでした`, `いて`, `った`, `くない`)
 * right after kanji stems or kana verb/adjective stems.
 */
const CONJUGATION_REGEX_SPECS: readonly {
  re: RegExp;
  formulaSignal: RegExp;
  excludeFormula?: RegExp;
}[] = [
  // V-て conjugation chunks before anchor (`ください`, `います`, `いました`, `みます`, `から`, `も`, `、`, etc.)
  {
    re: /(?:いて|いで|って|んで|して|べて|れて|せて|めて|けて|げて|ねて|えて|きて|みて|ちて)(?=(?:ください|います|いました|いません|いる|いた|みます|みました|みる|みた|おきます|おく|しまいます|しまう|あります|ある|から|も|は|あげ|くれ|もら|、|来|行|き|い|しま|だめ))/g,
    formulaSignal: /V[0-9]*-て|て形|-て、|-て\s*\+|て\s*\+|ても|てから|てい|てみ|てあ|てお|てしま|てくだ/,
  },
  // V-ちゃ / V-じゃ colloquial contraction
  {
    re: /(?:いちゃ|っちゃ|んじゃ|しちゃ|べちゃ|れちゃ|せちゃ|めちゃ|けちゃ|げちゃ|えちゃ|きちゃ|みちゃ|ちゃ|じゃ)(?=(?:だめ|いけない|いけません))/g,
    formulaSignal: /ちゃ|じゃ/,
  },
  // V-た conjugation chunks before anchor (`こと`, `ばかり`, `ほう`, `ら`, `り`, `あと`, `とき`, `ので`, `のに`, `し`, `けど`, `んです`, `よ`, `ね`, `。`, `、`)
  {
    re: /(?:いた|いだ|った|んだ|した|べた|れた|せた|めた|けた|げた|ねた|えた|きた|みた|ちた)(?=(?:こと|ばかり|ほう|方|ら|り|あと|後|とき|時|ので|のに|し|けど|けれど|んです|のです|よ|ね|か|。|、|？|\?|$))/g,
    formulaSignal: /V[0-9]*-た|た形|普通形|たり|たら|ばかり|ほう|ことが/,
  },
  // V-ない / negative conjugation chunks (godan + ichidan + conditional なければ/なくちゃ/なくて)
  {
    re: /(?:られなくて|られません|られない|かなくて|がなくて|さなくて|たなくて|ななくて|ばなくて|まなくて|らなくて|わなくて|べなくて|れなくて|せなくて|めなくて|けなくて|げなくて|えなくて|きなくて|みなくて|しなくて|こなくて|かなければ|がなければ|さなければ|たなければ|ばなければ|まなければ|らなければ|わなければ|べなければ|れなければ|せなければ|めなければ|けなければ|しなければ|こなければ|かない|がない|さない|たない|なない|ばない|まない|らない|わない|べない|れない|せない|めない|けない|げない|えない|きない|みない|しない|こない|なければ|なくちゃ|なくて|ないで)(?=(?:ください|ほう|方|と|なり|いけ|だめ|で|、|。|です|ので|のに|し|けど|んです|よ|ね|か|残念|悲|こま|困|よう|$))/g,
    formulaSignal: /V[0-9]*-ない|ない形|なければ|なくちゃ|なくて|ないで|普通形|可能形/,
  },
  // Potential & Passive verb conjugations (`られます`, `れます`, `されます`, `けます`, `めます`, `げた`, `けた`, `べられる`, etc.)
  {
    re: /(?:べられます|べられません|べられる|べられない|られます|られません|られました|られる|られない|されます|されました|されません|される|かれます|かれました|われます|われました|まれます|まれました|けます|けました|けません|げます|げました|げません|せます|せました|べます|べました|めます|めました|めません|れます|れました|れません|えます|えました|えません|けた|げた|せた|べた|めた|れた|えた|ける|げる|せる|べる|める|れる|える)(?=(?:よ|ね|か|。|、|？|\?|し|ので|のに|けど|んです|ところ|こと|人|ひと|よう|$))/g,
    formulaSignal: /可能形|受身形|vokal\s+u→[ea]|られ|普通形/,
  },
  // V-ます-stem + grammar suffix (`たい`, `ながら`, `やすい`, `にくい`, `すぎました`, `すぎます`, `すぎる`, `すぎ`)
  {
    re: /(?:すぎました|すぎません|すぎます|すぎる|すぎない|きながら|みながら|べながら|りながら|しながら|いながら|ぎながら|びながら|ちながら|けながら|きやすい|みやすい|べやすい|りやすい|しやすい|いやすい|きにくい|みにくい|べにくい|りにくい|しにくい|いにくい|きすぎ|みすぎ|べすぎ|りすぎ|しすぎ|いすぎ|きたい|ぎたい|したい|ちたい|びたい|みたい|りたい|いたい|べたい|れたい|せたい|めたい|けたい|げたい|えたい)(?=(?:です|んです|んですが|ですが|でした|かった|くない|ます|ました|る|ない|、|。|よ|ね|$))/g,
    formulaSignal: /akar\s+ます|たい|ながら|やすい|にくい|すぎ/,
  },
  // V-ます / ました / ません / ましょう / ませんか (ONLY for core polite/masu patterns, not unrelated formulas containing ます)
  {
    re: /(?:きませんでした|りませんでした|べませんでした|みませんでした|しませんでした|いませんでした|きました|ぎました|しました|ちました|びました|みました|りました|いました|べました|れました|せました|めました|けました|げました|えました|きませんか|りませんか|べませんか|みませんか|しませんか|いませんか|きましょう|りましょう|べましょう|みましょう|しましょう|いましょう|きません|ぎません|しません|ちません|びません|みません|りません|いません|べません|れません|せません|めません|けません|げません|えません|きます|ぎます|します|ちます|にます|びます|みます|ります|います|べます|れます|せます|めます|けます|げます|えます)(?=(?:か|よ|ね|が|けど|。|、|？|\?|$))/g,
    formulaSignal: /V[0-9]*-ま|V[0-9]*-ます|V-ません|V-ました|ましょう|丁寧体/,
    excludeFormula: /すぎ|やすい|にくい|ながら|たい|ください|ても|てみ|てあ|てお|てしま|てい|あげ|くれ|もら|お願い/,
  },
  // Conditional ば-form
  {
    re: /(?:ければ|なければ|けば|げば|せば|てば|ねば|べば|めば|れば|えば)(?=(?:、|いい|よ|大丈夫|でき))/g,
    formulaSignal: /ば|条件/,
  },
  // Volitional form (`意向形`)
  {
    re: /(?:べよう|れよう|せよう|めよう|けよう|みよう|しよう|こよう|こう|ごう|そう|とう|ぼう|もう|ろう|おう)(?=(?:と|か|。|、|ね|よ|$))/g,
    formulaSignal: /意向形|よう|おう/,
  },
  // イA conjugation chunks (`しくなかった`, `くなかった`, `しくなくて`, `くなくて`, `しくない`, `くない`, `しかった`, `かかった`, `かった`, `しくて`, `くて`)
  {
    re: /(?:しくなかったです|くなかったです|しくなかった|くなかった|しくなくて|くなくて|しくないです|くないです|しくない|くない|しかったです|かったです|しかった|かかった|かった|しくて|かくて|くて)(?=(?:、|。|です|でした|ので|のに|し|けど|けれど|んです|よ|ね|か|たら|ら|な|き|い|お|あ|そ|こ|ま|た|は|へ|ほ|つ|ち|に|の|も|と|$))/g,
    formulaSignal: /イA|普通形/,
  },
  // ナA / N conjugation chunks (`じゃありませんでした`, `じゃなかったです`, `じゃなかった`, `じゃありません`, `じゃないです`, `じゃなくて`, `じゃない`, `だったら`, `だった`, `でした`)
  {
    re: /(?:じゃありませんでした|じゃなかったです|じゃなかった|じゃありません|じゃないです|じゃなくて|じゃない|だったら|だった|でした)(?=(?:、|。|か|よ|ね|ので|のに|し|けど|けれど|んです|ら|？|\?|$))/g,
    formulaSignal: /ナA|N[0-9]?|普通形|丁寧体|じゃ|だっ|でし/,
  },
  // General plain-form / dictionary / verb endings right before clause connectors (`ので`, `のに`, `けど`, `から`, `し`, `とき`, `まえに`, `あとで`, `つもり`, `はず`, `そう`, `みたい`, `かもしれない`, `と思います`, `って`, `んです`, `のは`, `ところ`, `こと`)
  {
    re: /(?:ている|ていた|てる|てた|いて|いで|って|んで|して|べて|れて|いた|った|んだ|した|べた|れた|かない|らない|べない|れない|めない|けない|しない|ある|いる|なる|する|くる|いく|べる|れる|せる|める|ける|げる|える|きる|みる|かった|くない|だった|じゃない)(?=(?:ので|のに|けど|けれど|から|し、|とき|時|まえに|前に|あとで|後で|つもり|はず|そう|みたい|かもしれ|と思|と言|って|んです|のです|よね|のは|ところ|こと))/g,
    formulaSignal: /普通形|辞書形|V-る|V-て|V-た|V-ない|S[0-9]?/,
  },
];

function isBadApplySplit(beforeText: string, answer: string): boolean {
  // Never split polite auxiliary `ました` / `ません` / `ます` in half (`ま` + `した`)
  if (beforeText.endsWith('ま') && /^(?:した|せん|す)/.test(answer)) return true;
  // Never split common fixed words/auxiliaries (`すみません`, `すぎました`, `あげます`, `くれます`, `ございます`, `もしかしたら`, `わかりました`)
  if (beforeText.endsWith('す') && /^(?:みませ|ぎま|ぎる|ぎた)/.test(answer)) return true;
  if (beforeText.endsWith('あ') && /^(?:げま|げる|げた|げて|りま)/.test(answer)) return true;
  if (beforeText.endsWith('く') && /^(?:れま|れる|れた|れて)/.test(answer)) return true;
  if (beforeText.endsWith('ござ') && /^いま/.test(answer)) return true;
  if (beforeText.endsWith('もしか') && answer === 'した') return true;
  if (beforeText.endsWith('もら') && /^(?:えま|える|えた|って)/.test(answer)) return true;
  if (beforeText.endsWith('とら') && /^れ/.test(answer)) return true;
  // Never treat `N + がない` as a godan `-ぐ` verb conjugation when preceded by Katakana/non-Kanji noun
  const prevChar = beforeText.slice(-1);
  if (answer === 'がない' && !/[一-龠]/.test(prevChar)) return true;
  // Never slice `て` + `います`/`いませんか` where `います` isn't a conjugation stem
  if (beforeText.endsWith('て') && /^いま/.test(answer)) return true;
  // Never slice `ないで` into `な` + `いで`, or `ませんでした` into `ません` + `でした`
  if (beforeText.endsWith('な') && answer === 'いで') return true;
  if (beforeText.endsWith('ません') && answer === 'でした') return true;
  return false;
}

function isAnswerSpoiledByFormulas(answer: string, formulas: readonly string[]): boolean {
  const cleanFormulas = formulas.map(formatCleanFormula);
  for (const cf of cleanFormulas) {
    // Strip Latin placeholders and punctuation, check if `answer` literally appears as a verbatim literal chunk in the formula
    if (cf.includes(answer)) return true;
  }
  return false;
}

/**
 * Generates rule-based Japanese conjugation & grammar inflection distractors for an `apply` answer:
 * - Swaps て / た / ない / ます-stem / dictionary / potential / volitional forms
 * - Generates realistic godan conjugation errors (e.g. 書いて -> いて vs って / んで / きて)
 * - Generates い-adj vs な-adj traps (くない vs じゃない, くて vs いで / で)
 * - Filters out invalid/synonymous/metalanguage/adjacent-colliding candidates
 */
export function conjugationVariants(
  answer: string,
  beforeText = '',
  afterText = ''
): string[] {
  const raw = new Set<string>();
  const add = (...items: string[]) => {
    for (const item of items) {
      if (item && item !== answer && /^[ぁ-んァ-ヶ一-龠ー]+$/.test(item)) {
        raw.add(item);
      }
    }
  };

  // 1. Godan & Ichidan て-form endings (e.g., いて, いで, って, んで, して, べて, れて, きて...)
  const teMap: Record<string, string[]> = {
    いて: ['いた', 'く', 'きて', 'って', 'んで', 'かない', 'きます', 'ける'],
    いで: ['いだ', 'ぐ', 'ぎて', 'いて', 'んで', 'がない', 'ぎます', 'げる'],
    って: ['った', 'う', 'ちて', 'いて', 'んで', 'わない', 'ります', 'てる'],
    んで: ['んだ', 'む', 'みて', 'って', 'いて', 'まない', 'みます', 'める'],
    して: ['した', 'す', 'ちて', 'いて', 'って', 'さない', 'します', 'せる'],
    べて: ['べた', 'べる', 'べない', 'べって', 'べんで', 'べます', 'べよう'],
    れて: ['れた', 'れる', 'れない', 'れって', 'れいて', 'れます', 'れよう'],
    せて: ['せた', 'せる', 'せない', 'せって', 'せいて', 'せます', 'せよう'],
    めて: ['めた', 'める', 'めない', 'めって', 'めんで', 'めます', 'めよう'],
    けて: ['けた', 'ける', 'けない', 'けって', 'けいて', 'けます', 'けよう'],
    げて: ['げた', 'げる', 'げない', 'げって', 'げいで', 'げます', 'げよう'],
    ねて: ['ねた', 'ねる', 'ねない', 'ねって', 'ねんで', 'ねます', 'ねよう'],
    えて: ['えた', 'える', 'えない', 'えって', 'えいて', 'えます', 'えよう'],
    きて: ['きた', 'くる', 'きない', 'いて', 'って', 'きます', 'こよう'],
    みて: ['みた', 'みる', 'みない', 'んで', 'みって', 'みます', 'みよう'],
    ちて: ['ちた', 'ちる', 'ちない', 'って', 'ちいて', 'ちます'],
  };
  if (teMap[answer]) add(...teMap[answer]);

  // 2. Godan & Ichidan た-form endings
  const taMap: Record<string, string[]> = {
    いた: ['いて', 'く', 'きた', 'った', 'んだ', 'かない', 'きます'],
    いだ: ['いで', 'ぐ', 'ぎた', 'いた', 'んだ', 'がない', 'ぎます'],
    った: ['って', 'う', 'ちた', 'いた', 'んだ', 'わない', 'ります'],
    んだ: ['んで', 'む', 'みた', 'った', 'いた', 'まない', 'みます'],
    した: ['して', 'す', 'ちた', 'いた', 'った', 'さない', 'します'],
    べた: ['べて', 'べる', 'べない', 'べった', 'べんだ', 'べます'],
    れた: ['れて', 'れる', 'れない', 'れった', 'れいた', 'れます'],
    せた: ['せて', 'せる', 'せない', 'せった', 'せいた', 'せます'],
    めた: ['めて', 'める', 'めない', 'めった', 'めんだ', 'めます'],
    けた: ['けて', 'ける', 'けない', 'けった', 'けいた', 'けます'],
    げた: ['げて', 'げる', 'げない', 'げった', 'げいだ', 'げます'],
    ねた: ['ねて', 'ねる', 'ねない', 'ねった', 'ねんだ', 'ねます'],
    えた: ['えて', 'える', 'えない', 'えった', 'えいた', 'えます'],
    きた: ['きて', 'くる', 'きない', 'いた', 'った', 'きます'],
    みた: ['みて', 'みる', 'みない', 'んだ', 'みった', 'みます'],
    ちた: ['ちて', 'ちる', 'ちない', 'った', 'ちいた', 'ちます'],
  };
  if (taMap[answer]) add(...taMap[answer]);

  // 3. V-ちゃ / V-じゃ colloquial forms
  if (answer.endsWith('ちゃ')) {
    const stem = answer.slice(0, -2);
    add(`${stem}て`, `${stem}た`, `${stem}じゃ`, `${stem}ない`, `${stem}る`);
  } else if (answer.endsWith('じゃ')) {
    const stem = answer.slice(0, -2);
    add(`${stem}で`, `${stem}だ`, `${stem}ちゃ`, `${stem}ない`, `${stem}る`);
  }

  // 4. Negative endings (`Xない`, `Xなくて`, `Xなければ`, `Xなくちゃ`, `Xないで`)
  if (answer.endsWith('られなくて')) {
    const stem = answer.slice(0, -5);
    add(`${stem}られなく`, `${stem}られないで`, `${stem}られかった`, `${stem}られて`, `${stem}らなくて`);
  } else if (answer.endsWith('なくて') && answer.length >= 3) {
    const stem = answer.slice(0, -3);
    if (stem === 'く' || stem.endsWith('しく')) {
      const adjRoot = stem.slice(0, -1);
      add(`${adjRoot}じゃなくて`, `${adjRoot}くないで`, `${adjRoot}くなかった`, `${adjRoot}かった`, `${adjRoot}くて`);
    } else {
      add(`${stem}ないで`, `${stem}なかった`, `${stem}ない`, `${stem}なければ`, `${stem}て`);
    }
  } else if (answer.endsWith('なければ') && answer.length >= 4) {
    const stem = answer.slice(0, -4);
    add(`${stem}なくて`, `${stem}ないで`, `${stem}なかった`, `${stem}ないなら`, `${stem}れば`);
  } else if (answer.endsWith('なくちゃ')) {
    add('なくて', 'ないで', 'なかった', 'なければ', 'ないじゃ');
  } else if (answer.endsWith('ないで')) {
    const stem = answer.slice(0, -3);
    add(`${stem}なくて`, `${stem}なかった`, `${stem}ない`, `${stem}て`, `${stem}なければ`);
  } else if (answer.endsWith('ない') && answer.length >= 3 && !answer.endsWith('くない') && !answer.endsWith('じゃない')) {
    const stem = answer.slice(0, -2);
    const aToU: Record<string, string> = {
      か: 'く', が: 'ぐ', さ: 'す', た: 'つ', な: 'ぬ', ば: 'ぶ', ま: 'む', ら: 'る', わ: 'う',
    };
    const aToI: Record<string, string> = {
      か: 'き', が: 'ぎ', さ: 'し', た: 'ち', な: 'に', ば: 'び', ま: 'み', ら: 'り', わ: 'い',
    };
    const aToE: Record<string, string> = {
      か: 'け', が: 'げ', さ: 'せ', た: 'て', な: 'ね', ば: 'べ', ま: 'め', ら: 'れ', わ: 'え',
    };
    const last = stem.slice(-1);
    const prefix = stem.slice(0, -1);
    if (aToU[last]) {
      add(`${prefix}${aToI[last]}ない`, `${prefix}${aToU[last]}ない`, `${prefix}${aToE[last]}ない`, `${stem}なかった`, `${prefix}${aToI[last]}ます`, `${prefix}${aToU[last]}`);
    } else {
      add(`${stem}なかった`, `${stem}る`, `${stem}て`, `${stem}た`, `${stem}ます`, `${stem}らない`);
    }
  }

  // 5. い-adj & な-adj / N negative & past forms
  if (answer.endsWith('くなかったです')) {
    const pre = answer.slice(0, -7);
    add(`${pre}じゃなかったです`, `${pre}くないです`, `${pre}かったです`, `${pre}くありません`);
  } else if (answer.endsWith('くなかった')) {
    const pre = answer.slice(0, -5);
    add(`${pre}じゃなかった`, `${pre}くない`, `${pre}かった`, `${pre}くなくて`, `${pre}いだった`);
  } else if (answer.endsWith('くないです')) {
    const pre = answer.slice(0, -5);
    add(`${pre}じゃないです`, `${pre}くなかったです`, `${pre}かったです`, `${pre}いじゃない`);
  } else if (answer.endsWith('くない')) {
    const pre = answer.slice(0, -3);
    add(`${pre}じゃない`, `${pre}くなかった`, `${pre}かった`, `${pre}くなくて`, `${pre}いなく`);
  } else if (answer.endsWith('かったです')) {
    const pre = answer.slice(0, -5);
    add(`${pre}でした`, `${pre}くないです`, `${pre}くなかったです`, `${pre}いでした`);
  } else if (answer.endsWith('かった')) {
    const pre = answer.slice(0, -3);
    add(`${pre}だった`, `${pre}くない`, `${pre}くなかった`, `${pre}くて`, `${pre}いだ`);
  } else if (answer.endsWith('くて')) {
    const pre = answer.slice(0, -2);
    add(`${pre}いで`, `${pre}かった`, `${pre}くない`, `${pre}じゃなく`, `${pre}くで`);
  } else if (answer === 'じゃありませんでした') {
    add('くありませんでした', 'じゃなかったです', 'じゃありません', 'でしたか');
  } else if (answer === 'じゃなかったです') {
    add('くなかったです', 'じゃないです', 'でした', 'かったです');
  } else if (answer === 'じゃなかった') {
    add('くなかった', 'じゃない', 'だった', 'かった');
  } else if (answer === 'じゃありません') {
    add('くありません', 'じゃありませんでした', 'じゃない', 'でした');
  } else if (answer === 'じゃないです') {
    add('くないです', 'じゃなかったです', 'でした', 'かったです');
  } else if (answer === 'じゃなくて') {
    add('くなくて', 'じゃないで', 'じゃなかった', 'だった');
  } else if (answer === 'じゃない') {
    add('くない', 'じゃなかった', 'だった', 'じゃなくて', 'かった');
  } else if (answer === 'だったら') {
    add('かったら', 'だったらば', 'なら', 'だった', 'じゃないら');
  } else if (answer === 'だった') {
    add('かった', 'じゃない', 'でした', 'じゃなかった', 'だっ');
  } else if (answer === 'でした') {
    add('かった', 'じゃないです', 'だった', 'です', 'くなかった');
  }

  // 6. Polite verb endings (`Xませんでした`, `Xました`, `Xませんか`, `Xましょう`, `Xません`, `Xます`, `Xられます`, `Xされます`)
  if (answer.endsWith('ませんでした')) {
    const pre = answer.slice(0, -6);
    add(`${pre}ました`, `${pre}ません`, `${pre}ます`, `${pre}ましょう`, `${pre}なかった`);
  } else if (answer.endsWith('ませんか')) {
    const pre = answer.slice(0, -4);
    add(`${pre}ましょう`, `${pre}ましたか`, `${pre}ますか`, `${pre}ません`, `${pre}ないか`);
  } else if (answer.endsWith('ましょう')) {
    const pre = answer.slice(0, -4);
    add(`${pre}ません`, `${pre}ました`, `${pre}ます`, `${pre}ませんか`, `${pre}よう`);
  } else if (answer.endsWith('ました')) {
    const pre = answer.slice(0, -3);
    add(`${pre}ます`, `${pre}ません`, `${pre}ませんでした`, `${pre}ましょう`, `${pre}た`);
  } else if (answer.endsWith('ません')) {
    const pre = answer.slice(0, -3);
    add(`${pre}ます`, `${pre}ました`, `${pre}ませんでした`, `${pre}ましょう`, `${pre}ない`);
  } else if (answer.endsWith('られます')) {
    const pre = answer.slice(0, -4);
    add(`${pre}れます`, `${pre}らせます`, `${pre}られました`, `${pre}られません`, `${pre}ります`, `${pre}ます`);
  } else if (answer.endsWith('されます')) {
    const pre = answer.slice(0, -4);
    add(`${pre}します`, `${pre}せます`, `${pre}されました`, `${pre}されません`, `${pre}られる`);
  } else if (answer.endsWith('ます') && answer.length >= 3) {
    const pre = answer.slice(0, -2);
    add(`${pre}ません`, `${pre}ました`, `${pre}ましょう`, `${pre}ませんでした`, `${pre}る`, `${pre}て`);
  }

  // 7. V-ます-stem + suffix (`Xたい`, `Xながら`, `Xやすい`, `Xにくい`, `Xすぎ`)
  if (answer.endsWith('たい') && answer.length >= 3) {
    const pre = answer.slice(0, -2);
    add(`${pre}たかった`, `${pre}たくない`, `${pre}て`, `${pre}た`, `${pre}ます`, `${pre}る`);
  } else if (answer.endsWith('ながら') && answer.length >= 4) {
    const pre = answer.slice(0, -3);
    add(`${pre}てから`, `${pre}たり`, `${pre}ないで`, `${pre}たら`, `${pre}ます`);
  } else if (answer.endsWith('やすい') && answer.length >= 4) {
    const pre = answer.slice(0, -3);
    add(`${pre}にくい`, `${pre}すぎる`, `${pre}たい`, `${pre}そう`, `${pre}ます`);
  } else if (answer.endsWith('にくい') && answer.length >= 4) {
    const pre = answer.slice(0, -3);
    add(`${pre}やすい`, `${pre}すぎる`, `${pre}たい`, `${pre}そう`, `${pre}ます`);
  } else if (answer.endsWith('すぎ') && answer.length >= 3) {
    const pre = answer.slice(0, -2);
    add(`${pre}やすい`, `${pre}にくい`, `${pre}たい`, `${pre}そう`, `${pre}ます`);
  } else if (answer === 'すぎました') {
    add('すぎます', 'すぎません', 'すぎませんでした', 'やすいです', 'にくいです');
  } else if (answer === 'すぎます') {
    add('すぎました', 'すぎません', 'すぎる', 'やすいです', 'にくいです');
  } else if (answer === 'すぎません') {
    add('すぎます', 'すぎました', 'すぎませんでした', 'すぎない', 'やすいです');
  } else if (answer === 'すぎる') {
    add('すぎた', 'すぎない', 'すぎて', 'すぎます', 'やすい');
  } else if (answer === 'すぎない') {
    add('すぎる', 'すぎた', 'すぎて', 'すぎません', 'すぎなくて');
  }

  // 8. Potential / Passive plain forms (`Xられる`, `Xれる`, `Xける`, `Xげる`, `Xせる`, `Xべる`, `Xめる`, `Xえる`)
  if (answer.endsWith('られる')) {
    const pre = answer.slice(0, -3);
    add(`${pre}れる`, `${pre}らせる`, `${pre}られた`, `${pre}られない`, `${pre}る`);
  } else if (answer.endsWith('れる') && answer.length >= 2) {
    const pre = answer.slice(0, -2);
    add(`${pre}る`, `${pre}れた`, `${pre}れない`, `${pre}られる`, `${pre}ります`);
  } else if (/^[けげせてねべめれえ]る$/.test(answer)) {
    const eToU: Record<string, string> = {
      け: 'く', げ: 'ぐ', せ: 'す', て: 'つ', ね: 'ぬ', べ: 'ぶ', め: 'む', れ: 'る', え: 'う',
    };
    const eToA: Record<string, string> = {
      け: 'か', げ: 'が', せ: 'さ', て: 'た', ね: 'な', べ: 'ば', め: 'ま', れ: 'ら', え: 'わ',
    };
    const c = answer[0];
    add(`${c}た`, `${c}て`, `${c}ない`, `${eToU[c]}`, `${eToA[c]}ない`, `${c}ます`);
  }

  // 9. Conditional ば-form (`Xけば`, `Xれば`, `Xければ`)
  if (answer === 'ければ') {
    add('くれば', 'かったら', 'くないば', 'いでば', 'ければば');
  } else if (answer.endsWith('ば') && answer.length === 2) {
    const c = answer[0];
    const eToU: Record<string, string> = {
      け: 'く', げ: 'ぐ', せ: 'す', て: 'つ', ね: 'ぬ', べ: 'ぶ', め: 'む', れ: 'る', え: 'う',
    };
    const eToA: Record<string, string> = {
      け: 'か', げ: 'が', せ: 'さ', て: 'た', ね: 'な', べ: 'ば', め: 'ま', れ: 'ら', え: 'わ',
    };
    add(`${c}た`, `${c}て`, `${c}る`, `${eToU[c] ?? c}ば`, `${eToA[c] ?? c}ば`, `${c}たら`);
  }

  // 10. Volitional forms (`Xよう`, `こう`, `そう`, `ろう`, etc.)
  if (answer.endsWith('よう') && answer.length >= 3) {
    const pre = answer.slice(0, -2);
    add(`${pre}る`, `${pre}た`, `${pre}て`, `${pre}ない`, `${pre}おう`, `${pre}ます`);
  } else if (/^[こごそとのぼもろお]う$/.test(answer)) {
    const oToU: Record<string, string> = {
      こ: 'く', ご: 'ぐ', そ: 'す', と: 'つ', の: 'ぬ', ぼ: 'ぶ', も: 'む', ろ: 'る', お: 'う',
    };
    const oToE: Record<string, string> = {
      こ: 'け', ご: 'げ', そ: 'せ', と: 'て', の: 'ね', ぼ: 'べ', も: 'め', ろ: 'れ', お: 'え',
    };
    const c = answer[0];
    add(`${oToU[c]}`, `${oToE[c]}る`, `${oToE[c]}よう`, `${c}た`, `${c}て`, `${c}ない`);
  }

  // 11. Basic plain verbs (`ある`, `いる`, `なる`, `する`, `くる`, `いく`, `きる`, `みる`, `ている`, `ていた`, `てる`, `てた`)
  const plainVerbMap: Record<string, string[]> = {
    ある: ['あった', 'ない', 'あって', 'あります', 'いる'],
    いる: ['いた', 'いない', 'いて', 'います', 'ある'],
    なる: ['なった', 'ならない', 'なって', 'なります', 'なれる'],
    する: ['した', 'しない', 'して', 'します', 'できる'],
    くる: ['きた', 'こない', 'きて', 'きます', 'これる'],
    いく: ['いった', 'いかない', 'いって', 'いきます', 'いける'],
    きる: ['きた', 'きない', 'きて', 'きます', 'きれる'],
    みる: ['みた', 'みない', 'みて', 'みます', 'みれる'],
    ている: ['ていた', 'ていない', 'ていて', 'てある', 'ておく'],
    ていた: ['ている', 'ていない', 'てあった', 'ておいた', 'てみた'],
    てる: ['てた', 'てない', 'てある', 'ておく', 'てみる'],
    てた: ['てる', 'てない', 'てあった', 'ておいた', 'てみた'],
  };
  if (plainVerbMap[answer]) add(...plainVerbMap[answer]);

  // Filter out invalid, metalanguage, synonymous, adjacent-colliding, or wildly mismatched lengths
  const maxLenDiff = Math.max(2, Math.ceil(answer.length * 0.6));
  const valid: string[] = [];
  for (const cand of raw) {
    if (cand === answer) continue;
    if (FORMULA_METALANGUAGE.has(cand)) continue;
    if (areEquivalentForms(answer, cand)) continue;
    if (Math.abs(cand.length - answer.length) > maxLenDiff) continue;
    if (hasAdjacentCollision(cand, beforeText, afterText)) continue;
    valid.push(cand);
  }

  // Sort by length proximity so distractors always match visual silhouette closely
  valid.sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length));
  return valid;
}

/**
 * Finds all valid "apply formula" targets across all examples of `pattern`.
 * Blanks conjugated/inflected grammar chunks (length >= 2, never single-char particles)
 * while preserving `{漢字|かな}` ruby markup and guaranteeing zero spoilers.
 */
export function findApplyTargets(pattern: BunpouPattern): ClozeTarget[] {
  const formulasText = pattern.formulas.join(' / ');
  const results: ClozeTarget[] = [];
  const seenBlanked = new Set<string>();

  for (let exIdx = 0; exIdx < pattern.examples.length; exIdx++) {
    if (results.length >= MAX_VARIANTS_PER_TYPE) break;
    const example = pattern.examples[exIdx];
    if (!example || !example.japanese) continue;

    const { spans, plain } = parseRubySpans(example.japanese);
    const matchedOnThisExample: { start: number; end: number; answer: string }[] = [];

    for (const spec of CONJUGATION_REGEX_SPECS) {
      if (!spec.formulaSignal.test(formulasText)) continue;
      if (spec.excludeFormula && spec.excludeFormula.test(formulasText)) continue;
      const re = new RegExp(spec.re.source, spec.re.flags);
      let m: RegExpExecArray | null;
      while ((m = re.exec(plain)) !== null) {
        if (results.length >= MAX_VARIANTS_PER_TYPE) break;
        if (matchedOnThisExample.length >= 2) break;

        const cand = m[0];
        const idx = m.index;
        const endIdx = idx + cand.length;

        if (cand.length < 2) continue;
        if (FORMULA_METALANGUAGE.has(cand)) continue;
        // Must not be verbatim copied from the displayed formula hint!
        if (isAnswerSpoiledByFormulas(cand, pattern.formulas)) continue;

        // Must align cleanly with ruby token boundaries (never split a {漢字|かな} block)
        const startSpan = spans.find(s => s.plainStart === idx);
        const endSpan = spans.find(s => s.plainEnd === endIdx);
        if (!startSpan || !endSpan) continue;

        // Avoid overlapping an already-added target on this example
        if (
          matchedOnThisExample.some(
            r => r.answer === cand || (idx < r.end && endIdx > r.start)
          )
        ) {
          continue;
        }

        // Blank ONLY if `cand` appears uniquely and zero unblanked occurrences remain
        const blanked = blankSentencePreservingRuby(example.japanese, cand, false);
        if (!blanked || blanked.matchCount !== 1) continue;
        if (isBadApplySplit(blanked.beforeText, cand)) continue;

        const plainBlanked = stripRubyInline(blanked.blankedSentence);
        if (plainBlanked.includes(cand)) continue;
        if (seenBlanked.has(blanked.blankedSentence)) continue;

        // Must produce at least 3 valid distractors (rule-based + curated fallback)
        const distractors = pickApplyDistractors(cand, blanked.beforeText, blanked.afterText, 1);
        if (distractors.length < 3) continue;

        seenBlanked.add(blanked.blankedSentence);
        matchedOnThisExample.push({ start: idx, end: endIdx, answer: cand });
        results.push({
          blankedSentence: blanked.blankedSentence,
          answer: cand,
          fullSentence: example.japanese,
          translation: example.translation,
          beforeText: blanked.beforeText,
          afterText: blanked.afterText,
          exampleIndex: exIdx,
        });
      }
    }
  }

  return results;
}

type ClozeSlot =
  | 'CORE_PARTICLE'
  | 'FINAL_PARTICLE'
  | 'CONJ_CHAR'
  | 'INDEF_PRONOUN'
  | 'ADVERB'
  | 'POLITE_QUESTION'
  | 'POLITE_MASU'
  | 'POLITE_DESU'
  | 'PLAIN_AUX'
  | 'MID_CONNECTOR';

const ADVERB_TOKENS = new Set([
  'まだ',
  'もう',
  'いつも',
  'たいてい',
  'よく',
  'ときどき',
  'あまり',
  'ぜんぜん',
  '全然',
  'ちょっと',
  'とても',
  'すごく',
  'ぜひ',
  'きっと',
  'たぶん',
  'ずっと',
  'また',
  'もうすぐ',
  'だいたい',
  'いちばん',
  '一番',
  'もっと',
  'できるだけ',
  'なかなか',
  'ほとんど',
  'すぐ',
  'やっと',
  'やっぱり',
]);

const FINAL_PARTICLE_TOKENS = new Set(['か', 'ね', 'よ', 'よね', 'かな', 'かも', 'わ', 'さ']);

const INDEF_PRONOUNS = new Set([
  'どこか',
  'なにか',
  '何か',
  'だれか',
  '誰か',
  'いつか',
  'どこでも',
  'だれでも',
  '誰でも',
  'なんでも',
  '何でも',
  'いつでも',
  'なにも',
  '何も',
  'だれも',
  '誰も',
  'どこも',
  'どちら',
  'どっち',
  'どれ',
  'どの',
  'どこ',
  'そこ',
  'ここ',
  'あそこ',
  'それ',
  'これ',
  'あれ',
]);

function classifyClozeSlot(token: string, afterText = ''): ClozeSlot {
  const afterTrim = afterText.trim();
  const isBeforeSentenceEnd = afterTrim === '' || /^[。？?！!…ねよ]/.test(afterTrim);

  if (INDEF_PRONOUNS.has(token)) return 'INDEF_PRONOUN';
  if (ADVERB_TOKENS.has(token)) return 'ADVERB';
  if (FINAL_PARTICLE_TOKENS.has(token) && isBeforeSentenceEnd) return 'FINAL_PARTICLE';

  if (token.length === 1) {
    if (['し', 'ば', 'が'].includes(token) && /^、/.test(afterTrim)) return 'CONJ_CHAR';
    if (CORE_CASE_PARTICLES.has(token)) return 'CORE_PARTICLE';
    return 'CONJ_CHAR';
  }

  if (
    /(?:ですか|でしょうか|ませんか|ましょうか|んですか|ますか|ましたか|ませんでしたか|でしたか|いいですか|いいでしょうか|くないですか|じゃないですか)$/.test(
      token
    )
  ) {
    return 'POLITE_QUESTION';
  }
  if (
    /(?:ます|ません|ました|ませんでした|ましょう|ください|ますね|ませんね|ましたね|ますよ|ませんよ)$/.test(
      token
    )
  ) {
    return 'POLITE_MASU';
  }
  if (
    /(?:です|でした|でしょう|んです|じゃないです|かったです|くなかったです|ですね|ですよ|ですよね|でしたよ|でしたね)$/.test(
      token
    )
  ) {
    return 'POLITE_DESU';
  }
  if (
    /(?:ている|てある|てみる|ておく|てしまう|なくちゃならない|なければならない|かもしれない)$/.test(
      token
    ) ||
    (/(?:くれる|あげる|もらう|いる|ある|みる|おく|しまう|たい|ほしい|ない|らしい|みたい|できる|なる)$/.test(
      token
    ) &&
      isBeforeSentenceEnd)
  ) {
    return 'PLAIN_AUX';
  }
  return 'MID_CONNECTOR';
}

const SLOT_CURATED_DISTRACTORS: Record<ClozeSlot, readonly string[]> = {
  CORE_PARTICLE: ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'や'],
  FINAL_PARTICLE: ['か', 'ね', 'よ', 'よね', 'かな', 'の', 'わ', 'さ'],
  CONJ_CHAR: ['て', 'た', 'く', 'い', 'な', 'に', 'で', 'ば', 'し', 'と', 'が', 'の'],
  INDEF_PRONOUN: [
    'どこか',
    'なにか',
    'だれか',
    'いつか',
    'どこでも',
    'だれでも',
    'なんでも',
    'いつでも',
    'なにも',
    'だれも',
    'どちら',
    'どれ',
  ],
  ADVERB: [
    'まだ',
    'もう',
    'いつも',
    'よく',
    'ときどき',
    'あまり',
    'ぜんぜん',
    'ちょっと',
    'とても',
    'ずっと',
    'たいてい',
    'きっと',
    'たぶん',
    'また',
    'もっと',
  ],
  POLITE_QUESTION: [
    'ませんか',
    'ましょうか',
    'ですか',
    'んですか',
    'でしょうか',
    'ましたか',
    'ませんでしたか',
    'でしたか',
    'もいいですか',
    'もいいでしょうか',
    'らいいですか',
    'ばいいですか',
    'くないですか',
    'じゃないですか',
    'ありますか',
    'いますか',
    'もらえますか',
  ],
  POLITE_MASU: [
    'ます',
    'ません',
    'ました',
    'ませんでした',
    'ましょう',
    'ください',
    'してください',
    'みます',
    'おきます',
    'しまいます',
    'あります',
    'います',
    'あげます',
    'あげました',
    'くれます',
    'もらいます',
    '行きます',
    '来ます',
    'すぎます',
    'できます',
    'なります',
    'いけません',
    'かもしれません',
  ],
  POLITE_DESU: [
    'です',
    'でした',
    'でしょう',
    'ですね',
    'ですよ',
    'んです',
    'そうです',
    'みたいです',
    'はずです',
    'つもりです',
    'よていです',
    'たいです',
    'ほしいです',
    'やすいです',
    'にくいです',
    'じゃないです',
    'だめです',
    'よかったです',
    'いですね',
  ],
  PLAIN_AUX: [
    'ている',
    'てある',
    'てみる',
    'ておく',
    'てしまう',
    'くれる',
    'あげる',
    'もらう',
    'いる',
    'ある',
    'みる',
    'おく',
    'しまう',
    'たい',
    'ほしい',
    'ない',
    'らしい',
    'みたい',
    'なくちゃならない',
    'なければならない',
    'かもしれない',
  ],
  MID_CONNECTOR: [
    'から',
    'まで',
    'より',
    'ので',
    'のに',
    'けど',
    'けれど',
    'ながら',
    'ために',
    'ように',
    'について',
    'によると',
    'おかげで',
    'せいで',
    'かわりに',
    'ばかり',
    'だけ',
    'しか',
    'ずつ',
    'ごろ',
    'くらい',
    'ほど',
    'とか',
    'たり',
    'なら',
    'たら',
    'とき',
    'まえに',
    'あとで',
    'あいだに',
    'くなくて',
    'じゃなくて',
    'なくて',
    'んですが',
    'かどうか',
    'ても',
    'ないで',
  ],
};

function hasAdjacentCollision(candidate: string, beforeText: string, afterText: string): boolean {
  const beforeChar = beforeText.slice(-1);
  if (
    beforeChar &&
    ['て', 'で', 'に', 'の', 'を', 'は', 'が', 'と', 'も', 'へ', 'や'].includes(beforeChar) &&
    candidate.startsWith(beforeChar)
  ) {
    return true;
  }
  if ((beforeChar === 'て' || beforeChar === 'で') && (candidate.startsWith('て') || candidate.startsWith('で'))) {
    return true;
  }
  const afterTrim = afterText.trim();
  for (const suffix of ['です', 'ます', 'ません', 'ました', 'か', 'ね', 'よ', 'の', 'に', 'て', 'で', 'が', 'は', 'を']) {
    if (afterTrim.startsWith(suffix) && candidate.endsWith(suffix)) {
      return true;
    }
  }
  return false;
}

function pickApplyDistractors(
  answer: string,
  beforeText: string,
  afterText: string,
  seed: number
): string[] {
  const ruleVariants = conjugationVariants(answer, beforeText, afterText);
  const pool: string[] = [...ruleVariants];
  const seen = new Set<string>([answer, ...ruleVariants]);

  // Fallback to length-matched SLOT_CURATED_DISTRACTORS only if rule-based variants < 5
  if (pool.length < 5) {
    const slot = classifyClozeSlot(answer, afterText);
    const maxLenDiff = Math.max(2, Math.ceil(answer.length * 0.6));
    for (const item of SLOT_CURATED_DISTRACTORS[slot]) {
      if (seen.has(item)) continue;
      if (FORMULA_METALANGUAGE.has(item)) continue;
      if (areEquivalentForms(answer, item)) continue;
      if (Math.abs(item.length - answer.length) > maxLenDiff) continue;
      if (hasAdjacentCollision(item, beforeText, afterText)) continue;
      seen.add(item);
      pool.push(item);
      if (pool.length >= 8) break;
    }
  }

  if (pool.length < 3) return [];

  // Prefer the highest-relevance top tier (rule-based conjugation traps first)
  const topTier = pool.slice(0, Math.min(7, pool.length));
  const picked = seededShuffle(topTier, seed).slice(0, 3);
  if (picked.length < 3) return [];
  return picked;
}

function collectMinedFormulaTokens(allPatterns: readonly BunpouPattern[]): string[] {
  const tokens = new Set<string>();
  for (const p of allPatterns) {
    for (const f of p.formulas) {
      const parts = f
        .replace(/\([^)]*\)/g, ' ')
        .replace(/（[^）]*）/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/【[^】]*】/g, ' ')
        .replace(/F\.Biasa|イA|ナA|Kel\.I+|V[0-9]*|N[0-9]*|A[0-9]*|S[0-9]*/g, ' ')
        .split(/[+＋/／、・。…\s=＝→<>＜＞|｜「」『』？?！!,:;]+/)
        .map(s => s.replace(/^[〜～\-－]+|[〜～\-－]+$/g, '').trim())
        .filter(s => s.length >= 1 && s.length <= 10 && /^[ぁ-んァ-ヶ一-龠ー]+$/.test(s));

      for (const part of parts) {
        if (!FORMULA_METALANGUAGE.has(part)) tokens.add(part);
      }
    }
  }
  return [...tokens];
}

const minedTokensCache = new WeakMap<readonly BunpouPattern[], string[]>();
function getMinedFormulaTokens(allPatterns: readonly BunpouPattern[]): string[] {
  let cached = minedTokensCache.get(allPatterns);
  if (!cached) {
    cached = collectMinedFormulaTokens(allPatterns);
    minedTokensCache.set(allPatterns, cached);
  }
  return cached;
}

function getClozeDistractorTier(
  correct: string,
  beforeText: string,
  afterText: string,
  allPatterns: readonly BunpouPattern[]
): string[] {
  const targetSlot = classifyClozeSlot(correct, afterText);
  const scoredPool = new Map<string, number>();

  const consider = (cand: string, baseBonus: number) => {
    if (!cand || cand === correct) return;
    if (FORMULA_METALANGUAGE.has(cand)) return;
    if (!/^[ぁ-んァ-ヶ一-龠ー]+$/.test(cand)) return;
    if (hasAdjacentCollision(cand, beforeText, afterText)) return;
    const candSlot = classifyClozeSlot(cand, afterText);

    let score = baseBonus;
    if (candSlot === targetSlot) {
      score += 60;
    } else if (
      (targetSlot === 'POLITE_MASU' && candSlot === 'POLITE_DESU') ||
      (targetSlot === 'POLITE_DESU' && candSlot === 'POLITE_MASU')
    ) {
      score += 32;
    } else if (
      (targetSlot === 'CORE_PARTICLE' && candSlot === 'MID_CONNECTOR' && cand.length <= 2) ||
      (targetSlot === 'CONJ_CHAR' && candSlot === 'CORE_PARTICLE')
    ) {
      score += 20;
    } else {
      score -= 40;
    }

    const lenDiff = Math.abs(cand.length - correct.length);
    score += Math.max(0, 16 - lenDiff * 4);

    const correctEndsKa = correct.endsWith('か');
    const candEndsKa = cand.endsWith('か');
    if (correctEndsKa !== candEndsKa && (targetSlot === 'POLITE_QUESTION' || targetSlot === 'FINAL_PARTICLE')) {
      score -= 25;
    }

    if ((correct.endsWith('ました') || correct.endsWith('でした')) && (cand.endsWith('ました') || cand.endsWith('でした'))) {
      score += 14;
    }

    if (correct.startsWith('て') && correct.length >= 3 && cand.startsWith('て') && cand.length >= 3) {
      score += 24;
    }

    const existing = scoredPool.get(cand);
    if (existing === undefined || score > existing) {
      scoredPool.set(cand, score);
    }
  };

  for (const item of SLOT_CURATED_DISTRACTORS[targetSlot]) {
    consider(item, 25);
  }
  if (targetSlot === 'POLITE_MASU') {
    for (const item of SLOT_CURATED_DISTRACTORS.POLITE_DESU) consider(item, 10);
  } else if (targetSlot === 'POLITE_DESU') {
    for (const item of SLOT_CURATED_DISTRACTORS.POLITE_MASU) consider(item, 10);
  }

  for (const part of getMinedFormulaTokens(allPatterns)) {
    consider(part, 12);
  }

  const ranked = [...scoredPool.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .filter(([, score]) => score > 0);

  if (ranked.length >= 3) {
    return ranked.slice(0, Math.max(8, Math.min(12, ranked.length))).map(([cand]) => cand);
  }

  return [...scoredPool.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([cand]) => cand);
}

function pickClozeDistractors(
  correct: string,
  beforeText: string,
  afterText: string,
  allPatterns: readonly BunpouPattern[],
  seed: number
): string[] {
  const tier = getClozeDistractorTier(correct, beforeText, afterText, allPatterns);
  if (tier.length < 3) return [];
  return seededShuffle(tier, seed).slice(0, 3);
}

type HeadClass = 'V' | 'N' | 'IA' | 'NA' | 'S' | 'SLOT' | 'OTHER';

function classifyFormulaHead(cleanFormula: string): HeadClass {
  const s = cleanFormula.trim();
  if (/^V(?:\b|[-（(／/\s])|^Kel\.I/.test(s)) return 'V';
  if (/^イA/.test(s)) return 'IA';
  if (/^ナA/.test(s)) return 'NA';
  if (/^N[0-9]?(?:\b|[-（(／/\s+])/.test(s)) return 'N';
  if (/^(?:S[0-9]?|F\.Biasa)/.test(s)) return 'S';
  if (/^【/.test(s)) return 'SLOT';
  return 'OTHER';
}

function getFormulaFeatures(cleanFormula: string) {
  return {
    head: classifyFormulaHead(cleanFormula),
    isQuestion: /[？?]$|か[？?]?$/.test(cleanFormula),
    isNegative: /(?:ない|ません|じゃない|いけません|だめ)/.test(cleanFormula),
    hasTe: /V[0-9]*-て|て形|-て、|-て\s*\+/.test(cleanFormula),
    hasMasuStem: /akar\s+ます/.test(cleanFormula),
    hasPlainForm: /普通形/.test(cleanFormula),
    hasDesu: /です/.test(cleanFormula),
    len: cleanFormula.length,
  };
}

function getFunctionProfile(pattern: BunpouPattern, cleanFunc: string) {
  const lower = cleanFunc.toLowerCase();
  const sp = pattern.shortPattern.trim();
  const f0 = formatCleanFormula(pattern.formulas[0] ?? '');
  return {
    head: classifyFormulaHead(f0),
    isParticle: /^partikel\b|\bpartikel ini\b/.test(lower),
    isQuestion:
      /[？?か]$/.test(sp) ||
      /\b(menanyakan|bertanya|pertanyaan|kalimat tanya)\b/.test(lower),
    isRequestOrInvite: /\b(meminta|mengajak|ajakan|menawarkan|izin|saran|rekomendasi|tolong|permintaan)\b/.test(lower),
    isNegativeOrBan:
      /(?:ない|ません|じゃない|いけません|だめ|しか)/.test(sp) ||
      /\b(negatif|penyangkalan|melarang|larangan|tidak boleh|jangan|bukan|belum)\b/.test(lower),
    bookId: pattern.bookId,
    len: cleanFunc.length,
  };
}

/**
 * Extracts signature tokens of a pattern so `identify` questions never include a distractor
 * formula that ALSO legitimately describes the shown example sentence.
 */
function getPatternSignatureTokens(pattern: BunpouPattern): {
  coreParticle: string | null;
  distinctiveTokens: string[];
  isGenericCopulaOrMasu: boolean;
} {
  const coreParticle = extractCoreParticleFocus(pattern);
  const f0 = formatCleanFormula(pattern.formulas[0] ?? '');
  const isGenericCopulaOrMasu =
    /^(?:N[12]?\s*\+\s*は\s*\+\s*N[12]?\s*\+\s*です|V-ます|S\s*\+\s*か)/.test(f0);

  const candidates = extractPatternClozeCandidates(pattern).filter(
    t => t.length >= 2 && !FORMULA_METALANGUAGE.has(t)
  );
  return {
    coreParticle,
    distinctiveTokens: candidates.slice(0, 6),
    isGenericCopulaOrMasu,
  };
}

const signatureCache = new WeakMap<BunpouPattern, ReturnType<typeof getPatternSignatureTokens>>();
function getCachedSignature(pattern: BunpouPattern) {
  let sig = signatureCache.get(pattern);
  if (!sig) {
    sig = getPatternSignatureTokens(pattern);
    signatureCache.set(pattern, sig);
  }
  return sig;
}

/**
 * Checks whether `otherPattern` could also reasonably be considered a valid grammar formula
 * present in `plainSentence` (preventing "two right answers" in `identify` questions).
 */
function doesFormulaAlsoFitSentence(
  otherPattern: BunpouPattern,
  plainSentence: string,
  targetPattern: BunpouPattern
): boolean {
  if (otherPattern.shortPattern.trim() === targetPattern.shortPattern.trim()) return true;

  const sig = getCachedSignature(otherPattern);

  // Generic patterns like `N1 + は + N2 + です` or `V-ます` match almost any polite sentence
  if (sig.isGenericCopulaOrMasu) {
    if (plainSentence.includes('です') || plainSentence.includes('ます')) return true;
  }

  // If `otherPattern` teaches a core particle and that particle appears in `plainSentence`, reject it
  if (sig.coreParticle && plainSentence.includes(sig.coreParticle)) {
    return true;
  }

  // If any distinctive multi-char grammar token of `otherPattern` appears inside `plainSentence`, reject it
  for (const tok of sig.distinctiveTokens) {
    if (plainSentence.includes(tok)) return true;
  }

  return false;
}

function getFormulaDistractorPool(
  pattern: BunpouPattern,
  allPatterns: readonly BunpouPattern[],
  excludeFittingSentencePlain?: string
): string[] {
  const rawFormula = pattern.formulas[0]?.trim();
  if (!rawFormula) return [];
  const correctFormula = formatCleanFormula(rawFormula);
  if (!correctFormula) return [];

  const targetFeat = getFormulaFeatures(correctFormula);
  const seen = new Set<string>([correctFormula]);
  const scoredCandidates: { formula: string; score: number }[] = [];

  for (const other of allPatterns) {
    if (other.id === pattern.id || !other.formulas[0]) continue;
    const f = formatCleanFormula(other.formulas[0]);
    if (!f || seen.has(f)) continue;
    if (
      excludeFittingSentencePlain &&
      doesFormulaAlsoFitSentence(other, excludeFittingSentencePlain, pattern)
    ) {
      continue;
    }
    seen.add(f);

    const feat = getFormulaFeatures(f);
    let score = 0;
    if (feat.head === targetFeat.head) {
      score += 55;
    } else if (
      (targetFeat.head === 'IA' && feat.head === 'NA') ||
      (targetFeat.head === 'NA' && feat.head === 'IA') ||
      (targetFeat.head === 'N' && feat.head === 'SLOT') ||
      (targetFeat.head === 'SLOT' && feat.head === 'N')
    ) {
      score += 24;
    }
    if (feat.isQuestion === targetFeat.isQuestion) score += 22;
    if (feat.isNegative === targetFeat.isNegative) score += 18;
    if (feat.hasTe && targetFeat.hasTe) score += 20;
    if (feat.hasMasuStem && targetFeat.hasMasuStem) score += 20;
    if (feat.hasPlainForm && targetFeat.hasPlainForm) score += 16;
    if (feat.hasDesu === targetFeat.hasDesu) score += 8;
    if (other.bookId === pattern.bookId) score += 10;

    const lenDiff = Math.abs(feat.len - targetFeat.len);
    score += Math.max(0, 14 - Math.floor(lenDiff / 3));

    scoredCandidates.push({ formula: f, score });
  }

  scoredCandidates.sort((a, b) => b.score - a.score || a.formula.localeCompare(b.formula));
  return scoredCandidates
    .slice(0, Math.max(10, Math.min(14, scoredCandidates.length)))
    .map(x => x.formula);
}

function getFunctionDistractorPool(
  pattern: BunpouPattern,
  allPatterns: readonly BunpouPattern[]
): string[] {
  const rawFunc = pattern.functionText.trim();
  if (!rawFunc) return [];
  const correctFunc = sanitizeIndonesianClue(rawFunc);
  if (!correctFunc) return [];

  const targetProfile = getFunctionProfile(pattern, correctFunc);
  const seen = new Set<string>([correctFunc]);
  const scoredCandidates: { func: string; score: number }[] = [];

  for (const other of allPatterns) {
    if (other.id === pattern.id || !other.functionText.trim()) continue;
    const f = sanitizeIndonesianClue(other.functionText);
    if (!f || seen.has(f)) continue;
    seen.add(f);

    const prof = getFunctionProfile(other, f);
    let score = 0;
    if (prof.isParticle === targetProfile.isParticle) {
      score += targetProfile.isParticle ? 55 : 18;
    }
    if (prof.isQuestion === targetProfile.isQuestion) {
      score += targetProfile.isQuestion ? 45 : 14;
    }
    if (prof.isRequestOrInvite === targetProfile.isRequestOrInvite) {
      score += targetProfile.isRequestOrInvite ? 32 : 8;
    }
    if (prof.isNegativeOrBan === targetProfile.isNegativeOrBan) {
      score += targetProfile.isNegativeOrBan ? 30 : 8;
    }
    if (prof.head === targetProfile.head) score += 22;
    if (prof.bookId === targetProfile.bookId) score += 12;

    const lenDiff = Math.abs(prof.len - targetProfile.len);
    score += Math.max(0, 18 - Math.floor(lenDiff / 6));

    scoredCandidates.push({ func: f, score });
  }

  scoredCandidates.sort((a, b) => b.score - a.score || a.func.localeCompare(b.func));
  return scoredCandidates
    .slice(0, Math.max(10, Math.min(14, scoredCandidates.length)))
    .map(x => x.func);
}

// ============================================================================
// Stage 2: Question Builders (only distractor choice & option order use `seed`)
// ============================================================================

function buildClozeQuestion(
  pattern: BunpouPattern,
  variant: number,
  allPatterns: readonly BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const targets = findClozeTargets(pattern);
  const cloze = targets[variant];
  if (!cloze) return null;

  const distractors = pickClozeDistractors(
    cloze.answer,
    cloze.beforeText,
    cloze.afterText,
    allPatterns,
    seed + 17
  );
  if (distractors.length < 3) return null;

  const options = seededShuffle([cloze.answer, ...distractors], seed + 31);
  const correctIndex = options.indexOf(cloze.answer);

  const basePrompt = 'Lengkapi bagian rumpang pada kalimat berikut sesuai konteks maknanya.';
  const hintText = cloze.translation
    ? `Arti: "${cloze.translation}"`
    : `Fungsi: ${sanitizeIndonesianClue(pattern.functionText)}`;

  return {
    id: `q-cloze-${pattern.id}-v${variant}-${seed}`,
    type: 'cloze',
    variant,
    pattern,
    prompt: `${basePrompt} ${hintText}`,
    promptWithoutTranslation: basePrompt,
    japanesePrompt: cloze.blankedSentence,
    japaneseFull: cloze.fullSentence,
    options,
    correctIndex,
    explanation: `Jawaban yang tepat adalah "${cloze.answer}" (pola ${pattern.title}). Rumus: ${pattern.formulas[0]}. ${pattern.functionText}`,
  };
}

function buildApplyQuestion(
  pattern: BunpouPattern,
  variant: number,
  seed: number
): QuizQuestion | null {
  const targets = findApplyTargets(pattern);
  const target = targets[variant];
  if (!target) return null;

  const distractors = pickApplyDistractors(
    target.answer,
    target.beforeText,
    target.afterText,
    seed + 23
  );
  if (distractors.length < 3) return null;

  const options = seededShuffle([target.answer, ...distractors], seed + 37);
  const correctIndex = options.indexOf(target.answer);

  const basePrompt = 'Terapkan rumus bunpou di atas untuk melengkapi bagian rumpang pada kalimat berikut.';
  const promptWithTranslation = target.translation
    ? `${basePrompt} Arti: "${target.translation}"`
    : basePrompt;

  return {
    id: `q-apply-${pattern.id}-v${variant}-${seed}`,
    type: 'apply',
    variant,
    pattern,
    prompt: promptWithTranslation,
    promptWithoutTranslation: basePrompt,
    japanesePrompt: target.blankedSentence,
    japaneseFull: target.fullSentence,
    options,
    correctIndex,
    explanation: `Bentuk yang tepat adalah "${target.answer}" berdasarkan rumus ${formatCleanFormula(pattern.formulas[0] ?? pattern.title)}. Pola "${pattern.title}": ${pattern.functionText}`,
  };
}

function buildIdentifyQuestion(
  pattern: BunpouPattern,
  variant: number,
  allPatterns: readonly BunpouPattern[],
  seed: number
): QuizQuestion | null {
  if (variant < 0 || variant >= MAX_IDENTIFY_VARIANTS) return null;
  const example = pattern.examples[variant];
  if (!example || !example.japanese?.trim()) return null;

  const rawFormula = pattern.formulas[0]?.trim();
  if (!rawFormula) return null;
  const correctFormula = formatCleanFormula(rawFormula);
  if (!correctFormula) return null;

  const plainSentence = stripRubyInline(example.japanese);
  const topPool = getFormulaDistractorPool(pattern, allPatterns, plainSentence);
  const distractors = seededShuffle(topPool, seed + 47).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = seededShuffle([correctFormula, ...distractors], seed + 61);
  const correctIndex = options.indexOf(correctFormula);

  const basePrompt = 'Rumus bunpou mana yang dipakai pada kalimat ini?';
  const promptWithTranslation = example.translation?.trim()
    ? `${basePrompt} Arti: "${example.translation.trim()}"`
    : basePrompt;

  return {
    id: `q-identify-${pattern.id}-v${variant}-${seed}`,
    type: 'identify',
    variant,
    pattern,
    prompt: promptWithTranslation,
    promptWithoutTranslation: basePrompt,
    japanesePrompt: example.japanese,
    japaneseFull: example.japanese,
    options,
    correctIndex,
    explanation: `Kalimat ini memakai pola "${pattern.title}" dengan rumus ${pattern.formulas.join(' / ')}. ${pattern.functionText}`,
  };
}

function buildFormulaQuestion(
  pattern: BunpouPattern,
  allPatterns: readonly BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const rawFormula = pattern.formulas[0]?.trim();
  if (!rawFormula) return null;
  const correctFormula = formatCleanFormula(rawFormula);
  if (!correctFormula) return null;

  const topPool = getFormulaDistractorPool(pattern, allPatterns);
  const distractors = seededShuffle(topPool, seed + 43).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = seededShuffle([correctFormula, ...distractors], seed + 59);
  const correctIndex = options.indexOf(correctFormula);

  const clue = sanitizeIndonesianClue(pattern.functionText);
  const exampleTranslation = pattern.examples[0]?.translation?.trim();
  const basePrompt = `Manakah rumus penyambungan bunpou yang tepat untuk fungsi berikut? "${clue}"`;
  const promptWithContext = exampleTranslation
    ? `${basePrompt} (Contoh makna: "${exampleTranslation}")`
    : basePrompt;

  return {
    id: `q-formula-${pattern.id}-v0-${seed}`,
    type: 'formula',
    variant: 0,
    pattern,
    prompt: promptWithContext,
    promptWithoutTranslation: basePrompt,
    japanesePrompt: undefined,
    japaneseFull: pattern.examples[0]?.japanese,
    options,
    correctIndex,
    explanation: `Rumus yang benar untuk pola "${pattern.title}" adalah: ${pattern.formulas.join(' / ')}. ${pattern.functionText}`,
  };
}

function buildFunctionQuestion(
  pattern: BunpouPattern,
  allPatterns: readonly BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const rawFunc = pattern.functionText.trim();
  if (!rawFunc) return null;
  const correctFunc = sanitizeIndonesianClue(rawFunc);
  if (!correctFunc) return null;

  const topPool = getFunctionDistractorPool(pattern, allPatterns);
  const distractors = seededShuffle(topPool, seed + 71).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = seededShuffle([correctFunc, ...distractors], seed + 83);
  const correctIndex = options.indexOf(correctFunc);

  return {
    id: `q-function-${pattern.id}-v0-${seed}`,
    type: 'function',
    variant: 0,
    pattern,
    prompt: `Apa fungsi utama dari pola bunpou "${pattern.shortPattern}" berikut ini?`,
    japanesePrompt: pattern.examples[0]?.japanese,
    japaneseFull: pattern.examples[0]?.japanese,
    options,
    correctIndex,
    explanation: `Pola "${pattern.title}" (${pattern.formulas[0]}) berfungsi untuk: ${rawFunc}`,
  };
}

export function buildQuestionFromSpec(
  spec: QuestionSpec,
  patternById: ReadonlyMap<string, BunpouPattern>,
  allPatterns: readonly BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const pattern = patternById.get(spec.patternId);
  if (!pattern) return null;

  switch (spec.type) {
    case 'cloze':
      return buildClozeQuestion(pattern, spec.variant, allPatterns, seed);
    case 'apply':
      return buildApplyQuestion(pattern, spec.variant, seed);
    case 'identify':
      return buildIdentifyQuestion(pattern, spec.variant, allPatterns, seed);
    case 'formula':
      return buildFormulaQuestion(pattern, allPatterns, seed);
    case 'function':
      return buildFunctionQuestion(pattern, allPatterns, seed);
  }
}

// ============================================================================
// Stage 1: Pure Deterministic Spec Enumeration (cached by pattern pool)
// ============================================================================

const patternSpecsCache = new WeakMap<
  readonly BunpouPattern[],
  Map<string, Record<QuizQuestionType, QuestionSpec[]>>
>();

function computeValidSpecsForPattern(
  pattern: BunpouPattern,
  allPatterns: readonly BunpouPattern[]
): Record<QuizQuestionType, QuestionSpec[]> {
  let byPattern = patternSpecsCache.get(allPatterns);
  if (!byPattern) {
    byPattern = new Map();
    patternSpecsCache.set(allPatterns, byPattern);
  }
  const cached = byPattern.get(pattern.id);
  if (cached) return cached;

  // 1. Cloze specs: all valid targets across all examples that have >= 3 valid distractors
  const clozeSpecs: QuestionSpec[] = [];
  const clozeTargets = findClozeTargets(pattern);
  for (let v = 0; v < clozeTargets.length && v < MAX_VARIANTS_PER_TYPE; v++) {
    const t = clozeTargets[v];
    const tier = getClozeDistractorTier(t.answer, t.beforeText, t.afterText, allPatterns);
    if (tier.length >= 3) {
      clozeSpecs.push({ patternId: pattern.id, type: 'cloze', variant: v });
    }
  }

  // 2. Apply specs: all valid conjugation/formula-application targets (already verified >= 3 distractors)
  const applySpecs: QuestionSpec[] = [];
  const applyTargets = findApplyTargets(pattern);
  for (let v = 0; v < applyTargets.length && v < MAX_VARIANTS_PER_TYPE; v++) {
    applySpecs.push({ patternId: pattern.id, type: 'apply', variant: v });
  }

  // 3. Identify specs: up to 3 examples per pattern where >= 3 non-ambiguous distractor formulas exist
  const identifySpecs: QuestionSpec[] = [];
  const cleanFormula = formatCleanFormula(pattern.formulas[0]?.trim() ?? '');
  if (cleanFormula) {
    const maxEx = Math.min(MAX_IDENTIFY_VARIANTS, pattern.examples.length);
    for (let v = 0; v < maxEx; v++) {
      const ex = pattern.examples[v];
      if (!ex || !ex.japanese?.trim()) continue;
      const plainSentence = stripRubyInline(ex.japanese);
      const pool = getFormulaDistractorPool(pattern, allPatterns, plainSentence);
      if (pool.length >= 3) {
        identifySpecs.push({ patternId: pattern.id, type: 'identify', variant: v });
      }
    }
  }

  // 4. Formula spec
  const formulaSpecs: QuestionSpec[] = [];
  if (cleanFormula && getFormulaDistractorPool(pattern, allPatterns).length >= 3) {
    formulaSpecs.push({ patternId: pattern.id, type: 'formula', variant: 0 });
  }

  // 5. Function spec
  const functionSpecs: QuestionSpec[] = [];
  if (
    pattern.functionText.trim() &&
    sanitizeIndonesianClue(pattern.functionText.trim()) &&
    getFunctionDistractorPool(pattern, allPatterns).length >= 3
  ) {
    functionSpecs.push({ patternId: pattern.id, type: 'function', variant: 0 });
  }

  const record: Record<QuizQuestionType, QuestionSpec[]> = {
    cloze: clozeSpecs,
    apply: applySpecs,
    identify: identifySpecs,
    formula: formulaSpecs,
    function: functionSpecs,
  };
  byPattern.set(pattern.id, record);
  return record;
}

const MIXED_TYPE_ORDER: readonly QuizQuestionType[] = [
  'cloze',
  'apply',
  'identify',
  'formula',
  'function',
] as const;

/**
 * Pure, deterministic enumerator of all valid quiz question specs for `patterns` and `focus`.
 * Specs that fail to produce 3 valid distractors are excluded here so `countQuizBankSize`
 * is always 100% identical to `generateQuizQuestions(count: 'all').length`.
 */
export function enumerateQuestionSpecs(
  patterns: readonly BunpouPattern[],
  focus: QuizFocus,
  allPatternsPool: readonly BunpouPattern[] = patterns
): QuestionSpec[] {
  const types: readonly QuizQuestionType[] = focus === 'mixed' ? MIXED_TYPE_ORDER : [focus];
  const specs: QuestionSpec[] = [];

  for (const pattern of patterns) {
    const validByType = computeValidSpecsForPattern(pattern, allPatternsPool);
    for (const type of types) {
      for (const spec of validByType[type]) {
        specs.push(spec);
      }
    }
  }

  return specs;
}

export interface QuizConfig {
  bookId: BookId | 'all';
  fromChapter?: number;
  toChapter?: number;
  chapters?: readonly number[];
  focus: QuizFocus;
  count?: number | 'all';
  seed?: number;
}

export function filterPatternsForQuiz(
  allPatterns: readonly BunpouPattern[],
  config: Pick<QuizConfig, 'bookId' | 'fromChapter' | 'toChapter' | 'chapters'>
): BunpouPattern[] {
  const chapterSet = config.chapters ? new Set(config.chapters) : null;
  const minCh = Math.min(config.fromChapter ?? 1, config.toChapter ?? 18);
  const maxCh = Math.max(config.fromChapter ?? 1, config.toChapter ?? 18);

  return allPatterns.filter(p => {
    if (config.bookId !== 'all' && p.bookId !== config.bookId) {
      return false;
    }
    if (chapterSet) {
      return chapterSet.has(p.chapterNumber);
    }
    return p.chapterNumber >= minCh && p.chapterNumber <= maxCh;
  });
}

export function countQuizBankSize(
  allPatterns: readonly BunpouPattern[],
  config: Pick<QuizConfig, 'bookId' | 'fromChapter' | 'toChapter' | 'chapters' | 'focus'>
): number {
  const filtered = filterPatternsForQuiz(allPatterns, config);
  if (filtered.length === 0) return 0;
  return enumerateQuestionSpecs(filtered, config.focus, allPatterns).length;
}

/**
 * Generates quiz questions using round-robin selection across patterns:
 * - Round 1: one question per selected pattern (spreading evenly across all chosen chapters/patterns,
 *   while cycling question types in `mixed` focus).
 * - Subsequent rounds: additional variants/types per pattern without duplicating `(patternId, type, variant)`.
 */
export function generateQuizQuestions(
  allPatterns: readonly BunpouPattern[],
  config: QuizConfig
): QuizQuestion[] {
  const baseSeed = config.seed ?? Date.now();
  const filtered = filterPatternsForQuiz(allPatterns, config);
  if (filtered.length === 0) return [];

  const allSpecs = enumerateQuestionSpecs(filtered, config.focus, allPatterns);
  const maxPossible = allSpecs.length;
  const targetCount =
    config.count === 'all' ? maxPossible : Math.min(config.count ?? 10, maxPossible);
  if (targetCount <= 0) return [];

  const patternById = new Map<string, BunpouPattern>();
  for (const p of filtered) patternById.set(p.id, p);

  // Group specs by patternId
  const specsByPattern = new Map<string, QuestionSpec[]>();
  for (const spec of allSpecs) {
    let list = specsByPattern.get(spec.patternId);
    if (!list) {
      list = [];
      specsByPattern.set(spec.patternId, list);
    }
    list.push(spec);
  }

  // Shuffle pattern order deterministically so 10-20 question sessions cover chapters evenly
  const patternIds = seededShuffle([...specsByPattern.keys()], baseSeed);

  // Interleave each pattern's specs by type (round-robin across types inside each pattern)
  // with a per-pattern starting type offset so round 1 in `mixed` mode has balanced types
  const queues = new Map<string, QuestionSpec[]>();
  for (let pIdx = 0; pIdx < patternIds.length; pIdx++) {
    const pid = patternIds[pIdx];
    const pSpecs = specsByPattern.get(pid) ?? [];

    if (config.focus !== 'mixed') {
      // For single-focus quizzes, keep variants shuffled deterministically
      queues.set(pid, seededShuffle(pSpecs, baseSeed + pIdx * 31));
      continue;
    }

    const byType = new Map<QuizQuestionType, QuestionSpec[]>();
    for (const s of pSpecs) {
      let arr = byType.get(s.type);
      if (!arr) {
        arr = [];
        byType.set(s.type, arr);
      }
      arr.push(s);
    }
    for (const [t, arr] of byType.entries()) {
      byType.set(t, seededShuffle(arr, baseSeed + pIdx * 37 + t.length * 13));
    }

    const rotatedTypes: QuizQuestionType[] = [];
    for (let i = 0; i < MIXED_TYPE_ORDER.length; i++) {
      rotatedTypes.push(MIXED_TYPE_ORDER[(pIdx + i) % MIXED_TYPE_ORDER.length]);
    }

    const interleaved: QuestionSpec[] = [];
    let progress = true;
    while (progress) {
      progress = false;
      for (const t of rotatedTypes) {
        const arr = byType.get(t);
        if (arr && arr.length > 0) {
          interleaved.push(arr.shift()!);
          progress = true;
        }
      }
    }
    queues.set(pid, interleaved);
  }

  // Round-robin pick across patterns: round 1 takes 1 per pattern, round 2 takes 2nd per pattern, etc.
  const selectedSpecs: QuestionSpec[] = [];
  let round = 0;
  while (selectedSpecs.length < targetCount) {
    let pickedInRound = 0;
    for (const pid of patternIds) {
      if (selectedSpecs.length >= targetCount) break;
      const q = queues.get(pid);
      if (q && round < q.length) {
        selectedSpecs.push(q[round]);
        pickedInRound++;
      }
    }
    if (pickedInRound === 0) break;
    round++;
  }

  const questions: QuizQuestion[] = [];
  for (let i = 0; i < selectedSpecs.length; i++) {
    const spec = selectedSpecs[i];
    const qSeed = baseSeed + (i + 1) * 97;
    const built = buildQuestionFromSpec(spec, patternById, allPatterns, qSeed);
    if (built && built.options.length === 4 && built.correctIndex >= 0) {
      questions.push(built);
    }
  }

  return questions.slice(0, targetCount);
}
