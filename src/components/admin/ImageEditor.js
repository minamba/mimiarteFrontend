import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import DevicePreview from './DevicePreview';
import { authority } from '../../lib/auth/oidc';
import useWideImage from '../../lib/hooks/useWideImage';
import { prepareImage, formatBytes } from '../../lib/images/prepareImage';
import { frameVars, normalizeFraming, DEFAULT_FRAMINGS } from '../../lib/images/framing';
import { saveMedia, saveMediaSettings, clearMediaStatus, slotId } from '../../lib/actions/mediaActions';

// Proportions estimées de l'emplacement (remplacées par la mesure réelle dès que l'aperçu est chargé).
const VARIANTS = {
  hero: { scrollTo: '.hero', offset: 0, measure: '.hero', aspect: { desktop: 1440 / 830, mobile: 390 / 776 } },
  card: { scrollTo: '.collections', offset: 70, measure: '.collection-card', aspect: { desktop: 4 / 3, mobile: 4 / 3 } },
  featured: { scrollTo: '.featured', offset: 70, measure: '.featured__safe', aspect: { desktop: 16 / 9, mobile: 390 / 300 } },
  // Page de connexion : servie par le serveur d'identité (autre origine), aperçu de la vraie page.
  login: {
    scrollTo: null, offset: 0, measure: '.auth__bg', aspect: { desktop: 16 / 9, mobile: 390 / 304 },
    page: `${authority}/Account/Login?apercu=1`, origin: new URL(authority).origin, label: 'la page de connexion',
  },
};

// Adresse absolue d'une image (les blob: et data: sont laissées telles quelles).
export const absoluteUrl = (url) => {
  if (!url || /^(blob|data):/.test(url)) return url;
  try { return new URL(url, window.location.href).href; } catch { return url; }
};
const absoluteSrcSet = (srcSet) => srcSet?.split(',').map((part) => {
  const [url, ...rest] = part.trim().split(/\s+/);
  return [absoluteUrl(url), ...rest].join(' ');
}).join(', ');

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// L'aperçu « ordinateur » reprend la taille de l'écran de l'admin (le même navigateur), pour un rendu identique.
const desktopSize = () => ({
  width: Math.max(1280, Math.round(window.innerWidth)),
  height: Math.max(760, Math.round(window.innerHeight)),
});

