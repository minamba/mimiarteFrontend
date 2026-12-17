import { useMemo, useSyncExternalStore } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../api/config';
import { useLang } from './I18nProvider';
import { languageOf } from './languages';

// Prix INDICATIFS dans la monnaie du visiteur (choix de l'utilisateur, 2026-12-16) : « 299 € · env. 320 $US ».
// Le prix de référence reste l'euro : le panier, le paiement, les commandes et le fabricant ne voient que des euros.
// Monnaie choisie d'après le PAYS du visiteur (pas la langue : l'anglais couvre $, £, $AU…), modifiable dans le panier.
// Taux : Banque centrale européenne, servis par l'Api (/api/site/rates). Sans taux : seul l'euro s'affiche.

// Frais de conversion de Stripe (Adaptive Pricing : 2 à 4 %, payés par le client, inclus dans son taux) : on compte le
// maximum pour que le montant affiché sur le site soit proche de celui de la page de paiement, sans l'annoncer trop bas.
export const CONVERSION_FEE = 0.04;

const CHOICE_KEY = 'mimiarte.devise';
const COUNTRY_KEY = 'mimiarte.pays';

// Pays → monnaie (seulement les monnaies dont on a un taux fiable ; zone euro et autres pays : euro seul).
export const COUNTRY_CURRENCY = {
  US: 'USD', PR: 'USD', EC: 'USD', SV: 'USD', PA: 'USD',
  GB: 'GBP', IM: 'GBP', JE: 'GBP', GG: 'GBP',
  CH: 'CHF', LI: 'CHF',
  JP: 'JPY', CN: 'CNY', HK: 'HKD', KR: 'KRW', SG: 'SGD', MY: 'MYR', TH: 'THB', PH: 'PHP', ID: 'IDR', IN: 'INR',
  CA: 'CAD', AU: 'AUD', NZ: 'NZD', BR: 'BRL', MX: 'MXN', ZA: 'ZAR',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', IL: 'ILS',
  AE: 'AED', SA: 'SAR', QA: 'QAR', BH: 'BHD', OM: 'OMR', JO: 'JOD',
};

const read = (k) => { try { return window.localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { if (v == null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch { /* navigation privée */ } };

let state = { rates: null, country: read(COUNTRY_KEY), choice: read(CHOICE_KEY) };
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); start(); return () => listeners.delete(l); };

// Pays du visiteur (une seule demande, gardée dans le navigateur) : sert aussi à choisir la langue.
let countryPromise = null;
export const getVisitorCountry = () => {
  if (state.country) return Promise.resolve(state.country);
  if (!countryPromise) {
    countryPromise = axios.get(`${API_BASE_URL}/api/site/geo`, { timeout: 3000 })
      .then(({ data }) => {
        const c = data?.country ?? null;
        if (c) { write(COUNTRY_KEY, c); set({ country: c }); }
        return c;
      })
      .catch(() => null);
  }
  return countryPromise;
};

let started = false;
const start = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  axios.get(`${API_BASE_URL}/api/site/rates`, { timeout: 5000 })
    .then(({ data }) => set({ rates: data?.rates && Object.keys(data.rates).length ? data.rates : null }))
    .catch(() => {});
  getVisitorCountry();
};

export const setDisplayCurrency = (code) => { write(CHOICE_KEY, code); set({ choice: code }); };

// Pour les tests.
export const __setCurrencyState = (patch) => { started = true; set(patch); };

/** const { currency, currencies, approx, setCurrency } = useCurrency(); approx(299) → « env. 320 $US » (ou null). */
export const useCurrency = () => {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const lang = useLang();
  return useMemo(() => {
    const available = s.rates ? Object.keys(s.rates) : [];
    const guess = COUNTRY_CURRENCY[s.country] ?? 'EUR';
    const wanted = s.choice || guess;
    const currency = wanted === 'EUR' || available.includes(wanted) ? wanted : 'EUR';
    const locale = languageOf(lang).locale;
    const fmt = currency === 'EUR' ? null : new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 });
    return {
      currency,
      currencies: ['EUR', ...available],
      setCurrency: setDisplayCurrency,
      // Montant en euros → montant indicatif dans la monnaie du visiteur (null en euros ou sans taux).
      convert: (eur) => (fmt && eur != null && s.rates?.[currency] ? fmt.format(Number(eur) * s.rates[currency] * (1 + CONVERSION_FEE)) : null),
    };
  }, [s, lang]);
};
