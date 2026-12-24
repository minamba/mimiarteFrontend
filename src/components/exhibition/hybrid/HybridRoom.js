import { useEffect, useRef, useState } from 'react';
import { useT } from '../../../lib/i18n/I18nProvider';
import PanoramaSurface from './PanoramaSurface';
import layout from './layout.json';
import { finish, wallLight } from './printFinish';
import FrameMoulding from './FrameMoulding';
import './HybridRoom.css';

const base = (process.env.PUBLIC_URL || '') + '/exhibitions/hybrid-pavilion/';
const faces = [
  ['front', ''], ['right', 'rotateY(-90deg)'], ['back', 'rotateY(180deg)'],
  ['left', 'rotateY(90deg)'], ['up', 'rotateX(-90deg)'], ['down', 'rotateX(90deg)'],
];
const capacity = layout.slots.length;
const faceUrl = (id, face, hd) => base + (hd ? 'hd/' : '') + id + '-' + face + '.webp?v=patio-2';
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}
async function loadView(view, panorama, hd) {
  if (!panorama) {
    const plate = plateFor(view);
    await Promise.all([
      loadImage(base + plate + '.webp'),
      loadImage(base + plate + '-light.png'),
    ]);
    return null;
  }
  const loadFaces = quality => Promise.all(faces.map(async ([name]) =>
    [name, await loadImage(faceUrl(stationFor(view).id, name, quality))]));
  const loaded = hd ? await loadFaces(true).catch(() => loadFaces(false)) : await loadFaces(false);
  return Object.fromEntries(loaded);
}
const stationFor = (v) => layout.stations[typeof v === 'number' ? v % capacity + 1 : 0];
// Key by panorama station so entering 360° and returning always uses the same bay.
const bays = {
  signature: ['niche', 768, 508, 370],
  '03': ['alcove', 385, 508, 440],
  '06': ['bay-06', 800, 475, 500],
  '02': ['bay-02', 754, 533, 480],
  '07': ['bay-07', 769, 486, 485],
  '04': ['bay-04', 800, 499, 480],
  '08': ['bay-08', 780, 501, 470],
  '01': ['bay-01', 805, 495, 485],
  '09': ['bay-09', 810, 517, 480],
};
const bayFor = view => bays[stationFor(view).id];
const plateFor = view => typeof view === 'number' ? bayFor(view)[0] : 'arrival';
const platePositions = [
  // The signature bay faces the visitor at the end of the arrival corridor.
  { x: 899, y: 525, maxWidth: 143, maxHeight: 117, angle: 30 },
  { x: 655, y: 510, maxWidth: 150, maxHeight: 167, angle: 52 },
  { x: 476, y: 510, maxWidth: 195, maxHeight: 218, angle: 54 },
  { x: 176, y: 509, maxWidth: 250, maxHeight: 237, angle: 42 },
];

function Frame({ art, collection, width, height, style, maskStyle, lightStyle, light, plaque = true, onClick, active = true }) {
  const t = useT();
  const rim = Math.max(1.3, Math.min(height, width) * .034);
  const plaqueWidth = Math.min(width * .62, Math.max(width, height) * .35);
  return <div className="hybrid__mount print-mount print-mount--lit" style={{ width, height, ...style, '--rim': rim + 'px', ...finish(...(light || [])) }}>
    <button type="button" className={'hybrid__frame' + (maskStyle ? '' : ' gallery-print')} style={maskStyle}
      title={art.title} aria-label={art.title} tabIndex={active ? 0 : -1} onClick={onClick}>
      {art.image ? <img src={art.image} srcSet={art.srcSet || undefined} sizes="(min-width: 1000px) 60vw, 90vw" alt="" draggable="false" />
        : <span className={'art art--' + art.placeholder} />}
      {!maskStyle && <>
        <span className="gallery-print__light" aria-hidden="true" style={lightStyle} />
        <span className="gallery-print__glow" aria-hidden="true"
          style={{ ...lightStyle, mixBlendMode: 'soft-light', filter: 'brightness(.62) contrast(2.4)' }} />
        <FrameMoulding />
      </>}
    </button>
    {plaque && <div className="hybrid__plaque" style={{ width: plaqueWidth, fontSize: plaqueWidth / 10.8,
      top: height + plaqueWidth * .24 }}>
      <strong style={{ fontSize: Math.min(1, 16 / art.title.length) + 'em' }}>{art.title}</strong>
      {collection && <em>{t('Collection {name}', { name: collection })}</em>}
      <small>Studio Mimiarte</small>
    </div>}
  </div>;
}

