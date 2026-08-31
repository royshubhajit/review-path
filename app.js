import { REVIEW_LEVELS, findPracticeQuestions } from "./levels.js";
import { CURRICULUM_TESTS, findCurriculumTest, testAfterLevel } from "./assessments.js";
import { conceptArticleFor } from "./concept-articles.js";
import {
  NOTIFICATION_STORAGE_KEY,
  freshNotificationState,
  localDateKey,
  normalizeNotificationState,
  pruneNotificationState,
  resetNotificationBadge
} from "./notifications.js";
import {
  STORAGE_KEY,
  TOPIC_ROUND_SIZE,
  applyInactivityReset,
  completeBonus,
  completeAssessment,
  completeLevel,
  freshProgress,
  gradeAssessment,
  isLevelUnlocked,
  isTestUnlocked,
  levelQuestionProgress,
  recordTopicActivity,
  normalizeProgress,
  progressStats,
  questionOrderForVisit,
  questionKey,
  reconcileCurriculumProgress,
  recordAttempt,
  recordQuestionCompletion,
  recordQuestionTry,
  scoreOption,
  scoreForTries,
  selectAssessmentQuestions,
  topicScore,
  understandQuestion
} from "./logic.js";

const app = document.querySelector("#app");
const celebration = document.querySelector("#celebration");

let view = "home";
let mode = "main";
let activeLevelId = 1;
let activeQuestionIndex = 0;
let activeQuestionOrder = [];
let activeReviewReplay = false;
let activeBonusQuestion = null;
let activePracticeQuestions = [];
let activePracticeIndex = 0;
let activeAssessmentId = null;
let assessmentPhase = "intro";
let activeTestResult = null;
let assessmentTimerId = null;
let articleModalQuestionId = null;
let session = newSession();
let resetNotice = null;
let progress = loadProgress();
let notificationState = loadNotificationState();
let notificationNotice = null;
let notificationServerState = "checking";
let progressSyncTimerId = null;
const DEVICE_STORAGE_KEY = "review-path-device-v1";
const REMINDER_TIME_ZONE = "Asia/Kolkata";
const deviceId = loadDeviceId();
const TOTAL_CORE_QUESTIONS = REVIEW_LEVELS.length * TOPIC_ROUND_SIZE;

const curriculumResult = reconcileCurriculumProgress(progress, REVIEW_LEVELS);
progress = curriculumResult.progress;
if (curriculumResult.changed) {
  resetNotice =
    "This path has refreshed review pools. Your previous answers and lifetime results are saved; continue from Level " +
    curriculumResult.reopenedLevel +
    " to complete the new material.";
}

const inactivityResult = applyInactivityReset(progress);
progress = inactivityResult.progress;
if (inactivityResult.reset) {
  const checkpointLabel = inactivityResult.checkpoint
    ? "Checkpoint " + inactivityResult.checkpoint
    : "the beginning";
  resetNotice =
    "Welcome back. Your active path restarted from " +
    checkpointLabel +
    " after seven inactive days. Lifetime results remain in Insights.";
}
if (curriculumResult.changed || inactivityResult.reset) saveProgress();

if (progress.activeTest) {
  const resumedAssessment = findCurriculumTest(progress.activeTest.testId);
  if (resumedAssessment) {
    activeAssessmentId = resumedAssessment.id;
    view = "test";
    if (Date.now() >= progress.activeTest.expiresAt) {
      activeTestResult = gradeAssessment(
        resumedAssessment,
        progress.activeTest.questionIds,
        progress.activeTest.answers
      );
      activeTestResult.timedOut = true;
      progress = completeAssessment(progress, resumedAssessment, activeTestResult);
      assessmentPhase = "results";
      saveProgress();
    } else {
      assessmentPhase = "running";
    }
  }
}

notificationState = resetNotificationBadge(pruneNotificationState(notificationState));
saveNotificationState();
render();
void initializeNotifications();
queueProgressSync(0);
window.addEventListener("online", () => {
  void initializeNotifications();
  queueProgressSync(0);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  notificationState = resetNotificationBadge(notificationState);
  saveNotificationState();
  void clearNotificationBadge();
  queueProgressSync(0);
  render();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && articleModalQuestionId) closeArticleModal();
});

function newSession() {
  return {
    selectedId: null,
    selectedScore: null,
    usedHint: false,
    attemptedOptionIds: [],
    explanation: false,
    codeView: "improved",
    expandedWrongIds: [],
    levelComplete: false,
    bonusComplete: false
  };
}

function loadProgress() {
  try {
    return normalizeProgress(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return freshProgress();
  }
}

function loadDeviceId() {
  const saved = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (/^[A-Za-z0-9_-]{20,96}$/.test(saved ?? "")) return saved;
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const generated = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(DEVICE_STORAGE_KEY, generated);
  return generated;
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  queueProgressSync();
}

function loadNotificationState() {
  try {
    return normalizeNotificationState(JSON.parse(localStorage.getItem(NOTIFICATION_STORAGE_KEY)));
  } catch {
    return freshNotificationState();
  }
}

function saveNotificationState() {
  localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(notificationState));
}

function notificationPermission() {
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

function isIosDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandaloneInstall() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) throw new Error("Service workers are not supported");
  return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

async function clearNotificationBadge() {
  if (typeof navigator.clearAppBadge === "function") {
    try {
      await navigator.clearAppBadge();
    } catch {
      // The service worker cache still clears the badge on the next message.
    }
  }
  const registration = await navigator.serviceWorker?.getRegistration?.();
  registration?.active?.postMessage({ type: "CLEAR_BADGE" });
}

function reminderProgressSummary() {
  const today = localDateKey();
  const practicedTopics = REVIEW_LEVELS
    .filter((level) => progress.topicActivity?.[level.topic] === today)
    .map((level) => level.topic);
  const next = nextCurriculumStep();
  const currentStep = next.type === "level"
    ? next.level.topic
    : next.type === "test"
      ? next.assessment.title
      : "L6 reliability review";
  const stats = progressStats(progress, REVIEW_LEVELS);
  return {
    deviceId,
    practicedToday: practicedTopics.length > 0,
    practicedTopics,
    currentLevel: next.type === "level" ? next.level.id : Math.min(progress.currentLevel, 10),
    currentStep,
    averageScore: stats.averageScore,
    timeZone: REMINDER_TIME_ZONE
  };
}

function queueProgressSync(delay = 600) {
  window.clearTimeout(progressSyncTimerId);
  progressSyncTimerId = window.setTimeout(() => void syncProgressToServer(), delay);
}

async function syncProgressToServer() {
  if (!navigator.onLine) return;
  try {
    const response = await fetch("/api/activity", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(reminderProgressSummary()),
      keepalive: true
    });
    if (response.status === 503 && notificationServerState === "checking") {
      notificationServerState = "unconfigured";
      if (view === "home") render();
    }
  } catch {
    // Offline progress remains local and is retried when the app becomes visible or online.
  }
}

async function registerSubscriptionWithServer(subscription) {
  const response = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...reminderProgressSummary(),
      subscription: subscription.toJSON()
    })
  });
  if (!response.ok) throw new Error("Server subscription failed");
}

async function initializeNotifications() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || typeof Notification === "undefined") {
    notificationServerState = "unsupported";
    if (view === "home") render();
    return;
  }
  try {
    const registration = await registerServiceWorker();
    await clearNotificationBadge();
    if (Notification.permission === "denied") {
      notificationServerState = "blocked";
    } else if (isIosDevice() && !isStandaloneInstall()) {
      notificationServerState = "needs-install";
    } else if (Notification.permission !== "granted") {
      notificationServerState = "off";
    } else {
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await registerSubscriptionWithServer(subscription);
        notificationServerState = "ready";
      } else {
        notificationServerState = "off";
      }
    }
  } catch {
    notificationServerState = "unconfigured";
  }
  if (view === "home") render();
}

