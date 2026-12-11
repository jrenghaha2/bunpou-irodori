import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(RULES_PATH, 'utf8');

const INTRO_ITEM_RE = /^introductory-bab-([1-9]|1[0-8])-p[1-9][0-9]?$/;
const ELEM1_ITEM_RE = /^elementary1-bab-([1-9]|1[0-8])-p[1-9][0-9]?$/;
const ELEM2_ITEM_RE = /^elementary2-bab-([1-9]|1[0-8])-p[1-9][0-9]?$/;

function buildQuizTokenRegex(bookId: string): RegExp {
  return new RegExp(
    `^[a-zA-Z0-9_\\-]+\\|[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]{1,3})?Z\\|(mixed|cloze|formula|function|identify|apply)\\|[0-9]{1,3}\\|[1-9][0-9]{0,2}\\|(100|[0-9]{1,2})\\|(all|([1-9]|1[0-8])(\\.([1-9]|1[0-8]))*)\\|(|[1-9][0-9]{0,2}:[0-4](\\.[0-9])?:${bookId}-bab-([1-9]|1[0-8])-p[1-9][0-9]?:[01](:[A-Za-z0-9_\\-]{1,260})?(;[1-9][0-9]{0,2}:[0-4](\\.[0-9])?:${bookId}-bab-([1-9]|1[0-8])-p[1-9][0-9]?:[01](:[A-Za-z0-9_\\-]{1,260})?)*)$`
  );
}

interface MockAuth {
  uid: string;
  email?: string;
  emailVerified: boolean;
}

interface MockUserDoc {
  uid: string;
  displayName?: string;
  avatarUrl?: string;
  email?: string;
  role?: 'user' | 'admin' | 'superadmin';
  createdAt: string;
  updatedAt: string;
}

function isBootstrapSuperAdmin(auth: MockAuth | null): boolean {
  return Boolean(
    auth &&
      auth.emailVerified &&
      typeof auth.email === 'string' &&
      auth.email.toLowerCase() === 'jrenghaha2@gmail.com'
  );
}

function resolveDbRole(auth: MockAuth | null, dbUsers: Record<string, MockUserDoc>): string {
  if (!auth || !auth.emailVerified) return 'user';
  if (isBootstrapSuperAdmin(auth)) return 'superadmin';
  return dbUsers[auth.uid]?.role ?? 'user';
}

function isSuperAdmin(auth: MockAuth | null, dbUsers: Record<string, MockUserDoc>): boolean {
  return resolveDbRole(auth, dbUsers) === 'superadmin';
}

function isAdminOrSuperAdmin(auth: MockAuth | null, dbUsers: Record<string, MockUserDoc>): boolean {
  const role = resolveDbRole(auth, dbUsers);
  return role === 'superadmin' || role === 'admin';
}

