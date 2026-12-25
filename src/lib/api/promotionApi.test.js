import axios from 'axios';
import { PROMO_BANNER_TIMEOUT_MS, getPromoBanner, getPromoCodeRedemptions, deletePromoCode } from './promotionApi';

jest.mock('axios', () => ({ get: jest.fn(() => Promise.resolve({ data: {} })), delete: jest.fn(() => Promise.resolve({})) }));

// Bandeau des promotions : lu avec la langue et un délai maximal (sans réponse, pas de bandeau, jamais de blocage).
test('bandeau : GET api/promotions/banner?lang=…, délai maximal de 4 s', () => {
  getPromoBanner('de');
  expect(PROMO_BANNER_TIMEOUT_MS).toBe(4000);
  expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/api\/promotions\/banner$/), { params: { lang: 'de' }, timeout: 4000 });
});

test('codes promo : routes du contrat', () => {
  getPromoCodeRedemptions(7);
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringMatching(/\/api\/admin\/promo-codes\/7\/redemptions$/));
  deletePromoCode(7);
  expect(axios.delete).toHaveBeenLastCalledWith(expect.stringMatching(/\/api\/admin\/promo-codes\/7$/));
});