async function enableNotifications() {
  if (isIosDevice() && !isStandaloneInstall()) {
    notificationServerState = "needs-install";
    notificationNotice = "On iPhone, add Review Path to your Home Screen first. Open that installed app, then tap Enable again.";
    render();
    return;
  }
  if (notificationPermission() === "unsupported") {
    notificationServerState = "unsupported";
    notificationNotice = notificationPermissionNotice("unsupported");
    render();
    return;
  }
  try {
    const permission = Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
    if (permission !== "granted") {
      notificationServerState = permission === "denied" ? "blocked" : "off";
      notificationNotice = notificationPermissionNotice(permission);
      render();
      return;
    }
    const registration = await registerServiceWorker();
    const keyResponse = await fetch("/api/push/key");
    if (!keyResponse.ok) throw new Error("Push server is not configured");
    const { publicKey } = await keyResponse.json();
    let subscription = await registration.pushManager.getSubscription();
    subscription ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });
    await registerSubscriptionWithServer(subscription);
    await syncProgressToServer();
    notificationServerState = "ready";
    notificationNotice = "Server reminders are on. They can arrive while Review Path is in the background or closed, and stop after you practise that day.";
  } catch {
    notificationServerState = "unconfigured";
    notificationNotice = "Server reminders could not be enabled yet. The learning app still works normally.";
  }
  render();
}

function notificationPermissionNotice(permission) {
  if (permission === "unsupported") {
    return "This browser does not support Web Push. On iPhone, install Review Path from Safari on iOS 16.4 or later.";
  }
  if (permission === "denied") {
    return "Notifications are blocked. Open Safari settings for Review Path and allow notifications, then return here.";
  }
  if (permission !== "granted") return "Notifications stay off until you allow them from this device.";
  return "Server reminders are on for this device.";
}

async function sendTestNotification() {
  if (notificationServerState !== "ready") {
    notificationNotice = "Enable server reminders first, then send the test.";
    render();
    return;
  }
  try {
    const response = await fetch("/api/push/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deviceId })
    });
    if (!response.ok) throw new Error("Test push failed");
    notificationNotice = "Server test sent. Lock the iPhone or close Review Path to confirm background delivery.";
  } catch {
    notificationNotice = "The server test could not be delivered. Enable reminders again to refresh this device’s subscription.";
    notificationServerState = "off";
  }
  render();
}

function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replaceAll("-", "+").replaceAll("_", "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function render() {
  if (view === "test") {
    app.innerHTML = renderAssessmentFlow();
  } else if (view === "learn") {
    app.innerHTML = renderLearningFlow();
  } else if (view === "stats") {
    app.innerHTML = renderStats();
  } else {
    app.innerHTML = renderHome();
  }
  bindInteractions();
  ensureAssessmentTimer();
}

function renderShell(content, activeView, hideNav = false) {
  return `
    <main class="app-shell ${hideNav ? "focused-shell" : ""}">
      ${content}
    </main>
    ${
      hideNav
        ? ""
        : `<nav class="bottom-nav" aria-label="Primary navigation">
            ${navButton("home", "Home", homeIcon(), activeView)}
            ${navButton("learn", "Review", reviewIcon(), activeView)}
            ${navButton("stats", "Insights", chartIcon(), activeView)}
          </nav>`
    }
  `;
}

function navButton(target, label, icon, activeView) {
  const active = target === activeView;
  return `
    <button class="nav-item ${active ? "active" : ""}" data-view="${target}" aria-current="${
      active ? "page" : "false"
    }">
      ${icon}<span>${label}</span>
    </button>
  `;
}

function renderHome() {
  const stats = progressStats(progress, REVIEW_LEVELS);
  const completed = progress.masteredLevels.length;
  const completedTests = progress.passedTests.length;
  const percentage = Math.round(((completed + completedTests) / 13) * 100);
  const step = nextCurriculumStep();
  const allComplete = step.type === "complete";
  const currentLevel = step.type === "level" ? step.level : REVIEW_LEVELS.at(-1);
  const questionCount = step.type === "level" ? levelQuestionProgress(progress, currentLevel) : 0;
  const heroTitle = step.type === "test"
    ? step.resume ? "Your timed test is running." : "A curriculum gate is ready."
    : allComplete
      ? "Curriculum complete."
      : "Level " + currentLevel.id + " is ready.";
  const heroDetail = step.type === "test"
    ? "15 questions · 30 minutes · 70% to pass"
    : allComplete
      ? "Ten topics and all three curriculum tests passed."
      : escapeHtml(currentLevel.topic) + " · Question " + Math.min(questionCount + 1, TOPIC_ROUND_SIZE) + " of " + TOPIC_ROUND_SIZE + " · selected from " + currentLevel.questions.length;
  const primaryAction = step.type === "test"
    ? `<button class="primary-button continue-button" data-assessment="${step.assessment.id}">
        <span>${step.resume ? "Resume timed test" : "Start curriculum gate"}</span><span aria-hidden="true">→</span>
      </button>`
    : `<button class="primary-button continue-button" data-level="${currentLevel.id}">
        <span>${allComplete ? "Replay reliability" : questionCount ? "Continue this topic" : "Start this topic"}</span><span aria-hidden="true">→</span>
      </button>`;

  return renderShell(
    `
      <header class="topbar">
        <a class="brand" href="#" data-view="home" aria-label="Review Path home">
          <span class="brand-mark">&lt;/&gt;</span><span>Review Path</span>
        </a>
        <div class="home-actions">
          <div class="streak-pill" aria-label="${progress.currentStreak} day streak">
            <span aria-hidden="true">◆</span> ${progress.currentStreak} day
          </div>
          ${notificationButton()}
        </div>
      </header>

      <section class="home-hero">
        <div class="hero-copy">
          <p class="eyebrow">${step.type === "test" ? "CURRICULUM CHECKPOINT" : "TODAY · ONE REVIEW UNDER 3 MIN"}</p>
          <h1>${heroTitle}</h1>
          <p>${heroDetail}</p>
        </div>
        <div class="progress-ring" style="--progress: ${percentage * 3.6}deg" aria-label="${percentage}% complete">
          <span>${completed + completedTests}</span><small>/ 13 milestones</small>
        </div>
      </section>

      ${
        resetNotice
          ? `<aside class="notice-card"><span>↻</span><p>${escapeHtml(resetNotice)}</p><button data-action="dismiss-notice" aria-label="Dismiss">×</button></aside>`
          : ""
      }
      ${
        notificationNotice
          ? `<aside class="notice-card reminder-notice"><span>◌</span><p>${escapeHtml(notificationNotice)}</p><button data-action="dismiss-notification-notice" aria-label="Dismiss">×</button></aside>`
          : ""
      }

      <section class="metric-grid" aria-label="Current statistics">
        ${metricCard("First-try", stats.accuracy + "%", "accuracy")}
        ${metricCard("Best streak", progress.longestStreak + "d", "consistency")}
        <article class="metric-card score-metric">
          <p>Score</p><strong>${stats.averageScore}/100</strong><span>${escapeHtml(practiceMessage(stats.averageScore, stats.attempted))}</span>
        </article>
      </section>

      ${primaryAction}

      <section class="section-block">
        <div class="section-heading">
          <div><p class="eyebrow">YOUR PATH</p><h2>Topics + curriculum tests</h2></div>
          <span>${completed}/10 · ${completedTests}/3</span>
        </div>
        <div class="topic-list">
          ${REVIEW_LEVELS.map((item) => {
            const assessment = testAfterLevel(item.id);
            return renderTopicRow(item) + (assessment ? renderTestRow(assessment) : "");
          }).join("")}
        </div>
      </section>

      ${renderNotificationModule()}

      <section class="coach-card">
        <div class="coach-icon">?</div>
        <div>
          <p class="eyebrow">MASTERY MODEL</p>
          <h3>Scores reward earlier recognition</h3>
          <p>Distinct tries score 100, 50, 25, then 0. Tests gate the next curriculum section.</p>
        </div>
      </section>
    `,
    "home"
  );
}