const FloorPoint = ({ label, onClick }) => (
  <button type="button" className="hybrid__step" onClick={onClick}>
    <span aria-hidden="true">⌃</span><strong>{label}</strong>
  </button>
);

function Arrival({ collection, artworks, size, intro, onSelect }) {
  const t = useT();
  const compact = size.width <= 1100 || (size.width <= 1366 && window.matchMedia('(pointer: coarse)').matches);
  const scale = compact ? size.width / 1536 : Math.max(size.width / 1536, size.height / 1024);
  return <>
    {compact && <div className="hybrid__arrival-surround" aria-hidden="true"
      style={{ backgroundImage: 'url(' + base + 'arrival.webp)' }} />}
    <div className="hybrid__plate" style={{ top: compact ? '45%' : undefined, backgroundImage: 'url(' + base + 'arrival.webp)',
      transform: 'translate(-50%, -50%) scale(' + scale + ')' }}>
      {artworks.slice(0, platePositions.length).map((art, i) => {
        const { x, y, angle, maxWidth, maxHeight } = platePositions[i];
        const width = Math.min(maxWidth, maxHeight * art.ratio);
        const height = width / art.ratio;
        const lightStyle = wallLight(base, 'arrival', {
          x: x - width / 2, y: y - height / 2, width, height,
        }, 1536, 1024);
        return <Frame collection={collection} art={art} key={art.slug} width={width} height={height}
          active={!intro} lightStyle={lightStyle} light={[270, .19]}
          onClick={() => onSelect(i)} style={{ left: x, top: y,
            transform: 'translate(-50%,-50%) perspective(620px) rotateY(' + angle + 'deg) skewY(-2deg)' }} />;
      })}
    </div>
    {!intro && artworks.length > 0 && <FloorPoint label={t('Avancer')} onClick={() => onSelect(0)} />}
  </>;
}

function ArtworkPlate({ collection, art, view, size, onSelect }) {
  const [plate, x, anchorY, maxWidth] = bayFor(view);
  const scale = Math.max(size.width / 1536, size.height / 1024);
  const offset = Math.max(size.width - 1536 * scale, Math.min(0, size.width * .5 - x * scale));
  const stacked = size.width <= 1100 && size.width < size.height;
  const width = Math.min(maxWidth, 340 * art.ratio,
    stacked ? Math.min(size.width * .74, size.height * .23 * art.ratio) / scale : Infinity);
  const plateTop = stacked
    ? Math.max(size.height - scale * 1024, Math.min(0, size.height * .34 - anchorY * scale))
    : (size.height - scale * 1024) / 2;
  const height = width / art.ratio;
  const centerY = stacked ? Math.max(anchorY - 95, Math.min(anchorY, (size.height * .34 - plateTop) / scale)) : anchorY;
  const lightStyle = wallLight(base, plate, {
    x: x - width / 2, y: centerY - height / 2, width, height,
  }, 1536, 1024);
  return <div className="hybrid__plate hybrid__focus" data-wall={plateFor(view)} style={{ left: offset, top: plateTop,
    backgroundImage: 'url(' + base + plateFor(view) + '.webp)', transform: 'scale(' + scale + ')' }}>
    <Frame collection={collection} art={art} width={width} height={height} lightStyle={lightStyle} onClick={() => onSelect(view)}
      style={{ left: x, top: centerY, transform: 'translate(-50%, -50%)' }} />
  </div>;
}

