import { REVIEW_LEVELS, findBonusQuestion } from "./levels.js";
import {
  STORAGE_KEY,
  applyInactivityReset,
  completeBonus,
  completeLevel,
  freshProgress,
  lastCheckpointBefore,
  levelQuestionProgress,
  normalizeProgress,
  progressStats,
  questionOrderForVisit,
  questionKey,
  reconcileCurriculumProgress,
  recordAttempt,
  recordFirstAttempt,
  scoreOption,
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
let session = newSession();
let resetNotice = null;
let progress = loadProgress();
const TOTAL_CORE_QUESTIONS = REVIEW_LEVELS.reduce(
  (total, level) => total + level.questions.length,
  0
);

const curriculumResult = reconcileCurriculumProgress(progress, REVIEW_LEVELS);
progress = curriculumResult.progress;
if (curriculumResult.changed) {
  resetNotice =
    "This path now has twelve reviews per topic. Your previous answers and lifetime results are saved; continue from Level " +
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

render();
registerServiceWorker();

function newSession() {
  return {
    selectedId: null,
    selectedScore: null,
    usedHint: false,
    explanation: false,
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

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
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
  if (view === "learn") {
    app.innerHTML = renderLearningFlow();
  } else if (view === "stats") {
    app.innerHTML = renderStats();
  } else {
    app.innerHTML = renderHome();
  }
  bindInteractions();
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
  const percentage = Math.round((completed / REVIEW_LEVELS.length) * 100);
  const levelId = Math.min(progress.currentLevel, REVIEW_LEVELS.length);
  const currentLevel = REVIEW_LEVELS[levelId - 1];
  const allComplete = completed === REVIEW_LEVELS.length;
  const questionCount = allComplete ? currentLevel.questions.length : levelQuestionProgress(progress, currentLevel);
  const checkpoint = lastCheckpointBefore(progress.currentLevel);

  return renderShell(
    `
      <header class="topbar">
        <a class="brand" href="#" data-view="home" aria-label="Review Path home">
          <span class="brand-mark">&lt;/&gt;</span><span>Review Path</span>
        </a>
        <div class="streak-pill" aria-label="${progress.currentStreak} day streak">
          <span aria-hidden="true">◆</span> ${progress.currentStreak} day
        </div>
      </header>

      <section class="home-hero">
        <div class="hero-copy">
          <p class="eyebrow">TODAY · ONE REVIEW UNDER 3 MIN</p>
          <h1>${allComplete ? "Foundation set complete." : "Level " + levelId + " is ready."}</h1>
          <p>${
            allComplete
              ? "Ten topics and " + TOTAL_CORE_QUESTIONS + " reviews complete. Keep sharp with bonus practice."
              : escapeHtml(currentLevel.topic) + " · Question " + Math.min(questionCount + 1, currentLevel.questions.length) + " of " + currentLevel.questions.length
          }</p>
        </div>
        <div class="progress-ring" style="--progress: ${percentage * 3.6}deg" aria-label="${percentage}% complete">
          <span>${completed}</span><small>/ 10 topics</small>
        </div>
      </section>

      ${
        resetNotice
          ? `<aside class="notice-card"><span>↻</span><p>${escapeHtml(resetNotice)}</p><button data-action="dismiss-notice" aria-label="Dismiss">×</button></aside>`
          : ""
      }

      <section class="metric-grid" aria-label="Current statistics">
        ${metricCard("First-try", stats.accuracy + "%", "accuracy")}
        ${metricCard("Best streak", progress.longestStreak + "d", "consistency")}
        ${metricCard("Checkpoint", checkpoint ? "L" + checkpoint : "Start", "protected")}
      </section>

      <button class="primary-button continue-button" data-level="${levelId}">
        <span>${allComplete ? "Replay reliability" : questionCount ? "Continue this topic" : "Start this topic"}</span>
        <span aria-hidden="true">→</span>
      </button>

      <section class="section-block">
        <div class="section-heading">
          <div><p class="eyebrow">YOUR PATH</p><h2>Ten Python review topics</h2></div>
          <span>${completed}/10</span>
        </div>
        <div class="topic-list">
          ${REVIEW_LEVELS.map((item) => renderTopicRow(item)).join("")}
        </div>
      </section>

      <section class="coach-card">
        <div class="coach-icon">?</div>
        <div>
          <p class="eyebrow">MASTERY MODEL</p>
          <h3>Twelve reviews per topic</h3>
          <p>Correct answers open a focused explanation. Tap I understand before moving forward.</p>
        </div>
      </section>
    `,
    "home"
  );
}

function metricCard(label, value, detail) {
  return `<article class="metric-card"><p>${label}</p><strong>${value}</strong><span>${detail}</span></article>`;
}

function renderTopicRow(level) {
  const mastered = progress.masteredLevels.includes(level.id);
  const unlocked = level.id <= progress.currentLevel || mastered;
  const done = levelQuestionProgress(progress, level);
  const current = level.id === Math.min(progress.currentLevel, REVIEW_LEVELS.length) && !mastered;
  return `
    <button class="topic-row ${mastered ? "mastered" : current ? "current" : ""}" data-level="${level.id}" ${
      unlocked ? "" : "disabled"
    }>
      <span class="topic-number">${mastered ? "✓" : level.id}</span>
      <span class="topic-copy">
        <strong>${escapeHtml(level.topic)}</strong>
        <small>${escapeHtml(level.description)}</small>
      </span>
      <span class="topic-progress">${mastered ? level.questions.length + "/" + level.questions.length : done + "/" + level.questions.length}</span>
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
    return { level: null, question: activeBonusQuestion, questionIndex: 0, total: 1 };
  }
  const level = REVIEW_LEVELS.find((item) => item.id === activeLevelId) ?? REVIEW_LEVELS[0];
  const questionId = activeQuestionOrder[activeQuestionIndex] ?? level.questions[0].id;
  const completedCount = levelQuestionProgress(progress, level);
  return {
    level,
    question: level.questions.find((item) => item.id === questionId) ?? level.questions[0],
    questionIndex: activeReviewReplay ? activeQuestionIndex : completedCount,
    total: level.questions.length
  };
}

function renderQuestion() {
  const { level, question, questionIndex, total } = activeContext();
  const selectedOption = question.options.find((option) => option.id === session.selectedId);
  const isBonus = mode === "bonus";
  const progressPercent = isBonus
    ? 100
    : ((REVIEW_LEVELS.slice(0, level.id - 1).reduce(
        (sum, item) => sum + item.questions.length,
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
            ? "BONUS DRILL · " + escapeHtml(question.issue.toUpperCase())
            : "LEVEL " + level.id + " · " + escapeHtml(level.topic.toUpperCase()) + " · " + (questionIndex + 1) + "/" + total
        }</p>
        <h1>${escapeHtml(question.title)}</h1>
        <p>${escapeHtml(question.context)}</p>
        ${isBonus ? "" : renderQuestionDots(questionIndex, total)}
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
        <div class="answer-list">
          ${question.options.map((option, index) => renderOption(option, index, selectedOption)).join("")}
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

function renderOption(option, index, selectedOption) {
  const selected = selectedOption?.id === option.id;
  return `
    <button class="answer-option ${selected ? "incorrect" : ""}" data-option="${option.id}">
      <span class="option-key">${String.fromCharCode(65 + index)}</span>
      <span>${escapeHtml(option.text)}</span>
      <span class="option-state" aria-hidden="true">${selected ? "×" : ""}</span>
    </button>
  `;
}

function renderRetry(option) {
  const score = session.selectedScore;
  return `
    <article class="feedback-card retry">
      <div class="feedback-title">
        <div><p class="eyebrow">REVIEW AGAIN</p><h3>${score.final}/100 · Not the top risk</h3></div>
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
        <div class="lesson-progress"><span style="width: ${isBonus ? 100 : ((questionIndex + 1) / total) * 100}%"></span></div>
        <span class="answer-status">✓ Right</span>
      </header>

      <section class="answer-hero">
        <div class="answer-check">✓</div>
        <p class="eyebrow">${isBonus ? "BONUS ANSWER" : escapeHtml(level.topic.toUpperCase()) + " · " + (questionIndex + 1) + "/" + total}</p>
        <h1>Why this is right</h1>
        <p>${escapeHtml(question.explanation)}</p>
      </section>

      <section class="answer-review-card">
        <p class="eyebrow">STRONG REVIEW COMMENT</p>
        <blockquote>${escapeHtml(answer.text)}</blockquote>
      </section>

      ${renderWrongAnswerReviews(question)}

      <section class="code-card corrected-code" aria-label="Safer Python approach">
        <div class="code-toolbar">
          <span class="fixed-label">IMPROVED</span><strong>change.py</strong><span class="language-chip">PY</span>
        </div>
        <pre><code>${escapeHtml(question.correctedCode)}</code></pre>
      </section>

      <section class="principle explanation-principle">
        <strong>KEEP THIS PRINCIPLE</strong><p>${escapeHtml(question.principle)}</p>
      </section>

      <section class="answer-score-card">
        <div><p>Deterministic score</p><strong>${score.final}/100</strong></div>
        <span>${score.coachAssisted ? "Coach-assisted" : "Independent"}</span>
      </section>

      <button class="primary-button understand-button" data-action="understand">
        <span>I understand</span><span>→</span>
      </button>
    `,
    "learn",
    true
  );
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
  return renderShell(
    `
      <section class="coach-complete" role="dialog" aria-modal="true" aria-labelledby="coach-title">
        <header class="coach-complete-top">
          <span>LEVEL ${level.id} · ${level.questions.length}/${level.questions.length}</span>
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
          <span>${level.id === REVIEW_LEVELS.length ? "Finish foundation set" : "Continue to " + REVIEW_LEVELS[level.id].topic}</span><span>→</span>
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
        <p class="eyebrow">BONUS PRACTICE COMPLETE</p>
        <h1>${escapeHtml(activeBonusQuestion.issue)} reinforced.</h1>
        <p>This drill does not change path progress or your streak. It is here to turn a missed issue into a stronger review instinct.</p>
        <button class="primary-button" data-view="stats"><span>Back to Insights</span><span>→</span></button>
        <button class="secondary-button" data-action="bonus-again">Practice again</button>
      </section>
    `,
    "learn",
    true
  );
}

function renderStats() {
  const stats = progressStats(progress, REVIEW_LEVELS);
  const understood = progress.understoodQuestions.length;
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
        ${metricCard("Levels", progress.masteredLevels.length, "of 10 mastered")}
      </section>

      <section class="section-block insight-section">
        <div class="section-heading">
          <div><p class="eyebrow">TOP 5 ISSUES</p><h2>What to strengthen next</h2></div>
        </div>
        ${
          stats.topIssues.length
            ? `<div class="issue-list">${stats.topIssues.map((issue, index) => renderIssueCard(issue, index)).join("")}</div>`
            : `<div class="empty-state"><span>✓</span><h3>No missed topics yet</h3><p>Wrong first attempts will appear here. Bonus drills are available below anytime.</p></div>`
        }
      </section>

      <section class="section-block insight-section">
        <div class="section-heading">
          <div><p class="eyebrow">BONUS MATERIAL</p><h2>More practice by topic</h2></div>
        </div>
        <div class="bonus-list">
          ${REVIEW_LEVELS.map((level) => renderBonusRow(level)).join("")}
        </div>
      </section>

      <section class="rubric-card">
        <p class="eyebrow">DETERMINISTIC PROGRESS</p><h2>Your first instinct is the signal.</h2>
        <div class="signal-list">
          <span><strong>1</strong> The first answer sets topic accuracy</span>
          <span><strong>2</strong> Coach help is recorded separately</span>
          <span><strong>3</strong> Bonus practice never erases a miss</span>
        </div>
        <p>There is no AI grading and repeating a question cannot rewrite the original diagnostic result.</p>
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
  const completed = progress.bonusCompletions.includes(level.bonus.id);
  return `
    <button class="bonus-row" data-practice-topic="${encodeURIComponent(level.topic)}">
      <span class="bonus-icon">${completed ? "✓" : "+"}</span>
      <span><strong>${escapeHtml(level.topic)}</strong><small>${completed ? "Completed · practice again" : "One extra review"}</small></span>
      <i>→</i>
    </button>
  `;
}

function bindInteractions() {
  app.querySelectorAll("[data-view]").forEach((element) => {
    element.addEventListener("click", (event) => {
      event.preventDefault();
      const target = element.dataset.view;
      if (target === "learn") {
        beginLevel(Math.min(progress.currentLevel, REVIEW_LEVELS.length));
        return;
      }
      view = target;
      render();
    });
  });
  app.querySelectorAll("[data-level]").forEach((element) => {
    element.addEventListener("click", () => beginLevel(Number(element.dataset.level)));
  });
  app.querySelectorAll("[data-option]").forEach((element) => {
    element.addEventListener("click", () => answerQuestion(element.dataset.option));
  });
  app.querySelectorAll("[data-wrong-option]").forEach((element) => {
    element.addEventListener("click", () => toggleWrongExplanation(element.dataset.wrongOption));
  });
  app.querySelectorAll("[data-practice-topic]").forEach((element) => {
    element.addEventListener("click", () => beginBonus(decodeURIComponent(element.dataset.practiceTopic)));
  });
  app.querySelector('[data-action="hint"]')?.addEventListener("click", useCoach);
  app.querySelector('[data-action="understand"]')?.addEventListener("click", acknowledgeExplanation);
  app.querySelector('[data-action="next-topic"]')?.addEventListener("click", continueToNextTopic);
  app.querySelector('[data-action="bonus-again"]')?.addEventListener("click", () => beginBonus(activeBonusQuestion.issue));
  app.querySelector('[data-action="dismiss-notice"]')?.addEventListener("click", () => {
    resetNotice = null;
    render();
  });
  app.querySelector('[data-action="reset-progress"]')?.addEventListener("click", resetAllProgress);
}

function beginLevel(levelId) {
  mode = "main";
  activeBonusQuestion = null;
  activeLevelId = Math.max(1, Math.min(levelId, REVIEW_LEVELS.length));
  const level = REVIEW_LEVELS[activeLevelId - 1];
  const visitOrder = questionOrderForVisit(progress, level);
  activeQuestionOrder = visitOrder.questionIds;
  activeReviewReplay = visitOrder.replay;
  activeQuestionIndex = 0;
  session = newSession();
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

function beginBonus(issue) {
  const bonus = findBonusQuestion(issue);
  if (!bonus) return;
  mode = "bonus";
  activeBonusQuestion = bonus;
  session = newSession();
  view = "learn";
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function useCoach() {
  session.usedHint = true;
  render();
}

function answerQuestion(optionId) {
  if (session.explanation) return;
  const { level, question } = activeContext();
  const option = question.options.find((item) => item.id === optionId);
  if (!option) return;
  const isCorrect = option.id === question.correctOptionId;
  const result = scoreOption(option, session.usedHint);
  const isBonus = mode === "bonus";
  const key = isBonus ? question.id : questionKey(level.id, question.id);

  progress = recordAttempt(progress);
  progress = recordFirstAttempt(
    progress,
    key,
    question.issue,
    isCorrect,
    result.final,
    session.usedHint,
    isBonus
  );
  session.selectedId = optionId;
  session.selectedScore = result;

  if (isCorrect) {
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
    session = newSession();
    session.bonusComplete = true;
    saveProgress();
    celebrate();
    render();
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
  saveProgress();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function continueToNextTopic() {
  if (activeLevelId >= REVIEW_LEVELS.length) {
    view = "home";
    session = newSession();
    render();
    return;
  }
  beginLevel(activeLevelId + 1);
}

function resetAllProgress() {
  const confirmed = window.confirm("Reset all learning and bonus progress on this device? This cannot be undone.");
  if (!confirmed) return;
  progress = freshProgress();
  resetNotice = null;
  saveProgress();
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

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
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
