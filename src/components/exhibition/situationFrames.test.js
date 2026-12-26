import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ModelRoom, ROOMS, WALLS } from './SituationView';
import { FLOAT_FRAME, isFloatingFrame } from '../../lib/content/printOptions';

// « Chez moi » : le joint n'existe que pour la toile en cadre flottant, à la largeur réelle de la fiche.
const art = { slug: 'x', title: 'X', ratio: 0.75, variant: 1, image: '/x.jpg' };
const html = (support, tone) => renderToStaticMarkup(<MemoryRouter><ModelRoom artwork={art} room={ROOMS[0]} wall={WALLS[0]}
  format={{ long: 61 }} frameTone={tone} mat={false} floating={isFloatingFrame(support, tone)} /></MemoryRouter>);

test.each(['black', 'wood', 'white', 'darkwood'])('toile, cadre %s : joint de 0,5 cm', (tone) => {
  expect(html('toile', tone)).toContain('situ__art--float');
  expect(html('toile', tone)).toContain(`--fj:${FLOAT_FRAME.jointCm};`);
  expect(FLOAT_FRAME.jointCm).toBe(0.5);
});

test.each([['papier', 'white'], ['papier', 'wood'], ['papier', 'none'], ['toile', 'none']])('%s, cadre %s : pas de joint', (support, tone) => {
  expect(html(support, tone)).not.toContain('situ__art--float');
});
