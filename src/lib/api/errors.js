// Le serveur refuse le paiement parce que le site est en maintenance (409 { code: 'PAIEMENT_MAINTENANCE' }).
export const isPaymentMaintenance = (error) => error?.response?.data?.code === 'PAIEMENT_MAINTENANCE';

// Transforme une erreur axios en message lisible pour l'utilisateur.
// Gère { message } (nos controllers) et { errors: { champ: [..] } } (validation ASP.NET).
export const getErrorMessage = (error) => {
  const data = error?.response?.data;
  if (data?.message) return data.message;
  if (data?.errors) {
    const first = Object.values(data.errors).flat().find(Boolean);
    if (first) return first;
  }
  if (!error?.response) return 'Impossible de joindre le serveur. Vérifiez que l’API est démarrée.';
  const status = error.response.status;
  if (status === 401) return 'Votre session a expiré : reconnectez-vous.';
  if (status === 403) return 'Vous n’avez pas les droits pour cette action.';
  // Adresse inconnue du serveur : en pratique, une API lancée avant une mise à jour du site.
  if (status === 404 || status === 405) return 'Le serveur ne connaît pas encore cette fonction : redémarrez l’API pour charger la dernière version.';
  if (status === 413) return 'Fichier trop volumineux.';
  if (status >= 500) return 'Le serveur a rencontré une erreur. Réessayez dans un instant.';
  return 'Une erreur est survenue, veuillez réessayer.';
};
