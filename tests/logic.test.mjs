import test from "node:test";
import assert from "node:assert/strict";
import { BONUS_QUESTIONS, REVIEW_LEVELS } from "../levels.js";
import {
  applyInactivityReset,
  completeBonus,
  completeLevel,
  freshProgress,
  levelQuestionProgress,
  nextQuestionIndex,
  progressStats,
  questionOrderForVisit,
  questionKey,
  reconcileCurriculumProgress,
  recordFirstAttempt,
  scoreOption,
  understandQuestion
} from "../logic.js";

test("ten named topics contain one hundred twenty core questions and ten bonus drills", () => {
  assert.equal(REVIEW_LEVELS.length, 10);
  assert.equal(REVIEW_LEVELS.reduce((sum, level) => sum + level.questions.length, 0), 120);
  assert.equal(BONUS_QUESTIONS.length, 10);
  const allQuestionIds = REVIEW_LEVELS.flatMap((level) => [
    ...level.questions.map((question) => question.id),
    level.bonus.id
  ]);
  assert.equal(new Set(allQuestionIds).size, 130);
  assert.ok(REVIEW_LEVELS.some((level) => level.topic === "Naming conventions"));
  assert.ok(REVIEW_LEVELS.some((level) => level.topic === "Space complexity"));
  for (const level of REVIEW_LEVELS) {
    assert.equal(level.questions.length, 12);
    assert.equal(level.coach.thumbRules.length, 3);
    assert.ok(level.coach.message.length > 60);
    assert.ok(level.coach.identify.length > 60);
    assert.ok(level.coach.fix.length > 60);
  }
});

test("every question has one deterministic 100-point answer and stays under three minutes", () => {
  const allQuestions = [
    ...REVIEW_LEVELS.flatMap((level) => level.questions),
    ...BONUS_QUESTIONS
  ];
  for (const question of allQuestions) {
    assert.equal(question.options.length, 4);
    assert.equal(
      question.options.filter((option) => option.id === question.correctOptionId).length,
      1
    );
    const totals = question.options.map((option) => scoreOption(option).raw);
    assert.equal(totals.filter((score) => score === 100).length, 1);
    assert.equal(
      scoreOption(question.options.find((option) => option.id === question.correctOptionId)).raw,
      100
    );
    assert.ok(question.seconds < 180);
    assert.ok(question.explanation.length > 30);
    assert.ok(question.principle.length >= 160);
    assert.ok((question.principle.match(/[.!?]/g) ?? []).length >= 2);
    assert.ok(question.correctedCode.length > 0);
    for (const option of question.options) {
      assert.ok(option.text.length >= 65);
      assert.doesNotMatch(option.text, /^(Major|Blocker|Suggestion):/);
    }
  }
});

test("curated choices resist answer-position and answer-length guessing", () => {
  const allQuestions = REVIEW_LEVELS.flatMap((level) => [...level.questions, level.bonus]);
  const positionCounts = [0, 0, 0, 0];
  const lengthRankCounts = [0, 0, 0, 0];

  for (const question of allQuestions) {
    const correctIndex = question.options.findIndex(
      (option) => option.id === question.correctOptionId
    );
    const lengths = question.options.map((option) => option.text.length);
    const correctLengthRank = [...lengths]
      .sort((left, right) => right - left)
      .indexOf(lengths[correctIndex]);
    const shortestToLongestRatio = Math.min(...lengths) / Math.max(...lengths);
    const wrongOptions = question.options.filter(
      (option) => option.id !== question.correctOptionId
    );

    positionCounts[correctIndex] += 1;
    lengthRankCounts[correctLengthRank] += 1;
    assert.equal(new Set(question.options.map((option) => option.text)).size, 4);
    assert.ok(shortestToLongestRatio >= 0.5);
    for (const option of wrongOptions) {
      assert.ok(option.feedback.length >= 60);
      assert.notEqual(
        option.feedback,
        "This is related, but it does not address the primary risk."
      );
    }
  }

  for (const count of positionCounts) assert.ok(count >= 8);
  for (const count of lengthRankCounts) assert.ok(count >= 8);
  assert.ok(lengthRankCounts[0] < allQuestions.length / 2);
});

test("coach assistance deterministically changes a correct answer from 100 to 85", () => {
  const question = REVIEW_LEVELS[0].questions[0];
  const correct = question.options.find((option) => option.id === question.correctOptionId);
  assert.equal(scoreOption(correct).final, 100);
  assert.equal(scoreOption(correct, true).final, 85);
});

test("understanding gates question progress and resumes at the next question", () => {
  const level = REVIEW_LEVELS[0];
  let progress = freshProgress();
  assert.equal(nextQuestionIndex(progress, level), 0);
  progress = understandQuestion(progress, questionKey(level.id, level.questions[0].id));
  assert.equal(levelQuestionProgress(progress, level), 1);
  assert.equal(nextQuestionIndex(progress, level), 1);
});

