import fs from 'fs';
import path from 'path';

// B022 : le joint du cadre flottant est de la couleur du cadre (relevé sur les photos Printumo), plus un noir codé en dur.
const css = fs.readFileSync(path.resolve(__dirname, '../../App.css'), 'utf8')
  .replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
// Les couleurs du cadre flottant sont des jetons définis une seule fois (:root) : on les lit à leur place.
const TOKENS = Object.fromEntries([...css.matchAll(/(--fl-(?:chene|fonce|noir|blanc)[a-z0-9-]*): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
const withColors = (body) => body.replace(/var\((--fl-(?:chene|fonce|noir|blanc)[a-z0-9-]*)\)/g, (_, name) => TOKENS[name] ?? `${name} ABSENT`);
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), raw: m[2], body: withColors(m[2]) }));
const ruleOf = (selector) => {
  const found = rules.filter((r) => r.selector === selector);
  expect(found.map((r) => r.selector)).toEqual([selector]);   // la règle existe, une seule fois
  return found[0];
};
const bodyOf = (selector) => ruleOf(selector).body;
const rawOf = (selector) => ruleOf(selector).raw;   // couleurs telles qu'écrites, jetons non remplacés
// Baguettes choisies par Min's (26/12) : chêne B, chêne foncé A, noir B.
const RAILS = {
  '--fl-chene-1': '#d4b596', '--fl-chene': '#c8a888', '--fl-chene-3': '#d0b192', '--fl-chene-arete': '#e0cbb3',
  '--fl-fonce-1': '#624b3a', '--fl-fonce': '#564232', '--fl-fonce-3': '#5e4837', '--fl-fonce-arete': '#6e5644',
  '--fl-noir': '#2d2d2d', '--fl-noir-arete': '#3c3c3c',
};
// Joints choisis par Min's (Telegram 3686 et 3695) : option 1 de la planche des joints, une seule valeur par teinte.
const JOINTS = {
  '--fl-chene-joint': '#4a3324',
  '--fl-fonce-joint': '#1e130b',
  '--fl-noir-joint': '#121212',
  '--fl-blanc-joint': '#e9e5dd',
};
const NAMES = { black: 'noir', wood: 'chene', darkwood: 'fonce', white: 'blanc' };
const GAP = Object.fromEntries(Object.entries(NAMES).map(([tone, name]) => [tone, TOKENS[`--fl-${name}-joint`]]));

