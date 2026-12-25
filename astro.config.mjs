import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://diyastraps.com',
  trailingSlash: 'always',
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es', 'fr', 'de', 'pt', 'ar'],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [sitemap({
    i18n: {
      defaultLocale: 'en',
      locales: { en: 'en', es: 'es', fr: 'fr', de: 'de', pt: 'pt', ar: 'ar' },
    },
  })],
});
