export const STORAGE_KEY = "review-path-progress-v2";
export const INACTIVITY_DAYS = 7;
export const CHECKPOINTS = [5, 10];

export function freshProgress() {
  return {
    version: 2,
    currentLevel: 1,
    masteredLevels: [],
    lifetimeCompletedLevels: [],
    understoodQuestions: [],
    questionAttempts: {},
    bonusAttempts: {},
    bonusCompletions: [],
    hintQuestions: [],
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

export function scoreOption(option, usedHint = false) {
  const breakdown = { ...option.scores };
  const raw = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  return {
    breakdown,
    raw,
    final: usedHint ? Math.round(raw * 0.85) : raw,
    coachAssisted: usedHint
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
      [key]: { issue, isCorrect, score, usedHint }
    }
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
  const attempts = Object.values(progress.questionAttempts);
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
  if (!value || typeof value !== "object" || value.version !== 2) return fallback;
  return {
    ...fallback,
    ...value,
    masteredLevels: Array.isArray(value.masteredLevels) ? value.masteredLevels : [],
    lifetimeCompletedLevels: Array.isArray(value.lifetimeCompletedLevels)
      ? value.lifetimeCompletedLevels
      : [],
    understoodQuestions: Array.isArray(value.understoodQuestions)
      ? value.understoodQuestions
      : [],
    bonusCompletions: Array.isArray(value.bonusCompletions) ? value.bonusCompletions : [],
    hintQuestions: Array.isArray(value.hintQuestions) ? value.hintQuestions : [],
    questionAttempts:
      value.questionAttempts && typeof value.questionAttempts === "object"
        ? value.questionAttempts
        : {},
    bonusAttempts:
      value.bonusAttempts && typeof value.bonusAttempts === "object" ? value.bonusAttempts : {}
  };
}
