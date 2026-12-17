import { combineReducers } from 'redux';
import accountReducer from './accountReducer';
import adminArtworkReducer from './adminArtworkReducer';
import appReducer from './appReducer';
import artworkReducer from './artworkReducer';
import authReducer from './authReducer';
import cartReducer from './cartReducer';
import collectionReducer from './collectionReducer';
import mediaReducer from './mediaReducer';
import themeReducer from './themeReducer';

export default combineReducers({
  account: accountReducer,
  adminArtwork: adminArtworkReducer,
  app: appReducer,
  artwork: artworkReducer,
  auth: authReducer,
  cart: cartReducer,
  collection: collectionReducer,
  media: mediaReducer,
  theme: themeReducer,
});
