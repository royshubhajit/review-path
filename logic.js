export const STORAGE_KEY = "review-path-progress-v2";
export const INACTIVITY_DAYS = 7;
export const CHECKPOINTS = [3, 6, 10];
export const TRY_SCORES = [100, 50, 25, 0];

const TEST_LEVELS = {
  "test-1": 3,
  "test-2": 6,
  "final-test": 10
};

export function freshProgress() {
  return {
    version: 3,
    currentLevel: 1,
    masteredLevels: [],
    lifetimeCompletedLevels: [],
    understoodQuestions: [],
    questionAttempts: {},
    bonusAttempts: {},
    bonusCompletions: [],
    hintQuestions: [],
    passedTests: [],
    lifetimePassedTests: [],
    testAttempts: {},
    activeTest: null,
    topicActivity: {},
    currentStreak: 0,
    longestStreak: 0,
    lastStudyDate: null,
    lastActiveAt: null,
    totalAttempts: 0,
    resets: 0
  };
}

export function questionKey(levelId, questionId) {
  return String(levelId) + "::" + questionId;
}

export function scoreOption(option, usedHint = false, tries = 1) {
  const breakdown = { ...option.scores };
  const raw = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  const normalizedTries = Math.max(1, Math.min(Number(tries) || 1, TRY_SCORES.length));
  return {
    breakdown,
    raw,
    final: raw === 100 ? scoreForTries(normalizedTries) : 0,
    tries: normalizedTries,
    coachAssisted: usedHint
  };
}

export function scoreForTries(tries) {
  const normalized = Math.max(1, Math.min(Number(tries) || 1, TRY_SCORES.length));
  return TRY_SCORES[normalized - 1];
}

