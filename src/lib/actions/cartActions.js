export const CART_ADD = 'CART_ADD';
export const CART_REMOVE = 'CART_REMOVE';
export const CART_SET_QUANTITY = 'CART_SET_QUANTITY';
export const CART_CLEAR = 'CART_CLEAR';
export const CART_SET_PROMO_CODE = 'CART_SET_PROMO_CODE';

// item : { slug, title, image, collection, options: { support, size, frame, mat }, summary, unitPrice }
export const addToCart = (item, quantity = 1) => ({ type: CART_ADD, payload: { item, quantity } });
export const removeFromCart = (key) => ({ type: CART_REMOVE, payload: key });
export const setCartQuantity = (key, quantity) => ({ type: CART_SET_QUANTITY, payload: { key, quantity } });
export const clearCart = () => ({ type: CART_CLEAR });
// Code promo saisi au panier (gardé avec le panier ; null = retiré). Le serveur dit s'il est valable.
export const setCartPromoCode = (code) => ({ type: CART_SET_PROMO_CODE, payload: code });
