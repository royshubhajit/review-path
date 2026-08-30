import { REVIEW_LEVELS } from "../levels.js";
import { CURRICULUM_TESTS } from "../assessments.js";

const header = [
  "Level",
  "Topic",
  "Difficulty",
  "Type",
  "Question ID",
  "Title",
  "Context",
  "Python Code",
  "Question",
  "Hint",
  "Option A",
  "Option B",
  "Option C",
  "Option D",
  "Correct Option",
  "Correct Answer",
  "Explanation",
  "Reusable Principle",
  "Corrected Code",
  "Time Limit (seconds)",
  "Option A Feedback",
  "Option B Feedback",
  "Option C Feedback",
  "Option D Feedback"
];

function rowFor(level, question, type, questionId = question.id) {
  const correct = question.options.find((option) => option.id === question.correctOptionId);
  return [
    level.id,
    level.topic,
    level.difficulty,
    type,
    questionId,
    question.title,
    question.context,
    question.code,
    question.question,
    question.hint,
    ...question.options.map((option) => option.text),
    question.correctOptionId.toUpperCase(),
    correct.text,
    question.explanation,
    question.principle,
    question.correctedCode,
    question.seconds,
    ...question.options.map((option) => option.feedback)
  ];
}

const lessonRows = REVIEW_LEVELS.flatMap((level) => [
  ...level.questions.map((question) => rowFor(level, question, "Core")),
  rowFor(level, level.bonus, "Bonus")
]);

const practiceRows = REVIEW_LEVELS.flatMap((level) =>
  level.practiceQuestions.map((question) => rowFor(
    level,
    question,
    "Practice",
    `practice-${question.id}`
  ))
);

const assessmentRows = CURRICULUM_TESTS.flatMap((assessment) =>
  assessment.questions.map((question) => rowFor(
    { id: question.levelId, topic: question.issue, difficulty: "Assessment" },
    question,
    assessment.title
  ))
);

const rows = [...lessonRows, ...practiceRows, ...assessmentRows];

process.stdout.write(
  JSON.stringify({
    header,
    rows,
    totals: {
      questions: rows.length,
      core: REVIEW_LEVELS.reduce((sum, level) => sum + level.questions.length, 0),
      bonus: REVIEW_LEVELS.length,
      practice: practiceRows.length,
      assessments: assessmentRows.length,
      curriculumTests: CURRICULUM_TESTS.length,
      levels: REVIEW_LEVELS.length
    }
  })
);
