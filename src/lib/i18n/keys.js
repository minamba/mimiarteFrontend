// tk('Texte français') : ne fait rien (renvoie le texte), mais MARQUE le texte comme à traduire.
// À utiliser dans les listes et constantes dont le texte est traduit plus tard à l'affichage avec t(valeur) :
// l'outil d'extraction (scripts/i18n-extract.js) trouve ainsi tous les textes, même ceux passés par une variable.
export const tk = (text) => text;