function canUpdateUserRole(
  auth: MockAuth | null,
  targetUid: string,
  existingDoc: MockUserDoc,
  incomingDoc: Record<string, unknown>,
  dbUsers: Record<string, MockUserDoc>,
  nowMarker = 'SERVER_TIME'
): boolean {
  if (!auth || !auth.emailVerified) return false;
  if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid)) return false;
  const allowedKeys = ['uid', 'displayName', 'avatarUrl', 'email', 'role', 'createdAt', 'updatedAt'];
  const keys = Object.keys(incomingDoc);
  if (!['uid', 'createdAt', 'updatedAt'].every(k => keys.includes(k))) return false;
  if (!keys.every(k => allowedKeys.includes(k))) return false;
  if (incomingDoc.uid !== existingDoc.uid || incomingDoc.uid !== targetUid) return false;
  if (incomingDoc.createdAt !== existingDoc.createdAt) return false;
  if (incomingDoc.updatedAt !== nowMarker) return false;

  const affected = new Set<string>();
  for (const k of new Set([...Object.keys(existingDoc), ...keys])) {
    if ((existingDoc as unknown as Record<string, unknown>)[k] !== incomingDoc[k]) {
      affected.add(k);
    }
  }

  // Action 1: Owner profile update (never touches role)
  if (auth.uid === targetUid) {
    const ownerAllowed = new Set(['displayName', 'avatarUrl', 'email', 'updatedAt']);
    if ([...affected].every(k => ownerAllowed.has(k))) return true;
    // Action 2: Bootstrap superadmin self-heal
    const healAllowed = new Set(['displayName', 'avatarUrl', 'email', 'role', 'updatedAt']);
    if (
      isBootstrapSuperAdmin(auth) &&
      incomingDoc.role === 'superadmin' &&
      [...affected].every(k => healAllowed.has(k))
    ) {
      return true;
    }
    return false;
  }

  // Action 3: Superadmin grant/revoke admin or superadmin on another non-bootstrap user
  const roleOnly = new Set(['role', 'updatedAt']);
  return (
    isSuperAdmin(auth, dbUsers) &&
    targetUid !== auth.uid &&
    existingDoc.email !== 'jrenghaha2@gmail.com' &&
    (incomingDoc.role === 'user' || incomingDoc.role === 'admin' || incomingDoc.role === 'superadmin') &&
    [...affected].every(k => roleOnly.has(k))
  );
}

function validateList(arr: unknown, bookId: string): boolean {
  if (!Array.isArray(arr) || arr.length > 150) return false;
  if (new Set(arr).size !== arr.length) return false;
  if (arr.length === 0) return true;
  if (!arr.every(v => typeof v === 'string')) return false;
  const re =
    bookId === 'introductory'
      ? INTRO_ITEM_RE
      : bookId === 'elementary1'
        ? ELEM1_ITEM_RE
        : bookId === 'elementary2'
          ? ELEM2_ITEM_RE
          : null;
  if (!re) return false;
  const joinedComma = arr.join(',');
  const joinedPipe = arr.join('|');
  if (joinedComma.length > 4000) return false;
  const singleSrc = re.source.slice(1, -1);
  const commaRe = new RegExp(`^${singleSrc}(,${singleSrc})*$`);
  const pipeRe = new RegExp(`^${singleSrc}(\\|${singleSrc})*$`);
  return re.test(arr[0]) && commaRe.test(joinedComma) && pipeRe.test(joinedPipe);
}

function validateSessions(arr: unknown, bookId: string): boolean {
  if (!['introductory', 'elementary1', 'elementary2'].includes(bookId)) return false;
  if (!Array.isArray(arr) || arr.length > 15) return false;
  if (new Set(arr).size !== arr.length) return false;
  const tokenRe = buildQuizTokenRegex(bookId);
  return arr.every(
    item =>
      typeof item === 'string' &&
      item.length >= 24 &&
      item.length <= 16000 &&
      tokenRe.test(item)
  );
}

function canWriteProgress(
  auth: MockAuth | null,
  userId: string,
  bookId: string,
  parentExists: boolean,
  data: Record<string, unknown>,
  nowMarker = 'SERVER_TIME'
): boolean {
  if (!auth || !auth.emailVerified) return false;
  if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(userId)) return false;
  if (auth.uid !== userId) return false;
  if (!['introductory', 'elementary1', 'elementary2'].includes(bookId)) return false;
  const keys = Object.keys(data);
  const required = ['uid', 'bookId', 'mastered', 'hard', 'createdAt', 'updatedAt'];
  if (!required.every(k => keys.includes(k))) return false;
  if (!keys.every(k => required.includes(k))) return false;
  if (data.uid !== auth.uid || data.bookId !== bookId) return false;
  if (data.createdAt !== nowMarker || data.updatedAt !== nowMarker) return false;
  if (!validateList(data.mastered, bookId) || !validateList(data.hard, bookId)) return false;
  const mSet = new Set(data.mastered as string[]);
  for (const h of data.hard as string[]) {
    if (mSet.has(h)) return false;
  }
  return parentExists;
}

