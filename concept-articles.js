import { CONCEPT_ARTICLES_FOUNDATIONS } from "./concept-articles-foundations.js";
import { CONCEPT_ARTICLES_ADVANCED } from "./concept-articles-advanced.js";
import { CONCEPT_ARTICLES_EXPANSION_FOUNDATIONS } from "./concept-articles-expansion-foundations.js";
import { CONCEPT_ARTICLES_EXPANSION_CORE } from "./concept-articles-expansion-core.js";
import { CONCEPT_ARTICLES_EXPANSION_ADVANCED } from "./concept-articles-expansion-advanced.js";

export const CONCEPT_ARTICLES = Object.freeze({
  ...CONCEPT_ARTICLES_FOUNDATIONS,
  ...CONCEPT_ARTICLES_ADVANCED,
  ...CONCEPT_ARTICLES_EXPANSION_FOUNDATIONS,
  ...CONCEPT_ARTICLES_EXPANSION_CORE,
  ...CONCEPT_ARTICLES_EXPANSION_ADVANCED
});

export function conceptArticleFor(questionId) {
  return CONCEPT_ARTICLES[questionId] ?? null;
}
