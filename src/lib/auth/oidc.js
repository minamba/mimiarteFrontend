import { UserManager, WebStorageStateStore } from 'oidc-client-ts';

// Serveur d'identité (Mimiarte.IdentityServer / OpenIddict).
// Dev : http://localhost:5237 (même si REACT_APP_AUTH_URL n'est pas chargée, par ex. serveur
// React démarré avant une modification du .env) ; prod : https://auth.mimiarte.com (REACT_APP_AUTH_URL de .env.production).
const DEV_AUTH_URL = 'http://localhost:5237';
export const authority =
  process.env.REACT_APP_AUTH_URL ||
  (process.env.NODE_ENV === 'development' ? DEV_AUTH_URL : window.location.origin);

// Flux « authorization code + PKCE » : le mot de passe est saisi uniquement sur la page
// du serveur d'identité, jamais dans React.
// Session gardée dans localStorage, PARTAGÉE ENTRE LES ONGLETS (demande de l'utilisateur, 2026-12-18) : avant, elle
// était dans sessionStorage (propre à chaque onglet), et « Voir ↗ » depuis l'admin ouvrait un onglet non connecté ;
// pendant la maintenance, l'admin y tombait sur la page « Bientôt de retour ».
const store = (() => {
  try {
    // Une session ouverte avant ce changement (sessionStorage) est reprise : pas besoin de se reconnecter.
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith('oidc.user:') && !window.localStorage.getItem(key)) {
        window.localStorage.setItem(key, window.sessionStorage.getItem(key));
      }
    }
    return window.localStorage;
  } catch {
    return window.sessionStorage;   // stockage local interdit (navigation très restreinte)
  }
})();

export const userManager = new UserManager({
  authority,
  client_id: 'mimiarte-spa',
  redirect_uri: `${window.location.origin}/auth/callback`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  response_type: 'code',
  scope: 'openid profile email roles offline_access mimiarte_api',
  automaticSilentRenew: true,       // renouvelle le jeton avec le refresh token avant expiration
  loadUserInfo: false,
  userStore: new WebStorageStateStore({ store }),
});

// Pages du compte hébergées par le serveur d'identité (le mot de passe n'est jamais saisi dans React).
export const accountUrls = {
  changePassword: `${authority}/Account/ChangePassword`,
  resendConfirmation: (email) => `${authority}/Account/ResendConfirmation?email=${encodeURIComponent(email ?? '')}`,
};

// Convertit l'utilisateur OIDC en données simples pour Redux.
export const toAuthState = (user) => {
  if (!user || user.expired) return null;
  const role = user.profile?.role;
  return {
    accessToken: user.access_token,
    expiresAt: new Date(user.expires_at * 1000).toISOString(),
    user: {
      id: user.profile?.sub,
      email: user.profile?.email ?? user.profile?.name,
      firstName: user.profile?.given_name ?? null,
      emailVerified: user.profile?.email_verified === true || user.profile?.email_verified === 'true',
      roles: Array.isArray(role) ? role : role ? [role] : [],
    },
  };
};