test('fiche : le joint prend la teinte du cadre, ombre intérieure légère', () => {
  const body = bodyOf('.pdp__frame.is-floating::before');
  expect(body).toMatch(/background:\s*var\(--fl-gap, #121212\)/);
  const alpha = Number(body.match(/inset [^;]*rgba\(0, 0, 0, ([\d.]+)\)/)[1]);
  expect(alpha).toBeLessThanOrEqual(0.35);
});

test.each(Object.entries(GAP))('fiche : cadre %s, joint %s', (tone, color) => {
  expect(bodyOf(`.pdp__frame.is-floating.pdp__frame--${tone}`)).toContain(`--fl-gap: ${color};`);
});

test('pièces : l’anneau du joint prend la teinte du cadre (noir par défaut)', () => {
  expect(bodyOf('.situ__art--photo.situ__art--float'))
    .toMatch(/0 0 0 calc\(var\(--cm\) \* var\(--fj\) \* 1cqw\) var\(--fl-gap, #121212\)/);
});

test.each(Object.entries(GAP))('pièces : cadre %s, joint %s', (tone, color) => {
  expect(bodyOf(`.situ__art--float.situ__art--frame-${tone}`)).toContain(`--fl-gap: ${color};`);
});

// R092 : joint du cadre blanc clair, donc aussi des ombres légères dessus.
const WHITE = '.pdp__frame.is-floating.pdp__frame--white';
const lastAlpha = (body) => Number(body.match(/box-shadow:[^;]*rgba\(0, 0, 0, ([\d.]+)\)\s*;/)[1]);

test('fiche, cadre blanc : ombre intérieure du joint très légère', () => {
  expect(bodyOf('.pdp__frame.is-floating::before')).toContain('inset 1px 2px 4px var(--fl-gap-ombre, rgba(0, 0, 0, 0.35))');
  expect(Number(bodyOf(WHITE).match(/--fl-gap-ombre: rgba\(0, 0, 0, ([\d.]+)\)/)[1])).toBeLessThanOrEqual(0.15);
});

test.each([`${WHITE} .pdp__art`, '.situ__art--float.situ__art--frame-white .situ__canvas'])('cadre blanc : ombre de la toile légère (%s)', (selector) => {
  expect(lastAlpha(bodyOf(selector))).toBeLessThanOrEqual(0.3);
});

test.each([WHITE, '.situ__art--float.situ__art--frame-white'])('R092 : joint blanc clair (%s)', (selector) => {
  const hex = bodyOf(selector).match(/--fl-gap: (#[0-9a-f]{6});/i)[1];
  // R092 : joint blanc #e9e5dd seulement (variante A, Telegram 3615 ; option 1, Telegram 3686 et 3695) ; plus gris = refusé.
  expect(hex).toBe('#e9e5dd');
  expect(mean(hex)).toBeGreaterThanOrEqual(200);
});

// Teintes relevées sur Printumo (26/12) : chêne naturel clair, chêne foncé, noir mat neutre ; blanc inchangé (R092).
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mean = (hex) => rgb(hex).reduce((a, b) => a + b, 0) / 3;
const spread = (hex) => Math.max(...rgb(hex)) - Math.min(...rgb(hex));
const fiche = (tone) => bodyOf(`.pdp__frame.is-floating.pdp__frame--${tone}`);
const piece = (tone) => bodyOf(`.situ__art--float.situ__art--frame-${tone}`);
const value = (body, name) => body.match(new RegExp(`(?:^|[\\s;])${name}: ([^;]+);`))[1];
const stops = (tone) => value(fiche(tone), '--fl-bag').match(/#[0-9a-f]{6}/g);

test('14 jetons, chacun défini une seule fois, aux valeurs choisies', () => {
  expect(Object.keys(TOKENS).sort()).toEqual([...Object.keys(RAILS), ...Object.keys(JOINTS)].sort());
  Object.keys(TOKENS).forEach((name) => expect(css.split(`${name}:`)).toHaveLength(2));
  expect(TOKENS).toMatchObject(RAILS);
  expect(TOKENS).toMatchObject(JOINTS);
});

test('chêne : bois naturel clair, pas orangé ; joint brun sombre', () => {
  expect(stops('wood')).toHaveLength(3);
  stops('wood').forEach((hex) => expect(spread(hex)).toBeLessThanOrEqual(80));
  const joint = mean(value(fiche('wood'), '--fl-gap'));
  expect(joint).toBeGreaterThanOrEqual(30);
  expect(joint).toBeLessThanOrEqual(70);
});

test('chêne foncé : baguette pas trop sombre, joint presque noir', () => {
  expect(stops('darkwood')).toHaveLength(3);
  expect(mean(stops('darkwood')[1])).toBeGreaterThanOrEqual(48);
  expect(mean(value(fiche('darkwood'), '--fl-gap'))).toBeLessThanOrEqual(25);
});

test('noir : mat et neutre', () => {
  expect(stops('black')).toHaveLength(1);
  expect(mean(stops('black')[0])).toBeGreaterThanOrEqual(30);
  expect(spread(stops('black')[0])).toBeLessThanOrEqual(6);
});

test('blanc : baguette et ombre inchangées (R092)', () => {
  expect(value(fiche('white'), '--fl-bag')).toBe('#f3f0ea');
  expect(value(fiche('white'), '--fl-gap-ombre')).toBe('rgba(0, 0, 0, 0.12)');
});

test.each([['wood', 1], ['darkwood', 1], ['black', 0]])('pièces, cadre %s : baguette = milieu du dégradé de la fiche, même arête', (tone, mid) => {
  expect(value(bodyOf(`.situ__art--frame-${tone}`), '--frame')).toBe(stops(tone)[mid]);
  expect(piece(tone)).not.toMatch(/--frame:/);   // une seule teinte de baguette, toile et papier
  expect(value(piece(tone), '--frame-lip')).toBe(value(fiche(tone), '--fl-lip'));
});

// Mêmes références partout : papier, pastilles, « Chez moi » (fiche et exposition), « Ma pièce », galerie.
const WOODS = [['black', 'noir'], ['wood', 'chene'], ['darkwood', 'fonce']];
const bag = (name) => `linear-gradient(135deg, var(--fl-${name}-1), var(--fl-${name}) 50%, var(--fl-${name}-3))`;

test.each(WOODS)('papier, pastille, pièces et Ma pièce, cadre %s : jeton --fl-%s', (tone, name) => {
  const color = `var(--fl-${name})`;
  expect(value(rawOf(`.pdp__frame--${tone}`), 'border')).toBe(`9px solid ${color}`);
  if (tone !== 'black') expect(value(rawOf(`.pdp__frame--${tone}`), 'border-image')).toBe(`${bag(name)} 1`);
  expect(value(rawOf(`.pdp__swatch--${tone}`), 'border')).toBe(`7px solid ${color}`);
  expect(value(rawOf(`.situ__art--frame-${tone}`), '--frame')).toBe(color);
  expect(value(rawOf(`.myroom__art--frame-${tone}`), '--frame')).toBe(color);
  expect(value(rawOf(`.pdp__frame.is-floating.pdp__frame--${tone}`), '--fl-bag')).toBe(tone === 'black' ? color : bag(name));
});

test('cadre blanc : #f3f0ea partout', () => {
  expect(value(rawOf('.pdp__frame--white'), 'border')).toBe('9px solid #f3f0ea');
  expect(value(rawOf('.pdp__swatch--white'), 'border')).toBe('7px solid #f3f0ea');
  expect(value(rawOf('.situ__art--frame-white'), '--frame')).toBe('#f3f0ea');
  expect(value(rawOf('.myroom__art--frame-white'), '--frame')).toBe('#f3f0ea');
  expect(piece('white')).not.toMatch(/--frame:/);
});

test('aucune teinte propre à l’exposition : « Chez moi » suit la fiche', () => {
  expect(rules.filter((r) => /\.expo .*(situ|myroom)__art--frame/.test(r.selector))).toEqual([]);
});

test.each(Object.entries(NAMES))('joint, cadre %s : jeton --fl-%s-joint, fiche et pièces', (tone, name) => {
  expect(value(rawOf(`.pdp__frame.is-floating.pdp__frame--${tone}`), '--fl-gap')).toBe(`var(--fl-${name}-joint)`);
  expect(value(rawOf(`.situ__art--float.situ__art--frame-${tone}`), '--fl-gap')).toBe(`var(--fl-${name}-joint)`);
});

test.each(['App.css', 'components/exhibition/hybrid/HybridRoom.css'])('aucune ancienne teinte de cadre dans %s', (file) => {
  const text = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8').toLowerCase();
  const old = ['d8ad74', 'b5844c', 'cfa067', 'c79a62', '3b281c', '5d4230', '553b2a', '634a32', '2c1b10', 'c69a63', 'e3bb86', '6e503a',
    'ddb47e', '6a4c37', '4f3726', '17130f', 'f1ede5', '503c2c', '5c4636', '58432f', '69513f', '140c06'];
  expect(old.filter((hex) => text.includes(`#${hex}`))).toEqual([]);
});

test.each([['graphite', 'noir'], ['chene-clair', 'chene'], ['chene-miel', 'chene'], ['chene-fume', 'fonce']])('La galerie, finition %s : teinte %s de la fiche', (finish, name) => {
  const hybrid = fs.readFileSync(path.resolve(__dirname, '../../components/exhibition/hybrid/HybridRoom.css'), 'utf8');
  const body = hybrid.match(new RegExp(`data-frame-finish="${finish}"\\] \\{([^}]*)\\}`))[1];
  expect(value(body, '--frame-face')).toBe(`var(--fl-${name})`);
  expect(value(body, '--frame-highlight')).toBe(`var(--fl-${name}-arete)`);
});

test('aucun noir codé en dur dans les règles du cadre flottant', () => {
  const floating = rules.filter((r) => /is-floating|situ__art--float/.test(r.selector));
  expect(floating.length).toBeGreaterThanOrEqual(11);
  floating.forEach((r) => expect(`${r.selector} {${r.body}}`).not.toMatch(/#0d0b09/i));
});