function nextCurriculumStep() {
  if (progress.activeTest) {
    const assessment = findCurriculumTest(progress.activeTest.testId);
    if (assessment) return { type: "test", assessment, resume: true };
  }
  for (const assessment of CURRICULUM_TESTS) {
    if (!progress.passedTests.includes(assessment.id) && isTestUnlocked(progress, assessment)) {
      return { type: "test", assessment, resume: false };
    }
  }
  const level = REVIEW_LEVELS.find(
    (item) => !progress.masteredLevels.includes(item.id) && isLevelUnlocked(progress, item.id)
  );
  return level ? { type: "level", level } : { type: "complete" };
}

function metricCard(label, value, detail) {
  return `<article class="metric-card"><p>${label}</p><strong>${value}</strong><span>${detail}</span></article>`;
}

function practiceMessage(score, attempted) {
  if (!attempted) return "Start with one coached review";
  if (score >= 90) return "Sharp signal · keep it warm";
  if (score >= 70) return "Good base · revisit one weak topic";
  if (score >= 40) return "Build recognition with coaching";
  return "Use a practice set to rebuild the basics";
}

function notificationButton() {
  const label = notificationServerState === "ready" ? "Server reminders on" : "Daily reminders";
  return `<button class="notification-button" data-action="enable-notifications" aria-label="${label}">
    <span aria-hidden="true">◌</span>${notificationState.badgeCount ? `<b>${notificationState.badgeCount}</b>` : ""}
  </button>`;
}

function renderNotificationModule() {
  const status = {
    checking: "Checking server push…",
    ready: "On · Upstash-backed server delivery",
    blocked: "Blocked · enable in iPhone Settings",
    unsupported: "Requires an iOS 16.4+ Home Screen app",
    "needs-install": "Add to Home Screen, then enable",
    unconfigured: "Server connection is not configured yet",
    off: "Tap Enable to register this device"
  }[notificationServerState] ?? "Tap Enable to register this device";
  const ready = notificationServerState === "ready";
  return `
    <section class="reminder-card">
      <div class="reminder-icon" aria-hidden="true">◌</div>
      <div class="reminder-copy"><p class="eyebrow">SERVER COACH REMINDERS</p><h3>Reach you even when the app is closed</h3><p>QStash checks at 9am, 4pm, and 10pm IST. Redis records today’s activity, so later reminders stop after you practise.</p><small>${status}</small></div>
      <div class="reminder-actions">
        <button class="reminder-action" data-action="enable-notifications">${ready ? "Refresh" : "Enable"}</button>
        <button class="reminder-test-action" data-action="test-notification" ${ready ? "" : "disabled"}>Send test</button>
      </div>
    </section>
  `;
}

function renderTopicRow(level) {
  const mastered = progress.masteredLevels.includes(level.id);
  const unlocked = isLevelUnlocked(progress, level.id) || mastered;
  const score = topicScore(progress, level);
  const next = nextCurriculumStep();
  const current = next.type === "level" && next.level.id === level.id;
  return `
    <button class="topic-row ${mastered ? "mastered" : current ? "current" : ""}" data-level="${level.id}" ${
      unlocked ? "" : "disabled"
    }>
      <span class="topic-number">${mastered ? "✓" : level.id}</span>
      <span class="topic-copy">
        <strong>${escapeHtml(level.topic)}</strong>
        <small>${escapeHtml(level.description)} · ${score.attempted}/${score.total} reviewed · ${level.questions.length} in pool</small>
      </span>
      <span class="topic-progress" aria-label="${score.score} out of 100 average score">${score.score}/100</span>
    </button>
  `;
}

function renderTestRow(assessment) {
  const passed = progress.passedTests.includes(assessment.id);
  const unlocked = isTestUnlocked(progress, assessment);
  const active = progress.activeTest?.testId === assessment.id;
  const next = nextCurriculumStep();
  const current = next.type === "test" && next.assessment.id === assessment.id;
  const attempts = progress.testAttempts[assessment.id] ?? [];
  const lastAttempt = attempts.at(-1);
  const passingAttempt = [...attempts].reverse().find((attempt) => attempt.passed);
  const label = passed
    ? `Passed · ${passingAttempt?.percentage ?? 100}%`
    : active
      ? "In progress · timer running"
      : current
        ? "Next step · 15 questions · 30m"
        : lastAttempt
          ? `Retry · last score ${lastAttempt.percentage}%`
        : unlocked
          ? "Unlocked · 15 questions"
          : `Complete topics 1–${assessment.afterLevel}`;
  return `
    <button class="topic-row test-row ${passed ? "mastered" : current ? "current" : ""}" data-assessment="${assessment.id}" ${
      unlocked || passed || active ? "" : "disabled"
    }>
      <span class="topic-number">${passed ? "✓" : "T"}</span>
      <span class="topic-copy"><strong>${escapeHtml(assessment.title)}</strong><small>${label}</small></span>
      <span class="topic-progress">${passed ? "PASS" : "30m"}</span>
    </button>
  `;
}

function renderLearningFlow() {
  if (session.levelComplete) return renderLevelComplete();
  if (session.bonusComplete) return renderBonusComplete();
  if (session.explanation) return renderExplanation();
  return renderQuestion();
}

function activeContext() {
  if (mode === "bonus") {
    const question = activePracticeQuestions[activePracticeIndex] ?? activeBonusQuestion;
    return {
      level: null,
      question,
      questionIndex: activePracticeIndex,
      total: activePracticeQuestions.length || 1
    };
  }
  const level = REVIEW_LEVELS.find((item) => item.id === activeLevelId) ?? REVIEW_LEVELS[0];
  const questionId = activeQuestionOrder[activeQuestionIndex] ?? level.questions[0].id;
  const completedCount = levelQuestionProgress(progress, level);
  return {
    level,
    question: level.questions.find((item) => item.id === questionId) ?? level.questions[0],
    questionIndex: activeReviewReplay ? activeQuestionIndex : completedCount,
    total: TOPIC_ROUND_SIZE
  };
}

function renderQuestion() {
  const { level, question, questionIndex, total } = activeContext();
  const selectedOption = question.options.find((option) => option.id === session.selectedId);
  const isBonus = mode === "bonus";
  const progressPercent = isBonus
    ? ((questionIndex + 1) / total) * 100
    : ((REVIEW_LEVELS.slice(0, level.id - 1).reduce(
        (sum) => sum + TOPIC_ROUND_SIZE,
        0
      ) + questionIndex + 1) /
        TOTAL_CORE_QUESTIONS) *
      100;

  return renderShell(
    `
      <header class="lesson-topbar">
        <button class="icon-button" data-view="${isBonus ? "stats" : "home"}" aria-label="Close review">×</button>
        <div class="lesson-progress" aria-label="Question progress"><span style="width: ${progressPercent}%"></span></div>
        <span class="timer-pill">≤ ${Math.ceil(question.seconds / 60)}m</span>
      </header>

      <section class="lesson-heading">
        <p class="eyebrow">${
          isBonus
          ? "COACHING PRACTICE · " + escapeHtml(question.issue.toUpperCase()) + " · " + (questionIndex + 1) + "/" + total
            : "LEVEL " + level.id + " · " + escapeHtml(level.topic.toUpperCase()) + " · " + (questionIndex + 1) + "/" + total
        }</p>
        <h1>${escapeHtml(question.title)}</h1>
        <p>${escapeHtml(question.context)}</p>
        ${renderQuestionDots(questionIndex, total)}
      </section>

      <section class="code-card" aria-label="Python change to review">
        <div class="code-toolbar">
          <span><i class="dot red"></i><i class="dot amber"></i><i class="dot green"></i></span>
          <strong>change.py</strong><span class="language-chip">PY</span>
        </div>
        <pre><code>${escapeHtml(question.code)}</code></pre>
      </section>

      <section class="review-panel">
        <div class="question-row">
          <div><p class="eyebrow">YOUR REVIEW</p><h2>${escapeHtml(question.question)}</h2></div>
          ${
            session.usedHint
              ? `<span class="coach-used">Coach used</span>`
              : `<button class="coach-button" data-action="hint">?<span>Coach</span></button>`
          }
        </div>
        ${session.usedHint ? `<aside class="hint-card"><strong>Coach</strong><p>${escapeHtml(question.hint)}</p></aside>` : ""}
        ${isBonus ? `<aside class="practice-coach-tip"><strong>Coach mode</strong><p>Pause on the contract, predict the failure, then choose the smallest safe review.</p></aside>` : ""}
        <div class="answer-list">
          ${question.options.map((option, index) => renderOption(option, index, selectedOption, session.attemptedOptionIds)).join("")}
        </div>
        ${selectedOption ? renderRetry(selectedOption) : ""}
      </section>
    `,
    "learn"
  );
}

