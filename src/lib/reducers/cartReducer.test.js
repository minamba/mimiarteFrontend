import cartReducer, { cartCount, cartTotal } from './cartReducer';
import { addToCart, removeFromCart, setCartQuantity } from '../actions/cartActions';
import { defaultSelection, describeSelection, findPrice, nextSelection, sizeLabel } from '../content/printOptions';

// Offre telle que renvoyée par le serveur (extrait).
const offer = {
  supports: [
    {
      code: 'papier', label: 'Tirage d’art encadré', description: '',
      sizes: [
        { code: '21x14.8', widthCm: 21, heightCm: 14.8, exact: true, matAllowed: true },
        { code: '70x50', widthCm: 70, heightCm: 50, exact: true, matAllowed: false },
      ],
      frames: [{ code: 'noir', label: 'Noir' }, { code: 'chene', label: 'Chêne naturel' }],
      mats: [{ code: 'blanc', label: 'Passe-partout blanc' }],
    },
    {
      code: 'toile', label: 'Toile', description: '',
      sizes: [{ code: '70x50', widthCm: 70, heightCm: 50, exact: true, matAllowed: false }],
      frames: [{ code: 'aucun', label: 'Sans cadre' }],
      mats: [],
    },
  ],
  prices: [
    { support: 'papier', size: '21x14.8', frame: 'noir', mat: null, price: 150 },
    { support: 'papier', size: '21x14.8', frame: 'noir', mat: 'blanc', price: 159 },
    { support: 'papier', size: '21x14.8', frame: 'chene', mat: null, price: 150 },
    { support: 'papier', size: '70x50', frame: 'noir', mat: null, price: 239 },
    { support: 'toile', size: '70x50', frame: 'aucun', mat: null, price: 209 },
  ],
  reference: { support: 'papier', size: '21x14.8', frame: 'noir', mat: null, price: 150 },
};

test('la sélection part de la version de base et reste toujours une combinaison vendue', () => {
  const base = defaultSelection(offer);
  expect(findPrice(offer, base)).toBe(150);
  const withMat = nextSelection(offer, base, { mat: 'blanc' });
  expect(findPrice(offer, withMat)).toBe(159);
  // Grand format sans passe-partout possible : il est retiré.
  expect(nextSelection(offer, withMat, { size: '70x50' })).toEqual({ support: 'papier', size: '70x50', frame: 'noir', mat: null });
  // Passage à la toile : format et cadre de la toile.
  expect(nextSelection(offer, base, { support: 'toile' })).toEqual({ support: 'toile', size: '70x50', frame: 'aucun', mat: null });
  expect(describeSelection(offer, withMat).summary).toBe('Tirage d’art encadré · 21 × 14,8 cm · Noir · Passe-partout blanc');
  expect(sizeLabel(offer.supports[0].sizes[1])).toBe('70 × 50 cm');
});

test('la même œuvre avec les mêmes options s’additionne, des options différentes font une autre ligne', () => {
  const item = (mat, unitPrice) => ({ slug: 'le-grand-calme', title: 'Le grand calme', options: { support: 'papier', size: '21x14.8', frame: 'noir', mat }, unitPrice });
  let cart = cartReducer({ items: [] }, addToCart(item(null, 150)));
  cart = cartReducer(cart, addToCart(item(null, 150)));
  cart = cartReducer(cart, addToCart(item('blanc', 159)));
  expect(cart.items).toHaveLength(2);
  expect(cartCount(cart)).toBe(3);
  expect(cartTotal(cart)).toBe(150 * 2 + 159);

  const key = cart.items[0].key;
  cart = cartReducer(cart, setCartQuantity(key, 50));
  expect(cart.items[0].quantity).toBe(10);   // plafonné
  cart = cartReducer(cart, removeFromCart(key));
  expect(cartCount(cart)).toBe(1);
});
