import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useSearchParams } from 'react-router-dom';
import { Link, useNavigate } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import Logo from '../Logo';
import Icon from '../Icons';
import ArtImage from '../ArtImage';
import Room3D, { chooseRoom } from './Room3D';
import HybridRoom from './hybrid/HybridRoom';
import feuilleRetournee from './hybrid/feuilleRetournee';
import grottesLumiere from './hybrid/grottesLumiere';
import crepusculeAube from './hybrid/crepusculeAube';
import paysageTraverse from './hybrid/paysageTraverse';
import laSerre from './hybrid/laSerre';
import apresLeBal from './hybrid/apresLeBal';
import bassePression from './hybrid/bassePression';
import heureBlanche from './hybrid/heureBlanche';
import AlluvionsRoom from './hybrid/AlluvionsRoom';
import { supportsWebGL } from './webgl';
import SituationView, { DEFAULT_PHOTO_ROOM } from './SituationView';
import useArtworkOffer from '../../lib/hooks/useArtworkOffer';
import ZoomViewer from '../ZoomViewer';
import GalleryAmbience from '../../lib/audio/galleryAmbience';
import { fetchCollections } from '../../lib/actions/collectionActions';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import { exhibitionBySlug, toArtwork } from '../../lib/content/exhibitions';
import { toEngineConfig } from '../../lib/content/exhibitionConfig';
import { orderByTour } from './engine/nav/tour';
import { getCollectionExhibition, getExhibitionPreview } from '../../lib/api/exhibitionApi';
import { getCollectionAmbientSound } from '../../lib/api/ambienceApi';
import { mediaUrl } from '../../lib/images/media';
import { getErrorMessage } from '../../lib/api/errors';
import './ExhibitionResponsive.css';

const framedDecors = new Map([
  ['EXPO-DCA-01', crepusculeAube],
  ['EXPO-GDL-01', grottesLumiere],
  ['EXPO-JPN-01', feuilleRetournee],
  ['EXPO-HBL-01', heureBlanche],
  ['EXPO-PT-01', paysageTraverse],
  ['EXPO-SER-01', laSerre],
  ['EXPO-BAL-01', apresLeBal],
  ['EXPO-BPR-01', bassePression],
  ['EXPO-BPR-L6-01', bassePression],
  ['EXPO-ALV-01', undefined], // AlluvionsRoom's default decor
]);

const MOVE_MS = 1500;   // durée d'un déplacement de la caméra (identique au CSS)
const DWELL_MS = 7000;  // temps passé devant chaque œuvre pendant la visite guidée
const SOUND_KEY = 'mimiarte:son';

// Exposition virtuelle plein écran : salle 3D à parcourir œuvre par œuvre, et mise en situation chez soi.
// Où en était le visiteur, par exposition : en revenant d'une fiche œuvre (« Acheter »), il retrouve exactement
// le même écran (œuvre, salle 3D ou « Chez moi », pièce, photo). Gardé le temps de la visite (navigation dans le site).
const visits = new Map();

// Aperçu (admin) : ambiance de repli de la salle sans WebGL.
const PREVIEW_AMBIANCE = { wall: '#2b2621', floor: '#3a2a1e', light: '255, 214, 150' };