test("each topic visit shuffles only unfinished questions and completed topics replay in a fresh order", () => {
  const level = REVIEW_LEVELS[0];
  const firstKey = questionKey(level.id, level.questions[0].id);
  const progress = understandQuestion(freshProgress(), firstKey);
  const earlyVisit = questionOrderForVisit(progress, level, () => 0);
  const laterVisit = questionOrderForVisit(progress, level, () => 0.5);

  assert.equal(earlyVisit.replay, false);
  assert.equal(earlyVisit.questionIds.length, 11);
  assert.equal(new Set(earlyVisit.questionIds).size, 11);
  assert.ok(!earlyVisit.questionIds.includes(level.questions[0].id));
  assert.notDeepEqual(earlyVisit.questionIds, laterVisit.questionIds);

  const completedProgress = level.questions.reduce(
    (current, question) => understandQuestion(current, questionKey(level.id, question.id)),
    freshProgress()
  );
  const replay = questionOrderForVisit(completedProgress, level, () => 0);
  assert.equal(replay.replay, true);
  assert.equal(replay.questionIds.length, 12);
  assert.equal(new Set(replay.questionIds).size, 12);
});

test("expanded topics preserve old answers but reopen active mastery", () => {
  const oldQuestionIds = REVIEW_LEVELS[0].questions.slice(0, 4).map((question) =>
    questionKey(1, question.id)
  );
  const oldProgress = {
    ...freshProgress(),
    currentLevel: 3,
    masteredLevels: [1, 2],
    lifetimeCompletedLevels: [1, 2],
    understoodQuestions: oldQuestionIds
  };
  const reconciled = reconcileCurriculumProgress(oldProgress, REVIEW_LEVELS);

  assert.equal(reconciled.changed, true);
  assert.equal(reconciled.reopenedLevel, 1);
  assert.equal(reconciled.progress.currentLevel, 1);
  assert.deepEqual(reconciled.progress.masteredLevels, []);
  assert.deepEqual(reconciled.progress.lifetimeCompletedLevels, [1, 2]);
  assert.deepEqual(reconciled.progress.understoodQuestions, oldQuestionIds);
});

test("seven inactive days return active mastery to the last checkpoint", () => {
  const progress = {
    ...freshProgress(),
    currentLevel: 9,
    masteredLevels: [1, 2, 3, 4, 5, 6, 7, 8],
    lifetimeCompletedLevels: [1, 2, 3, 4, 5, 6, 7, 8],
    understoodQuestions: [
      questionKey(5, "kept"),
      questionKey(6, "removed"),
      questionKey(8, "removed-too")
    ],
    currentStreak: 4,
    lastStudyDate: "2026-08-20"
  };
  const result = applyInactivityReset(progress, "2026-08-27");
  assert.equal(result.reset, true);
  assert.equal(result.checkpoint, 5);
  assert.equal(result.progress.currentLevel, 6);
  assert.deepEqual(result.progress.masteredLevels, [1, 2, 3, 4, 5]);
  assert.deepEqual(result.progress.understoodQuestions, [questionKey(5, "kept")]);
  assert.deepEqual(result.progress.lifetimeCompletedLevels, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test("a six-day absence does not reset active progress", () => {
  const progress = {
    ...freshProgress(),
    currentLevel: 7,
    masteredLevels: [1, 2, 3, 4, 5, 6],
    lastStudyDate: "2026-08-20"
  };
  assert.equal(applyInactivityReset(progress, "2026-08-26").reset, false);
});

test("streak changes only when a new level is completed", () => {
  let progress = completeLevel(freshProgress(), 1, "2026-08-20");
  assert.equal(progress.currentStreak, 1);
  progress = completeLevel(progress, 1, "2026-08-21");
  assert.equal(progress.currentStreak, 1);
  progress = completeLevel(progress, 2, "2026-08-21");
  assert.equal(progress.currentStreak, 2);
});

test("first attempts remain immutable and drive top issue ranking", () => {
  let progress = freshProgress();
  progress = recordFirstAttempt(
    progress,
    questionKey(2, "naming-one"),
    "Naming conventions",
    false,
    38,
    false
  );
  progress = recordFirstAttempt(
    progress,
    questionKey(2, "naming-one"),
    "Naming conventions",
    true,
    100,
    false
  );
  progress = recordFirstAttempt(
    progress,
    questionKey(8, "space-one"),
    "Space complexity",
    false,
    25,
    false
  );
  progress = recordFirstAttempt(
    progress,
    questionKey(8, "space-two"),
    "Space complexity",
    false,
    25,
    false
  );
  const stats = progressStats(progress, REVIEW_LEVELS);
  assert.equal(stats.attempted, 3);
  assert.equal(stats.accuracy, 0);
  assert.equal(stats.topIssues[0].name, "Space complexity");
  assert.equal(stats.topIssues[0].misses, 2);
  assert.equal(stats.topIssues[1].name, "Naming conventions");
});

test("bonus attempts and completion do not alter core accuracy or level mastery", () => {
  let progress = freshProgress();
  progress = recordFirstAttempt(
    progress,
    "bonus-space",
    "Space complexity",
    true,
    100,
    false,
    true
  );
  progress = completeBonus(progress, "bonus-space");
  const stats = progressStats(progress, REVIEW_LEVELS);
  assert.equal(stats.attempted, 0);
  assert.equal(stats.accuracy, 0);
  assert.deepEqual(progress.masteredLevels, []);
  assert.deepEqual(progress.bonusCompletions, ["bonus-space"]);
});
