import type { Lang } from "@/lib/i18n/languages";

// One official question in every language of the site, for the landing page. Copied from the help
// files, which are too big to load for one line; scripts/help-selftest.ts checks that they agree.

export const ONE_QUESTION: readonly (readonly [Lang, string])[] = [
  ["es", "¿Cuál es la ley suprema de la nación?"],
  ["zh", "美国的最高法律是什么？"],
  ["tl", "Ano ang pinakamataas na batas ng bansa?"],
  ["vi", "Luật cao nhất của quốc gia là gì?"],
  ["en", "What is the supreme law of the land?"],
  ["ar", "ما هو القانون الأعلى للبلاد؟"],
  ["ht", "Ki jan yo rele pi gwo lwa peyi a?"],
  ["ko", "국가의 최고의 법은 무엇인가?"],
  ["ru", "Что является высшим законом страны?"],
  ["pt", "Qual é a lei suprema do país?"],
  ["hi", "देश का सर्वोच्च कानून क्या है?"],
];