// preview = true : APERÇU admin (/apercu-exposition/:id) d'une exposition, brouillon compris, avec des œuvres de
// démonstration du catalogue (GET api/admin/exhibitions/{id}/preview) ; jamais l'ancienne salle.
const ExhibitionPage = ({ preview = false }) => {
  const t = useT();
  const params = useParams();
  const [search] = useSearchParams();
  const visite = search.get('visite');
  // Salle 3D réaliste par défaut sur ordinateur (?visite=realiste la force). Version en photos : téléphone et tablette,
  // navigateur sans WebGL, exposition sans salle réaliste, ou ?visite=photo.
  const [computer] = useState(() => supportsWebGL && !window.matchMedia?.('(pointer: coarse)')?.matches);
  const wantsHybrid = visite !== 'libre' && visite !== 'realiste';
  const realistic = visite === 'realiste' || (wantsHybrid && visite !== 'photo' && computer);
  const previewCollection = preview ? search.get('collection') : null;   // « Explorer » : œuvres de cette collection
  const slug = preview ? `apercu-${params.id}-${previewCollection ?? ''}` : params.slug;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { items, loaded } = useSelector((s) => s.collection);
  const artworks = useSelector((s) => s.artwork);
  const legacy = preview ? null : exhibitionBySlug(items, slug, artworks.items);
  // Exposition publiée de la collection : 200 → moteur unique (œuvres publiées du catalogue, ordre de visite) ;
  // 404 ou erreur réseau → null : l'ancienne salle, strictement inchangée.
  const [engine, setEngine] = useState('pending');
  const framedGallery = framedDecors.has(engine?.hybridDecor);
  const room3d = Boolean(engine?.config?.scene?.realistic);
  const hybrid = wantsHybrid && !room3d && (!preview || framedGallery || engine?.hybridDecor === 'pavilion');
  const [previewInfo, setPreviewInfo] = useState({ title: null, error: null });
  useEffect(() => {
    let alive = true;
    setEngine('pending');
    // Version en photos (ou moteur d'origine avec ?visite=libre).
    const photoVersion = (data, decor) => {
      if (wantsHybrid && framedDecors.has(decor)) {
        return import('./engine/model').then(({ buildEngineModel }) => {
          const model = buildEngineModel(data);
          const gallery = framedDecors.get(decor);
          return model && { ...model, hybridDecor: decor,
            gallery: gallery?.forArtworks ? gallery.forArtworks(model.artworks) : gallery,
            exhibitionTitle: gallery?.useExhibitionTitle && data.exhibition.title?.fr };
        });
      }
      const pavilion = data?.exhibition?.code === 'EXPO-DEFAUT-01';
      if (wantsHybrid && (!preview || pavilion) && Array.isArray(data?.artworks)) {
        const published = data.artworks.filter(a => a && a.isPublished !== false && a.imagePath);
        const ordered = orderByTour(published, toEngineConfig(data));
        return ordered.length ? { hybridDecor: 'pavilion', artworks: ordered.map((a, i) => ({ ...toArtwork(a, 'abstract', i), collectionName: a.collectionName })) } : null;
      }
      const bundledPavilion = !preview && slug === 'horizons' && Boolean(data?.exhibition?.isDefault);
      return import('./engine/model').then(({ buildEngineModel }) => buildEngineModel(data, { bundledPavilion }));
    };
    // Adaptateur et accrochage chargés seulement si une exposition est publiée (morceau à part, pas dans main).
    (preview ? getExhibitionPreview(params.id, previewCollection) : getCollectionExhibition(slug))
      .then(({ data }) => {
        if (preview && alive) {
          const title = data?.exhibition?.title;
          // Œuvres de la collection demandée (et non de démonstration) : le serveur en a trouvé assez.
          const own = Boolean(previewCollection) && (data?.artworks ?? []).length > 0
            && data.artworks.every((a) => String(a.collectionId) === String(previewCollection));
          setPreviewInfo({ title: title?.fr || data?.exhibition?.code || null, error: null, own });
        }
        const decor = data?.exhibition?.code;
        if (realistic) {
          return import('./engine/model').then(({ buildEngineModel }) => {
            const model = buildEngineModel(data, { bundledPavilion: decor === 'EXPO-DEFAUT-01' || Boolean(data?.exhibition?.isDefault), realistic });
            if (!model?.config?.scene?.realistic) return photoVersion(data, decor);
            return { ...model, exhibitionTitle: framedDecors.get(decor)?.useExhibitionTitle && data.exhibition.title?.fr };
          });
        }
        return photoVersion(data, decor);
      })
      .then((model) => {
        if (!alive) return;
        setEngine(model);
        if (preview && !model) {
          setPreviewInfo((p) => ({ ...p, error: 'Pas assez d’œuvres publiées dans le catalogue pour accrocher cette exposition.' }));
        }
      })
      .catch((e) => {
        if (!alive) return;
        setEngine(null);
        if (preview) setPreviewInfo({ title: null, error: getErrorMessage(e) });
      });
    return () => { alive = false; };
  }, [slug, preview, params.id, previewCollection, wantsHybrid, realistic]);
  const exhibition = useMemo(() => {
    if (preview) {
      return engine && engine !== 'pending'
        ? {
          slug,
          name: previewInfo.title ?? 'Exposition',
          placeholder: 'abstract',
          ambiance: PREVIEW_AMBIANCE,
          tagline: 'Aperçu de l’exposition',
          intro: previewInfo.own
            ? 'Œuvres publiées de la collection, telles qu’elles seront accrochées. Cet aperçu n’est pas visible du public.'
            : 'Œuvres de démonstration prises dans le catalogue : sur le site, chaque collection y accroche ses propres œuvres.',
          artworks: engine.artworks,
        }
        : null;
    }
    return legacy && engine && engine !== 'pending'
      ? { ...legacy, name: engine.exhibitionTitle || legacy.name, artworks: engine.artworks } : legacy;
  }, [preview, slug, previewInfo.title, previewInfo.own, legacy, engine]);

  const visitKey = wantsHybrid ? 'hybrid:' + slug : slug;
  const saved = visits.get(visitKey);
  const [view, setView] = useState(saved?.view === 'corridor' || saved?.view === 'libre' ? 'overview' : saved?.view ?? 'intro');        // 'intro' | 'overview' | index de l'œuvre
  const [mode, setMode] = useState(saved?.mode ?? 'room');         // 'room' | 'situation'
  const [selected, setSelected] = useState(saved?.selected ?? 0);  // œuvre affichée en mise en situation
  const [tour, setTour] = useState(false);          // visite guidée en cours
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const [photoRoom, setPhotoRoom] = useState(saved?.photoRoom ?? DEFAULT_PHOTO_ROOM);
  const [info, setInfo] = useState(false);       // téléphone : description de l'œuvre dépliée (bouton ⓘ)
  const [allOpen, setAllOpen] = useState(false); // téléphone : grille « Toutes les œuvres »
  const [zoomed, setZoomed] = useState(null);   // œuvre ouverte dans la loupe   // « Ma pièce » : photo + placement de l'œuvre
  // Vue sur laquelle la caméra est posée (signal onArrive de la salle) : le panneau de l'œuvre et la visite guidée
  // l'attendent. Nouvelle destination = plus d'arrivée tant que la caméra n'y est pas posée (ajusté pendant le rendu,
  // donc avant le signal de l'ancienne salle, qui arrive dans son effet).
  const [arrived, setArrived] = useState(null);
  const [arrivalFor, setArrivalFor] = useState(view);
  if (arrivalFor !== view) { setArrivalFor(view); setArrived(null); }
  // Moteur unique : la marche a sa propre durée (arrivée réelle). Ancienne salle : arrivée signalée tout de suite,
  // ses délais d'avant (déplacement CSS de MOVE_MS compris) sont gardés.
  const walking = hybrid || chooseRoom(supportsWebGL, engine) === 'engine';
  const enterPending = useRef(false);   // « Entrer » : œuvre 0 après l'arrivée sur la vue d'ensemble
  const timer = useRef(0);
  const touch = useRef(null);
  const ambience = useRef(null);
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const thumbsRef = useRef(null);

  useEffect(() => { if (!loaded) dispatch(fetchCollections()); }, [loaded, dispatch]);
  useEffect(() => { dispatch(fetchArtworks()); }, [dispatch]);
  useEffect(() => () => {
    clearTimeout(timer.current);
    ambience.current?.close();
  }, []);
  // Mémorise l'écran à chaque changement. La photo du visiteur (URL locale) reste valable le temps de la visite :
  // elle n'est libérée que lorsqu'il la remplace ou la retire.
  const snapshot = useRef(null);
  snapshot.current = { view, mode, selected, photoRoom };
  useEffect(() => () => { if (slug) visits.set(visitKey, snapshot.current); }, [slug, visitKey]);

  // ---- Ambiance sonore
  // Son d'ambiance de la collection (Admin › Son d'ambiance) ; null : ambiance par défaut des expositions.
  const soundUrl = useRef(null);
  useEffect(() => {
    if (preview || !slug) return undefined;
    let alive = true;
    const apply = (url) => {
      if (!alive) return;
      soundUrl.current = url;
      ambience.current?.setCustomSound?.(url);
    };
    getCollectionAmbientSound(slug)
      .then(({ data }) => apply(data?.sound?.url ? mediaUrl(data.sound.url) : null))
      .catch(() => apply(null));   // indisponible : ambiance par défaut
    return () => { alive = false; };
  }, [slug, preview]);
  const sound = () => {
    if (!ambience.current) {
      ambience.current = new GalleryAmbience();
      ambience.current.setCustomSound?.(soundUrl.current);
    }
    return ambience.current;
  };
  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    if (next) sound().start(); else ambience.current?.stop();
  };
  // Plus de bruit de pas du visiteur au changement de vue (retiré à la demande de l'utilisateur, 20/12/2026) :
  // l'ambiance garde son fond sonore et les pas lointains d'autres visiteurs.
  // Silence quand l'onglet est masqué.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) ambience.current?.stop();
      else if (soundOn && view !== 'intro') ambience.current?.start();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [soundOn, view]);
  useEffect(() => {
    document.title = exhibition ? t('Exposition {name} · Mimiarte', { name: exhibition.name }) : t('Exposition · Mimiarte');
  }, [exhibition, t]);

  const count = exhibition?.artworks.length ?? 0;
  const current = typeof view === 'number' ? view : null;

  const goTo = useCallback((i) => {
    clearTimeout(timer.current);
    setView(i);
    if (typeof i === 'number') setSelected(i);
  }, []);

  // Entrée : la caméra franchit l'ouverture, puis rejoint la première œuvre (ou lance la visite guidée).
  // Moteur unique : l'œuvre 0 est demandée 1 200 ms après l'ARRIVÉE sur la vue d'ensemble (jamais en pleine marche) ;
  // toute action du visiteur entre-temps annule. Ancienne salle : minuteur d'avant (MOVE_MS + 300).
  const enter = (guided = false) => {
    if (soundOn) sound().start();
    goTo('overview');
    if (guided) { setTour(true); setPaused(false); return; }
    if (hybrid) return;
    if (walking) { enterPending.current = true; return; }
    timer.current = setTimeout(() => goTo(0), MOVE_MS + 300);
  };
  useEffect(() => {
    if (!enterPending.current) return undefined;
    if (view !== 'overview' || mode !== 'room' || tour) { enterPending.current = false; return undefined; }
    if (arrived !== 'overview') return undefined;
    const id = setTimeout(() => { enterPending.current = false; goTo(0); }, 1200);
    return () => clearTimeout(id);
  }, [view, mode, tour, arrived, goTo]);

  // ---- Visite guidée : la caméra passe seule d'une œuvre à l'autre, minuteur lancé à l'ARRIVÉE sur la vue
  // (vue d'ensemble → œuvre 0 : 1 200 ms ; œuvre k → k+1, dernière → vue d'ensemble : DWELL_MS, plus MOVE_MS pour
  // l'ancienne salle, qui signale son arrivée dès le début du déplacement).
  const dwell = DWELL_MS + (walking ? 0 : MOVE_MS);
  useEffect(() => {
    if (!tour || paused || mode !== 'room' || view === 'intro') return undefined;
    if (arrived !== view) return undefined;
    let id;
    if (typeof view !== 'number') id = setTimeout(() => setView(0), 1200);
    else if (view >= count - 1) id = setTimeout(() => { setTour(false); setView('overview'); }, dwell);
    else id = setTimeout(() => setView(view + 1), dwell);
    return () => clearTimeout(id);
  }, [tour, paused, mode, view, count, arrived, dwell]);
  // L'œuvre regardée dans la salle devient celle de « Chez moi » — sauf au retour sur la page (écran mémorisé).
  const viewSeen = useRef(view);
  useEffect(() => {
    if (view === viewSeen.current) return;   // pas de vrai changement (premier affichage, retour sur la page)
    viewSeen.current = view;
    if (typeof view === 'number') setSelected(view);
  }, [view]);

  const toggleTour = () => {
    if (!tour) { if (view === 'libre') setView('overview'); setMode('room'); setTour(true); setPaused(false); return; }
    setPaused((p) => !p);
  };
  // Marche au clavier dans la salle 3D : plus de vue imposée (ni panneau, ni visite guidée) tant que le visiteur se promène.
  const walkFreely = useCallback(() => {
    clearTimeout(timer.current);
    enterPending.current = false;
    setTour(false);
    setPaused(false);
    setView('libre');
  }, []);
  useEffect(() => { if (view === 'libre' && mode !== 'room') setView('overview'); }, [view, mode]);
  const canWalk = walking && !hybrid && engine?.config?.sceneKind === 'Glb'
    && typeof window !== 'undefined' && !window.matchMedia?.('(pointer: coarse)').matches;
  // Toute navigation manuelle arrête la visite guidée.
  const manual = (fn) => (...args) => { setTour(false); setPaused(false); fn(...args); };

  const stepRaw = useCallback((d) => {
    if (!count) return;
    if (mode === 'situation') { setSelected((s) => (s + d + count) % count); return; }
    const from = current ?? (d > 0 ? -1 : count);
    goTo((from + d + count) % count);
  }, [count, current, goTo, mode]);
  const step = manual(stepRaw);
  const goManualBase = manual(goTo);
  // Un clic sur l'œuvre déjà regardée ouvre la loupe ; sur une autre, la caméra s'en approche.
  const goManual = (i) => {
    if (typeof i === 'number' && i === current && exhibition?.artworks[i]?.image) { setTour(false); setZoomed(exhibition.artworks[i]); return; }
    goManualBase(i);
  };

  // Retour à la page précédente du site (ou à l'accueil si on arrive directement sur l'exposition).
  const leave = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'));

  // Clavier : flèches pour passer d'une œuvre à l'autre, Échap pour reculer.
  useEffect(() => {
    const onKey = (e) => {
      if (view === 'intro' || zoomed) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'Escape') {
        if (mode === 'situation') setMode('room');
        else if (tour) setTour(false);
        else if (current != null) goTo('overview');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });  // eslint-disable-line react-hooks/exhaustive-deps

  // « Chez moi » : les réglages commencent sous la carte de l'œuvre, quelle que soit sa hauteur
  // (titre sur deux lignes, écran bas…) : la position réelle du bas de la carte est passée au CSS.
  useEffect(() => {
    const panel = panelRef.current;
    const root = rootRef.current;
    if (mode !== 'situation' || !panel || !root || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => root.style.setProperty('--panel-bottom', `${Math.round(panel.getBoundingClientRect().bottom)}px`);
    const ro = new ResizeObserver(measure);
    ro.observe(panel);
    window.addEventListener('resize', measure);
    measure();
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, [mode, exhibition]);

  // Bande de vignettes plus large que l'écran (téléphone) : la vignette de l'œuvre en cours est ramenée au centre.
  // Défilement horizontal de la bande seule (jamais de la page) ; instantané si l'on préfère moins d'animations.
  useEffect(() => {
    const strip = thumbsRef.current;
    const active = strip?.querySelector('.expo__thumb.is-active');
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    const box = (active.closest('li') ?? active).getBoundingClientRect();
    const frame = strip.getBoundingClientRect();
    const left = strip.scrollLeft + (box.left - frame.left) - (strip.clientWidth - box.width) / 2;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    strip.scrollTo?.({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [view, selected, mode]);

  // Offre de l'œuvre présentée : « Acheter » n'apparaît que si elle se vend vraiment.
  const shownIndex = mode === 'situation' ? selected : (typeof view === 'number' ? view : null);
  const artOffer = useArtworkOffer(shownIndex != null ? exhibition?.artworks?.[shownIndex]?.slug : null);

  if (!exhibition && preview) {
    return (
      <div className="expo expo--empty">
        <div className="expo__empty">
          {engine === 'pending' ? <p className="eyebrow">Ouverture de l’aperçu…</p> : (
            <>
              <p className="eyebrow">Aperçu impossible</p>
              <h1>{previewInfo.error ?? 'Cette exposition ne peut pas être affichée.'}</h1>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!exhibition) {
    return (
      <div className="expo expo--empty">
        <div className="expo__empty">
          {loaded ? (
            <>
              <p className="eyebrow">{t('Exposition introuvable')}</p>
              <h1>{t('Cette exposition n’existe pas ou plus.')}</h1>
              <Link to="/expositions" className="btn btn--gold">{t('Voir les expositions')} <Icon name="arrowRight" size={18} className="btn__arrow" /></Link>
            </>
          ) : <p className="eyebrow">{t('Ouverture de l’exposition…')}</p>}
        </div>
      </div>
    );
  }

  const shown = mode === 'situation' ? selected : current;
  // Panneau de l'œuvre : en salle, seulement une fois la caméra posée devant elle (signal onArrive).
  const panelShown = mode === 'situation' ? selected : (typeof view === 'number' && arrived === view ? view : null);
  const art = panelShown != null ? exhibition.artworks[panelShown] : null;

  return (
    <div ref={rootRef} className={`expo expo--${mode} ${view === 'intro' ? 'is-intro' : ''} ${tour ? 'is-touring' : ''}`}
      onTouchStart={(e) => {
        // Dans la scène « Chez moi » (zoom, déplacement, œuvre déplaçable), la vue à 360° (le doigt tourne la caméra) et
        // la grille « Toutes les œuvres », le doigt sert à la scène. Partout ailleurs, y compris sur le tableau de la salle
        // photographiée, glisser change d'œuvre (demande de l'utilisateur, 21/12/2026).
        touch.current = e.target.closest?.('.situ__scene, .myroom, .zoomv, .hybrid__panorama, .expo__sheet')
          ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        if (touch.current == null || view === 'intro') return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        // Geste nettement horizontal seulement (un défilement vertical ne change pas d'œuvre).
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <header className="expo__bar">
        <Logo withTagline={false} className="expo__logo" />
        <p className="expo__where"><span>{!preview ? t('Exposition virtuelle') : previewInfo.own ? 'Aperçu · non visible du public' : 'Aperçu · œuvres de démonstration'}</span>{exhibition.name}</p>
        <div className="expo__tools">
          {view !== 'intro' && (
            <div className="expo__modes" role="group" aria-label={t('Mode de visite')}>
              <button type="button" className={mode === 'room' ? 'is-active' : ''} aria-pressed={mode === 'room'} aria-label={hybrid ? t('La galerie') : t('Salle 3D')} onClick={() => setMode('room')}>
                <Icon name="cube" size={16} /> <span>{hybrid ? t('La galerie') : t('Salle 3D')}</span>
              </button>
              <button type="button" className={mode === 'situation' ? 'is-active' : ''} aria-pressed={mode === 'situation'} aria-label={t('Chez moi')}
                onClick={() => { setTour(false); setMode('situation'); if (current != null) setSelected(current); }}>
                <Icon name="sofa" size={16} /> <span>{t('Chez moi')}</span>
              </button>
            </div>
          )}
          <button type="button" className="expo__sound" onClick={toggleSound} aria-pressed={soundOn}
            aria-label={soundOn ? t('Couper l’ambiance sonore') : t('Activer l’ambiance sonore')} title={soundOn ? t('Couper le son') : t('Activer le son')}>
            <Icon name={soundOn ? 'sound' : 'mute'} size={18} />
          </button>
          <button type="button" className="expo__quit" onClick={leave} aria-label={t('Quitter l’exposition')}>
            <span>{t('Quitter')}</span> <Icon name="close" size={18} />
          </button>
        </div>
      </header>

      <div className="expo__stage">
        {mode === 'situation'
          ? <SituationView artwork={exhibition.artworks[selected]} room={photoRoom} onRoomChange={setPhotoRoom} />
          : framedGallery && hybrid
            ? <AlluvionsRoom gallery={engine.gallery} exhibition={exhibition} engine={engine} view={view} onSelect={goManual}
              onArrive={setArrived} />
          : hybrid && engine === 'pending'
            ? <div className="room room--loading">{t('Ouverture de la salle…')}</div>
          : hybrid
            ? <HybridRoom exhibition={exhibition} view={view} onSelect={goManual} onArrive={setArrived} />
            : <Room3D exhibition={exhibition} view={view} onSelect={goManual} engine={engine} onArrive={setArrived} tour={tour}
              keyboard={view !== 'intro' && !zoomed && !allOpen} onWalk={walkFreely} />}
      </div>

      {/* Écran d'accueil de l'exposition */}
      {view === 'intro' && (
        <div className="expo__intro">
          <p className="eyebrow eyebrow--line">{t('Exposition virtuelle')}</p>
          <h1 className="expo__intro-title">{exhibition.name}</h1>
          <p className="expo__intro-tagline">{exhibition.tagline ? t(exhibition.tagline) : null}</p>
          <p className="expo__intro-text">{exhibition.intro ? t(exhibition.intro) : null}</p>
          <div className="expo__intro-actions">
            <button type="button" className="btn btn--gold" onClick={() => enter(false)} autoFocus>
              {t('Entrer dans l’exposition')} <Icon name="arrowRight" size={18} className="btn__arrow" />
            </button>
            <button type="button" className="btn btn--outline" onClick={() => enter(true)}>
              <Icon name="play" size={16} /> {t('Visite guidée')}
            </button>
          </div>
          <p className="expo__intro-hint">
            {t('{count} œuvres · flèches du clavier ou glisser du doigt', { count })} · {soundOn ? t('ambiance sonore activée') : t('son coupé')}
          </p>
        </div>
      )}

      {/* Cartel de l'œuvre regardée */}
      {view !== 'intro' && (
        <aside ref={panelRef} className={`expo__panel ${art ? 'is-open' : ''} ${info ? 'is-info' : ''}`} aria-live="polite">
          {art ? (
            <div key={art.slug} className="expo__panel-inner">
              {/* Téléphone (maquette du 21/12/2026) : titre, numéro, ⓘ et loupe sur une ligne ; masqué ailleurs en CSS */}
              {mode === 'room' && (
                <div className="expo__mhead">
                  <p className="expo__mtitle">{art.title}</p>
                  <span className="expo__mcount">{panelShown + 1} / {count}</span>
                  <button type="button" className="expo__mbtn" aria-expanded={info} onClick={() => setInfo((v) => !v)}
                    aria-label={t('Informations sur l’œuvre')}><Icon name="info" size={20} /></button>
                  {art.image && (
                    <button type="button" className="expo__mbtn" onClick={() => { setTour(false); setZoomed(art); }}
                      aria-label={t('Zoomer')}><Icon name="search" size={19} /></button>
                  )}
                </div>
              )}
              <p className="eyebrow">{t('Œuvre {n} / {count}', { n: panelShown + 1, count })}</p>
              <h2 className="expo__art-title">{art.title}</h2>
              <p className="expo__art-meta">{exhibition.name} · {t(art.technique)}</p>
              {mode === 'room' && <p className="expo__art-note">{art.note}</p>}
              {tour && mode === 'room' && (
                <span key={`${panelShown}-${paused}`} className={`expo__tour-bar ${paused ? 'is-paused' : ''}`}
                  style={{ '--dwell': `${DWELL_MS}ms`, '--move': `${walking ? 0 : MOVE_MS}ms` }} aria-hidden="true" />
              )}
              <div className="expo__panel-actions">
                {mode === 'room' ? (
                  <button type="button" className="btn btn--outline expo__chez" onClick={() => { setTour(false); setSelected(panelShown); setMode('situation'); }}
                    aria-label={t('Voir chez moi')} title={t('Voir chez moi')}>
                    <Icon name="sofa" size={18} /> <span className="expo__btn-label">{t('Voir chez moi')}</span>
                    <span className="expo__btn-short">{t('Chez moi')}</span>
                  </button>
                ) : null}
                {mode === 'room' && art.image ? (
                  <button type="button" className="btn btn--outline expo__zoom" onClick={() => { setTour(false); setZoomed(art); }}
                    aria-label={t('Zoomer')} title={t('Zoomer')}>
                    <Icon name="search" size={18} /> <span className="expo__btn-label">{t('Zoomer')}</span>
                  </button>
                ) : null}
                {/* Bouton d'achat seulement si l'œuvre se vend vraiment (offre du fournisseur) */}
                {artOffer.loading || artOffer.offer?.supports?.length ? (
                  <Link to={`/artworks/${art.slug}`} className="btn btn--gold expo__buy">
                    {t('Acheter l’œuvre')} <Icon name="arrowRight" size={18} className="btn__arrow" />
                  </Link>
                ) : (hybrid || room3d) && art.real ? (
                  <Link to={`/artworks/${art.slug}`} className="btn btn--outline">{t('Voir l’œuvre')}</Link>
                ) : (
                  <p className="expo__soon">{t('Bientôt disponible à la vente')}</p>
                )}
              </div>
              {mode === 'room' && (
                <div className="expo__mrow">
                  <button type="button" onClick={() => { setTour(false); setAllOpen(true); }}>
                    <Icon name="grid" size={18} /> {t('Toutes les œuvres')}
                  </button>
                  <button type="button" onClick={toggleTour}>
                    <Icon name={tour && !paused ? 'pause' : 'play'} size={16} />
                    {!tour ? t('Visite guidée') : paused ? t('Reprendre') : t('Pause')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="expo__hint">{canWalk ? t('Flèches ou ZQSD pour marcher, souris pour regarder autour de vous.') : t('Choisissez une œuvre ou avancez avec les flèches.')}</p>
          )}
        </aside>
      )}

      {view !== 'intro' && (
        <nav className="expo__nav" aria-label={t('Œuvres de l’exposition')}>
          <button type="button" className="expo__arrow" onClick={() => step(-1)} aria-label={t('Œuvre précédente')}>
            <Icon name="chevronLeft" size={18} />
          </button>
          <ol className="expo__thumbs" ref={thumbsRef}>
            {exhibition.artworks.map((a, i) => (
              <li key={a.slug}>
                <button type="button" className={`expo__thumb ${i === shown ? 'is-active' : ''}`}
                  onClick={() => (mode === 'room' ? goManual(i) : setSelected(i))}
                  aria-label={t('{title} ({n} sur {count})', { title: a.title, n: i + 1, count })} aria-current={i === shown ? 'true' : undefined}>
                  <ArtImage image={a.image} placeholder={a.placeholder} framing={a.framing} className={`expo__thumb-img art-var-${a.variant}`} />
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className="expo__arrow" onClick={() => step(1)} aria-label={t('Œuvre suivante')}>
            <Icon name="chevronRight" size={18} />
          </button>
          {mode === 'room' && (
            <div className="expo__side">
              <button type="button" className={`expo__overview ${tour ? 'is-active' : ''}`} onClick={toggleTour}
                aria-label={!tour ? t('Lancer la visite guidée') : paused ? t('Reprendre la visite guidée') : t('Mettre la visite guidée en pause')}>
                <Icon name={tour && !paused ? 'pause' : 'play'} size={16} />
                <span>{!tour ? t('Visite guidée') : paused ? t('Reprendre') : t('Pause')}</span>
              </button>
              <button type="button" className="expo__overview" onClick={() => goManual('overview')} disabled={view === 'overview'}
                aria-label={t('Vue d’ensemble')}>
                <Icon name="overview" size={18} /> <span>{t('Vue d’ensemble')}</span>
              </button>
            </div>
          )}
        </nav>
      )}
      {allOpen && (
        <div className="expo__sheet" role="dialog" aria-modal="true" aria-label={t('Toutes les œuvres')} onClick={() => setAllOpen(false)}>
          <div className="expo__sheet-box" onClick={(e) => e.stopPropagation()}>
            <div className="expo__sheet-head">
              <p className="expo__mtitle">{t('Toutes les œuvres')}</p>
              <button type="button" className="expo__mbtn" onClick={() => setAllOpen(false)} aria-label={t('Fermer')}><Icon name="close" size={18} /></button>
            </div>
            <ol className="expo__sheet-grid">
              {exhibition.artworks.map((a, i) => (
                <li key={a.slug}>
                  <button type="button" className={i === shown ? 'is-active' : ''} aria-current={i === shown ? 'true' : undefined}
                    onClick={() => { setAllOpen(false); goManual(i); }}>
                    <ArtImage image={a.image} placeholder={a.placeholder} framing={a.framing} className={`expo__sheet-img art-var-${a.variant}`} />
                    <span>{a.title}</span>
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" className="expo__sheet-all" onClick={() => { setAllOpen(false); goManual('overview'); }} disabled={view === 'overview'}>
              <Icon name="overview" size={18} /> {t('Vue d’ensemble')}
            </button>
          </div>
        </div>
      )}
      {zoomed && <ZoomViewer src={zoomed.image} alt={zoomed.alt || zoomed.title} title={zoomed.title} onClose={() => setZoomed(null)} />}
    </div>
  );
};

export default ExhibitionPage;
