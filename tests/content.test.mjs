import test from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_QUESTIONS } from "../assessments.js";
import { CONCEPT_ARTICLES, conceptArticleFor } from "../concept-articles.js";
import { CONCEPT_ARTICLES_EXPANSION_FOUNDATIONS } from "../concept-articles-expansion-foundations.js";
import { CONCEPT_ARTICLES_EXPANSION_CORE } from "../concept-articles-expansion-core.js";
import { CONCEPT_ARTICLES_EXPANSION_ADVANCED } from "../concept-articles-expansion-advanced.js";
import { REVIEW_LEVELS } from "../levels.js";
import { QUESTION_EXPANSION_FOUNDATIONS } from "../question-expansion-foundations.js";
import { QUESTION_EXPANSION_CORE } from "../question-expansion-core.js";
import { QUESTION_EXPANSION_ADVANCED } from "../question-expansion-advanced.js";

const LESSON_QUESTIONS = REVIEW_LEVELS.flatMap((level) => [
  ...level.questions,
  level.bonus
]);
const UNIQUE_QUESTIONS = [...LESSON_QUESTIONS, ...ASSESSMENT_QUESTIONS];

test("the curated expansion is balanced across every topic and answer-length rank", () => {
  const groups = {
    ...QUESTION_EXPANSION_FOUNDATIONS,
    ...QUESTION_EXPANSION_CORE,
    ...QUESTION_EXPANSION_ADVANCED
  };
  const questions = Object.values(groups).flat();
  const articles = {
    ...CONCEPT_ARTICLES_EXPANSION_FOUNDATIONS,
    ...CONCEPT_ARTICLES_EXPANSION_CORE,
    ...CONCEPT_ARTICLES_EXPANSION_ADVANCED
  };
  const positionCounts = [0, 0, 0, 0];
  const lengthRankCounts = [0, 0, 0, 0];

  assert.deepEqual(Object.keys(groups).sort(), ["1", "10", "2", "3", "4", "5", "6", "7", "8", "9"]);
  for (const group of Object.values(groups)) assert.equal(group.length, 8);
  assert.equal(questions.length, 80);
  assert.equal(new Set(questions.map((question) => question.id)).size, 80);
  assert.deepEqual(Object.keys(articles).sort(), questions.map((question) => question.id).sort());

  for (const question of questions) {
    positionCounts[question.correctIndex] += 1;
    const options = question.distractors.map((item) => item.text);
    options.splice(question.correctIndex, 0, question.answer);
    const lengths = options.map((option) => option.length);
    const rank = [...lengths].sort((left, right) => right - left).indexOf(lengths[question.correctIndex]);
    lengthRankCounts[rank] += 1;
  }

  assert.deepEqual(positionCounts, [20, 20, 20, 20]);
  assert.deepEqual(lengthRankCounts, [20, 20, 20, 20]);
});

test("every unique lesson and assessment question has one Read More article", () => {
  const questionIds = UNIQUE_QUESTIONS.map((question) => question.id);
  assert.equal(new Set(questionIds).size, questionIds.length);
  assert.equal(Object.keys(CONCEPT_ARTICLES).length, questionIds.length);
  assert.deepEqual(Object.keys(CONCEPT_ARTICLES).sort(), [...questionIds].sort());
  for (const questionId of questionIds) assert.ok(conceptArticleFor(questionId));
  assert.equal(conceptArticleFor("missing-question"), null);
});

test("Read More articles stay crisp, concrete, and structurally complete", () => {
  for (const [questionId, article] of Object.entries(CONCEPT_ARTICLES)) {
    assert.ok(article.title.length >= 12, `${questionId} needs a useful title`);
    assert.ok(article.intro.length >= 45, `${questionId} needs a clear introduction`);
    assert.equal(article.keyPoints.length, 2, `${questionId} needs exactly two key points`);
    for (const point of article.keyPoints) {
      assert.ok(point.length >= 35, `${questionId} has an underspecified key point`);
    }
    assert.ok(article.example.code.trim().length >= 8, `${questionId} needs runnable-looking example code`);
    assert.ok(article.example.explanation.length >= 35, `${questionId} needs example reasoning`);
    assert.ok(article.reviewLens.length >= 35, `${questionId} needs a review lens`);
    const wordCount = [
      article.title,
      article.intro,
      ...article.keyPoints,
      article.example.explanation,
      article.reviewLens
    ].join(" ").trim().split(/\s+/).length;
    assert.ok(wordCount >= 55 && wordCount <= 190, `${questionId} should remain a short mobile lesson`);
    assert.doesNotMatch(JSON.stringify(article), /lorem ipsum|TODO|placeholder/i);
  }
});

test("the displayed concept guide teaches each review end to end", () => {
  for (const question of UNIQUE_QUESTIONS) {
    const article = conceptArticleFor(question.id);
    const displayedWordCount = [
      article.title,
      article.intro,
      ...article.keyPoints,
      question.context,
      question.explanation,
      article.example.explanation,
      question.answer,
      article.reviewLens,
      question.principle
    ].join(" ").trim().split(/\s+/).length;
    assert.ok(displayedWordCount >= 125, `${question.id} needs a fuller end-to-end guide`);
    assert.ok(displayedWordCount <= 260, `${question.id} should remain readable on a phone`);
  }
});
