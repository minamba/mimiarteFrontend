// Redux 5 : createStore est marqué « legacy » mais reste supporté.
import { legacy_createStore as createStore, applyMiddleware } from 'redux';
import createSagaMiddleware from 'redux-saga';
import rootReducer from '../reducers/rootReducer';
import rootSaga from '../sagas/rootSaga';
import { setupHttp } from '../api/http';
import { initAuth } from '../actions/authActions';
import { CART_STORAGE_KEY } from '../reducers/cartReducer';

const sagaMiddleware = createSagaMiddleware();
const store = createStore(rootReducer, applyMiddleware(sagaMiddleware));
sagaMiddleware.run(rootSaga);
setupHttp(store);

// Panier (œuvres et code promo) enregistré dans le navigateur à chaque changement.
let lastCart = store.getState().cart;
store.subscribe(() => {
  const { cart } = store.getState();
  if (cart === lastCart) return;
  lastCart = cart;
  try { window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items: cart.items, promoCode: cart.promoCode ?? null })); } catch { /* stockage indisponible */ }
});

// Relit la session OIDC existante (sauf sur la page de retour, traitée par AuthCallbackPage).
if (typeof window !== 'undefined' && window.location.pathname !== '/auth/callback') {
  store.dispatch(initAuth());
}

export default store;
