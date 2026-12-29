import type { Language } from "./translations";

export const searchTranslations: Record<Language, Record<string, string>> = {
  en: {
    "search.title": "Search",
    "search.trigger": "Search site",
    "search.placeholder": "Articles, solutions, events, contacts…",
    "search.prompt": "Start typing to search the site",
    "search.loading": "Searching…",
    "search.empty": "Nothing found",
    "search.error": "Could not run search",
    "search.articles": "Articles",
    "search.solutions": "Solutions",
    "search.events": "Events",
    "search.contacts": "Contacts",
  },
  ru: {
    "search.title": "Поиск",
    "search.trigger": "Поиск по сайту",
    "search.placeholder": "Статьи, решения, события, контакты…",
    "search.prompt": "Начните вводить запрос",
    "search.loading": "Ищем…",
    "search.empty": "Ничего не найдено",
    "search.error": "Не удалось выполнить поиск",
    "search.articles": "Статьи",
    "search.solutions": "Решения",
    "search.events": "События",
    "search.contacts": "Контакты",
  },
};
