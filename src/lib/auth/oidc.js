import { UserManager, WebStorageStateStore } from 'oidc-client-ts';

// Serveur d'identité (Mimiarte.IdentityServer / OpenIddict).
// Dev : http://localhost:5237 (même si REACT_APP_AUTH_URL n'est pas chargée, par ex. serveur
// React démarré avant une modification du .env) ; prod : https://auth.mimiarte.com (REACT_APP_AUTH_URL de .env.production).
const DEV_AUTH_URL = 'http://localhost:5237';
export const authority =
  process.env.REACT_APP_AUTH_URL ||
  (process.env.NODE_ENV === 'development' ? DEV_AUTH_URL : window.location.origin);

// Flux « authorization code + PKCE » : le mot de passe est saisi uniquement sur la page
// du serveur d'identité, jamais dans React. La session est gardée dans sessionStorage
// (fermée avec l'onglet) ; le cookie du serveur d'identité permet de revenir sans retaper.
export const userManager = new UserManager({
  authority,
  client_id: 'mimiarte-spa',
  redirect_uri: `${window.location.origin}/auth/callback`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  response_type: 'code',
  scope: 'openid profile email roles offline_access mimiarte_api',
  automaticSilentRenew: true,       // renouvelle le jeton avec le refresh token avant expiration
  loadUserInfo: false,
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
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
