import type { BookId, BunpouPattern, QuizFocus, QuizQuestion, QuizQuestionType } from '../types/bunpou';

export const ABC_LABELS = ['A', 'B', 'C', 'D'] as const;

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

function seededShuffle<T>(items: T[], seed?: number): T[] {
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

interface RubySpan {
  plainStart: number;
  plainEnd: number;
  rawStart: number;
  rawEnd: number;
}

const JP_CHAR_RE = /[ぁ-んァ-ヶ一-龠]/;
const ALLOWED_CONJUGATION_GLOSS_RE =
  /^(?:akar\s+ます|coret\s+い|tanpa\s+な|tanpa\s+だ|普通形|辞書形|可能形|受身形|ない形|て形|た形|丁寧体|普通体|他動詞|自動詞|は|に|と|が|を|の|で|も|など)$/i;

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
    // Keep pure conjugation instructions such as `akar ます`, `coret い`, `tanpa な`, `tanpa だ`
    if (ALLOWED_CONJUGATION_GLOSS_RE.test(trimmedInner)) {
      return `（${trimmedInner}）`;
    }
    // If mixed `Indonesian・普通形` or `普通形；N/ナA tanpa だ`, keep only Japanese structural parts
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

  // Prefer sentences that are already pure Indonesian when they give a complete clue (>= 28 chars)
  const cleanSentences = sentences.filter(s => !JP_CHAR_RE.test(s));
  let base = cleanSentences.join(' ').trim();
  if (base.length < 28) {
    base = text.trim();
  }

  // Strip pronunciation hints BEFORE gloss replacement so `を (dibaca "o")` never becomes `"dibaca "o""`
  base = base
    .replace(/\s*[（(]\s*dibaca\s+["“][^"”]+["”]\s*[）)]/gi, '')
    .replace(/\s*[（(]\s*dibaca\s+[^()（）]+[）)]/gi, '');

  if (JP_CHAR_RE.test(base)) {
    base = base
      // Replace `<JP_TOKEN> (<Indonesian gloss>)` with `"<Indonesian gloss>"` (only if parens have no JP)
      .replace(
        /(?:(?:[A-Za-z0-9]+[-・])|(?:[〜～「『【]))*[ぁ-んァ-ヶ一-龠ー]+(?:[A-Za-z0-9ぁ-んァ-ヶ一-龠ー\-・〜～／/→=？！?!」』】])*\s*\(([^()ぁ-んァ-ヶ一-龠]*[a-z]{2,}[^()ぁ-んァ-ヶ一-龠]*)\)/g,
        '"$1"'
      )
      // Remove parenthetical chunks containing Japanese characters (e.g. (です／ます), (辞書形))
      .replace(/[（(][^()（）]*[ぁ-んァ-ヶ一-龠][^()（）]*[）)]/g, '')
      // Replace labeled grammar references like 'Partikel は' -> 'Partikel ini'
      .replace(
        /\b(Partikel|partikel|Kata kerja|kata kerja|Kata keterangan|kata keterangan|Kata bantu|kata bantu|Kata sifat|kata sifat|Pola|pola|Bentuk|bentuk|Akhiran|akhiran|Ungkapan|ungkapan)\s+[A-Za-z0-9\-・〜～／/]*[ぁ-んァ-ヶ一-龠ー][A-Za-z0-9ぁ-んァ-ヶ一-龠ー\-・〜～／/→=？！?!「」『』【】]*/g,
        '$1 ini'
      )
      // Replace any remaining Japanese token sequences
      .replace(
        /(?:(?:[A-Za-z0-9]+[-・])|(?:[〜～「『【]))*[ぁ-んァ-ヶ一-龠ー]+(?:[A-Za-z0-9ぁ-んァ-ヶ一-龠ー\-・〜～／/→=？！?!」』】])*/g,
        'pola ini'
      )
      // Collapse consecutive placeholders and orphaned pronunciation hints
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

/**
 * Finds all non-overlapping occurrences of `target` in a sentence containing `{漢字|かな}` ruby markup
 * without slicing halfway through a single ruby token, and blanks either the unique match or all
 * occurrences so the answer never appears unblanked elsewhere in the same prompt.
 *
 * For fragile 1-character clause particles (like `し`), enforces boundary checks so it never blanks
 * a kana syllable inside an unrelated word (e.g. `たの(し)かった`).
 */
function blankSentencePreservingRuby(
  rubySentence: string,
  target: string,
  blankAllOccurrences: boolean
): { blankedSentence: string; matchCount: number; beforeText: string; afterText: string } | null {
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

  if (plain.length <= target.length + 3) return null;

  const rawRanges: { start: number; end: number; plainStart: number; plainEnd: number }[] = [];
  let searchFrom = 0;
  while (searchFrom <= plain.length - target.length) {
    const idx = plain.indexOf(target, searchFrom);
    if (idx === -1) break;

    const matchEnd = idx + target.length;
    const startSpan = spans.find(s => s.plainStart === idx);
    const endSpan = spans.find(s => s.plainEnd === matchEnd);

    // Prevent blanking 1-char clause/sentence particles inside unrelated words (e.g., 楽しかった for し)
    let boundaryValid = true;
    if (target === 'し') {
      const nextChar = plain[matchEnd] ?? '';
      boundaryValid = nextChar === '、' || nextChar === '。' || nextChar === '' || nextChar === 'ね';
    } else if (target === 'よ' || target === 'ね' || target === 'か') {
      const nextChar = plain[matchEnd] ?? '';
      boundaryValid = nextChar === '。' || nextChar === '？' || nextChar === '?' || nextChar === '！' || nextChar === '' || nextChar === '、' || nextChar === 'ね';
    } else if (target === 'ば') {
      const nextChar = plain[matchEnd] ?? '';
      boundaryValid = nextChar === '、' || nextChar === 'い' || nextChar === 'よ';
    }

    if (startSpan && endSpan && boundaryValid) {
      rawRanges.push({ start: startSpan.rawStart, end: endSpan.rawEnd, plainStart: idx, plainEnd: matchEnd });
      searchFrom = matchEnd;
    } else {
      searchFrom = idx + 1;
    }
  }

  if (rawRanges.length === 0) return null;

  // Verify that no unblanked occurrence of `target` remains elsewhere when blanking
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

  return { blankedSentence, matchCount: rawRanges.length, beforeText, afterText };
}

/**
 * Generates conjugated polite/past/plain surface forms of a multi-char grammar auxiliary
 * so formulas like `あげます` still match real past/polite examples like `あげました`.
 */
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

/**
 * Checks whether the pattern's primary title/shortPattern is specifically teaching a core particle
 * (e.g. `NをV-ます`, `Sか？`, `【場所】へ行きます`, `N1のN2`, `N1はN2です`).
 */
function extractCoreParticleFocus(pattern: BunpouPattern): string | null {
  const sp = pattern.shortPattern.trim();
  const f0 = formatCleanFormula(pattern.formulas[0] ?? '');

  // Explicit single-particle patterns like `Sか？`, `Sよ`, `Sね`
  const sentenceEndParticle = sp.match(/^S(?:（[^）]*）)?([かねよ])[？?！!]?$/);
  if (sentenceEndParticle) return sentenceEndParticle[1];

  // Explicit `N + <particle> + ...` or `【...】 + <particle> + ...` where shortPattern highlights that particle
  const explicitMatch = f0.match(/^(?:N[12]?|【[^】]+】)\s*\+\s*([はがをにでへともや])\s*\+\s*(?:V-ます|N[12]?|行きます|来ます|帰ります|あります|います|どうですか)/);
  if (explicitMatch && sp.includes(explicitMatch[1])) {
    // Only treat as pure particle focus when shortPattern doesn't introduce a longer grammar tail like `〜ませんか` / `〜たいです`
    if (!/(?:たい|ません|ましょう|ください|すぎ|やすい|にくい|ながら|つもり|はず|そう|みたい|かもしれ)/.test(sp)) {
      return explicitMatch[1];
    }
  }
  return null;
}

export function findClozeTarget(pattern: BunpouPattern): {
  blankedSentence: string;
  answer: string;
  fullSentence: string;
  translation: string;
  beforeText: string;
  afterText: string;
} | null {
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

    // First: detect joined multi-part grammar phrases across `+` (e.g. `も + いいですか？` -> `もいいですか`,
    // `ら + いいですか？` -> `らいいですか`, `ば + いいですか？` -> `ばいいですか`, `て + あります` -> `てあります`)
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

    // Split into individual grammar tokens — stripping punctuation (`？?！!。、…・,.`) so `んですが…` and `いいですか？` are preserved!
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
        // Expand polite/past surface variants for multi-char auxiliaries (e.g. あげます -> あげました)
        for (const variant of expandConjugatedForms(part)) {
          primaryCandidates.push(variant);
        }
      }
    }
  }

  // Also pull multi-char grammar tail directly from `shortPattern` (e.g. `～んですが…` -> `んですが`, `～んですか？` -> `んですか`)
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
      // Deprioritize generic copula/verb endings (`です`, `ます`, `行きます`) behind real grammar patterns
      const genericPenaltyA = GENERIC_AUX_ENDINGS.has(a) ? -8 : 0;
      const genericPenaltyB = GENERIC_AUX_ENDINGS.has(b) ? -8 : 0;
      const scoreA = (a.length >= 2 && a.length <= 8 ? a.length + 12 : a.length) + genericPenaltyA;
      const scoreB = (b.length >= 2 && b.length <= 8 ? b.length + 12 : b.length) + genericPenaltyB;
      return scoreB - scoreA;
    });

  // Build priority-ordered candidate list:
  // If pattern is explicitly a core particle pattern (e.g. NをV-ます, Sか？, 【場所】へ行きます), try that particle FIRST!
  const nonGenericPrimary = primaryCandidates.filter(c => !GENERIC_AUX_ENDINGS.has(c));
  const genericPrimary = primaryCandidates.filter(c => GENERIC_AUX_ENDINGS.has(c));

  const orderedCandidates: string[] = [];
  if (coreParticle) orderedCandidates.push(coreParticle);
  orderedCandidates.push(...sortBySpecificity(nonGenericPrimary));
  orderedCandidates.push(...sortBySpecificity(particleCandidates));
  orderedCandidates.push(...sortBySpecificity(genericPrimary));
  orderedCandidates.push(...Array.from(new Set(weakSingleCharCandidates)));

  const dedupedCandidates = Array.from(new Set(orderedCandidates));

  // Pass 1: Prefer an example where the grammar target occurs strictly ONCE (cleanest, zero repetition)
  for (const cand of dedupedCandidates) {
    for (const example of pattern.examples) {
      if (!example || !example.japanese) continue;
      const blanked = blankSentencePreservingRuby(example.japanese, cand, false);
      if (blanked && blanked.matchCount === 1) {
        return {
          blankedSentence: blanked.blankedSentence,
          answer: cand,
          fullSentence: example.japanese,
          translation: example.translation,
          beforeText: blanked.beforeText,
          afterText: blanked.afterText,
        };
      }
    }
  }

  // Pass 2: Fallback for patterns whose examples naturally repeat the target (e.g. とか…とか, し…し);
  // blank ALL occurrences so the answer is never spoiled elsewhere in the sentence.
  for (const cand of dedupedCandidates) {
    for (const example of pattern.examples) {
      if (!example || !example.japanese) continue;
      const blanked = blankSentencePreservingRuby(example.japanese, cand, true);
      if (blanked) {
        return {
          blankedSentence: blanked.blankedSentence,
          answer: cand,
          fullSentence: example.japanese,
          translation: example.translation,
          beforeText: blanked.beforeText,
          afterText: blanked.afterText,
        };
      }
    }
  }

  return null;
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
  const isBeforeSentenceEnd =
    afterTrim === '' || /^[。？?！!…ねよ]/.test(afterTrim);

  if (INDEF_PRONOUNS.has(token)) {
    return 'INDEF_PRONOUN';
  }
  if (ADVERB_TOKENS.has(token)) {
    return 'ADVERB';
  }
  if (FINAL_PARTICLE_TOKENS.has(token) && isBeforeSentenceEnd) {
    return 'FINAL_PARTICLE';
  }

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
  if (/(?:ます|ません|ました|ませんでした|ましょう|ください|ますね|ませんね|ましたね|ますよ|ませんよ)$/.test(token)) {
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
    /(?:ている|てある|てみる|ておく|てしまう|なくちゃならない|なければならない|かもしれない)$/.test(token) ||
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
  // Avoid `食べて` + `てみます` or `読んで` + `で...`
  if ((beforeChar === 'て' || beforeChar === 'で') && (candidate.startsWith('て') || candidate.startsWith('で'))) {
    return true;
  }
  // Avoid doubling the text immediately after the blank (`...です` + `です`, `...ます` + `ます`, `...か` + `か`)
  const afterTrim = afterText.trim();
  for (const suffix of ['です', 'ます', 'ません', 'ました', 'か', 'ね', 'よ', 'の', 'に', 'て', 'で', 'が', 'は', 'を']) {
    if (afterTrim.startsWith(suffix) && candidate.endsWith(suffix)) {
      return true;
    }
  }
  return false;
}

function pickClozeDistractors(
  correct: string,
  beforeText: string,
  afterText: string,
  allPatterns: BunpouPattern[],
  seed: number
): string[] {
  const targetSlot = classifyClozeSlot(correct, afterText);
  const scoredPool = new Map<string, number>();

  const consider = (cand: string, baseBonus: number) => {
    if (!cand || cand === correct) return;
    if (FORMULA_METALANGUAGE.has(cand)) return;
    if (!/^[ぁ-んァ-ヶ一-龠ー]+$/.test(cand)) return;
    if (hasAdjacentCollision(cand, beforeText, afterText)) return;
    // Prevent candidate that is a direct substring/superset trap that creates obvious redundancy with adjacent text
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
      // Strongly penalize cross-slot mismatches (e.g. putting `帰ります` next to `くなくて`, or `そこ` next to `してください`)
      score -= 40;
    }

    // Length proximity bonus so the right answer never sticks out by length
    const lenDiff = Math.abs(cand.length - correct.length);
    score += Math.max(0, 16 - lenDiff * 4);

    // Match question ending (`か`) strictly when correct ends in `か`
    const correctEndsKa = correct.endsWith('か');
    const candEndsKa = cand.endsWith('か');
    if (correctEndsKa !== candEndsKa && (targetSlot === 'POLITE_QUESTION' || targetSlot === 'FINAL_PARTICLE')) {
      score -= 25;
    }

    // Match past tense (`ました`/`でした`) when correct is polite past
    if ((correct.endsWith('ました') || correct.endsWith('でした')) && (cand.endsWith('ました') || cand.endsWith('でした'))) {
      score += 14;
    }

    // Match `て`-auxiliary family (e.g. `ている` with `てある`, `てみる`, `ておく`, `てしまう`)
    if (correct.startsWith('て') && correct.length >= 3 && cand.startsWith('て') && cand.length >= 3) {
      score += 24;
    }

    const existing = scoredPool.get(cand);
    if (existing === undefined || score > existing) {
      scoredPool.set(cand, score);
    }
  };

  // 1. Curated high-quality slot-matched distractors first
  for (const item of SLOT_CURATED_DISTRACTORS[targetSlot]) {
    consider(item, 25);
  }
  // Also include polite sibling pool for variety
  if (targetSlot === 'POLITE_MASU') {
    for (const item of SLOT_CURATED_DISTRACTORS.POLITE_DESU) consider(item, 10);
  } else if (targetSlot === 'POLITE_DESU') {
    for (const item of SLOT_CURATED_DISTRACTORS.POLITE_MASU) consider(item, 10);
  }

  // 2. Dataset-mined authentic Irodori grammar tokens (filtered cleanly against metalanguage)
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
        consider(part, 12);
      }
    }
  }

  const ranked = [...scoredPool.entries()]
    .sort((a, b) => b[1] - a[1])
    .filter(([, score]) => score > 0);

  // Pick from top plausible tier (top 10) with deterministic shuffle so quizzes stay varied AND challenging
  const topTier = ranked.slice(0, Math.max(8, Math.min(12, ranked.length))).map(([cand]) => cand);
  const picked = seededShuffle(topTier, seed).slice(0, 3);

  if (picked.length < 3) {
    const fallback = [...scoredPool.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([cand]) => cand)
      .filter(c => !picked.includes(c));
    picked.push(...fallback.slice(0, 3 - picked.length));
  }

  return picked.slice(0, 3);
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

