import { langForCountry, localizePath, splitLangPath } from './languages';

test('adresses par langue : français à la racine, préfixe pour les autres', () => {
  expect(localizePath('/cart', 'de')).toBe('/de/cart');
  expect(localizePath('/', 'zh')).toBe('/zh');
  expect(localizePath('/en/artworks/x', 'fr')).toBe('/artworks/x');
  expect(localizePath('/en/artworks/x', 'it')).toBe('/it/artworks/x');
  expect(localizePath('/admin/orders', 'de')).toBe('/admin/orders');   // l'admin reste en français
  expect(localizePath('https://dhl.com', 'de')).toBe('https://dhl.com');
});

test('langue lue dans l’adresse', () => {
  expect(splitLangPath('/ar/collections/horizons')).toEqual({ lang: 'ar', rest: '/collections/horizons' });
  expect(splitLangPath('/en')).toEqual({ lang: 'en', rest: '/' });
  expect(splitLangPath('/new')).toEqual({ lang: 'fr', rest: '/new' });   // « /new » n'est pas une langue
});

test('pays du visiteur → langue (francophones en français, autres pays en anglais)', () => {
  expect(langForCountry('BE')).toBe('fr');
  expect(langForCountry('SN')).toBe('fr');
  expect(langForCountry('AT')).toBe('de');
  expect(langForCountry('MX')).toBe('es');
  expect(langForCountry('SA')).toBe('ar');
  expect(langForCountry('CN')).toBe('zh');
  expect(langForCountry('JP')).toBe('en');
  expect(langForCountry(null)).toBe('en');
});
