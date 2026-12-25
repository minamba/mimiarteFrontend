import { Suspense, useEffect } from 'react';
// lazy = React.lazy + un seul rechargement de la page si un morceau a disparu après une MEP (ChunkLoadError).
import lazy from '../../lib/lazyWithReload';
import { useDispatch } from 'react-redux';
import { Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { fetchHomeImages, setPreview } from '../../lib/actions/mediaActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import CollectionPage from '../../components/CollectionPage';
import ArtworkPage from '../../components/artwork/ArtworkPage';
import { Navbar, Hero, CollectionsSection, FeaturedCollection, ExhibitionsSection, Footer, ComingSoon } from '../../components';
import { SelectionSection, ArtAtHome, VisitBanner, CraftSection } from '../../components/home/HomeSections';
import LegalPage from '../../components/legal/LegalPage';
import { PREFIXED } from '../../lib/i18n/languages';
import { Navigate as LocalizedNavigate } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import ContactPage from '../../components/contact/ContactPage';
import { BestSellersPage, CollectionsIndexPage, CoupsDeCoeurPage, FavoritesPage, NewArtworksPage } from '../../components/showcase/ShowcasePages';
import SiteModeGate, { SiteModeBanner } from '../../components/site/SiteModeGate';
import UnsubscribePage from '../../components/site/UnsubscribePage';
import RequireAdmin from '../../components/admin/RequireAdmin';
import AccountLayout from '../../components/account/AccountLayout';
import ProfilePage from '../../components/account/ProfilePage';
import AddressesPage from '../../components/account/AddressesPage';
import OrdersPage from '../../components/account/OrdersPage';
import OrderDetailPage from '../../components/account/OrderDetailPage';
import CartPage from '../../components/cart/CartPage';
import ShippingInfoPage from '../../components/shipping/ShippingInfoPage';
import CheckoutPage from '../../components/checkout/CheckoutPage';
import { CheckoutDonePage, CheckoutCancelledPage, TestPaymentPage } from '../../components/checkout/CheckoutResultPages';
import TrackOrderPage from '../../components/orders/TrackOrderPage';
import PreferencesPage from '../../components/account/PreferencesPage';
import SecurityPage from '../../components/account/SecurityPage';
import ReviewsPage from '../../components/reviews/ReviewsPage';
import ReviewOrderPage from '../../components/reviews/ReviewOrderPage';
import TokenRouteGate from '../../components/analytics/TokenRouteGate';
import AdminDockGate from '../../components/AdminDockGate';

// Administration et exposition 3D chargées à part (audit conversion du 23/12/2026) : le visiteur mobile d'une fiche
// ne télécharge plus le code de l'admin. Un seul <Suspense> autour des routes (fallback vide le temps du chargement).
const ExhibitionPage = lazy(() => import('../../components/exhibition/ExhibitionPage'));
const AdminLayout = lazy(() => import('../../components/admin/AdminLayout'));
const ThemesPage = lazy(() => import('../../components/admin/ThemesPage'));
const ThemeFormPage = lazy(() => import('../../components/admin/ThemeFormPage'));
const HomeMediaPage = lazy(() => import('../../components/admin/HomeMediaPage'));
const CollectionsAdminPage = lazy(() => import('../../components/admin/catalog/CollectionsAdminPage'));
const CollectionFormPage = lazy(() => import('../../components/admin/catalog/CollectionFormPage'));
const ArtworksAdminPage = lazy(() => import('../../components/admin/catalog/ArtworksAdminPage'));
const ArtworkFormPage = lazy(() => import('../../components/admin/catalog/ArtworkFormPage'));
const AiGenerationPage = lazy(() => import('../../components/admin/catalog/AiGenerationPage'));
const AiJobPage = lazy(() => import('../../components/admin/catalog/AiJobPage'));
const PricingAdminPage = lazy(() => import('../../components/admin/PricingAdminPage'));
const ShippingAdminPage = lazy(() => import('../../components/admin/ShippingAdminPage'));
const CustomersAdminPage = lazy(() => import('../../components/admin/customers/CustomersAdminPage'));
const SiteModePage = lazy(() => import('../../components/admin/SiteModePage'));
const ExhibitionsAdminPage = lazy(() => import('../../components/admin/exhibitions/ExhibitionsAdminPage'));
const ReseauxPage = lazy(() => import('../../components/admin/social/ReseauxPage'));
const PromotionsPage = lazy(() => import('../../components/admin/promotions/PromotionsPage'));
const PromoCodesPage = lazy(() => import('../../components/admin/promotions/PromoCodesPage'));
const AmbientSoundsPage = lazy(() => import('../../components/admin/ambience/AmbientSoundsPage'));
const ExhibitionFormPage = lazy(() => import('../../components/admin/exhibitions/ExhibitionFormPage'));
const CollectionExhibitionSettingsPage = lazy(() => import('../../components/admin/exhibitions/CollectionExhibitionSettingsPage'));
const CustomerDetailPage = lazy(() => import('../../components/admin/customers/CustomerDetailPage'));
const RolesAdminPage = lazy(() => import('../../components/admin/users/RolesAdminPage'));
const AnalyticsAdminPage = lazy(() => import('../../components/admin/analytics/AnalyticsAdminPage'));
const EmailsAdminPage = lazy(() => import('../../components/admin/emails/EmailsAdminPage'));
const EmailHistoryPage = lazy(() => import('../../components/admin/emails/EmailHistoryPage'));
const LoginPage = lazy(() => import('../../components/admin/LoginPage'));
const AuthCallbackPage = lazy(() => import('../../components/admin/AuthCallbackPage'));
const OrdersAdminPage = lazy(() => import('../../components/admin/orders/OrdersAdminPage'));
const OrderAdminDetailPage = lazy(() => import('../../components/admin/orders/OrderAdminDetailPage'));
const ReviewsAdminPage = lazy(() => import('../../components/admin/reviews/ReviewsAdminPage'));
const ReviewAdminDetailPage = lazy(() => import('../../components/admin/reviews/ReviewAdminDetailPage'));

const HomePage = () => {
  const dispatch = useDispatch();
  // Images modifiables depuis l'admin (hero, bannière) et couvertures des collections.
  useEffect(() => {
    dispatch(fetchHomeImages());
    dispatch(fetchCollections());
    dispatch(fetchArtworks());
  }, [dispatch]);

  // Mode aperçu : l'éditeur d'images de l'admin charge l'accueil dans un cadre (/?apercu=1)
  // et lui envoie les images / cadrages non enregistrés. Messages acceptés uniquement du même site.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('apercu') || window.parent === window) return undefined;
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.data?.type !== 'mimiarte:preview') return;
      dispatch(setPreview(e.data.overrides));
      const target = e.data.scrollTo && document.querySelector(e.data.scrollTo);
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY - (e.data.offset ?? 0);
        window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
      }
      // Taille réelle de l'emplacement : l'éditeur règle sa zone de cadrage sur ces proportions exactes.
      const box = e.data.measure && document.querySelector(e.data.measure);
      if (box) {
        const { width, height } = box.getBoundingClientRect();
        if (width && height) window.parent.postMessage({ type: 'mimiarte:preview-measure', width, height }, window.location.origin);
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'mimiarte:preview-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [dispatch]);

  return (
  <>
    <Hero />
    <CollectionsSection />
    <SelectionSection />
    <FeaturedCollection />
    <ArtAtHome />
    <VisitBanner />
    <CraftSection />
  </>
  );
};

