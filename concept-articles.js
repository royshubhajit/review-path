import { CONCEPT_ARTICLES_FOUNDATIONS } from "./concept-articles-foundations.js";
import { CONCEPT_ARTICLES_ADVANCED } from "./concept-articles-advanced.js";

export const CONCEPT_ARTICLES = Object.freeze({
  ...CONCEPT_ARTICLES_FOUNDATIONS,
  ...CONCEPT_ARTICLES_ADVANCED
});

export function conceptArticleFor(questionId) {
  return CONCEPT_ARTICLES[questionId] ?? null;
}