function renderQuestionDots(current, total) {
  return `<div class="question-dots" aria-label="Question ${current + 1} of ${total}">
    ${Array.from({ length: total }, (_, index) => `<i class="${index < current ? "done" : index === current ? "active" : ""}"></i>`).join("")}
  </div>`;
}

function renderOption(option, index, selectedOption, attemptedOptionIds) {
  const selected = selectedOption?.id === option.id;
  const attempted = attemptedOptionIds.includes(option.id);
  return `
    <button class="answer-option ${attempted ? "incorrect" : ""}" data-option="${option.id}" ${attempted ? "disabled" : ""}>
      <span class="option-key">${String.fromCharCode(65 + index)}</span>
      <span>${escapeHtml(option.text)}</span>
      <span class="option-state" aria-hidden="true">${attempted ? "×" : ""}</span>
    </button>
  `;
}

function renderRetry(option) {
  const tries = session.attemptedOptionIds.length;
  const nextScore = scoreForTries(tries + 1);
  return `
    <article class="feedback-card retry">
      <div class="feedback-title">
        <div><p class="eyebrow">REVIEW AGAIN</p><h3>Try ${tries + 1} next · up to ${nextScore}/100</h3></div>
        <span>↻</span>
      </div>
      <p>${escapeHtml(option.feedback)} Try another answer; the explanation remains hidden until you identify the strongest review.</p>
    </article>
  `;
}

function renderExplanation() {
  const { level, question, questionIndex, total } = activeContext();
  const answer = question.options.find((option) => option.id === question.correctOptionId);
  const isBonus = mode === "bonus";
  const score = session.selectedScore;
  return renderShell(
    `
      <header class="lesson-topbar">
        <button class="icon-button" data-view="${isBonus ? "stats" : "home"}" aria-label="Close explanation">×</button>
        <div class="lesson-progress"><span style="width: ${((questionIndex + 1) / total) * 100}%"></span></div>
        <span class="answer-status">✓ Right</span>
      </header>

      <section class="answer-hero">
        <div class="answer-check">✓</div>
        <p class="eyebrow">${isBonus ? "COACHING PRACTICE · " + escapeHtml(question.issue.toUpperCase()) + " · " + (questionIndex + 1) + "/" + total : escapeHtml(level.topic.toUpperCase()) + " · " + (questionIndex + 1) + "/" + total}</p>
        <h1>Why this is right</h1>
        <p>${escapeHtml(question.explanation)}</p>
      </section>

      <section class="answer-review-card">
        <p class="eyebrow">STRONG REVIEW COMMENT</p>
        <blockquote>${escapeHtml(answer.text)}</blockquote>
      </section>

      ${renderWrongAnswerReviews(question)}

      ${renderCodeComparison(question)}

      <button class="secondary-button article-read-more" data-article-question="${escapeHtml(question.id)}">
        <span>Read more about this concept</span><span aria-hidden="true">↗</span>
      </button>

      <section class="principle explanation-principle">
        <strong>KEEP THIS PRINCIPLE</strong><p>${escapeHtml(question.principle)}</p>
      </section>

      <section class="answer-score-card">
        <div><p>Try-based score</p><strong>${score.final}/100</strong></div>
        <span>${score.tries === 1 ? "First try" : score.tries + " tries"}${score.coachAssisted ? " · Coach used" : ""}</span>
      </section>

      <button class="primary-button understand-button" data-action="understand">
        <span>I understand</span><span>→</span>
      </button>
      ${renderArticleModal(articleModalQuestionId)}
    `,
    "learn",
    true
  );
}

function renderCodeComparison(question) {
  const showOriginal = session.codeView === "original";
  const label = showOriginal ? "ORIGINAL" : "IMPROVED";
  const code = showOriginal ? question.code : question.correctedCode;
  return `
    <section class="code-comparison" aria-label="Original and improved Python comparison">
      <div class="comparison-switcher" role="group" aria-label="Choose code version">
        <button class="comparison-tab ${showOriginal ? "active" : ""}" data-code-view="original" aria-pressed="${showOriginal}">Original</button>
        <button class="comparison-tab ${showOriginal ? "" : "active"}" data-code-view="improved" aria-pressed="${!showOriginal}">Improved</button>
      </div>
      <section class="code-card corrected-code" aria-label="${label.toLowerCase()} Python approach">
        <div class="code-toolbar">
          <span class="fixed-label">${label}</span><strong>change.py</strong><span class="language-chip">PY</span>
        </div>
        <pre><code>${escapeHtml(code)}</code></pre>
      </section>
    </section>
  `;
}

function renderArticleModal(questionId) {
  if (!questionId) return "";
  const article = conceptArticleFor(questionId);
  const question = findQuestionForGuide(questionId);
  const keyPoints = Array.isArray(article?.keyPoints) ? article.keyPoints : [];
  return `
    <div class="article-modal-backdrop" data-action="close-article-backdrop">
      <section class="article-modal" role="dialog" aria-modal="true" aria-labelledby="article-modal-title" tabindex="-1">
        <header class="article-modal-header">
          <div><p class="eyebrow">CONCEPT GUIDE</p><h2 id="article-modal-title">${escapeHtml(article?.title ?? "Concept guide")}</h2></div>
          <button class="icon-button article-close" data-action="close-article" aria-label="Close concept guide">×</button>
        </header>
        ${article
          ? `<p class="article-intro">${escapeHtml(article.intro ?? "")}</p>
            ${keyPoints.length ? `<section class="article-key-points"><h3>Key points</h3><ul>${keyPoints.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul></section>` : ""}
            ${question?.context ? `<section class="article-depth"><h3>Why it matters in this review</h3><p>${escapeHtml(question.context)}</p><p>${escapeHtml(question.explanation ?? "")}</p></section>` : ""}
            ${article.example ? `<section class="article-example"><h3>Example</h3><pre><code>${escapeHtml(article.example.code ?? "")}</code></pre><p>${escapeHtml(article.example.explanation ?? "")}</p></section>` : ""}
            ${question?.answer ? `<section class="article-review-comment"><h3>What a strong review comment sounds like</h3><blockquote>${escapeHtml(question.answer)}</blockquote></section>` : ""}
            ${article.reviewLens ? `<aside class="article-review-lens"><strong>How to spot and review it</strong><p>${escapeHtml(article.reviewLens)}</p></aside>` : ""}
            ${question?.principle ? `<aside class="article-thumb-rule"><strong>Reusable L6 thumb rule</strong><p>${escapeHtml(question.principle)}</p></aside>` : ""}`
          : `<p class="article-intro">There is no extended guide for this question yet. The explanation above is the complete review for now.</p>`}
      </section>
    </div>
  `;
}

function findQuestionForGuide(questionId) {
  for (const level of REVIEW_LEVELS) {
    const question = [...level.questions, level.bonus].find((item) => item.id === questionId);
    if (question) return question;
  }
  return CURRICULUM_TESTS
    .flatMap((assessment) => assessment.questions)
    .find((question) => question.id === questionId) ?? null;
}

