import test from "node:test";
import assert from "node:assert/strict";
import { BONUS_QUESTIONS, PRACTICE_QUESTIONS, REVIEW_LEVELS } from "../levels.js";
import { ASSESSMENT_QUESTIONS, CURRICULUM_TESTS } from "../assessments.js";
import {
  applyInactivityReset,
  completeBonus,
  completeAssessment,
  completeLevel,
  freshProgress,
  gradeAssessment,
  isLevelUnlocked,
  isTestUnlocked,
  levelQuestionProgress,
  nextQuestionIndex,
  progressStats,
  questionOrderForVisit,
  questionKey,
  reconcileCurriculumProgress,
  recordFirstAttempt,
  recordTopicActivity,
  recordQuestionCompletion,
  recordQuestionTry,
  scoreOption,
  scoreForTries,
  selectAssessmentQuestions,
  TOPIC_ROUND_SIZE,
  topicScore,
  understandQuestion
} from "../logic.js";
import {
  NOTIFICATION_SLOTS,
  freshNotificationState,
  localDateKey as notificationDateKey,
  markNotificationSent,
  missingTopics,
  notificationSlotsDue,
  reminderCopy,
  resetNotificationBadge
} from "../notifications.js";

test("ten named topics contain twenty-question pools and ten bonus drills", () => {
  assert.equal(REVIEW_LEVELS.length, 10);
  assert.equal(REVIEW_LEVELS.reduce((sum, level) => sum + level.questions.length, 0), 200);
  assert.equal(BONUS_QUESTIONS.length, 10);
  assert.equal(PRACTICE_QUESTIONS.length, 100);
  assert.equal(new Set(PRACTICE_QUESTIONS.map((question) => question.id)).size, 100);
  const allQuestionIds = REVIEW_LEVELS.flatMap((level) => [
    ...level.questions.map((question) => question.id),
    level.bonus.id
  ]);
  assert.equal(new Set(allQuestionIds).size, 210);
  assert.ok(REVIEW_LEVELS.some((level) => level.topic === "Naming conventions"));
  assert.ok(REVIEW_LEVELS.some((level) => level.topic === "Space complexity"));
  for (const level of REVIEW_LEVELS) {
    assert.equal(level.questions.length, 20);
    assert.equal(level.practiceQuestions.length, 10);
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
      assert.ok(option.feedback.length >= 60);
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

test("try count is the only scoring input and repeated wrong options do not create a new try", () => {
  const question = REVIEW_LEVELS[0].questions[0];
  const correct = question.options.find((option) => option.id === question.correctOptionId);
  assert.equal(scoreOption(correct).final, 100);
  assert.equal(scoreOption(correct, true).final, 100);
  assert.deepEqual([1, 2, 3, 4, 5].map(scoreForTries), [100, 50, 25, 0, 0]);

  let progress = freshProgress();
  const key = questionKey(1, question.id);
  const wrong = question.options.find((option) => option.id !== question.correctOptionId);
  progress = recordQuestionTry(progress, key, question.issue, wrong.id, false, false);
  progress = recordQuestionTry(progress, key, question.issue, wrong.id, false, false);
  assert.equal(progress.questionAttempts[key].tries, 1);
  progress = recordQuestionTry(progress, key, question.issue, correct.id, true, false);
  progress = recordQuestionCompletion(progress, key, question.issue, 2, scoreForTries(2), false);
  assert.equal(progress.questionAttempts[key].score, 50);
  assert.equal(progress.questionAttempts[key].isCorrect, false);
  assert.equal(progress.questionAttempts[key].completed, true);
});

test("topic cards expose an average score out of one hundred", () => {
  const level = REVIEW_LEVELS[0];
  const first = level.questions[0];
  const second = level.questions[1];
  let progress = freshProgress();
  assert.deepEqual(topicScore(progress, level), { score: 0, attempted: 0, total: TOPIC_ROUND_SIZE });
  progress = recordQuestionCompletion(progress, questionKey(1, first.id), level.topic, 1, 100, false);
  progress = recordQuestionCompletion(progress, questionKey(1, second.id), level.topic, 2, 50, false);
  assert.deepEqual(topicScore(progress, level), { score: 75, attempted: 2, total: TOPIC_ROUND_SIZE });
});

test("three cumulative assessments draw fifteen unseen questions and cover every included topic", () => {
  assert.deepEqual(CURRICULUM_TESTS.map((assessment) => assessment.afterLevel), [3, 6, 10]);
  assert.deepEqual(CURRICULUM_TESTS.map((assessment) => assessment.questions.length), [18, 18, 20]);
  assert.equal(ASSESSMENT_QUESTIONS.length, 56);
  assert.equal(new Set(ASSESSMENT_QUESTIONS.map((question) => question.id)).size, 56);

  for (const assessment of CURRICULUM_TESTS) {
    assert.equal(assessment.durationSeconds, 1800);
    assert.equal(assessment.questionCount, 15);
    assert.equal(assessment.passingPercentage, 70);
    const selected = selectAssessmentQuestions(assessment, () => 0.37);
    assert.equal(selected.length, 15);
    assert.equal(new Set(selected.map((question) => question.id)).size, 15);
    for (const levelId of assessment.coveredLevelIds) {
      assert.ok(selected.some((question) => question.levelId === levelId));
    }
    for (const question of assessment.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(question.options.filter((option) => option.id === question.correctOptionId).length, 1);
      assert.equal(question.issue, REVIEW_LEVELS[question.levelId - 1].topic);
      assert.ok(question.explanation.length > 30);
    }
  }
  const longestCorrect = ASSESSMENT_QUESTIONS.filter((question) => {
    const correct = question.options.find((option) => option.id === question.correctOptionId);
    return correct.text.length === Math.max(...question.options.map((option) => option.text.length));
  }).length;
  assert.ok(longestCorrect < ASSESSMENT_QUESTIONS.length / 2);
});

test("tests unlock cumulatively and gate the next curriculum section", () => {
  const [test1, test2, finalTest] = CURRICULUM_TESTS;
  let progress = { ...freshProgress(), masteredLevels: [1, 2, 3] };
  assert.equal(isTestUnlocked(progress, test1), true);
  assert.equal(isTestUnlocked(progress, test2), false);
  assert.equal(isLevelUnlocked(progress, 4), false);

  progress = completeAssessment(progress, test1, {
    correct: 11, total: 15, percentage: 73, passed: true, unanswered: 0, topicResults: []
  });
  assert.equal(isLevelUnlocked(progress, 4), true);
  progress = { ...progress, masteredLevels: [1, 2, 3, 4, 5, 6] };
  assert.equal(isTestUnlocked(progress, test2), true);
  assert.equal(isLevelUnlocked(progress, 7), false);
  assert.equal(isTestUnlocked(progress, finalTest), false);
});

test("eleven of fifteen passes while ten does not", () => {
  const assessment = CURRICULUM_TESTS[0];
  const questionIds = assessment.questions.slice(0, 15).map((question) => question.id);
  const answersFor = (correctCount) => Object.fromEntries(
    assessment.questions.slice(0, 15).map((question, index) => [
      question.id,
      index < correctCount
        ? question.correctOptionId
        : question.options.find((option) => option.id !== question.correctOptionId).id
    ])
  );
  const passing = gradeAssessment(assessment, questionIds, answersFor(11));
  const failing = gradeAssessment(assessment, questionIds, answersFor(10));
  assert.equal(passing.percentage, 73);
  assert.equal(passing.passed, true);
  assert.equal(failing.percentage, 67);
  assert.equal(failing.passed, false);
  assert.deepEqual(passing.questionIds, questionIds);
  assert.equal(passing.answers[questionIds[0]], assessment.questions[0].correctOptionId);
  assert.equal(passing.questionResults.length, 15);
  assert.equal(passing.questionResults.filter((item) => item.isCorrect).length, 11);
});

test("assessment completion keeps every submitted answer reviewable in test history", () => {
  const assessment = CURRICULUM_TESTS[0];
  const questionIds = assessment.questions.slice(0, 15).map((question) => question.id);
  const answers = Object.fromEntries(questionIds.map((questionId, index) => [
    questionId,
    index === 0
      ? assessment.questions.find((question) => question.id === questionId).correctOptionId
      : null
  ]));
  const result = gradeAssessment(assessment, questionIds, answers);
  const progress = completeAssessment(freshProgress(), assessment, result);
  const stored = progress.testAttempts[assessment.id][0];
  assert.deepEqual(stored.questionIds, questionIds);
  assert.deepEqual(stored.answers, answers);
  assert.equal(stored.questionResults.length, 15);
  assert.equal(stored.unanswered, 14);
});

test("understanding gates question progress and resumes at the next question", () => {
  const level = REVIEW_LEVELS[0];
  let progress = freshProgress();
  assert.equal(nextQuestionIndex(progress, level), 0);
  progress = understandQuestion(progress, questionKey(level.id, level.questions[0].id));
  assert.equal(levelQuestionProgress(progress, level), 1);
  assert.equal(nextQuestionIndex(progress, level), 1);
});

test("each topic persists twelve questions until mastery and then replays a fresh unseen-first sample", () => {
  const level = REVIEW_LEVELS[0];
  const firstVisit = questionOrderForVisit(freshProgress(), level, () => 0.17);
  assert.equal(firstVisit.replay, false);
  assert.equal(firstVisit.questionIds.length, TOPIC_ROUND_SIZE);
  assert.equal(firstVisit.roundQuestionIds.length, TOPIC_ROUND_SIZE);
  assert.deepEqual(
    firstVisit.progress.levelRounds[String(level.id)].questionIds,
    firstVisit.roundQuestionIds
  );
  const differentFreshRound = questionOrderForVisit(freshProgress(), level, () => 0.83);
  assert.notDeepEqual(
    new Set(differentFreshRound.roundQuestionIds),
    new Set(firstVisit.roundQuestionIds)
  );

  const completedId = firstVisit.questionIds[0];
  const partialProgress = understandQuestion(
    firstVisit.progress,
    questionKey(level.id, completedId)
  );
  const laterVisit = questionOrderForVisit(partialProgress, level, () => 0.61);

  assert.equal(laterVisit.replay, false);
  assert.equal(laterVisit.questionIds.length, TOPIC_ROUND_SIZE - 1);
  assert.ok(!laterVisit.questionIds.includes(completedId));
  assert.deepEqual(
    new Set(laterVisit.roundQuestionIds),
    new Set(firstVisit.roundQuestionIds)
  );

  const completedProgress = firstVisit.roundQuestionIds.reduce(
    (current, questionId) => understandQuestion(current, questionKey(level.id, questionId)),
    firstVisit.progress
  );
  const replay = questionOrderForVisit(
    { ...completedProgress, masteredLevels: [level.id] },
    level,
    () => 0.37
  );
  assert.equal(replay.replay, true);
  assert.equal(replay.questionIds.length, TOPIC_ROUND_SIZE);
  assert.equal(new Set(replay.questionIds).size, TOPIC_ROUND_SIZE);
  assert.equal(
    replay.questionIds.filter((questionId) => !firstVisit.roundQuestionIds.includes(questionId)).length,
    8
  );
});

test("expanded pools preserve mastery after the prior twelve-question curriculum", () => {
  const oldQuestionIds = REVIEW_LEVELS.slice(0, 2).flatMap((level) =>
    level.questions.slice(0, TOPIC_ROUND_SIZE).map((question) => questionKey(level.id, question.id))
  );
  const oldProgress = {
    ...freshProgress(),
    currentLevel: 3,
    masteredLevels: [1, 2],
    lifetimeCompletedLevels: [1, 2],
    understoodQuestions: oldQuestionIds
  };
  const reconciled = reconcileCurriculumProgress(oldProgress, REVIEW_LEVELS);

  assert.equal(reconciled.changed, false);
  assert.equal(reconciled.reopenedLevel, null);
  assert.equal(reconciled.progress.currentLevel, 3);
  assert.deepEqual(reconciled.progress.masteredLevels, [1, 2]);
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
      questionKey(6, "kept-too"),
      questionKey(8, "removed-too")
    ],
    passedTests: ["test-1", "test-2"],
    currentStreak: 4,
    levelRounds: {
      5: { questionIds: ["kept"] },
      8: { questionIds: ["removed-too"] }
    },
    lastStudyDate: "2026-08-20"
  };
  const result = applyInactivityReset(progress, "2026-08-27");
  assert.equal(result.reset, true);
  assert.equal(result.checkpoint, 6);
  assert.equal(result.progress.currentLevel, 7);
  assert.deepEqual(result.progress.masteredLevels, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(result.progress.understoodQuestions, [questionKey(5, "kept"), questionKey(6, "kept-too")]);
  assert.deepEqual(result.progress.passedTests, ["test-1", "test-2"]);
  assert.deepEqual(Object.keys(result.progress.levelRounds), ["5"]);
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
  progress = recordQuestionCompletion(
    progress,
    questionKey(2, "naming-one"),
    "Naming conventions",
    2,
    75,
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
  progress = recordQuestionCompletion(
    progress,
    questionKey(8, "space-one"),
    "Space complexity",
    2,
    75,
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
  progress = recordQuestionCompletion(
    progress,
    questionKey(8, "space-two"),
    "Space complexity",
    2,
    75,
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
  progress = recordQuestionCompletion(
    progress,
    "bonus-space",
    "Space complexity",
    1,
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

test("reminders are due only for untouched topics and each daily slot is sent once", () => {
  const today = new Date(2026, 7, 30, 9, 15);
  const progress = {
    ...freshProgress(),
    topicActivity: { "Python basics": notificationDateKey(today) }
  };
  const missing = missingTopics(progress, REVIEW_LEVELS, notificationDateKey(today));
  assert.equal(missing.length, 9);
  assert.ok(!missing.includes("Python basics"));
  const state = freshNotificationState();
  assert.deepEqual(notificationSlotsDue(state, today).map((slot) => slot.id), ["morning"]);
  const sent = markNotificationSent(state, "morning", today);
  assert.deepEqual(notificationSlotsDue(sent, new Date(2026, 7, 30, 16, 15)).map((slot) => slot.id), ["afternoon"]);
  assert.equal(sent.badgeCount, 1);
  assert.equal(resetNotificationBadge(sent, today).badgeCount, 0);
  assert.equal(reminderCopy(["Loops and boundaries"]).body.includes("Loops and boundaries"), true);
  assert.equal(NOTIFICATION_SLOTS.length, 3);
  assert.equal(recordTopicActivity(freshProgress(), "Python basics", notificationDateKey(today)).topicActivity["Python basics"], notificationDateKey(today));
});