export function topicScore(progress, level) {
  const prefix = String(level.id) + "::";
  const attempts = Object.entries(progress.questionAttempts).filter(
    ([key, attempt]) => key.startsWith(prefix) && attempt.completed
  );
  const total = attempts.reduce((sum, [, attempt]) => sum + (Number(attempt.score) || 0), 0);
  return {
    score: attempts.length ? Math.round(total / attempts.length) : 0,
    attempted: attempts.length,
    total: level.questions.length
  };
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

export function calendarDayDifference(fromDateKey, toDateKey) {
  if (!fromDateKey || !toDateKey) return 0;
  const [fromYear, fromMonth, fromDay] = fromDateKey.split("-").map(Number);
  const [toYear, toMonth, toDay] = toDateKey.split("-").map(Number);
  return Math.floor(
    (Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) /
      86_400_000
  );
}

export function lastCheckpointBefore(levelId) {
  return CHECKPOINTS.filter((checkpoint) => checkpoint < levelId).at(-1) ?? 0;
}

export function applyInactivityReset(progress, todayKey = localDateKey()) {
  const gap = calendarDayDifference(progress.lastStudyDate, todayKey);
  if (!progress.lastStudyDate || gap < INACTIVITY_DAYS) {
    return { progress, reset: false, checkpoint: null };
  }

  const checkpoint = lastCheckpointBefore(progress.currentLevel);
  const restartLevel = checkpoint + 1;
  const needsProgressReset = progress.currentLevel !== restartLevel;
  return {
    reset: needsProgressReset,
    checkpoint,
    progress: {
      ...progress,
      currentLevel: restartLevel,
      masteredLevels: progress.masteredLevels.filter((levelId) => levelId <= checkpoint),
      understoodQuestions: progress.understoodQuestions.filter(
        (key) => Number(key.split("::")[0]) <= checkpoint
      ),
      passedTests: progress.passedTests.filter(
        (testId) => (TEST_LEVELS[testId] ?? Number.POSITIVE_INFINITY) <= checkpoint
      ),
      activeTest: null,
      currentStreak: 0,
      resets: needsProgressReset ? progress.resets + 1 : progress.resets
    }
  };
}

export function recordAttempt(progress) {
  return {
    ...progress,
    totalAttempts: progress.totalAttempts + 1,
    lastActiveAt: new Date().toISOString()
  };
}

export function recordTopicActivity(progress, topic, dateKey = localDateKey()) {
  return {
    ...progress,
    topicActivity: {
      ...(progress.topicActivity ?? {}),
      [topic]: dateKey
    },
    lastActiveAt: new Date().toISOString()
  };
}

export function recordFirstAttempt(
  progress,
  key,
  issue,
  isCorrect,
  score,
  usedHint,
  isBonus = false
) {
  const field = isBonus ? "bonusAttempts" : "questionAttempts";
  if (progress[field][key]) return progress;
  return {
    ...progress,
    [field]: {
      ...progress[field],
      [key]: { issue, isCorrect, score, usedHint, tries: 1, completed: isCorrect }
    }
  };
}

export function recordQuestionTry(
  progress,
  key,
  issue,
  optionId,
  isCorrect,
  usedHint,
  isBonus = false
) {
  const field = isBonus ? "bonusAttempts" : "questionAttempts";
  const existing = progress[field][key];
  if (existing?.completed || existing?.attemptedOptionIds?.includes(optionId)) return progress;
  const attemptedOptionIds = [...(existing?.attemptedOptionIds ?? []), optionId];
  return {
    ...progress,
    [field]: {
      ...progress[field],
      [key]: {
        issue,
        isCorrect: existing?.isCorrect ?? isCorrect,
        score: existing?.score ?? 0,
        usedHint: Boolean(existing?.usedHint || usedHint),
        tries: attemptedOptionIds.length,
        attemptedOptionIds,
        completed: false
      }
    }
  };
}

export function recordQuestionCompletion(
  progress,
  key,
  issue,
  tries,
  score,
  usedHint,
  isBonus = false
) {
  const field = isBonus ? "bonusAttempts" : "questionAttempts";
  const existing = progress[field][key];
  return {
    ...progress,
    [field]: {
      ...progress[field],
      [key]: {
        issue,
        isCorrect: existing?.isCorrect ?? tries === 1,
        score,
        usedHint: Boolean(existing?.usedHint || usedHint),
        tries,
        attemptedOptionIds: existing?.attemptedOptionIds ?? [],
        completed: true
      }
    }
  };
}

export function isTestUnlocked(progress, assessment) {
  const levelsReady = assessment.coveredLevelIds.every((levelId) =>
    progress.masteredLevels.includes(levelId)
  );
  const priorTestsReady = assessment.prerequisiteTestIds.every((testId) =>
    progress.passedTests.includes(testId)
  );
  return levelsReady && priorTestsReady;
}

export function isLevelUnlocked(progress, levelId) {
  if (levelId <= 1) return true;
  if (levelId >= 4 && !progress.passedTests.includes("test-1")) return false;
  if (levelId >= 7 && !progress.passedTests.includes("test-2")) return false;
  return progress.masteredLevels.includes(levelId - 1);
}

export function selectAssessmentQuestions(assessment, random = Math.random) {
  const shuffled = (items) => {
    const values = [...items];
    for (let index = values.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
    }
    return values;
  };
  const selected = [];
  for (const levelId of assessment.coveredLevelIds) {
    const candidates = shuffled(
      assessment.questions.filter((question) => question.levelId === levelId)
    );
    if (candidates[0]) selected.push(candidates[0]);
  }
  const selectedIds = new Set(selected.map((question) => question.id));
  const remaining = shuffled(
    assessment.questions.filter((question) => !selectedIds.has(question.id))
  );
  return shuffled([...selected, ...remaining.slice(0, assessment.questionCount - selected.length)]);
}

export function gradeAssessment(assessment, questionIds, answers) {
  const questions = questionIds
    .map((questionId) => assessment.questions.find((question) => question.id === questionId))
    .filter(Boolean);
  const byTopic = new Map();
  let correct = 0;
  const questionResults = [];
  for (const question of questions) {
    const isCorrect = answers[question.id] === question.correctOptionId;
    correct += isCorrect ? 1 : 0;
    const current = byTopic.get(question.issue) ?? { correct: 0, total: 0 };
    current.total += 1;
    current.correct += isCorrect ? 1 : 0;
    byTopic.set(question.issue, current);
    questionResults.push({
      questionId: question.id,
      issue: question.issue,
      selectedOptionId: answers[question.id] ?? null,
      correctOptionId: question.correctOptionId,
      isCorrect
    });
  }
  const percentage = questions.length ? Math.round((correct / questions.length) * 100) : 0;
  return {
    questionIds: questions.map((question) => question.id),
    answers: Object.fromEntries(
      questions.map((question) => [question.id, answers[question.id] ?? null])
    ),
    questionResults,
    correct,
    total: questions.length,
    percentage,
    passed: percentage >= assessment.passingPercentage,
    unanswered: questions.filter((question) => !answers[question.id]).length,
    topicResults: [...byTopic.entries()].map(([topic, value]) => ({ topic, ...value }))
  };
}

export function completeAssessment(progress, assessment, result, completedAt = new Date().toISOString()) {
  const passedTests = result.passed && !progress.passedTests.includes(assessment.id)
    ? [...progress.passedTests, assessment.id]
    : progress.passedTests;
  const lifetimePassedTests = result.passed && !progress.lifetimePassedTests.includes(assessment.id)
    ? [...progress.lifetimePassedTests, assessment.id]
    : progress.lifetimePassedTests;
  return {
    ...progress,
    passedTests,
    lifetimePassedTests,
    activeTest: null,
    testAttempts: {
      ...progress.testAttempts,
      [assessment.id]: [
        ...(progress.testAttempts[assessment.id] ?? []),
        { ...result, completedAt }
      ]
    },
    lastActiveAt: completedAt
  };
}

export function understandQuestion(progress, key) {
  if (progress.understoodQuestions.includes(key)) return progress;
  return { ...progress, understoodQuestions: [...progress.understoodQuestions, key] };
}

export function nextQuestionIndex(progress, level) {
  const index = level.questions.findIndex(
    (item) => !progress.understoodQuestions.includes(questionKey(level.id, item.id))
  );
  return index === -1 ? level.questions.length : index;
}

export function shuffledQuestionIds(level, random = Math.random) {
  const ids = level.questions.map((question) => question.id);
  for (let index = ids.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [ids[index], ids[swapIndex]] = [ids[swapIndex], ids[index]];
  }
  return ids;
}

export function questionOrderForVisit(progress, level, random = Math.random) {
  const shuffledIds = shuffledQuestionIds(level, random);
  const pendingIds = shuffledIds.filter(
    (questionId) => !progress.understoodQuestions.includes(questionKey(level.id, questionId))
  );
  return {
    questionIds: pendingIds.length ? pendingIds : shuffledIds,
    replay: pendingIds.length === 0
  };
}

export function levelQuestionProgress(progress, level) {
  return level.questions.filter((item) =>
    progress.understoodQuestions.includes(questionKey(level.id, item.id))
  ).length;
}

export function reconcileCurriculumProgress(progress, levels) {
  const completedLevelIds = progress.masteredLevels.filter((levelId) => {
    const level = levels.find((item) => item.id === levelId);
    return level && levelQuestionProgress(progress, level) === level.questions.length;
  });
  const reopenedLevelIds = progress.masteredLevels.filter(
    (levelId) => !completedLevelIds.includes(levelId)
  );
  if (!reopenedLevelIds.length) return { progress, changed: false, reopenedLevel: null };

  const reopenedLevel = Math.min(...reopenedLevelIds);
  return {
    changed: true,
    reopenedLevel,
    progress: {
      ...progress,
      currentLevel: Math.min(progress.currentLevel, reopenedLevel),
      masteredLevels: completedLevelIds
    }
  };
}

export function completeLevel(progress, levelId, todayKey = localDateKey()) {
  const alreadyMastered = progress.masteredLevels.includes(levelId);
  const alreadyLifetime = progress.lifetimeCompletedLevels.includes(levelId);
  const gap = calendarDayDifference(progress.lastStudyDate, todayKey);
  let currentStreak = progress.currentStreak;

  if (!alreadyMastered && progress.lastStudyDate !== todayKey) {
    currentStreak = gap === 1 ? progress.currentStreak + 1 : 1;
  }

  return {
    ...progress,
    currentLevel: Math.max(progress.currentLevel, levelId + 1),
    masteredLevels: alreadyMastered
      ? progress.masteredLevels
      : [...progress.masteredLevels, levelId].sort((a, b) => a - b),
    lifetimeCompletedLevels: alreadyLifetime
      ? progress.lifetimeCompletedLevels
      : [...progress.lifetimeCompletedLevels, levelId].sort((a, b) => a - b),
    currentStreak,
    longestStreak: Math.max(progress.longestStreak, currentStreak),
    lastStudyDate: alreadyMastered ? progress.lastStudyDate : todayKey,
    lastActiveAt: new Date().toISOString()
  };
}

export function completeBonus(progress, questionId) {
  return {
    ...progress,
    bonusCompletions: progress.bonusCompletions.includes(questionId)
      ? progress.bonusCompletions
      : [...progress.bonusCompletions, questionId],
    lastActiveAt: new Date().toISOString()
  };
}

export function progressStats(progress, levels) {
  const attempts = Object.values(progress.questionAttempts).filter((attempt) => attempt.completed !== false);
  const correctCount = attempts.filter((attempt) => attempt.isCorrect).length;
  const totalScore = attempts.reduce((sum, attempt) => sum + attempt.score, 0);
  const accuracy = attempts.length ? Math.round((correctCount / attempts.length) * 100) : 0;
  const averageScore = attempts.length ? Math.round(totalScore / attempts.length) : 0;
  const issueMap = new Map();

  for (const attempt of attempts) {
    const current = issueMap.get(attempt.issue) ?? { correct: 0, count: 0, misses: 0 };
    current.count += 1;
    current.correct += attempt.isCorrect ? 1 : 0;
    current.misses += attempt.isCorrect ? 0 : 1;
    issueMap.set(attempt.issue, current);
  }

  const topicOrder = new Map(levels.map((item, index) => [item.topic, index]));
  const issueRows = [...issueMap.entries()]
    .map(([name, value]) => ({
      name,
      percentage: Math.round((value.correct / value.count) * 100),
      count: value.count,
      misses: value.misses
    }))
    .sort(
      (a, b) =>
        b.misses - a.misses ||
        a.percentage - b.percentage ||
        topicOrder.get(a.name) - topicOrder.get(b.name)
    );

  return {
    accuracy,
    averageScore,
    attempted: attempts.length,
    correctCount,
    issueRows,
    topIssues: issueRows.filter((row) => row.misses > 0).slice(0, 5),
    weakestIssue: issueRows[0] ?? null,
    strongestIssue: [...issueRows].sort((a, b) => b.percentage - a.percentage)[0] ?? null
  };
}

export function normalizeProgress(value) {
  const fallback = freshProgress();
  if (!value || typeof value !== "object" || ![2, 3].includes(value.version)) return fallback;
  const normalizeAttempts = (attempts, isBonus = false) => Object.fromEntries(
    Object.entries(attempts && typeof attempts === "object" ? attempts : {}).map(([key, attempt]) => [
      key,
      {
        ...attempt,
        tries: Number(attempt.tries) || (attempt.isCorrect ? 1 : 2),
        attemptedOptionIds: Array.isArray(attempt.attemptedOptionIds)
          ? attempt.attemptedOptionIds
          : [],
        completed: attempt.completed ?? (isBonus
          ? (Array.isArray(value.bonusCompletions) && value.bonusCompletions.includes(key))
          : (Array.isArray(value.understoodQuestions) && value.understoodQuestions.includes(key)))
      }
    ])
  );
  return {
    ...fallback,
    ...value,
    version: 3,
    masteredLevels: Array.isArray(value.masteredLevels) ? value.masteredLevels : [],
    lifetimeCompletedLevels: Array.isArray(value.lifetimeCompletedLevels)
      ? value.lifetimeCompletedLevels
      : [],
    understoodQuestions: Array.isArray(value.understoodQuestions)
      ? value.understoodQuestions
      : [],
    bonusCompletions: Array.isArray(value.bonusCompletions) ? value.bonusCompletions : [],
    hintQuestions: Array.isArray(value.hintQuestions) ? value.hintQuestions : [],
    passedTests: Array.isArray(value.passedTests) ? value.passedTests : [],
    lifetimePassedTests: Array.isArray(value.lifetimePassedTests)
      ? value.lifetimePassedTests
      : [],
    testAttempts: value.testAttempts && typeof value.testAttempts === "object"
      ? value.testAttempts
      : {},
    activeTest: value.activeTest && typeof value.activeTest === "object"
      ? value.activeTest
      : null,
    topicActivity: value.topicActivity && typeof value.topicActivity === "object"
      ? value.topicActivity
      : {},
    questionAttempts: normalizeAttempts(value.questionAttempts),
    bonusAttempts: normalizeAttempts(value.bonusAttempts, true)
  };
}