// Liste de toutes les expositions (une par collection).
const ExhibitionsIndex = () => {
  const dispatch = useDispatch();
  useEffect(() => { dispatch(fetchCollections()); dispatch(fetchArtworks()); }, [dispatch]);
  return <ExhibitionsSection limit={0} asPage />;
};

// Mise en page du site public (header + footer).
// Mode du site : page « Bientôt de retour » pour le public en maintenance, bandeau en vacances / avant-première.
const PublicLayout = () => {
  const t = useT();
  return (
  <SiteModeGate>
    <a href="#main" className="skip-link">{t('Aller au contenu')}</a>
    <SiteModeBanner />
    <Navbar />
    <main id="main">
      <Outlet />
    </main>
    <Footer />
  </SiteModeGate>
  );
};

// Pages publiques, servies à la racine (français) et sous chaque préfixe de langue (/en, /de, /es, /it, /ar, /zh).
const publicRoutes = (key) => [
  // Exposition virtuelle : plein écran, sans le header ni le footer du site
  <Route key={`${key}-expo`} path="expositions/:slug" element={<SiteModeGate><ExhibitionPage /></SiteModeGate>} />,
  <Route key={`${key}-site`} element={<PublicLayout />}>
      <Route index element={<HomePage />} />
      <Route path="collections" element={<CollectionsIndexPage />} />
      <Route path="collections/:slug" element={<CollectionPage />} />
      <Route path="expositions" element={<ExhibitionsIndex />} />
      <Route path="artworks" element={<ComingSoon title={tk('Toutes les œuvres')} />} />
      <Route path="artworks/:slug" element={<ArtworkPage />} />
      <Route path="new" element={<NewArtworksPage />} />
      <Route path="best-sellers" element={<BestSellersPage />} />
      <Route path="coups-de-coeur" element={<CoupsDeCoeurPage />} />
      <Route path="search" element={<ComingSoon title={tk('Recherche')} />} />
      <Route path="wishlist" element={<FavoritesPage />} />
      <Route path="account" element={<AccountLayout />}>
        <Route index element={<ProfilePage />} />
        <Route path="adresses" element={<AddressesPage />} />
        <Route path="commandes" element={<OrdersPage />} />
        <Route path="commandes/:numero" element={<OrderDetailPage />} />
        <Route path="commandes/:numero/avis" element={<ReviewOrderPage mode="account" />} />
        <Route path="preferences" element={<PreferencesPage />} />
        <Route path="securite" element={<SecurityPage />} />
        <Route path="*" element={<LocalizedNavigate to="/account" replace />} />
      </Route>
      {/* Routes à jeton : rien n'est rendu tant que l'adresse réelle n'est pas la page (TokenRouteGate) */}
      <Route path="desinscription" element={<TokenRouteGate><UnsubscribePage /></TokenRouteGate>} />
      <Route path="about" element={<ComingSoon title={tk('À propos')} />} />
      <Route path="contact" element={<ContactPage />} />
      <Route path="cart" element={<CartPage />} />
      <Route path="livraison" element={<ShippingInfoPage />} />
      <Route path="commande" element={<CheckoutPage />} />
      <Route path="commande/merci" element={<CheckoutDonePage />} />
      <Route path="commande/annulee" element={<CheckoutCancelledPage />} />
      <Route path="commande/paiement-test" element={<TokenRouteGate><TestPaymentPage /></TokenRouteGate>} />
      <Route path="suivi/:jeton" element={<TokenRouteGate><TrackOrderPage /></TokenRouteGate>} />
      <Route path="avis" element={<ReviewsPage />} />
      <Route path="avis/:jeton" element={<TokenRouteGate><ReviewOrderPage mode="token" /></TokenRouteGate>} />
      <Route path="legal/:page" element={<LegalPage />} />
      <Route path="*" element={<ComingSoon title={tk('Page introuvable')} />} />
  </Route>,
];