function Panorama({ collection, station, images, view, artworks, start, size, onSelect }) {
  const t = useT();
  const world = useRef(null);
  const backgroundCamera = useRef(null);
  const artworkCamera = useRef(null);
  const controller = useRef(null);
  const gesture = useRef(null);
  const angles = useRef({ yaw: 0, pitch: 0 });
  const suppressClick = useRef(false);
  const pendingFrame = useRef(null);
  useEffect(() => () => cancelAnimationFrame(pendingFrame.current), []);
  const perspective = Math.max(size.height * .85, size.width * .46);
  const orient = (yaw, pitch) => {
    angles.current = { yaw: yaw % 360, pitch: Math.max(-85, Math.min(85, pitch)) };
    if (pendingFrame.current !== null) return;
    pendingFrame.current = requestAnimationFrame(() => {
      pendingFrame.current = null;
      if (!world.current) return;
      const { yaw, pitch } = angles.current;
      const transform = 'translateZ(var(--perspective)) rotateX(' + pitch + 'deg) rotateY(' + yaw + 'deg)';
      artworkCamera.current.style.transform = transform;
      backgroundCamera.current.style.transform = transform;
      controller.current?.(Boolean(gesture.current?.moved));
    });
  };
  const finishDrag = () => {
    suppressClick.current = Boolean(gesture.current?.moved);
    gesture.current = null;
    if (suppressClick.current) orient(angles.current.yaw, angles.current.pitch);
  };
  return <div ref={world} className="hybrid__panorama" tabIndex={0} role="group"
    aria-label={t('Vue panoramique à 360°')} style={{ '--perspective': perspective + 'px' }}
    onKeyDown={(e) => {
      const shifts = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] };
      if (!shifts[e.key] || e.target !== e.currentTarget) return;
      e.stopPropagation(); e.preventDefault();
      orient(angles.current.yaw + shifts[e.key][0], angles.current.pitch + shifts[e.key][1]);
    }}
    onPointerDown={(e) => {
      if (!e.isPrimary || e.button !== 0) return;
      gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ...angles.current, moved: false };
      suppressClick.current = false;
    }}
    onPointerMove={(e) => {
      const g = gesture.current;
      if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (!g.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!g.moved) { g.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
      orient(g.yaw - dx * 70 / perspective, g.pitch + dy * 70 / perspective);
    }}
    onPointerUp={finishDrag}
    onPointerCancel={finishDrag}
    onLostPointerCapture={() => { if (gesture.current) finishDrag(); }}
    onClickCapture={(e) => { if (suppressClick.current) { e.stopPropagation(); suppressClick.current = false; } }}>
    <div className="hybrid__space" aria-hidden="true"><div className="hybrid__camera" ref={backgroundCamera}>
      {faces.map(([face, rotation]) => <img alt="" key={face} className="hybrid__face" draggable="false"
        style={{ transform: rotation + ' translateZ(-640px)' }} src={images[face].src} />)}
    </div></div>
    <PanoramaSurface images={images} size={size} perspective={perspective} controller={controller} angles={angles} />
    <div className="hybrid__space hybrid__artspace"><div className="hybrid__camera" ref={artworkCamera}>
      <div className="hybrid__anchors" style={{ transform: 'rotateY(' + station.yaw + 'deg)' }}>
        {artworks.slice(start, start + capacity).map((art, i) => {
          const slot = layout.slots[i];
          const mask = station.masks?.[i];
          if (mask === 'hidden') return null;
          const [x, y, z] = slot.position.map((n, k) => (n - station.position[k]) * 300);
          const height = Math.min(1.7, 1.9 / art.ratio, Math.sqrt((i === 0 ? 1.6 : 1.25) / art.ratio)) * 300;
          return <Frame collection={collection} art={art} key={art.slug} width={height * art.ratio} height={height}
            style={{ transform: 'translate3d(' + x + 'px,' + -z + 'px,' + -y + 'px) rotateY(' + -slot.angle + 'deg) translate(-50%, -50%)' }} plaque={!mask || mask === 'visible'}
            maskStyle={{ maskImage: mask && mask !== 'visible' ? 'url(' + base + mask + ')' : undefined,
              maskPosition: 'center', maskRepeat: 'no-repeat',
              maskSize: (582 / (height * art.ratio) * 100) + '% ' + (522 / height * 100) + '%' }}
            onClick={() => onSelect(start + i)} />;
        })}
      </div>
    </div></div>
    {artworks.length > 0 && <FloorPoint label={t('Avancer')}
      onClick={() => onSelect(typeof view === 'number' ? (view + 1) % artworks.length : 0)} />}
  </div>;
}

