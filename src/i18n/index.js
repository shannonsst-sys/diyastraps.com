import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import de from './de.json';
import pt from './pt.json';
import ar from './ar.json';

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'pt', label: 'Português' },
  { code: 'ar', label: 'العربية' },
];
export const LOCALIZED_LANGS = LANGS.filter(l => l.code !== 'en').map(l => l.code);

const DICTS = { en, es, fr, de, pt, ar };
export const dict = (lang) => DICTS[lang] || en;
export const prefix = (lang) => (lang === 'en' ? '' : `/${lang}`);
export const isRtl = (lang) => lang === 'ar';

// Fill {placeholders} in a dictionary string.
export const fill = (str, vars = {}) =>
  String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));

// Merge a product's localized name/short/processes/options over the English base.
export function localizeProduct(p, lang) {
  const loc = dict(lang).products?.[p.slug];
  if (!loc || lang === 'en') return p;
  return { ...p, ...loc, slug: p.slug, category: p.category, image: p.image, gallery: p.gallery, tiers: p.tiers, unit: p.unit, featured: p.featured };
}
