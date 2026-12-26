import fs from 'fs';
import path from 'path';

// B024 : les pastilles du sélecteur « Cadre » (fiche œuvre) montrent les teintes des cadres vendus, pas d'anciennes valeurs.
const css = fs.readFileSync(path.resolve(__dirname, '../../App.css'), 'utf8').replace(/\r\n/g, '\n');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2].trim() }));
const bodyOf = (selector) => {
  const found = rules.filter((r) => r.selector === selector);
  expect(found.map((r) => r.selector)).toEqual([selector]);   // la règle existe, une seule fois
  return found[0].body;
};
const SHEEN = 'linear-gradient(90deg, rgba(255, 255, 255, 0.08), rgba(0, 0, 0, 0.03)), ';   // léger reflet du bois
const CORNERS = {
  black: 'var(--fl-noir)',
  wood: `${SHEEN}var(--fl-chene)`,
  darkwood: `${SHEEN}var(--fl-fonce)`,
  white: '#f3f0ea',
};

test.each(Object.entries(CORNERS))('pastille %s : teinte du cadre', (tone, wood) => {
  expect(bodyOf(`.pdp__corner--${tone}`)).toBe(`--wood: ${wood};`);
});

test('pastille blanche : même blanc que le cadre affiché', () => {
  expect(bodyOf('.pdp__frame.is-floating.pdp__frame--white')).toContain(`--fl-bag: ${CORNERS.white};`);
});

test.each(['#211e1a', '#c9995e', '#613b26', '#fffefa'])('ancienne teinte %s absente d’App.css', (old) => {
  expect(css.toLowerCase()).not.toContain(old);
});

test('chaque jeton utilisé par les pastilles est défini dans :root', () => {
  const root = rules.filter((r) => r.selector === ':root').map((r) => r.body).join('\n');
  const used = Object.keys(CORNERS).flatMap((tone) => [...bodyOf(`.pdp__corner--${tone}`).matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]));
  expect(used.sort()).toEqual(['--fl-chene', '--fl-fonce', '--fl-noir']);
  used.forEach((name) => expect(root).toMatch(new RegExp(`${name}: #[0-9a-f]{6};`)));
});
