import axios from 'axios';
import { PROMOTIONS_HOME_TIMEOUT_MS, getPromotionsHome } from './promotionApi';

jest.mock('axios', () => ({ get: jest.fn(() => Promise.resolve({ data: {} })) }));

// 24/12/2026 : /api/promotions/home lente ne doit jamais retenir le héros plus de 2,5 s (la lecture échoue, héros normal).
test('accueil : promotions lues avec un délai maximal de 2,5 s', () => {
  getPromotionsHome('fr');
  expect(PROMOTIONS_HOME_TIMEOUT_MS).toBe(2500);
  expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/api\/promotions\/home$/), { params: { lang: 'fr' }, timeout: 2500 });
});
