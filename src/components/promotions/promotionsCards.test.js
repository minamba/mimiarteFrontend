import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FromPrice } from './PromoPrice';
import ArtworkGrid from '../showcase/ArtworkGrid';
import { resetPromotionsCache } from '../../lib/hooks/usePromotions';
import { offerBody } from '../admin/promotions/PromotionsPage';

// Cartes des listes : nouveau prix + badge sobre, prix barré SEULEMENT s'il vient du serveur (règle des 30 jours).
jest.mock('../../lib/api/promotionApi', () => ({ getPromoBanner: jest.fn(), getArtworkPromotion: jest.fn(), getCardPromotions: jest.fn() }));
const api = require('../../lib/api/promotionApi');
const euros = (v) => `${Number(v).toFixed(2).replace('.', ',')} €`;

beforeEach(() => { resetPromotionsCache(); api.getCardPromotions.mockReset(); });

test('carte sans offre : le texte habituel, inchangé', () => {
  render(<FromPrice from={89} format={euros} className="artcard__price" />);
  expect(screen.getByText('À partir de 89,00 €')).toHaveClass('artcard__price');
  expect(document.querySelector('del')).toBeNull();   // eslint-disable-line testing-library/no-node-access
});

test('carte remisée sans 30 jours d’historique : nouveau prix + mention, AUCUN prix barré', () => {
  const { container } = render(<FromPrice from={89} promo={{ id: 7, price: 71.2, reference: null, mention: 'Offre d’hiver' }} format={euros} />);
  expect(container.textContent).toBe('À partir de 71,20 €Offre d’hiver');
  expect(screen.getByText('Offre d’hiver')).toHaveClass('promo-badge');
  expect(document.querySelector('del')).toBeNull();   // eslint-disable-line testing-library/no-node-access
  expect(screen.queryByText('89,00 €')).toBeNull();
});

test('carte remisée avec prix de référence légal : prix barré + nouveau prix', () => {
  render(<FromPrice from={89} promo={{ id: 7, price: 71.2, reference: 89, mention: 'Offre d’hiver' }} format={euros} />);
  expect(document.querySelector('del')).toHaveTextContent('89,00 €');   // eslint-disable-line testing-library/no-node-access
  expect(screen.getByText('71,20 €')).toHaveClass('promo-price__now');
});

test('grille d’œuvres : seule l’œuvre visée par l’offre change, une seule lecture des cartes', async () => {
  api.getCardPromotions.mockResolvedValue({ data: { artworks: [{ id: 7, price: 71.2, reference: null, mention: 'Offre d’hiver' }], collections: [] } });
  const works = [
    { id: 7, slug: 'confluence', title: 'Confluence', fromPrice: 89, ratio: 1, technique: 'Tirage d’art' },
    { id: 8, slug: 'estuaire', title: 'Estuaire', fromPrice: 120, ratio: 1, technique: 'Tirage d’art' },
  ];
  render(<MemoryRouter><ArtworkGrid works={works} /></MemoryRouter>);
  expect(await screen.findByText('Offre d’hiver')).toBeInTheDocument();
  expect(screen.getByText(/71,20/)).toHaveClass('promo-price__now');
  expect(screen.getByText(/À partir de 120/)).toHaveClass('artcard__price');
  expect(api.getCardPromotions).toHaveBeenCalledTimes(1);
});

test('Api des cartes muette : prix normaux, jamais de blocage', async () => {
  api.getCardPromotions.mockRejectedValue(new Error('réseau'));
  render(<MemoryRouter><ArtworkGrid works={[{ id: 7, slug: 'confluence', title: 'Confluence', fromPrice: 89, ratio: 1, technique: 'Tirage d’art' }]} /></MemoryRouter>);
  await waitFor(() => expect(api.getCardPromotions).toHaveBeenCalled());
  expect(screen.getByText(/À partir de 89/)).toHaveClass('artcard__price');
  expect(screen.queryByText('Offre d’hiver')).toBeNull();
});

test('admin : mentions par langue envoyées, vides gardées vides (= français côté serveur)', () => {
  const body = offerBody({ name: 'Hiver', mention: 'Offre d’hiver', mentions: { en: 'Winter offer', de: '' }, kind: 'percent', value: '20',
    target: 'collections', targetKeys: ['2'], startsAt: '', endsAt: '', enabled: true, showCountdown: false });
  expect(body.mentions).toEqual({ en: 'Winter offer', de: '', es: '', it: '', ar: '', zh: '' });
  expect(offerBody({ name: 'x', mention: 'y', kind: 'percent', value: '1', target: 'artworks', targetKeys: [] }).mentions.en).toBe('');
});
