import { heroSlideSizes, heroSlideStyle } from './heroSlide';

// B014 : seul le cadrage MOBILE de l'œuvre est posé, en variables lues par la règle mobile ; ordinateur inchangé.
test('cadrage mobile de la bannière : variables propres au mobile, rien sans réglage', () => {
  expect(heroSlideStyle(null)).toBeUndefined();
  expect(heroSlideStyle({ desktop: { x: 20, y: 50, zoom: 1 } })).toBeUndefined();
  expect(heroSlideStyle({ desktop: { x: 50, y: 50 }, mobile: { x: 5, y: 50, zoom: 1 } })).toEqual({ '--chero-mx': '5%', '--chero-my': '50%' });
  expect(heroSlideStyle({ mobile: { x: -10, y: 140 } })).toEqual({ '--chero-mx': '0%', '--chero-my': '100%' });
  expect(heroSlideStyle({ mobile: { x: 12 } })).toEqual({ '--chero-mx': '12%', '--chero-my': '42%' });
  const style = heroSlideStyle({ mobile: { x: 5, y: 50 } });
  expect(Object.keys(style).some((k) => k.startsWith('--f') || k === 'objectPosition')).toBe(false);   // jamais le cadrage ordinateur
});

// B015 : sur téléphone, l'image en « cover » est affichée à la hauteur du bloc × proportion ; ordinateur : 100vw comme avant.
test('sizes de la bannière : largeur affichée réelle sur mobile, 100vw sur ordinateur', () => {
  expect(heroSlideSizes(2)).toBe('(max-width: 750px) max(100vw, 200vh), 100vw');
  expect(heroSlideSizes(0.75)).toBe('(max-width: 750px) max(100vw, 75vh), 100vw');
  expect(heroSlideSizes(undefined)).toBe('(max-width: 750px) max(100vw, 133vh), 100vw');
  expect(heroSlideSizes(2).endsWith(', 100vw')).toBe(true);
});
