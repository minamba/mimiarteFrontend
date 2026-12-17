import {
  HOME_IMAGES_FETCH_REQUEST, HOME_IMAGES_FETCH_SUCCESS, HOME_IMAGES_FETCH_FAILURE,
  MEDIA_SAVE_REQUEST, MEDIA_RESET_REQUEST, MEDIA_SETTINGS_REQUEST, MEDIA_SUCCESS, MEDIA_FAILURE, MEDIA_CLEAR_STATUS,
  PREVIEW_SET,
  HOME_IMAGE_UPDATED, slotId,
} from '../actions/mediaActions';

const initialState = {
  homeImages: {},     // { hero: { imagePath, altText, updatedAt }, featured: {...} }
  loaded: false,
  loading: false,
  error: null,
  status: {},         // par emplacement : { saving, error, success }
  preview: {},        // aperçu en direct : { 'home:hero': { src, alt, framing }, 'collection:3': {...} }
};

const setStatus = (state, id, value) => ({ ...state, status: { ...state.status, [id]: value } });

export default function mediaReducer(state = initialState, action) {
  switch (action.type) {
    case HOME_IMAGES_FETCH_REQUEST:
      return { ...state, loading: true, error: null };
    case HOME_IMAGES_FETCH_SUCCESS:
      return {
        ...state,
        loading: false,
        loaded: true,
        homeImages: Object.fromEntries(action.payload.map((h) => [h.key, h])),
      };
    case HOME_IMAGES_FETCH_FAILURE:
      return { ...state, loading: false, error: action.payload };

    case HOME_IMAGE_UPDATED:
      return { ...state, homeImages: { ...state.homeImages, [action.payload.key]: action.payload } };

    case PREVIEW_SET:
      return { ...state, preview: action.payload ?? {} };

    case MEDIA_SAVE_REQUEST:
    case MEDIA_SETTINGS_REQUEST:
    case MEDIA_RESET_REQUEST:
      return setStatus(state, slotId(action.payload.slot), { saving: true, error: null, success: null });
    case MEDIA_SUCCESS:
      return setStatus(state, action.payload.id, { saving: false, error: null, success: action.payload.message });
    case MEDIA_FAILURE:
      return setStatus(state, action.payload.id, { saving: false, error: action.payload.message, success: null });
    case MEDIA_CLEAR_STATUS:
      return setStatus(state, action.payload, { saving: false, error: null, success: null });
    default:
      return state;
  }
}