function buildClozeQuestion(
  pattern: BunpouPattern,
  allPatterns: BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const cloze = findClozeTarget(pattern);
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
    id: `q-cloze-${pattern.id}-${seed}`,
    type: 'cloze',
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

function buildFormulaQuestion(
  pattern: BunpouPattern,
  allPatterns: BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const rawFormula = pattern.formulas[0]?.trim();
  if (!rawFormula) return null;
  const correctFormula = formatCleanFormula(rawFormula);
  if (!correctFormula) return null;

  const targetFeat = getFormulaFeatures(correctFormula);
  const seen = new Set<string>([correctFormula]);
  const scoredCandidates: { formula: string; score: number }[] = [];

  for (const other of allPatterns) {
    if (other.id === pattern.id || !other.formulas[0]) continue;
    const f = formatCleanFormula(other.formulas[0]);
    if (!f || seen.has(f)) continue;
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

  scoredCandidates.sort((a, b) => b.score - a.score);
  const topPool = scoredCandidates.slice(0, Math.max(10, Math.min(14, scoredCandidates.length))).map(x => x.formula);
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
    id: `q-formula-${pattern.id}-${seed}`,
    type: 'formula',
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
  allPatterns: BunpouPattern[],
  seed: number
): QuizQuestion | null {
  const rawFunc = pattern.functionText.trim();
  if (!rawFunc) return null;
  const correctFunc = sanitizeIndonesianClue(rawFunc);
  if (!correctFunc) return null;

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

  scoredCandidates.sort((a, b) => b.score - a.score);
  const topPool = scoredCandidates.slice(0, Math.max(10, Math.min(14, scoredCandidates.length))).map(x => x.func);
  const distractors = seededShuffle(topPool, seed + 71).slice(0, 3);
  if (distractors.length < 3) return null;

  const options = seededShuffle([correctFunc, ...distractors], seed + 83);
  const correctIndex = options.indexOf(correctFunc);

  return {
    id: `q-function-${pattern.id}-${seed}`,
    type: 'function',
    pattern,
    prompt: `Apa fungsi utama dari pola bunpou "${pattern.shortPattern}" berikut ini?`,
    japanesePrompt: pattern.examples[0]?.japanese,
    japaneseFull: pattern.examples[0]?.japanese,
    options,
    correctIndex,
    explanation: `Pola "${pattern.title}" (${pattern.formulas[0]}) berfungsi untuk: ${rawFunc}`,
  };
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
  allPatterns: BunpouPattern[],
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
  allPatterns: BunpouPattern[],
  config: Pick<QuizConfig, 'bookId' | 'fromChapter' | 'toChapter' | 'chapters' | 'focus'>
): number {
  const filtered = filterPatternsForQuiz(allPatterns, config);
  if (filtered.length === 0) return 0;

  if (config.focus === 'mixed') {
    let count = 0;
    for (const p of filtered) {
      if (findClozeTarget(p)) count++;
      if (p.formulas[0]?.trim()) count++;
      if (p.functionText.trim()) count++;
    }
    return count;
  }

  if (config.focus === 'cloze') {
    return filtered.filter(p => Boolean(findClozeTarget(p))).length;
  }
  if (config.focus === 'formula') {
    return filtered.filter(p => Boolean(p.formulas[0]?.trim())).length;
  }
  return filtered.filter(p => Boolean(p.functionText.trim())).length;
}

export function generateQuizQuestions(
  allPatterns: BunpouPattern[],
  config: QuizConfig
): QuizQuestion[] {
  const baseSeed = config.seed ?? Date.now();
  const filtered = filterPatternsForQuiz(allPatterns, config);
  if (filtered.length === 0) return [];

  const maxPossible = countQuizBankSize(allPatterns, config);
  const targetCount =
    config.count === 'all' ? maxPossible : Math.min(config.count ?? 10, maxPossible);
  if (targetCount <= 0) return [];

  const shuffledPool = seededShuffle(filtered, baseSeed);
  const questions: QuizQuestion[] = [];
  const typesCycle: QuizQuestionType[] =
    config.focus === 'mixed' ? ['cloze', 'formula', 'function'] : [config.focus];

  let attempt = 0;
  while (questions.length < targetCount && attempt < shuffledPool.length * 4) {
    const pattern = shuffledPool[attempt % shuffledPool.length];
    const desiredType =
      typesCycle[(questions.length + Math.floor(attempt / shuffledPool.length)) % typesCycle.length];
    const qSeed = baseSeed + attempt * 97;

    const alreadyExists = questions.some(
      q => q.pattern.id === pattern.id && q.type === desiredType
    );

    if (!alreadyExists) {
      let q: QuizQuestion | null = null;
      if (desiredType === 'cloze') {
        q =
          buildClozeQuestion(pattern, allPatterns, qSeed) ??
          (config.focus === 'mixed' ? buildFormulaQuestion(pattern, allPatterns, qSeed) : null);
      } else if (desiredType === 'formula') {
        q = buildFormulaQuestion(pattern, allPatterns, qSeed);
      } else {
        q = buildFunctionQuestion(pattern, allPatterns, qSeed);
      }

      if (q && q.options.length === 4 && q.correctIndex >= 0) {
        const dupAfterFallback = questions.some(
          existing => existing.pattern.id === q!.pattern.id && existing.type === q!.type
        );
        const patternUsed = questions.some(existing => existing.pattern.id === q!.pattern.id);
        if (!dupAfterFallback && (!patternUsed || shuffledPool.length < targetCount)) {
          questions.push(q);
        }
      }
    }

    attempt++;
  }

  return questions.slice(0, targetCount);
}
