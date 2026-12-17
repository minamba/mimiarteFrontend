// Reducer minimal pour que le store soit valide avant l'ajout des entités.
// Il accueillera l'état global de l'application (langue, devise...).
const initialState = { locale: 'fr', currency: 'EUR' };

export default function appReducer(state = initialState, action) {
  switch (action.type) {
    default:
      return state;
  }
}
