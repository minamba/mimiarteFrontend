import { all } from 'redux-saga/effects';
import accountSaga from './accountSaga';
import adminArtworkSaga from './adminArtworkSaga';
import artworkSaga from './artworkSaga';
import authSaga from './authSaga';
import collectionSaga from './collectionSaga';
import mediaSaga from './mediaSaga';
import themeSaga from './themeSaga';

export default function* rootSaga() {
  yield all([accountSaga(), adminArtworkSaga(), artworkSaga(), authSaga(), collectionSaga(), mediaSaga(), themeSaga()]);
}