export const BaseApp = () => (
  <>
  <Suspense fallback={<div className="route-loading" aria-busy="true" />}>
  <Routes>
    {/* Administration : connexion obligatoire avec le rôle Admin */}
    <Route path="/admin/login" element={<LoginPage />} />
    <Route path="/auth/callback" element={<AuthCallbackPage />} />
    {/* Aperçu d'une exposition (admin, plein écran, brouillon compris) : le serveur vérifie le droit « expositions » */}
    <Route path="/apercu-exposition/:id" element={<RequireAdmin><ExhibitionPage preview /></RequireAdmin>} />
    <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
      <Route index element={<Navigate to="collections" replace />} />
      <Route path="home" element={<HomeMediaPage />} />
      <Route path="themes" element={<ThemesPage />} />
      <Route path="themes/new" element={<ThemeFormPage />} />
      <Route path="themes/:id" element={<ThemeFormPage />} />
      <Route path="collections" element={<CollectionsAdminPage />} />
      <Route path="collections/new" element={<CollectionFormPage />} />
      <Route path="collections/:id" element={<CollectionFormPage />} />
      <Route path="artworks" element={<ArtworksAdminPage />} />
      <Route path="artworks/new" element={<ArtworkFormPage />} />
      <Route path="artworks/ai" element={<AiGenerationPage />} />
      <Route path="artworks/ai/:id" element={<AiJobPage />} />
      <Route path="artworks/:id" element={<ArtworkFormPage />} />
      <Route path="pricing" element={<PricingAdminPage />} />
      <Route path="livraison" element={<ShippingAdminPage />} />
      <Route path="customers" element={<CustomersAdminPage />} />
      <Route path="mode" element={<SiteModePage />} />
      <Route path="expositions" element={<ExhibitionsAdminPage />} />
      <Route path="reseaux" element={<ReseauxPage />} />
      <Route path="promotions" element={<PromotionsPage />} />
      <Route path="codes-promo" element={<PromoCodesPage />} />
      <Route path="expositions/collections/:id" element={<CollectionExhibitionSettingsPage />} />
      <Route path="expositions/:id" element={<ExhibitionFormPage />} />
      <Route path="sons" element={<AmbientSoundsPage />} />
      <Route path="customers/:id" element={<CustomerDetailPage />} />
      <Route path="avis" element={<ReviewsAdminPage />} />
      <Route path="avis/:id" element={<ReviewAdminDetailPage />} />
      <Route path="roles" element={<RolesAdminPage />} />
      <Route path="orders" element={<OrdersAdminPage />} />
      <Route path="orders/:id" element={<OrderAdminDetailPage />} />
      <Route path="frequentation" element={<AnalyticsAdminPage />} />
      <Route path="emails" element={<EmailsAdminPage />} />
      <Route path="emails/signatures" element={<EmailsAdminPage tab="signatures" />} />
      <Route path="emails/messagerie" element={<EmailsAdminPage tab="messagerie" />} />
      <Route path="emails/historique" element={<EmailHistoryPage />} />
      <Route path="*" element={<ComingSoon title="Bientôt disponible" />} />
    </Route>

    {/* Site public : français à la racine, autres langues sous leur préfixe */}
    <Route path="/">{publicRoutes('fr')}</Route>
    {PREFIXED.map((lang) => <Route key={lang} path={`/${lang}`}>{publicRoutes(lang)}</Route>)}
  </Routes>
  </Suspense>
  {/* Raccourcis du super-admin et des administrateurs (boîte mail, admin, planning), sur tout le site. */}
  <AdminDockGate />
  </>
);

export default BaseApp;
