import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icons';
import { useT } from '../lib/i18n/I18nProvider';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Loupe plein écran : regarder la matière d'une œuvre de près.
// Molette ou pincement pour zoomer (vers le point visé), glisser pour se déplacer, double-clic pour zoomer / revenir,
// boutons + / − / vue entière, Échap pour fermer. Le zoom maximal dépend de la définition réelle de l'image.
// children + ratio : une scène vivante (pièce + œuvre) au lieu d'une image ; le navigateur la redessine nette à chaque zoom.
// maxZoom : plafond du zoom (6 par défaut ; plus pour inspecter un fichier d'impression HD pixel par pixel).
// showPixels : affiche la définition réelle de l'image à côté du titre (admin).
// actions : boutons ajoutés dans la barre (ex. choisir entre l'image du site et le fichier HD).
const ZoomViewer = ({ src, alt, title, onClose, children, ratio, maxZoom = 6, actions, showPixels = false }) => {
  const t = useT();
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const closeRef = useRef(null);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [maxScale, setMaxScale] = useState(4);
  const [status, setStatus] = useState('loading');   // loading | ready | error (image seulement)
  const [pixels, setPixels] = useState(null);
  // Nouvelle image (ex. passage au fichier HD) : on repart de la vue entière.
  useEffect(() => { setStatus('loading'); setPixels(null); setView({ scale: 1, x: 0, y: 0 }); }, [src]);
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  // L'image peut être agrandie jusqu'à 2 pixels d'écran par pixel d'image (au-delà, plus rien à voir), entre ×2 et ×6.
  const measure = () => {
    const img = imgRef.current;
    if (!img?.naturalWidth || !img.clientWidth) return;
    setMaxScale(clamp((img.naturalWidth / img.clientWidth) * 2, 2, maxZoom));
    setPixels({ w: img.naturalWidth, h: img.naturalHeight });
    setStatus('ready');
  };
  useEffect(() => { if (children) setMaxScale(8); }, [children]);   // scène vivante : l'œuvre garde sa pleine définition

  // Garde l'image dans le cadre : pas de bords vides en zoom.
  const bound = useCallback((v) => {
    const img = imgRef.current;
    if (!img) return v;
    const maxX = Math.max(0, (img.clientWidth * v.scale - img.clientWidth) / 2);
    const maxY = Math.max(0, (img.clientHeight * v.scale - img.clientHeight) / 2);
    return { scale: v.scale, x: clamp(v.x, -maxX, maxX), y: clamp(v.y, -maxY, maxY) };
  }, []);

  // Zoom vers un point de l'écran (le point visé reste sous le curseur / les doigts).
  const zoomAt = useCallback((next, clientX, clientY) => {
    setView((v) => {
      const scale = clamp(next, 1, maxScale);
      const rect = stageRef.current.getBoundingClientRect();
      const px = clientX - (rect.left + rect.width / 2);
      const py = clientY - (rect.top + rect.height / 2);
      const k = scale / v.scale;
      return bound({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    });
  }, [maxScale, bound]);

  const zoomCenter = (factor) => {
    const rect = stageRef.current.getBoundingClientRect();
    zoomAt(view.scale * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') zoomCenter(1.5);
      if (e.key === '-') zoomCenter(1 / 1.5);
      if (e.key === '0') setView({ scale: 1, x: 0, y: 0 });
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  });   // eslint-disable-line react-hooks/exhaustive-deps

  // Molette (écouteur non passif pour empêcher le défilement de la page).
  useEffect(() => {
    const el = stageRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      zoomAt(view.scale * Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [view.scale, zoomAt]);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    gesture.current = pts.length === 2
      ? { kind: 'pinch', dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: view.scale }
      : { kind: 'pan', x0: e.clientX, y0: e.clientY, start: view };
  };
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      zoomAt(g.scale * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (g.kind === 'pan') {
      setView(bound({ scale: g.start.scale, x: g.start.x + e.clientX - g.x0, y: g.start.y + e.clientY - g.y0 }));
    }
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    gesture.current = pointers.current.size === 1
      ? (() => { const [p] = [...pointers.current.values()]; return { kind: 'pan', x0: p.x, y0: p.y, start: view }; })()
      : null;
  };

  const zoomed = view.scale > 1.01;
  return createPortal(
    <div className="zoomv" role="dialog" aria-modal="true" aria-label={t('{title} — loupe', { title: title ?? alt })}>
      <div ref={stageRef} className={`zoomv__stage ${zoomed ? 'is-zoomed' : ''}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onDoubleClick={(e) => (zoomed ? setView({ scale: 1, x: 0, y: 0 }) : zoomAt(Math.min(2.5, maxScale), e.clientX, e.clientY))}>
        {children ? (
          <div ref={imgRef} className="zoomv__content" role="img" aria-label={alt}
            style={{ '--zr': ratio, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
            {children}
          </div>
        ) : (
          <img ref={imgRef} src={src} alt={alt} draggable={false} onLoad={measure} onError={() => setStatus('error')}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, opacity: status === 'ready' ? 1 : 0 }} />
        )}
        {!children && status === 'loading' && <p className="zoomv__state" role="status">{t('Chargement de l’image…')}</p>}
        {!children && status === 'error' && <p className="zoomv__state" role="alert">{t('Cette image ne peut pas être affichée dans le navigateur.')}</p>}
      </div>
      <div className="zoomv__bar">
        {title && <span className="zoomv__title">{title}{showPixels && pixels && <small className="zoomv__px"> · {pixels.w} × {pixels.h} px</small>}</span>}
        {actions}
        <div className="zoomv__tools" role="group" aria-label={t('Zoom')}>
          <button type="button" onClick={() => zoomCenter(1 / 1.5)} disabled={!zoomed} aria-label={t('Dézoomer')}>−</button>
          <span className="zoomv__level" aria-live="polite">{Math.round(view.scale * 100)} %</span>
          <button type="button" onClick={() => zoomCenter(1.5)} disabled={view.scale >= maxScale - 0.01} aria-label={t('Zoomer')}>+</button>
          <button type="button" className="zoomv__fit" onClick={() => setView({ scale: 1, x: 0, y: 0 })} disabled={!zoomed}>{t('Vue entière')}</button>
        </div>
        <span className="zoomv__hint">{t('Molette ou deux doigts pour zoomer · glisser pour se déplacer')}</span>
      </div>
      <button ref={closeRef} type="button" className="zoomv__close" onClick={onClose} aria-label={t('Fermer la loupe')}><Icon name="close" /></button>
    </div>,
    document.body,
  );
};

export default ZoomViewer;
