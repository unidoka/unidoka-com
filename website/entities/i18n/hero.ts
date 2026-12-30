import type { Language } from './translations';

export const heroTranslations: Record<Language, Record<string, string>> = {
  en: {
    'hero.order': 'Share an idea',
    'hero.join': 'Join us',
    'hero.title.part1': 'Better together',
    'hero.subtitle':
      'Helping devs, researchers and innovators to find hidden',
  },
  ru: {
    'hero.order': 'Поделиться идеей',
    'hero.join': 'Присоединиться к нам',
    'hero.title.part1': 'Вместе - лучше',
    'hero.subtitle':
      'Помогаем разработчикам, исследователям и инноваторам находить скрытое',
  },
};
