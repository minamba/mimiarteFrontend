import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { isExcludedPath, isStaffDevice, markStaffDevice, setTrackingExcluded, trackEvent, trackPageview } from '../../lib/analytics/tracker';
import { gaPageView, isGaLoaded } from '../../lib/analytics/ga';
import { pixelPageView } from '../../lib/analytics/pixel';

const STAFF_ROLES = ['Admin', 'SuperAdmin'];
// Si la session ne répond pas, on n'attend pas plus longtemps pour compter la visite.
const AUTH_WAIT_MS = 3000;

// Envoie une page vue à chaque changement de page (mesure maison, et Google Analytics s'il a été accepté).
// Attend que la session soit relue : un membre de l'équipe connecté n'est jamais compté.
// Ajout au panier : détecté ici quand le panier grossit (aucun code à ajouter ailleurs).
const AnalyticsTracker = () => {
  const { pathname } = useLocation();
  const initialized = useSelector((s) => s.auth?.initialized);
  const roles = useSelector((s) => s.auth?.user?.roles);
  const items = useSelector((s) => s.cart?.items);
  const staff = Boolean(roles?.some((r) => STAFF_ROLES.includes(r)));

  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), AUTH_WAIT_MS);
    return () => clearTimeout(t);
  }, []);
  const ready = Boolean(initialized) || waited;

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('compter-mes-visites')) markStaffDevice(false);
    if (staff) markStaffDevice(true);   // cet appareil reste exclu, même déconnecté
    setTrackingExcluded(staff);
  }, [staff]);

  const lastPath = useRef(null);
  useEffect(() => {
    if (!ready || lastPath.current === pathname) return;
    lastPath.current = pathname;
    trackPageview(pathname);   // équipe : envoyée marquée « staff », gardée à part par l'Api, jamais comptée
    if (staff || isStaffDevice()) return;   // ni Google Analytics ni pixel pour l'équipe
    if (isGaLoaded() && !isExcludedPath(pathname)) gaPageView(pathname);
    pixelPageView(pathname);   // pixel Meta : seulement s'il a été accepté (sinon ne fait rien)
  }, [ready, staff, pathname]);

  // Ajout au panier : une ligne nouvelle ou une quantité en hausse.
  const previous = useRef(null);
  useEffect(() => {
    const now = Object.fromEntries((items ?? []).map((i) => [i.key, i]));
    if (previous.current) {
      Object.values(now).forEach((i) => {
        const added = i.quantity - (previous.current[i.key]?.quantity ?? 0);
        if (added > 0) trackEvent('add_to_cart', { slug: i.slug, value: i.unitPrice ? i.unitPrice * added : undefined });
      });
    }
    previous.current = Object.fromEntries(Object.values(now).map((i) => [i.key, { quantity: i.quantity }]));
  }, [items]);

  return null;
};

export default AnalyticsTracker;