const ImageEditor = ({ slot, variant, title, current, initialFile, maxWidth, minWidth, measureSelector, onClose }) => {
  const dispatch = useDispatch();
  const id = slotId(slot);
  const status = useSelector((s) => s.media.status[id]) ?? {};
  const defaults = DEFAULT_FRAMINGS[variant];
  const config = VARIANTS[variant];

  const [pending, setPending] = useState(null);          // nouvelle image préparée (non enregistrée)
  const [preparing, setPreparing] = useState(false);
  const [prepError, setPrepError] = useState(null);
  const [framing, setFraming] = useState(() => normalizeFraming(current.framing, defaults));
  const [device, setDevice] = useState('desktop');
  const [alt, setAlt] = useState(current.alt ?? '');
  const [desktop] = useState(desktopSize);
  // Proportions réelles de l'emplacement, mesurées dans les aperçus (valeurs estimées en attendant).
  const [aspects, setAspects] = useState(config.aspect);
  const onMeasureDesktop = useCallback((ratio) => setAspects((a) => (Math.abs(a.desktop - ratio) > 0.001 ? { ...a, desktop: ratio } : a)), []);
  const onMeasureMobile = useCallback((ratio) => setAspects((a) => (Math.abs(a.mobile - ratio) > 0.001 ? { ...a, mobile: ratio } : a)), []);
  const fileRef = useRef(null);
  const cropRef = useRef(null);
  const drag = useRef(null);

  const choose = useCallback(async (file) => {
    if (!file) return;
    setPrepError(null);
    setPreparing(true);
    try {
      const prepared = await prepareImage(file, { maxWidth, minWidth });
      setPending((old) => { if (old) URL.revokeObjectURL(old.previewUrl); return prepared; });
      setFraming(normalizeFraming(null, defaults));   // nouvelle image : cadrage par défaut
    } catch (e) {
      setPrepError(e.message);
    } finally {
      setPreparing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }, [maxWidth, minWidth, defaults]);

  // Fichier choisi depuis la carte de l'emplacement.
  useEffect(() => { if (initialFile) choose(initialFile); }, [initialFile, choose]);
  useEffect(() => () => pending && URL.revokeObjectURL(pending.previewUrl), [pending]);

  // Fermeture après enregistrement réussi.
  useEffect(() => {
    if (status.success) onClose(true);
  }, [status.success, onClose]);
  useEffect(() => { dispatch(clearMediaStatus(id)); }, [dispatch, id]);

  // Échap pour fermer, et pas de défilement de la page derrière l'éditeur.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !status.saving && onClose(false);
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [onClose, status.saving]);

  const src = pending?.previewUrl ?? current.src;
  // Bannière : même règle que sur le site (une image plus large que le cadre est affichée en entier).
  const wideImage = useWideImage(cropRef, src);
  const wide = variant === 'featured' && wideImage;
  const srcSet = pending ? undefined : current.srcSet;
  const frame = framing[device];
  const setFrame = (patch) => setFraming((f) => ({ ...f, [device]: { ...f[device], ...patch } }));

  // --- Déplacement à la souris / au doigt ---
  const onPointerDown = (e) => {
    if (!src) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: frame };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const rect = cropRef.current.getBoundingClientRect();
    const { start } = drag.current;
    // Glisser l'image vers la droite montre davantage sa partie gauche.
    const dx = ((e.clientX - drag.current.x) / rect.width) * 100 / start.zoom;
    const dy = ((e.clientY - drag.current.y) / rect.height) * 100 / start.zoom;
    setFrame({ x: round(clamp(start.x - dx, 0, 100)), y: round(clamp(start.y - dy, 0, 100)) });
  };
  const onPointerUp = () => { drag.current = null; };

  // --- Zoom à la molette (écouteur non passif pour bloquer le défilement) ---
  useEffect(() => {
    const el = cropRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      setFraming((f) => {
        const z = clamp(f[device].zoom - e.deltaY * 0.0015, 1, 4);
        return { ...f, [device]: { ...f[device], zoom: round(z, 3) } };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [device]);

  // Clavier : flèches pour déplacer, + / - pour zoomer.
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 5 : 1;
    const moves = { ArrowLeft: { x: frame.x - step }, ArrowRight: { x: frame.x + step }, ArrowUp: { y: frame.y - step }, ArrowDown: { y: frame.y + step } };
    if (moves[e.key]) {
      e.preventDefault();
      const m = moves[e.key];
      setFrame({ x: clamp(m.x ?? frame.x, 0, 100), y: clamp(m.y ?? frame.y, 0, 100) });
    } else if (e.key === '+' || e.key === '=') setFrame({ zoom: clamp(round(frame.zoom + 0.1, 3), 1, 4) });
    else if (e.key === '-') setFrame({ zoom: clamp(round(frame.zoom - 0.1, 3), 1, 4) });
  };

  // Aperçu envoyé aux deux écrans.
  // Adresses complètes : l'aperçu de la connexion est servi par le serveur d'identité (autre origine) ;
  // une adresse relative (« /static/media/… », image par défaut du site) y serait cherchée au mauvais endroit.
  const overrides = useMemo(() => ({ [id]: { src: absoluteUrl(src), srcSet: absoluteSrcSet(srcSet), alt, framing } }), [id, src, srcSet, alt, framing]);

  const changed = Boolean(pending)
    || JSON.stringify(framing) !== JSON.stringify(normalizeFraming(current.framing, defaults))
    || alt !== (current.alt ?? '');

  const save = () => {
    if (pending) dispatch(saveMedia(slot, pending.blob, alt.trim(), framing));
    else dispatch(saveMediaSettings(slot, alt.trim(), framing));
  };

  const other = device === 'desktop' ? 'mobile' : 'desktop';

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <header className="editor__bar">
        <div>
          <p className="editor__kicker">Page d’accueil</p>
          <h2 id="editor-title" className="editor__title">{title}</h2>
        </div>
        <div className="editor__bar-actions">
          {changed && <span className="slot__badge is-pending">Modifications non enregistrées</span>}
          <button type="button" className="abtn abtn--ghost" onClick={() => onClose(false)} disabled={status.saving}>Annuler</button>
          <button type="button" className="abtn abtn--primary" onClick={save} disabled={!changed || status.saving || !src}>
            {status.saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </header>

      <div className="editor__body">
        {/* --- Colonne de réglages --- */}
        <aside className="editor__panel">
          <div className="editor__tabs" role="tablist" aria-label="Cadrage pour">
            {['desktop', 'mobile'].map((d) => (
              <button key={d} type="button" role="tab" aria-selected={device === d}
                className={`editor__tab ${device === d ? 'is-active' : ''}`} onClick={() => setDevice(d)}>
                {d === 'desktop' ? 'Cadrage ordinateur' : 'Cadrage téléphone'}
              </button>
            ))}
          </div>

          <div
            ref={cropRef}
            className={`crop crop--${variant} ${src ? '' : 'is-empty'} ${wide ? 'is-wide' : ''}`}
            style={aspects[device] < 1
              ? { aspectRatio: aspects[device], height: '46vh', width: 'auto' }   // format portrait : hauteur limitée
              : { aspectRatio: aspects[device] }}
            tabIndex={0}
            aria-label="Zone de cadrage : glissez pour déplacer l’image, molette ou + / - pour zoomer"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            {src ? (
              <div className="framed" style={frameVars(frame)}>
                <div className="framed__inner">
                  <picture>
                    {srcSet && <source srcSet={srcSet} type="image/webp" />}
                    <img src={src} alt="" className="framed__img" draggable={false} />
                  </picture>
                </div>
              </div>
            ) : (
              <p className="crop__empty">Choisissez une image pour la cadrer.</p>
            )}
            <span className="crop__grid" aria-hidden="true" />
            {variant === 'hero' && device === 'desktop' && <span className="crop__textzone" aria-hidden="true">Zone du texte</span>}
            <span className="crop__focus" style={{ left: `${frame.x}%`, top: `${frame.y}%` }} aria-hidden="true" />
          </div>
          <p className="editor__help">Glissez l’image pour la repositionner · molette pour zoomer · flèches du clavier pour ajuster.</p>

          <label className="field editor__zoom">
            <span>Zoom <strong>{Math.round(frame.zoom * 100)} %</strong></span>
            <input type="range" min="1" max="4" step="0.01" value={frame.zoom}
              onChange={(e) => setFrame({ zoom: Number(e.target.value) })} disabled={!src} />
          </label>

          <div className="editor__row">
            <button type="button" className="abtn abtn--ghost" onClick={() => setFrame({ x: 50, y: 50 })} disabled={!src}>Centrer</button>
            <button type="button" className="abtn abtn--ghost" onClick={() => setFrame({ ...defaults[device] })} disabled={!src}>Réinitialiser</button>
            <button type="button" className="abtn abtn--ghost" disabled={!src}
              onClick={() => setFraming((f) => ({ ...f, [other]: { ...f[device] } }))}>
              Copier vers {other === 'mobile' ? 'téléphone' : 'ordinateur'}
            </button>
          </div>

          <div className="editor__file">
            <input ref={fileRef} id={`editor-file-${id}`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
              onChange={(e) => choose(e.target.files?.[0])} />
            <label htmlFor={`editor-file-${id}`} className={`abtn abtn--ghost ${preparing ? 'is-busy' : ''}`}>
              {preparing ? 'Préparation…' : pending || current.src ? 'Choisir une autre image' : 'Choisir une image'}
            </label>
            {pending && (
              <p className="slot__info">
                Nouvelle image : {pending.width} × {pending.height} px · {formatBytes(pending.blob.size)} (au lieu de {formatBytes(pending.originalBytes)})
                {pending.lowResolution && <strong className="slot__warn"> · Résolution faible : l’image risque d’être floue.</strong>}
              </p>
            )}
          </div>

          <label className="field">
            <span>Description de l’image (accessibilité et référencement)</span>
            <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300}
              placeholder="ex. Tableau abstrait doré dans un salon lumineux" />
          </label>

          {prepError && <div className="alert alert--error" role="alert">❌ {prepError}</div>}
          {status.error && <div className="alert alert--error" role="alert">❌ {status.error}</div>}
        </aside>

        {/* --- Aperçus réels de l'accueil --- */}
        <section className="editor__previews" aria-label={`Aperçu de ${config.label ?? 'la page d’accueil'}`}>
          <DevicePreview device="desktop" width={desktop.width} height={desktop.height} overrides={overrides}
            page={config.page} pageOrigin={config.origin} pageLabel={config.label}
            scrollTo={config.scrollTo} offset={config.offset} measure={measureSelector ?? config.measure} onMeasure={onMeasureDesktop} />
          <DevicePreview device="mobile" width={390} height={844} overrides={overrides}
            page={config.page} pageOrigin={config.origin} pageLabel={config.label}
            scrollTo={config.scrollTo} offset={config.offset} measure={measureSelector ?? config.measure} onMeasure={onMeasureMobile} />
        </section>
      </div>
    </div>
  );
};

export default ImageEditor;