export default function HybridRoom({ exhibition, view, onSelect, onArrive, onExplore }) {
  const root = useRef(null);
  const t = useT();
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [display, setDisplay] = useState({ view: 'intro', panorama: false });
  const [orbitAt, setOrbitAt] = useState(null);
  const panorama = Boolean(onExplore) && (view === 'corridor' || (typeof view === 'number' && orbitAt === view));
  const highResolution = panorama && Math.max(size.width, size.height) * Math.min(window.devicePixelRatio || 1, 2) > 1600 && !navigator.connection?.saveData;
  const [failure, setFailure] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => { setOrbitAt(null); }, [view]);
  useEffect(() => {
    const resize = () => setSize({ width: root.current.clientWidth, height: root.current.clientHeight });
    resize();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', resize);
      return () => window.removeEventListener('resize', resize);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let alive = true;
    setFailure(false);
    loadView(view, panorama, highResolution).then(images => {
      if (!alive) return;
      setDisplay(old => ({
        view, panorama, images,
        previous: !panorama && !old.panorama && typeof old.view === 'number' && old.view !== view ? old.view : null,
      }));
      onArrive(view);
    }).catch(() => { if (alive) setFailure(true); });
    return () => { alive = false; };
  }, [view, panorama, highResolution, onArrive, attempt]);
  useEffect(() => {
    if (display.previous == null) return;
    const timer = setTimeout(() => setDisplay(d => ({ ...d, previous: null })), 380);
    return () => clearTimeout(timer);
  }, [display.view, display.previous]);
  const shown = display.view;
  const busy = view !== shown || panorama !== display.panorama;
  return <div className="hybrid" data-frame-finish="chene-miel" ref={root} data-view={String(shown)} data-panorama={display.panorama}>
    {display.panorama ? <Panorama collection={exhibition.name} key={shown} images={display.images} station={stationFor(shown)} view={shown} size={size}
      artworks={exhibition.artworks} start={typeof shown === 'number' ? Math.floor(shown / capacity) * capacity : 0}
      onSelect={onSelect} />
      : typeof shown === 'number' && exhibition.artworks[shown]
        ? <div className="hybrid__walk" style={{ '--travel': shown < display.previous ? -1 : 1 }}>
          {[display.previous, shown].map(stop => {
            if (stop == null || !exhibition.artworks[stop]) return null;
            const current = stop === shown;
            return <div key={stop} aria-hidden={!current} inert={!current ? true : undefined}
              className={'hybrid__walk-camera' + (display.previous == null ? '' : current ? ' is-entering' : ' is-leaving')}>
              <ArtworkPlate collection={exhibition.artworks[stop].collectionName || exhibition.name} art={exhibition.artworks[stop]} view={stop} size={size} onSelect={onSelect} />
            </div>;
          })}
        </div>
        : <Arrival collection={exhibition.name} artworks={exhibition.artworks} size={size} intro={view === 'intro'} onSelect={onSelect} />}
    {onExplore && view !== 'intro' && <button type="button" className="hybrid__orbit" disabled={busy && !failure}
      onClick={() => {
        onExplore();
        if (typeof view === 'number') setOrbitAt(panorama ? null : view);
        else onSelect(panorama ? 'overview' : 'corridor');
      }}>{panorama ? t('Retour au cadrage') : t('Explorer à 360°')}</button>}
    {failure ? <button className="hybrid__status" type="button" onClick={() => retry(a => a + 1)}>{t('Réessayer')}</button>
      : busy && <span className="hybrid__status" role="status">{t('Ouverture de la salle…')}</span>}
  </div>;
}
