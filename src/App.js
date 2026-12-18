import './App.css';
import AppContainer from './views/containers';
import AnalyticsTracker from './components/analytics/AnalyticsTracker';
import CookieConsent from './components/analytics/CookieConsent';
import TokenPageReferrerPolicy from './components/analytics/TokenPageReferrerPolicy';
import LanguageDetector from './lib/i18n/LanguageDetector';
import LanguageDataRefresher from './lib/i18n/LanguageDataRefresher';
import HreflangLinks from './lib/i18n/HreflangLinks';

function App() {
  return (
    <>
      <AppContainer />
      {/* Langue de la première visite d'après le pays du visiteur */}
      <LanguageDetector />
      <LanguageDataRefresher />
      <HreflangLinks />
      {/* Fréquentation : mesure maison anonyme + Google Analytics après consentement */}
      <AnalyticsTracker />
      {/* Pages à jeton : aucun référent (le jeton ne suit pas vers la page suivante ni chez un traceur) */}
      <TokenPageReferrerPolicy />
      <CookieConsent />
    </>
  );
}

export default App;