test('firestore.rules structural security invariants (Eight Pillars + 3-Tier RBAC)', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.auth\.token\.email\.lower\(\) == 'jrenghaha2@gmail\.com'/);
  assert.match(rulesText, /function isSuperAdmin\(\)/);
  assert.match(rulesText, /function isAdminOrSuperAdmin\(\)/);
  assert.match(rulesText, /request\.query\.limit <= 100/);
  assert.match(rulesText, /allow delete: if false;/);
  assert.match(rulesText, /allow update, delete: if false;/);
  assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly/);
  assert.match(rulesText, /match \/bunpouProgress\/\{bookId\}/);
  assert.match(rulesText, /match \/quizHistory\/\{bookId\}/);
  assert.match(rulesText, /match \/liveActivity\/\{userId\}/);
  assert.match(rulesText, /match \/activityEvents\/\{eventId\}/);
  assert.match(rulesText, /val\.size\(\) <= 16000/);
  assert.match(rulesText, /\(:?\[A-Za-z0-9_\\\\-\]\{1,260\}\)\?/);
  assert.match(rulesText, /function isValidLiveQuizOptions\(arr\)/);
  assert.match(rulesText, /function isValidLiveQuizHistoryItem\(item\)/);
  assert.match(rulesText, /function isValidLiveQuizHistory\(arr\)/);
  assert.match(rulesText, /function isValidOptionalLiveQuizFields\(data\)/);
  assert.match(rulesText, /'quizLiveHistory'/);
  assert.match(rulesText, /\(mixed\|cloze\|formula\|function\|identify\|apply\)/);
  assert.match(rulesText, /:\[0-4\]\(\\\\\.\[0-9\]\)\?:/);
  assert.match(rulesText, /data\.quizLiveType in \['', 'cloze', 'formula', 'function', 'identify', 'apply'\]/);
  assert.match(rulesText, /data\.focus in \['mixed', 'cloze', 'formula', 'function', 'identify', 'apply', 'none'\]/);
});