function renderWrongAnswerReviews(question) {
  const wrongOptions = question.options.filter((option) => option.id !== question.correctOptionId);
  return `
    <section class="wrong-answer-review" aria-labelledby="wrong-answer-title">
      <p class="eyebrow">COMPARE THE ALTERNATIVES</p>
      <h2 id="wrong-answer-title">Why the other reviews fall short</h2>
      <p>Tap each answer to see the specific reasoning it misses.</p>
      <div class="wrong-answer-list">
        ${wrongOptions
          .map((option) => {
            const optionIndex = question.options.findIndex((item) => item.id === option.id);
            const expanded = session.expandedWrongIds.includes(option.id);
            return `
              <article class="wrong-answer-item ${expanded ? "expanded" : ""}">
                <button data-wrong-option="${option.id}" aria-expanded="${expanded}">
                  <span class="option-key">${String.fromCharCode(65 + optionIndex)}</span>
                  <span>${escapeHtml(option.text)}</span>
                  <i aria-hidden="true">${expanded ? "−" : "+"}</i>
                </button>
                ${expanded ? `<p>${escapeHtml(option.feedback)}</p>` : ""}
              </article>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

function renderLevelComplete() {
  const level = REVIEW_LEVELS.find((item) => item.id === activeLevelId);
  const assessment = testAfterLevel(level.id);
  const needsAssessment = assessment && !progress.passedTests.includes(assessment.id);
  return renderShell(
    `
      <section class="coach-complete" role="dialog" aria-modal="true" aria-labelledby="coach-title">
        <header class="coach-complete-top">
          <span>LEVEL ${level.id} · ${TOPIC_ROUND_SIZE}/${TOPIC_ROUND_SIZE}</span>
          <span>◆ ${progress.currentStreak} day streak</span>
        </header>

        <div class="coach-character" aria-hidden="true">
          <span class="coach-face">C</span>
          <i></i>
        </div>

        <div class="coach-intro">
          <p class="eyebrow">COACH DEBRIEF</p>
          <h1 id="coach-title">${escapeHtml(level.topic)} complete.</h1>
          <p>${escapeHtml(level.coach.message)}</p>
        </div>

        <div class="coach-debrief-card">
          <section>
            <p class="coach-section-label">THUMB RULES</p>
            <ul class="coach-rules">
              ${level.coach.thumbRules.map((rule) => `<li><span>✓</span><p>${escapeHtml(rule)}</p></li>`).join("")}
            </ul>
          </section>
          <section class="coach-method">
            <div>
              <span class="method-icon">◎</span>
              <p><strong>How to spot it</strong>${escapeHtml(level.coach.identify)}</p>
            </div>
            <div>
              <span class="method-icon">↗</span>
              <p><strong>How to fix it</strong>${escapeHtml(level.coach.fix)}</p>
            </div>
          </section>
        </div>

        <button class="primary-button coach-continue" data-action="next-topic">
          <span>${needsAssessment ? "Continue to " + assessment.title : level.id === REVIEW_LEVELS.length ? "Finish curriculum" : "Continue to " + REVIEW_LEVELS[level.id].topic}</span><span>→</span>
        </button>
      </section>
    `,
    "learn",
    true
  );
}

function renderBonusComplete() {
  return renderShell(
    `
      <section class="finish-state level-finish">
        <div class="finish-mark bonus-mark">+</div>
        <p class="eyebrow">COACHING PRACTICE COMPLETE</p>
        <h1>${escapeHtml(activeBonusQuestion?.issue ?? "Topic")} reinforced.</h1>
        <p>${activePracticeQuestions.length} coached reviews completed. Practice sets do not change path mastery or your streak; they turn a missed issue into a stronger review instinct.</p>
        <button class="primary-button" data-view="stats"><span>Back to Insights</span><span>→</span></button>
        <button class="secondary-button" data-action="bonus-again">Run this set again</button>
      </section>
    `,
    "learn",
    true
  );
}

function renderAssessmentFlow() {
  const assessment = findCurriculumTest(activeAssessmentId);
  if (!assessment) {
    view = "home";
    return renderHome();
  }
  if (assessmentPhase === "results" && activeTestResult) {
    return renderAssessmentResults(assessment, activeTestResult);
  }
  if (assessmentPhase === "running" && progress.activeTest?.testId === assessment.id) {
    return renderAssessmentQuestion(assessment, progress.activeTest);
  }
  return renderAssessmentIntro(assessment);
}

function renderAssessmentIntro(assessment) {
  const topics = assessment.coveredLevelIds.map((levelId) => REVIEW_LEVELS[levelId - 1].topic);
  const priorAttempts = progress.testAttempts[assessment.id] ?? [];
  const lastAttempt = priorAttempts.at(-1);
  return renderShell(
    `
      <header class="lesson-topbar">
        <button class="icon-button" data-view="home" aria-label="Close test introduction">×</button>
        <p class="eyebrow test-top-label">CURRICULUM GATE</p>
        <span class="timer-pill">30:00</span>
      </header>

      <section class="test-intro-card">
        <span class="test-lock">${progress.passedTests.includes(assessment.id) ? "✓" : "T"}</span>
        <p class="eyebrow">${escapeHtml(assessment.title.toUpperCase())}</p>
        <h1>${assessment.afterLevel === 10 ? "Prove full-path readiness." : `Prove topics 1–${assessment.afterLevel}.`}</h1>
        <p>Fifteen unseen code reviews are drawn from a dedicated assessment bank. The timer starts only when you tap Begin test.</p>
      </section>

      <section class="test-rule-grid" aria-label="Test rules">
        <article><strong>15</strong><span>questions</span></article>
        <article><strong>30m</strong><span>time limit</span></article>
        <article><strong>11/15</strong><span>minimum pass</span></article>
      </section>

      <section class="test-syllabus">
        <p class="eyebrow">CUMULATIVE COVERAGE</p>
        <div>${topics.map((topic, index) => `<span>${index + 1}. ${escapeHtml(topic)}</span>`).join("")}</div>
      </section>

      <section class="test-integrity-note">
        <strong>One answer per question</strong>
        <p>No Coach hints or correctness feedback appear during the test. You may move backward and change an answer before submitting.</p>
      </section>

      ${lastAttempt && !progress.passedTests.includes(assessment.id) ? `<p class="last-test-score">Last attempt: <strong>${lastAttempt.correct}/${lastAttempt.total} · ${lastAttempt.percentage}%</strong></p>` : ""}
      <button class="primary-button test-start-button" data-action="start-test"><span>${priorAttempts.length ? "Start a new attempt" : "Begin test"}</span><span>→</span></button>
    `,
    "learn",
    true
  );
}

function renderAssessmentQuestion(assessment, activeTest) {
  const questionId = activeTest.questionIds[activeTest.currentIndex];
  const question = assessment.questions.find((item) => item.id === questionId);
  if (!question) return renderAssessmentIntro(assessment);
  const selectedId = activeTest.answers[question.id] ?? null;
  const answeredCount = Object.keys(activeTest.answers).length;
  const isLast = activeTest.currentIndex === activeTest.questionIds.length - 1;
  return renderShell(
    `
      <header class="lesson-topbar test-running-topbar">
        <button class="icon-button" data-view="home" aria-label="Leave test; timer continues">×</button>
        <div class="lesson-progress" aria-label="Test progress"><span style="width:${((activeTest.currentIndex + 1) / activeTest.questionIds.length) * 100}%"></span></div>
        <span class="timer-pill test-clock" data-test-timer>${formatDuration(activeTest.expiresAt - Date.now())}</span>
      </header>

      <section class="lesson-heading test-heading">
        <p class="eyebrow">${escapeHtml(assessment.title.toUpperCase())} · ${activeTest.currentIndex + 1}/15</p>
        <h1>${escapeHtml(question.title)}</h1>
        <p>${escapeHtml(question.context)}</p>
        ${renderTestDots(activeTest)}
      </section>

      <section class="code-card" aria-label="Python change to assess">
        <div class="code-toolbar"><span><i class="dot red"></i><i class="dot amber"></i><i class="dot green"></i></span><strong>change.py</strong><span class="language-chip">PY</span></div>
        <pre><code>${escapeHtml(question.code)}</code></pre>
      </section>

      <section class="review-panel test-review-panel">
        <div class="question-row"><div><p class="eyebrow">YOUR REVIEW</p><h2>${escapeHtml(question.question)}</h2></div></div>
        <div class="answer-list">
          ${question.options.map((option, index) => `
            <button class="answer-option test-option ${selectedId === option.id ? "selected" : ""}" data-test-option="${option.id}">
              <span class="option-key">${String.fromCharCode(65 + index)}</span><span>${escapeHtml(option.text)}</span><span class="option-state">${selectedId === option.id ? "✓" : ""}</span>
            </button>
          `).join("")}
        </div>
      </section>

      <footer class="test-controls">
        <button class="secondary-button" data-action="test-prev" ${activeTest.currentIndex === 0 ? "disabled" : ""}>Back</button>
        <button class="primary-button" data-action="${isLast ? "submit-test" : "test-next"}" ${selectedId ? "" : "disabled"}>
          <span>${isLast ? `Submit ${answeredCount}/15` : "Next question"}</span><span>→</span>
        </button>
      </footer>
      <p class="test-leave-note">The timer continues if you leave this screen.</p>
    `,
    "learn",
    true
  );
}

function renderTestDots(activeTest) {
  return `<div class="test-dots" aria-label="${Object.keys(activeTest.answers).length} of 15 answered">${activeTest.questionIds.map((questionId, index) => {
    const answered = Boolean(activeTest.answers[questionId]);
    return `<button data-test-jump="${index}" class="${answered ? "answered" : ""} ${index === activeTest.currentIndex ? "active" : ""}" aria-label="Question ${index + 1}${answered ? ", answered" : ""}">${index + 1}</button>`;
  }).join("")}</div>`;
}

function renderAssessmentResults(assessment, result) {
  const nextLevel = REVIEW_LEVELS.find((level) => !progress.masteredLevels.includes(level.id) && isLevelUnlocked(progress, level.id));
  return renderShell(
    `
      <section class="test-results ${result.passed ? "passed" : "failed"}">
        <div class="finish-mark">${result.passed ? "✓" : result.percentage + "%"}</div>
        <p class="eyebrow">${result.timedOut ? "TIME EXPIRED" : result.passed ? "CURRICULUM GATE PASSED" : "NOT PASSED YET"}</p>
        <h1>${result.passed ? `${assessment.title} complete.` : "Review, strengthen, and try again."}</h1>
        <p>${result.correct} of ${result.total} correct · ${result.percentage}%. ${result.passed ? "The next curriculum section is unlocked." : "You need at least 11 correct answers to advance."}</p>

        <section class="result-score-grid">
          <article><strong>${result.correct}</strong><span>correct</span></article>
          <article><strong>${result.total - result.correct}</strong><span>missed</span></article>
          <article><strong>${result.unanswered}</strong><span>unanswered</span></article>
        </section>

        <section class="test-topic-results">
          <p class="eyebrow">TOPIC BREAKDOWN</p>
          ${result.topicResults.map((topic) => `<div><span>${escapeHtml(topic.topic)}</span><strong>${topic.correct}/${topic.total}</strong></div>`).join("")}
        </section>

        ${renderAssessmentReviewList(assessment, result)}

        ${result.passed
          ? `<button class="primary-button" data-action="continue-after-test"><span>${nextLevel ? "Continue to " + escapeHtml(nextLevel.topic) : "Return to home"}</span><span>→</span></button>`
          : `<button class="primary-button" data-action="retry-test"><span>Try a new question set</span><span>↻</span></button><button class="secondary-button" data-view="stats">Practice weak topics first</button>`}
        ${renderArticleModal(articleModalQuestionId)}
      </section>
    `,
    "learn",
    true
  );
}

function renderAssessmentReviewList(assessment, result) {
  const questionIds = Array.isArray(result.questionIds)
    ? result.questionIds
    : (result.questionResults ?? []).map((item) => item.questionId);
  if (!questionIds.length) return "";
  return `
    <section class="assessment-review-list" aria-labelledby="assessment-review-title">
      <div class="assessment-review-heading"><div><p class="eyebrow">QUESTION REVIEW</p><h2 id="assessment-review-title">Your 15 answers</h2></div><span>Tap Read more for a concept guide.</span></div>
      <div class="assessment-review-items">
        ${questionIds.map((questionId, index) => {
          const question = assessment.questions.find((item) => item.id === questionId);
          if (!question) return "";
          const selectedId = result.answers?.[questionId] ?? result.questionResults?.find((item) => item.questionId === questionId)?.selectedOptionId ?? null;
          const isCorrect = selectedId === question.correctOptionId;
          const selected = question.options.find((option) => option.id === selectedId);
          return `
            <article class="assessment-review-item ${isCorrect ? "correct" : "missed"}">
              <div class="assessment-review-status" aria-label="${isCorrect ? "Correct" : selected ? "Missed" : "Unanswered"}">${isCorrect ? "✓" : selected ? "×" : "–"}</div>
              <div class="assessment-review-copy"><strong>Q${index + 1} · ${escapeHtml(question.issue)}</strong><span>${escapeHtml(question.title)}</span><small>${selected ? `Your answer: ${escapeHtml(selected.text)}` : "Unanswered"}</small></div>
              <button class="article-list-button" data-article-question="${escapeHtml(question.id)}" aria-label="Read more about question ${index + 1}">Read more</button>
            </article>
          `;
        }).join("")}
      </div>
    </section>
  `;
}

function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function renderStats() {
  const stats = progressStats(progress, REVIEW_LEVELS);
  const understood = REVIEW_LEVELS.reduce(
    (total, level) => total + levelQuestionProgress(progress, level),
    0
  );
  const completionPercentage = Math.round((understood / TOTAL_CORE_QUESTIONS) * 100);
  return renderShell(
    `
      <header class="topbar page-topbar">
        <div><p class="eyebrow">YOUR EVIDENCE</p><h1>Insights</h1></div>
        <div class="streak-pill"><span>◆</span> ${progress.currentStreak} day</div>
      </header>

      <section class="insight-hero">
        <div><p>Question mastery</p><strong>${completionPercentage}%</strong><span>${understood} of ${TOTAL_CORE_QUESTIONS} understood</span></div>
        <div><p>First-try accuracy</p><strong>${stats.accuracy}%</strong><span>${stats.correctCount} of ${stats.attempted} reviews</span></div>
      </section>

      <section class="metric-grid stats-grid">
        ${metricCard("Avg score", stats.averageScore, "out of 100")}
        ${metricCard("Attempts", progress.totalAttempts, "all choices")}
        ${metricCard("Tests", progress.passedTests.length, "of 3 passed")}
      </section>

      <section class="section-block insight-section">
        <div class="section-heading">
          <div><p class="eyebrow">TOP 5 ISSUES</p><h2>What to strengthen next</h2></div>
        </div>
        ${
          stats.topIssues.length
            ? `<div class="issue-list">${stats.topIssues.map((issue, index) => renderIssueCard(issue, index)).join("")}</div>`
            : `<div class="empty-state"><span>✓</span><h3>No missed topics yet</h3><p>Wrong first attempts will appear here. Ten-question coaching sets are available below anytime.</p></div>`
        }
      </section>

      <section class="section-block insight-section">
        <div class="section-heading">
          <div><p class="eyebrow">COACHING PRACTICE</p><h2>Ten drills by topic</h2></div>
        </div>
        <div class="bonus-list">
          ${REVIEW_LEVELS.map((level) => renderBonusRow(level)).join("")}
        </div>
      </section>

      <section class="rubric-card">
        <p class="eyebrow">DETERMINISTIC PROGRESS</p><h2>Your score reflects how quickly you find the issue.</h2>
        <div class="signal-list">
          <span><strong>1</strong> First try scores 100; then 50, 25, and 0</span>
          <span><strong>2</strong> Repeating the same wrong choice does not cost another try</span>
          <span><strong>3</strong> Coach use is recorded but does not alter the try score</span>
        </div>
        <p>First-try accuracy remains your diagnostic signal. There is no AI grading.</p>
      </section>

      <section class="data-card">
        <div><h3>Local and private</h3><p>All learning data stays in this browser.</p></div>
        <button class="text-button danger" data-action="reset-progress">Reset progress</button>
      </section>
    `,
    "stats"
  );
}

function renderIssueCard(issue, index) {
  return `
    <article class="issue-card">
      <span class="issue-rank">#${index + 1}</span>
      <div><strong>${escapeHtml(issue.name)}</strong><small>Missed ${issue.misses} of ${issue.count} first attempts · ${issue.percentage}% accuracy</small></div>
      <button data-practice-topic="${encodeURIComponent(issue.name)}">Practice</button>
    </article>
  `;
}

function renderBonusRow(level) {
  const practice = level.practiceQuestions ?? [level.bonus];
  const completed = practice.filter((question) => progress.bonusCompletions.includes(question.id)).length;
  return `
    <button class="bonus-row" data-practice-topic="${encodeURIComponent(level.topic)}">
      <span class="bonus-icon">${completed === practice.length ? "✓" : "+"}</span>
      <span><strong>${escapeHtml(level.topic)}</strong><small>${completed}/${practice.length} coached reviews · practice again anytime</small></span>
      <span class="bonus-progress">${completed}/${practice.length}</span>
    </button>
  `;
}

function bindInteractions() {
  app.querySelectorAll("[data-view]").forEach((element) => {
    element.addEventListener("click", (event) => {
      event.preventDefault();
      const target = element.dataset.view;
      if (target === "learn") {
        const step = nextCurriculumStep();
        if (step.type === "test") beginAssessment(step.assessment.id);
        else beginLevel(step.type === "level" ? step.level.id : REVIEW_LEVELS.length);
        return;
      }
      stopAssessmentTimer();
      articleModalQuestionId = null;
      view = target;
      render();
    });
  });
  app.querySelectorAll("[data-level]").forEach((element) => {
    element.addEventListener("click", () => beginLevel(Number(element.dataset.level)));
  });
  app.querySelectorAll("[data-assessment]").forEach((element) => {
    element.addEventListener("click", () => beginAssessment(element.dataset.assessment));
  });
  app.querySelectorAll("[data-option]").forEach((element) => {
    element.addEventListener("click", () => answerQuestion(element.dataset.option));
  });
  app.querySelectorAll("[data-wrong-option]").forEach((element) => {
    element.addEventListener("click", () => toggleWrongExplanation(element.dataset.wrongOption));
  });
  app.querySelectorAll("[data-code-view]").forEach((element) => {
    element.addEventListener("click", () => setCodeView(element.dataset.codeView));
  });
  app.querySelectorAll("[data-article-question]").forEach((element) => {
    element.addEventListener("click", () => openArticleModal(element.dataset.articleQuestion));
  });
  app.querySelectorAll("[data-practice-topic]").forEach((element) => {
    element.addEventListener("click", () => beginPractice(decodeURIComponent(element.dataset.practiceTopic)));
  });
  app.querySelectorAll("[data-test-option]").forEach((element) => {
    element.addEventListener("click", () => answerAssessmentQuestion(element.dataset.testOption));
  });
  app.querySelectorAll("[data-test-jump]").forEach((element) => {
    element.addEventListener("click", () => moveAssessmentQuestion(Number(element.dataset.testJump)));
  });
  app.querySelector('[data-action="hint"]')?.addEventListener("click", useCoach);
  app.querySelector('[data-action="understand"]')?.addEventListener("click", acknowledgeExplanation);
  app.querySelector('[data-action="next-topic"]')?.addEventListener("click", continueToNextTopic);
  app.querySelector('[data-action="bonus-again"]')?.addEventListener("click", () => beginPractice(activeBonusQuestion.issue));
  app.querySelectorAll('[data-action="enable-notifications"]').forEach((element) => {
    element.addEventListener("click", enableNotifications);
  });
  app.querySelector('[data-action="test-notification"]')?.addEventListener("click", sendTestNotification);
  app.querySelector('[data-action="start-test"]')?.addEventListener("click", startAssessment);
  app.querySelector('[data-action="test-prev"]')?.addEventListener("click", () => moveAssessmentQuestion((progress.activeTest?.currentIndex ?? 0) - 1));
  app.querySelector('[data-action="test-next"]')?.addEventListener("click", () => moveAssessmentQuestion((progress.activeTest?.currentIndex ?? 0) + 1));
  app.querySelector('[data-action="submit-test"]')?.addEventListener("click", () => finishAssessment(false));
  app.querySelector('[data-action="retry-test"]')?.addEventListener("click", startAssessment);
  app.querySelector('[data-action="continue-after-test"]')?.addEventListener("click", continueAfterAssessment);
  app.querySelector('[data-action="dismiss-notice"]')?.addEventListener("click", () => {
    resetNotice = null;
    render();
  });
  app.querySelector('[data-action="dismiss-notification-notice"]')?.addEventListener("click", () => {
    notificationNotice = null;
    render();
  });
  app.querySelector('[data-action="reset-progress"]')?.addEventListener("click", resetAllProgress);
  app.querySelector('[data-action="close-article"]')?.addEventListener("click", closeArticleModal);
  app.querySelector('[data-action="close-article-backdrop"]')?.addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeArticleModal();
  });
}

