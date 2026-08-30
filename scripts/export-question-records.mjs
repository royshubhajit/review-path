import { REVIEW_LEVELS } from "../levels.js";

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

function rowFor(level, question, type) {
  const correct = question.options.find((option) => option.id === question.correctOptionId);
  return [
    level.id,
    level.topic,
    level.difficulty,
    type,
    question.id,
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

const rows = REVIEW_LEVELS.flatMap((level) => [
  ...level.questions.map((question) => rowFor(level, question, "Core")),
  rowFor(level, level.bonus, "Bonus")
]);

process.stdout.write(
  JSON.stringify({
    header,
    rows,
    totals: {
      questions: rows.length,
      core: REVIEW_LEVELS.reduce((sum, level) => sum + level.questions.length, 0),
      bonus: REVIEW_LEVELS.length,
      levels: REVIEW_LEVELS.length
    }
  })
);
