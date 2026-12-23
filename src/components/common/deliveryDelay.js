import axios from 'axios';
import { API_BASE_URL } from '../../lib/api/config';

// Délai de livraison d'un pays, lu dans la configuration de livraison (admin « Livraison » de Minsu-PC) :
// GET api/checkout/shipping → { countries: [{ country, minDays, maxDays, … }], zones: [{ countries: […], minDays, maxDays }] }.
// Tant que cette route n'est pas en ligne (ou en cas d'erreur, de réponse vide, de délai incohérent), on renvoie null
// et DeliveryTimes affiche le texte fixe de secours (décision de Min's du 23/12 12:38 : 3 à 8 jours ouvrés dans l'UE).
// Une seule lecture par chargement de page (promesse gardée), après l'affichage : rien ne retarde la fiche.

let cache = null;

export const loadShippingGrid = () => {
  // Les tests des pages (fiche, panier) n'appellent pas le réseau : ceux du délai injectent leur propre lecteur.
  if (process.env.NODE_ENV === 'test') return Promise.resolve(null);
  if (!cache) {
    cache = axios.get(`${API_BASE_URL}/api/checkout/shipping`)
      .then(({ data }) => data ?? null)
      .catch(() => { cache = null; return null; });
  }
  return cache;
};

const validDelay = (x) => {
  const min = Number(x?.minDays);
  const max = Number(x?.maxDays);
  return Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max >= min && max <= 60 ? { min, max } : null;
};

// Délai { min, max } du pays : grille par pays d'abord (tarifs de l'admin), sinon la zone qui contient le pays.
// Plusieurs paliers pour un même pays (toile, papier…) : l'écart le plus large (min des min, max des max), rien de promis en trop.
export const delayForCountry = (grid, country) => {
  const cc = String(country ?? '').trim().toUpperCase();
  if (!grid || !cc) return null;
  const rows = (Array.isArray(grid.countries) ? grid.countries : []).filter((c) => String(c?.country ?? '').toUpperCase() === cc);
  const delays = rows.map(validDelay);
  if (delays.length && delays.every(Boolean)) {
    return { min: Math.min(...delays.map((d) => d.min)), max: Math.max(...delays.map((d) => d.max)) };
  }
  if (delays.length) return null; // une ligne incohérente : texte de secours plutôt qu'un délai faux
  const zone = (Array.isArray(grid.zones) ? grid.zones : []).find((z) => Array.isArray(z?.countries) && z.countries.map((c) => String(c).toUpperCase()).includes(cc));
  return zone ? validDelay(zone) : null;
};

// Pour les tests : oublier la lecture gardée.
export const resetShippingGridCache = () => { cache = null; };
