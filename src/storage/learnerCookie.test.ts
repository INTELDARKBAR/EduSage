import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCookieString,
  filterLessonsForLearner,
  filterRecordsForLearner,
  getShortLearnerBadge,
  isValidLearnerId,
  parseCookieValue,
} from './LearnerCookie';
import { LANGUAGE_OPTIONS, normalizeLanguageCode, type LessonRecord } from '../types/edusage';

function makeLesson(id: string, ownerId: string | undefined, updatedAt: number): LessonRecord {
  return {
    id,
    subjectId: 'physics',
    topic: id,
    title: id,
    mode: 'standard',
    language: 'en-US',
    startedAt: updatedAt - 1000,
    updatedAt,
    completed: false,
    progressPercent: 20,
    boardActions: [],
    transcript: [],
    questionsAsked: 0,
    correctAnswers: 0,
    incorrectAnswers: 0,
    misconceptions: [],
    difficultConcepts: [],
    completedSections: [],
    ownerId,
  };
}

test('parseCookieValue reads encoded cookie values safely and ignores missing names', () => {
  const header = 'foo=bar; edusage_learner_id=lrn_1234567890abcdef; edusage_last_lesson_id=lesson%20one';
  assert.equal(parseCookieValue(header, 'edusage_learner_id'), 'lrn_1234567890abcdef');
  assert.equal(parseCookieValue(header, 'edusage_last_lesson_id'), 'lesson one');
  assert.equal(parseCookieValue(header, 'missing'), null);
});

test('buildCookieString sets Path, Max-Age, SameSite=Lax, and optional Secure flag', () => {
  const httpCookie = buildCookieString('edusage_learner_id', 'lrn_abcd1234', { maxAgeSeconds: 3600, isHttps: false });
  assert.ok(httpCookie.includes('edusage_learner_id=lrn_abcd1234'));
  assert.ok(httpCookie.includes('Path=/'));
  assert.ok(httpCookie.includes('Max-Age=3600'));
  assert.ok(httpCookie.includes('SameSite=Lax'));
  assert.ok(!httpCookie.includes('Secure'));

  const httpsCookie = buildCookieString('edusage_learner_id', 'lrn_abcd1234', { isHttps: true });
  assert.ok(httpsCookie.includes('; Secure'));
});

test('isValidLearnerId validates safe alphanumeric IDs and rejects malformed input', () => {
  assert.equal(isValidLearnerId('lrn_1234567890abcdef'), true);
  assert.equal(isValidLearnerId('short'), false);
  assert.equal(isValidLearnerId('bad;value=12345'), false);
  assert.equal(isValidLearnerId(null), false);
  assert.equal(getShortLearnerBadge('lrn_1234567890abcd'), '#ABCD');
});

test('filterLessonsForLearner isolates Continue Learning history per cookie owner and pins last lesson first', () => {
  const allLessons = [
    makeLesson('alice-old', 'lrn_alice1111', 100),
    makeLesson('alice-new', 'lrn_alice1111', 300),
    makeLesson('bob-only', 'lrn_bob222222', 500),
    makeLesson('untagged', undefined, 900),
  ];

  const aliceList = filterLessonsForLearner(allLessons, 'lrn_alice1111', 'alice-old');
  assert.deepEqual(
    aliceList.map((l) => l.id),
    ['alice-old', 'alice-new'],
  );

  const bobList = filterLessonsForLearner(allLessons, 'lrn_bob222222');
  assert.deepEqual(
    bobList.map((l) => l.id),
    ['bob-only'],
  );

  const carolList = filterLessonsForLearner(allLessons, 'lrn_carol3333');
  assert.equal(carolList.length, 0);
});

test('filterRecordsForLearner strictly isolates notes, exams, tasks, and flashcards per browser cookie ID', () => {
  const mixed = [
    { id: 'r1', ownerId: 'lrn_student_a1' },
    { id: 'r2', ownerId: 'lrn_student_b2' },
    { id: 'r3', ownerId: undefined },
    { id: 'r4', ownerId: 'lrn_student_a1' },
  ];

  assert.deepEqual(
    filterRecordsForLearner(mixed, 'lrn_student_a1').map((r) => r.id),
    ['r1', 'r4'],
  );
  assert.deepEqual(
    filterRecordsForLearner(mixed, 'lrn_student_b2').map((r) => r.id),
    ['r2'],
  );
  assert.equal(filterRecordsForLearner(mixed, 'lrn_new_student').length, 0);
  assert.equal(filterRecordsForLearner(mixed, 'bad').length, 0);
});

test('LANGUAGE_OPTIONS supports strictly English and Bengali and normalizeLanguageCode maps legacy codes', () => {
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((l) => l.code),
    ['en-US', 'bn-BD'],
  );
  assert.equal(normalizeLanguageCode('bn-BD'), 'bn-BD');
  assert.equal(normalizeLanguageCode('bn-IN'), 'bn-BD');
  assert.equal(normalizeLanguageCode('en-US'), 'en-US');
  assert.equal(normalizeLanguageCode('en-GB'), 'en-US');
  assert.equal(normalizeLanguageCode('hi-IN'), 'en-US');
  assert.equal(normalizeLanguageCode(undefined), 'en-US');
});