test('3-Tier RBAC adversarial tests: Superadmin vs Admin vs User & Email Spoofing', () => {
  const dbUsers: Record<string, MockUserDoc> = {
    rasenUid: {
      uid: 'rasenUid',
      displayName: 'Rasen',
      email: 'jrenghaha2@gmail.com',
      role: 'superadmin',
      createdAt: 'T0',
      updatedAt: 'T0',
    },
    adminUid: {
      uid: 'adminUid',
      displayName: 'Admin Budi',
      email: 'budi@example.com',
      role: 'admin',
      createdAt: 'T0',
      updatedAt: 'T0',
    },
    learnerUid: {
      uid: 'learnerUid',
      displayName: 'Siti',
      email: 'siti@example.com',
      role: 'user',
      createdAt: 'T0',
      updatedAt: 'T0',
    },
  };

  const superAuth: MockAuth = {
    uid: 'rasenUid',
    email: 'jrenghaha2@gmail.com',
    emailVerified: true,
  };
  const spoofedSuperAuth: MockAuth = {
    uid: 'evilUid',
    email: 'jrenghaha2@gmail.com',
    emailVerified: false,
  };
  const adminAuth: MockAuth = {
    uid: 'adminUid',
    email: 'budi@example.com',
    emailVerified: true,
  };
  const learnerAuth: MockAuth = {
    uid: 'learnerUid',
    email: 'siti@example.com',
    emailVerified: true,
  };

  // Monitoring read privileges
  assert.equal(isAdminOrSuperAdmin(superAuth, dbUsers), true);
  assert.equal(isAdminOrSuperAdmin(adminAuth, dbUsers), true);
  assert.equal(isAdminOrSuperAdmin(learnerAuth, dbUsers), false);
  assert.equal(isAdminOrSuperAdmin(spoofedSuperAuth, dbUsers), false);

  // Superadmin CAN promote regular user to admin and revoke admin back to user
  assert.equal(
    canUpdateUserRole(
      superAuth,
      'learnerUid',
      dbUsers.learnerUid,
      { ...dbUsers.learnerUid, role: 'admin', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    true
  );
  assert.equal(
    canUpdateUserRole(
      superAuth,
      'adminUid',
      dbUsers.adminUid,
      { ...dbUsers.adminUid, role: 'user', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    true
  );

  // Admin CANNOT promote or demote anyone (read-only monitoring only!)
  assert.equal(
    canUpdateUserRole(
      adminAuth,
      'learnerUid',
      dbUsers.learnerUid,
      { ...dbUsers.learnerUid, role: 'admin', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    false
  );
  assert.equal(
    canUpdateUserRole(
      adminAuth,
      'rasenUid',
      dbUsers.rasenUid,
      { ...dbUsers.rasenUid, role: 'user', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    false
  );

  // Regular user CANNOT self-escalate to admin or superadmin
  assert.equal(
    canUpdateUserRole(
      learnerAuth,
      'learnerUid',
      dbUsers.learnerUid,
      { ...dbUsers.learnerUid, role: 'admin', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    false
  );

  // Superadmin CAN promote user/admin to superadmin and revoke another superadmin back to user/admin
  assert.equal(
    canUpdateUserRole(
      superAuth,
      'learnerUid',
      dbUsers.learnerUid,
      { ...dbUsers.learnerUid, role: 'superadmin', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    true
  );
  const coSuperDoc: MockUserDoc = {
    uid: 'coSuperUid',
    displayName: 'Co Superadmin',
    email: 'co@example.com',
    role: 'superadmin',
    createdAt: 'T0',
    updatedAt: 'T0',
  };
  const dbWithCoSuper: Record<string, MockUserDoc> = { ...dbUsers, coSuperUid: coSuperDoc };
  const coSuperAuth: MockAuth = {
    uid: 'coSuperUid',
    email: 'co@example.com',
    emailVerified: true,
  };
  // Primary superadmin can revoke co-superadmin access
  assert.equal(
    canUpdateUserRole(
      superAuth,
      'coSuperUid',
      coSuperDoc,
      { ...coSuperDoc, role: 'user', updatedAt: 'SERVER_TIME' },
      dbWithCoSuper
    ),
    true
  );
  // Co-superadmin CANNOT demote primary bootstrap superadmin (jrenghaha2@gmail.com)
  assert.equal(
    canUpdateUserRole(
      coSuperAuth,
      'rasenUid',
      dbUsers.rasenUid,
      { ...dbUsers.rasenUid, role: 'user', updatedAt: 'SERVER_TIME' },
      dbWithCoSuper
    ),
    false
  );
  // Superadmin CANNOT demote self or alter target displayName during role update
  assert.equal(
    canUpdateUserRole(
      superAuth,
      'rasenUid',
      dbUsers.rasenUid,
      { ...dbUsers.rasenUid, role: 'user', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    false
  );
  assert.equal(
    canUpdateUserRole(
      superAuth,
      'learnerUid',
      dbUsers.learnerUid,
      { ...dbUsers.learnerUid, role: 'admin', displayName: 'Hacked', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    false
  );

  // Spoofed unverified email CANNOT perform role updates
  assert.equal(
    canUpdateUserRole(
      spoofedSuperAuth,
      'learnerUid',
      dbUsers.learnerUid,
      { ...dbUsers.learnerUid, role: 'admin', updatedAt: 'SERVER_TIME' },
      dbUsers
    ),
    false
  );
});

test('Dirty Dozen adversarial payloads on progress & quizHistory return PERMISSION_DENIED', () => {
  const validAuth: MockAuth = { uid: 'userA', email: 'a@example.com', emailVerified: true };
  const baseValid: Record<string, unknown> = {
    uid: 'userA',
    bookId: 'introductory',
    mastered: ['introductory-bab-3-p1', 'introductory-bab-4-p3'],
    hard: ['introductory-bab-5-p1'],
    createdAt: 'SERVER_TIME',
    updatedAt: 'SERVER_TIME',
  };

  assert.equal(canWriteProgress(validAuth, 'userA', 'introductory', true, baseValid), true);
  assert.equal(canWriteProgress(null, 'userA', 'introductory', true, baseValid), false);
  assert.equal(
    canWriteProgress({ uid: 'userA', emailVerified: false }, 'userA', 'introductory', true, baseValid),
    false
  );
  assert.equal(
    canWriteProgress({ uid: 'userB', emailVerified: true }, 'userA', 'introductory', true, baseValid),
    false
  );
  assert.equal(
    canWriteProgress(validAuth, 'userA', 'advanced1', true, { ...baseValid, bookId: 'advanced1' }),
    false
  );
  assert.equal(canWriteProgress(validAuth, 'userA', 'introductory', false, baseValid), false);
  assert.equal(
    canWriteProgress(validAuth, 'userA', 'introductory', true, { ...baseValid, isAdmin: true }),
    false
  );
  assert.equal(
    canWriteProgress(validAuth, 'userA', 'introductory', true, {
      ...baseValid,
      updatedAt: '2026-01-01T00:00:00Z',
    }),
    false
  );
  assert.equal(
    canWriteProgress(validAuth, 'userA', 'introductory', true, {
      ...baseValid,
      mastered: ['introductory-bab-3-p1', '<script>alert(1)</script>'],
    }),
    false
  );
  assert.equal(
    canWriteProgress(validAuth, 'userA', 'introductory', true, {
      ...baseValid,
      mastered: ['elementary1-bab-1-p1'],
    }),
    false
  );
  assert.equal(
    canWriteProgress(validAuth, 'userA', 'introductory', true, {
      ...baseValid,
      mastered: ['introductory-bab-3-p1'],
      hard: ['introductory-bab-3-p1'],
    }),
    false
  );

  const validIntroToken =
    'q1700000000_ab12|2026-11-19T04:00:00.000Z|mixed|8|10|80|3.4.5|1:0:introductory-bab-3-p1:1;2:1:introductory-bab-4-p1:0';
  const validIntro5SegToken =
    'q1700000000_ab13|2026-11-22T04:00:00.000Z|mixed|8|10|80|3.4.5|1:0:introductory-bab-3-p1:1;2:1:introductory-bab-4-p1:0:TjEg44GuIE4y';
  assert.equal(validateSessions([validIntroToken], 'introductory'), true);
  assert.equal(validateSessions([validIntro5SegToken], 'introductory'), true);
  assert.equal(validateSessions([validIntroToken], 'elementary1'), false);
  assert.equal(validateSessions([validIntro5SegToken], 'elementary1'), false);

  // New question types (3=identify, 4=apply), new focuses, and variant suffixes (.0-.9)
  const validIdentifyVariantToken =
    'q1700000000_id01|2026-12-09T04:00:00.000Z|identify|2|3|67|3.4|1:3:introductory-bab-3-p1:1;2:3.2:introductory-bab-4-p1:0:TjEg44GuIE4y;3:0.4:introductory-bab-4-p2:1';
  const validApplyVariantToken =
    'q1700000000_ap01|2026-12-09T04:00:00.000Z|apply|1|2|50|all|1:4:elementary1-bab-5-p1:1;2:4.1:elementary1-bab-6-p2:0:44GE44Gf';
  assert.equal(validateSessions([validIdentifyVariantToken], 'introductory'), true);
  assert.equal(validateSessions([validApplyVariantToken], 'elementary1'), true);
  assert.equal(validateSessions([validApplyVariantToken], 'introductory'), false);
  // Reject out-of-range typeCode (5), multi-digit variant (3.12), malformed variant (3.a / 3.), and unknown focus (order)
  assert.equal(
    validateSessions(
      ['q1|2026-12-09T04:00:00.000Z|mixed|1|1|100|all|1:5:introductory-bab-3-p1:1'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-12-09T04:00:00.000Z|identify|1|1|100|all|1:3.12:introductory-bab-3-p1:1'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-12-09T04:00:00.000Z|apply|1|1|100|all|1:4.a:introductory-bab-3-p1:1'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-12-09T04:00:00.000Z|apply|1|1|100|all|1:4.:introductory-bab-3-p1:1'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-12-09T04:00:00.000Z|order|1|1|100|all|1:3:introductory-bab-3-p1:1'],
      'introductory'
    ),
    false
  );
  // Reject XSS, separator smuggling, padding, spaces, and >260 char overflow in 5th segment
  assert.equal(
    validateSessions(
      ['q1|2026-11-22T04:00:00.000Z|mixed|0|1|0|all|1:1:introductory-bab-3-p1:0:<script>alert(1)</script>'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-11-22T04:00:00.000Z|mixed|0|1|0|all|1:1:introductory-bab-3-p1:0:abc:def'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-11-22T04:00:00.000Z|mixed|0|1|0|all|1:1:introductory-bab-3-p1:0:abc def'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      [`q1|2026-11-22T04:00:00.000Z|mixed|0|1|0|all|1:1:introductory-bab-3-p1:0:${'A'.repeat(261)}`],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      ['q1|2026-11-19T04:00:00.000Z|mixed|8|10|105|all|1:0:introductory-bab-3-p1:1'],
      'introductory'
    ),
    false
  );
  assert.equal(
    validateSessions(
      Array.from({ length: 16 }, (_, i) => `q${i}|2026-11-19T04:00:00.000Z|mixed|1|1|100|all|`),
      'introductory'
    ),
    false
  );
});

function validateOptionalLiveQuizFields(data: Record<string, unknown>): boolean {
  const allowedKeys = new Set([
    'uid',
    'displayName',
    'email',
    'avatarUrl',
    'activeBookId',
    'activeTab',
    'activeChapterLabel',
    'activityType',
    'activitySummary',
    'quizLiveCurrent',
    'quizLiveTotal',
    'quizLiveCorrect',
    'quizLiveType',
    'quizLiveChapter',
    'quizLivePatternTitle',
    'quizLivePrompt',
    'quizLiveJapanese',
    'quizLiveOptions',
    'quizLiveCorrectIndex',
    'quizLiveChosenIndex',
    'quizLiveHistory',
    'masteredTotal',
    'hardTotal',
    'introMastered',
    'elem1Mastered',
    'elem2Mastered',
    'latestQuizScore',
    'latestQuizSummary',
    'quizSessionCount',
    'createdAt',
    'updatedAt',
  ]);
  if (!Object.keys(data).every(k => allowedKeys.has(k))) return false;

  if (
    'quizLiveType' in data &&
    (typeof data.quizLiveType !== 'string' ||
      !['', 'cloze', 'formula', 'function', 'identify', 'apply'].includes(data.quizLiveType))
  ) {
    return false;
  }
  if (
    'quizLiveChapter' in data &&
    (!Number.isInteger(data.quizLiveChapter) ||
      (data.quizLiveChapter as number) < 0 ||
      (data.quizLiveChapter as number) > 18)
  ) {
    return false;
  }
  if (
    'quizLivePatternTitle' in data &&
    (typeof data.quizLivePatternTitle !== 'string' || data.quizLivePatternTitle.length > 120)
  ) {
    return false;
  }
  if (
    'quizLivePrompt' in data &&
    (typeof data.quizLivePrompt !== 'string' || data.quizLivePrompt.length > 320)
  ) {
    return false;
  }
  if (
    'quizLiveJapanese' in data &&
    (typeof data.quizLiveJapanese !== 'string' || data.quizLiveJapanese.length > 400)
  ) {
    return false;
  }
  if ('quizLiveOptions' in data) {
    const arr = data.quizLiveOptions;
    if (!Array.isArray(arr)) return false;
    if (
      arr.length !== 0 &&
      !(
        arr.length === 4 &&
        typeof arr[0] === 'string' &&
        arr[0].length <= 220 &&
        typeof arr[1] === 'string' &&
        arr[1].length <= 220 &&
        typeof arr[2] === 'string' &&
        arr[2].length <= 220 &&
        typeof arr[3] === 'string' &&
        arr[3].length <= 220
      )
    ) {
      return false;
    }
  }
  if (
    'quizLiveCorrectIndex' in data &&
    (!Number.isInteger(data.quizLiveCorrectIndex) ||
      (data.quizLiveCorrectIndex as number) < -1 ||
      (data.quizLiveCorrectIndex as number) > 3)
  ) {
    return false;
  }
  if (
    'quizLiveChosenIndex' in data &&
    (!Number.isInteger(data.quizLiveChosenIndex) ||
      (data.quizLiveChosenIndex as number) < -1 ||
      (data.quizLiveChosenIndex as number) > 3)
  ) {
    return false;
  }

  if ('quizLiveHistory' in data) {
    const hist = data.quizLiveHistory;
    if (!Array.isArray(hist) || hist.length > 100) return false;
    const checkItem = (raw: unknown): boolean => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
      const item = raw as Record<string, unknown>;
      const req = [
        'no',
        'type',
        'chapter',
        'prompt',
        'japanese',
        'options',
        'correctIndex',
        'chosenIndex',
      ];
      const keys = Object.keys(item);
      if (keys.length !== req.length || !req.every(k => keys.includes(k))) return false;
      if (!Number.isInteger(item.no) || (item.no as number) < 1 || (item.no as number) > 300) {
        return false;
      }
      if (
        typeof item.type !== 'string' ||
        !['cloze', 'formula', 'function', 'identify', 'apply'].includes(item.type)
      ) {
        return false;
      }
      if (
        !Number.isInteger(item.chapter) ||
        (item.chapter as number) < 0 ||
        (item.chapter as number) > 18
      ) {
        return false;
      }
      if (typeof item.prompt !== 'string' || item.prompt.length > 320) return false;
      if (typeof item.japanese !== 'string' || item.japanese.length > 400) return false;
      if (
        !Array.isArray(item.options) ||
        item.options.length !== 4 ||
        !item.options.every(o => typeof o === 'string' && o.length <= 220)
      ) {
        return false;
      }
      if (
        !Number.isInteger(item.correctIndex) ||
        (item.correctIndex as number) < 0 ||
        (item.correctIndex as number) > 3
      ) {
        return false;
      }
      if (
        !Number.isInteger(item.chosenIndex) ||
        (item.chosenIndex as number) < 0 ||
        (item.chosenIndex as number) > 3
      ) {
        return false;
      }
      return true;
    };
    if (hist.length > 0 && (!checkItem(hist[0]) || !checkItem(hist[hist.length - 1]))) {
      return false;
    }
  }

  if ('quizLiveOptions' in data) {
    const opts = data.quizLiveOptions as unknown[];
    if (opts.length === 0) {
      if ('quizLiveCorrectIndex' in data && data.quizLiveCorrectIndex !== -1) return false;
      if ('quizLiveChosenIndex' in data && data.quizLiveChosenIndex !== -1) return false;
    } else if (opts.length === 4) {
      if (
        !('quizLiveCorrectIndex' in data) ||
        (data.quizLiveCorrectIndex as number) < 0 ||
        (data.quizLiveCorrectIndex as number) > 3
      ) {
        return false;
      }
    }
  }
  return true;
}

test('LiveActivity live quiz question & answer fields enforce strict bounds and consistency', () => {
  const validWaiting = {
    quizLiveType: 'cloze',
    quizLiveChapter: 4,
    quizLivePatternTitle: 'N は N です',
    quizLivePrompt: 'Lengkapi bagian kosong pada kalimat berikut.',
    quizLiveJapanese: 'これは{私|わたし}の（　　）です。',
    quizLiveOptions: ['{本|ほん}', '{財布|さいふ}', '{傘|かさ}', '{鍵|かぎ}'],
    quizLiveCorrectIndex: 1,
    quizLiveChosenIndex: -1,
  };
  const validAnswered = { ...validWaiting, quizLiveChosenIndex: 1 };
  const validIdle = {
    quizLiveType: '',
    quizLiveChapter: 0,
    quizLivePatternTitle: '',
    quizLivePrompt: '',
    quizLiveJapanese: '',
    quizLiveOptions: [],
    quizLiveCorrectIndex: -1,
    quizLiveChosenIndex: -1,
  };

  assert.equal(validateOptionalLiveQuizFields(validWaiting), true);
  assert.equal(validateOptionalLiveQuizFields(validAnswered), true);
  assert.equal(validateOptionalLiveQuizFields({ ...validWaiting, quizLiveType: 'identify' }), true);
  assert.equal(validateOptionalLiveQuizFields({ ...validWaiting, quizLiveType: 'apply' }), true);
  assert.equal(validateOptionalLiveQuizFields(validIdle), true);
  // Legacy docs without the optional fields remain valid
  assert.equal(validateOptionalLiveQuizFields({ uid: 'u1' }), true);

  // Adversarial rejections
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, quizLiveOptions: ['a', 'b', 'c', 'd', 'e'] }),
    false
  );
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, quizLiveOptions: ['a', 'b', 'c'] }),
    false
  );
  assert.equal(
    validateOptionalLiveQuizFields({
      ...validWaiting,
      quizLiveOptions: ['a', 'b', 'c', 'x'.repeat(221)],
    }),
    false
  );
  assert.equal(
    validateOptionalLiveQuizFields({
      ...validWaiting,
      quizLiveOptions: ['a', 'b', 'c', 123 as unknown as string],
    }),
    false
  );
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, quizLiveType: 'hacked' }),
    false
  );
  assert.equal(validateOptionalLiveQuizFields({ ...validWaiting, quizLiveChapter: 19 }), false);
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, quizLiveCorrectIndex: 4 }),
    false
  );
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, quizLiveChosenIndex: 9 }),
    false
  );
  // Mismatched idle options with active chosenIndex
  assert.equal(
    validateOptionalLiveQuizFields({ ...validIdle, quizLiveChosenIndex: 2 }),
    false
  );
  // Ghost field injection
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, showAnswerToLearner: true }),
    false
  );

  // quizLiveHistory validation (valid + adversarial payloads)
  const validHistoryItem = {
    no: 1,
    type: 'identify',
    chapter: 4,
    prompt: 'Rumus bunpou mana yang dipakai pada kalimat ini?',
    japanese: '{私|わたし}は{学生|がくせい}です。',
    options: ['N1 は N2 です', 'N1 は N2 じゃありません', 'N1 の N2', 'N も'],
    correctIndex: 0,
    chosenIndex: 2,
  };
  assert.equal(
    validateOptionalLiveQuizFields({ ...validWaiting, quizLiveHistory: [validHistoryItem] }),
    true
  );
  assert.equal(
    validateOptionalLiveQuizFields({ ...validIdle, quizLiveHistory: [] }),
    true
  );
  // Reject > 100 history items
  assert.equal(
    validateOptionalLiveQuizFields({
      ...validWaiting,
      quizLiveHistory: Array.from({ length: 101 }, (_, idx) => ({
        ...validHistoryItem,
        no: idx + 1,
      })),
    }),
    false
  );
  // Reject shadow field inside history item
  assert.equal(
    validateOptionalLiveQuizFields({
      ...validWaiting,
      quizLiveHistory: [{ ...validHistoryItem, hacked: true }],
    }),
    false
  );
  // Reject unanswered chosenIndex=-1 inside history item
  assert.equal(
    validateOptionalLiveQuizFields({
      ...validWaiting,
      quizLiveHistory: [{ ...validHistoryItem, chosenIndex: -1 }],
    }),
    false
  );
  // Reject oversized option string in history item
  assert.equal(
    validateOptionalLiveQuizFields({
      ...validWaiting,
      quizLiveHistory: [{ ...validHistoryItem, options: ['a', 'b', 'c', 'x'.repeat(221)] }],
    }),
    false
  );
});