function beginLevel(levelId) {
  mode = "main";
  activeBonusQuestion = null;
  activePracticeQuestions = [];
  activePracticeIndex = 0;
  articleModalQuestionId = null;
  activeLevelId = Math.max(1, Math.min(levelId, REVIEW_LEVELS.length));
  const level = REVIEW_LEVELS[activeLevelId - 1];
  if (!progress.masteredLevels.includes(level.id) && !isLevelUnlocked(progress, level.id)) {
    view = "home";
    render();
    return;
  }
  const visitOrder = questionOrderForVisit(progress, level);
  if (visitOrder.progress !== progress) {
    progress = visitOrder.progress;
    saveProgress();
  }
  activeQuestionOrder = visitOrder.questionIds;
  activeReviewReplay = visitOrder.replay;
  activeQuestionIndex = 0;
  session = newSession();
  restoreActiveLessonAttempt();
  view = "learn";
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function toggleWrongExplanation(optionId) {
  if (!session.explanation) return;
  session.expandedWrongIds = session.expandedWrongIds.includes(optionId)
    ? session.expandedWrongIds.filter((id) => id !== optionId)
    : [...session.expandedWrongIds, optionId];
  render();
}

function setCodeView(codeView) {
  if (!session.explanation || !["original", "improved"].includes(codeView)) return;
  session.codeView = codeView;
  render();
}

function openArticleModal(questionId) {
  if (view === "test" && assessmentPhase === "running") return;
  if (!questionId) return;
  articleModalQuestionId = questionId;
  render();
  app.querySelector(".article-modal")?.focus();
}

function closeArticleModal() {
  if (!articleModalQuestionId) return;
  articleModalQuestionId = null;
  render();
}

function beginPractice(issue) {
  const practice = findPracticeQuestions(issue);
  if (!practice.length) return;
  articleModalQuestionId = null;
  mode = "bonus";
  activePracticeQuestions = shuffleItems(practice);
  activePracticeIndex = 0;
  activeBonusQuestion = activePracticeQuestions[0];
  session = newSession();
  restoreActiveLessonAttempt();
  view = "learn";
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function beginAssessment(testId) {
  const assessment = findCurriculumTest(testId);
  if (!assessment || (!isTestUnlocked(progress, assessment) && !progress.passedTests.includes(testId))) return;
  articleModalQuestionId = null;
  activeAssessmentId = assessment.id;
  activeTestResult = null;
  if (progress.activeTest?.testId === assessment.id) {
    assessmentPhase = "running";
    view = "test";
    if (Date.now() >= progress.activeTest.expiresAt) finishAssessment(true);
    else render();
    return;
  }
  assessmentPhase = "intro";
  view = "test";
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function startAssessment() {
  const assessment = findCurriculumTest(activeAssessmentId);
  if (!assessment || !isTestUnlocked(progress, assessment)) return;
  articleModalQuestionId = null;
  const questions = selectAssessmentQuestions(assessment);
  const startedAt = Date.now();
  progress = {
    ...progress,
    activeTest: {
      testId: assessment.id,
      questionIds: questions.map((question) => question.id),
      answers: {},
      currentIndex: 0,
      startedAt,
      expiresAt: startedAt + assessment.durationSeconds * 1000
    },
    lastActiveAt: new Date(startedAt).toISOString()
  };
  activeTestResult = null;
  assessmentPhase = "running";
  saveProgress();
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function answerAssessmentQuestion(optionId) {
  const assessment = findCurriculumTest(activeAssessmentId);
  const activeTest = progress.activeTest;
  if (!assessment || !activeTest || Date.now() >= activeTest.expiresAt) {
    finishAssessment(true);
    return;
  }
  const questionId = activeTest.questionIds[activeTest.currentIndex];
  const question = assessment.questions.find((item) => item.id === questionId);
  if (!question?.options.some((option) => option.id === optionId)) return;
  progress = recordTopicActivity(progress, question.issue);
  progress = {
    ...progress,
    activeTest: {
      ...activeTest,
      answers: { ...activeTest.answers, [questionId]: optionId }
    }
  };
  saveProgress();
  render();
}

function moveAssessmentQuestion(index) {
  const activeTest = progress.activeTest;
  if (!activeTest) return;
  const nextIndex = Math.max(0, Math.min(index, activeTest.questionIds.length - 1));
  progress = { ...progress, activeTest: { ...activeTest, currentIndex: nextIndex } };
  saveProgress();
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function finishAssessment(timedOut) {
  const assessment = findCurriculumTest(activeAssessmentId);
  const activeTest = progress.activeTest;
  if (!assessment || !activeTest) return;
  if (!timedOut && Object.keys(activeTest.answers).length < activeTest.questionIds.length) return;
  const result = gradeAssessment(assessment, activeTest.questionIds, activeTest.answers);
  result.timedOut = timedOut;
  activeTestResult = result;
  progress = completeAssessment(progress, assessment, result);
  assessmentPhase = "results";
  stopAssessmentTimer();
  saveProgress();
  if (result.passed) celebrate();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function continueAfterAssessment() {
  activeTestResult = null;
  const step = nextCurriculumStep();
  if (step.type === "level") beginLevel(step.level.id);
  else {
    view = "home";
    render();
  }
}

function ensureAssessmentTimer() {
  if (view !== "test" || assessmentPhase !== "running" || !progress.activeTest) {
    stopAssessmentTimer();
    return;
  }
  if (assessmentTimerId) return;
  assessmentTimerId = window.setInterval(() => {
    const activeTest = progress.activeTest;
    if (!activeTest) {
      stopAssessmentTimer();
      return;
    }
    const remaining = activeTest.expiresAt - Date.now();
    const timer = app.querySelector("[data-test-timer]");
    if (timer) timer.textContent = formatDuration(remaining);
    if (remaining <= 0) finishAssessment(true);
  }, 1000);
}

function stopAssessmentTimer() {
  if (!assessmentTimerId) return;
  window.clearInterval(assessmentTimerId);
  assessmentTimerId = null;
}

function useCoach() {
  session.usedHint = true;
  render();
}

function restoreActiveLessonAttempt() {
  const context = activeContext();
  const isBonus = mode === "bonus";
  const key = isBonus ? context.question.id : questionKey(context.level.id, context.question.id);
  const attempt = (isBonus ? progress.bonusAttempts : progress.questionAttempts)[key];
  if (!attempt || attempt.completed) return;
  session.attemptedOptionIds = [...(attempt.attemptedOptionIds ?? [])];
  session.selectedId = session.attemptedOptionIds.at(-1) ?? null;
  session.usedHint = Boolean(attempt.usedHint);
}

function answerQuestion(optionId) {
  if (session.explanation) return;
  const { level, question } = activeContext();
  const option = question.options.find((item) => item.id === optionId);
  if (!option || session.attemptedOptionIds.includes(optionId)) return;
  const isCorrect = option.id === question.correctOptionId;
  const tries = session.attemptedOptionIds.length + 1;
  const result = scoreOption(option, session.usedHint, tries);
  const isBonus = mode === "bonus";
  const key = isBonus ? question.id : questionKey(level.id, question.id);

  progress = recordAttempt(progress);
  progress = recordTopicActivity(progress, question.issue);
  progress = recordQuestionTry(
    progress,
    key,
    question.issue,
    optionId,
    isCorrect,
    session.usedHint,
    isBonus
  );
  session.attemptedOptionIds = [...session.attemptedOptionIds, optionId];
  session.selectedId = optionId;
  session.selectedScore = result;

  if (isCorrect) {
    progress = recordQuestionCompletion(
      progress,
      key,
      question.issue,
      tries,
      result.final,
      session.usedHint,
      isBonus
    );
    session.explanation = true;
    if (session.usedHint && !progress.hintQuestions.includes(key)) {
      progress.hintQuestions = [...progress.hintQuestions, key];
    }
  }
  saveProgress();
  render();
  window.scrollTo({ top: 0, behavior: isCorrect ? "smooth" : "instant" });
}

function acknowledgeExplanation() {
  const { level, question, questionIndex, total } = activeContext();
  if (mode === "bonus") {
    progress = completeBonus(progress, question.id);
    if (activePracticeIndex >= activePracticeQuestions.length - 1) {
      session = newSession();
      session.bonusComplete = true;
      saveProgress();
      celebrate();
      render();
      return;
    }
    activePracticeIndex += 1;
    activeBonusQuestion = activePracticeQuestions[activePracticeIndex];
    session = newSession();
    restoreActiveLessonAttempt();
    saveProgress();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  progress = understandQuestion(progress, questionKey(level.id, question.id));
  const topicComplete = activeReviewReplay
    ? activeQuestionIndex === activeQuestionOrder.length - 1
    : levelQuestionProgress(progress, level) === total;
  if (topicComplete) {
    progress = completeLevel(progress, level.id);
    session = newSession();
    session.levelComplete = true;
    saveProgress();
    celebrate();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  activeQuestionIndex += 1;
  session = newSession();
  restoreActiveLessonAttempt();
  saveProgress();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function continueToNextTopic() {
  const assessment = testAfterLevel(activeLevelId);
  if (assessment && !progress.passedTests.includes(assessment.id)) {
    beginAssessment(assessment.id);
    return;
  }
  if (activeLevelId >= REVIEW_LEVELS.length) {
    view = "home";
    session = newSession();
    render();
    return;
  }
  beginLevel(activeLevelId + 1);
}

function resetAllProgress() {
  const confirmed = window.confirm("Reset all learning and coaching practice progress on this device? This cannot be undone.");
  if (!confirmed) return;
  progress = freshProgress();
  notificationState = resetNotificationBadge(freshNotificationState());
  resetNotice = null;
  notificationNotice = null;
  saveProgress();
  saveNotificationState();
  view = "home";
  render();
}

function celebrate() {
  celebration.innerHTML = Array.from({ length: 18 }, (_, index) => {
    const left = 8 + ((index * 17) % 84);
    const delay = (index % 6) * 45;
    const rotation = (index * 47) % 180;
    return `<i style="--left:${left}%;--delay:${delay}ms;--rotation:${rotation}deg"></i>`;
  }).join("");
  celebration.classList.remove("play");
  void celebration.offsetWidth;
  celebration.classList.add("play");
  window.setTimeout(() => celebration.classList.remove("play"), 1600);
  navigator.vibrate?.(35);
}

function homeIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/></svg>';
}

function reviewIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>';
}

function chartIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>';
}
