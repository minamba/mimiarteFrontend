import { CART_ADD, CART_REMOVE, CART_SET_QUANTITY, CART_CLEAR } from '../actions/cartActions';

// Panier du visiteur, gardé dans le navigateur (localStorage) : il survit à un rechargement.
// Les prix sont indicatifs : le serveur les recalcule au moment du paiement.
export const CART_STORAGE_KEY = 'mimiarte.panier';
const MAX_QUANTITY = 10;

const load = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY));
    return Array.isArray(saved?.items) ? saved.items : [];
  } catch {
    return [];
  }
};

// Même œuvre avec les mêmes options = même ligne du panier.
export const cartKey = (slug, o) => `${slug}|${o.support}|${o.size}|${o.frame}|${o.mat ?? 'sans'}`;

export const initialState = { items: typeof window === 'undefined' ? [] : load() };

const clampQty = (n) => Math.max(1, Math.min(MAX_QUANTITY, Math.round(n) || 1));

export default function cartReducer(state = initialState, action) {
  switch (action.type) {
    case CART_ADD: {
      const { item, quantity } = action.payload;
      const key = cartKey(item.slug, item.options);
      const existing = state.items.find((i) => i.key === key);
      return {
        ...state,
        items: existing
          ? state.items.map((i) => (i.key === key ? { ...i, ...item, key, quantity: clampQty(i.quantity + quantity) } : i))
          : [...state.items, { ...item, key, quantity: clampQty(quantity) }],
      };
    }
    case CART_SET_QUANTITY:
      return { ...state, items: state.items.map((i) => (i.key === action.payload.key ? { ...i, quantity: clampQty(action.payload.quantity) } : i)) };
    case CART_REMOVE:
      return { ...state, items: state.items.filter((i) => i.key !== action.payload) };
    case CART_CLEAR:
      return { ...state, items: [] };
    default:
      return state;
  }
}

export const cartCount = (cart) => cart.items.reduce((n, i) => n + i.quantity, 0);
export const cartTotal = (cart) => cart.items.reduce((sum, i) => sum + (i.unitPrice ?? 0) * i.quantity, 0);
