import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://diyastraps.com',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
