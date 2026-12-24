import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../../../lib/i18n/I18nProvider';
import Room3D from '../Room3D';
import { supportsWebGL } from '../webgl';
import { mountsFor, fitMount, plateFor } from './alluvionsMounts';
import { finish, wallLight } from './printFinish';
import { useRoomLight, sampleLight } from './roomLight';
import FrameMoulding from './FrameMoulding';
import './AlluvionsRoom.css';

const alluvionsGallery = {
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/hybrid-alluvions/',
  plateFor, mountsFor,
  lightByPlate: {
    flanc: [100, .15], fond: [290, .13], verriere: [100, .16],
    alcove: [245, .12], retour: [125, .10], seuil: [275, .13], passage: [240, .13],
  },
};
// Hauteur de la plaque (en px de la photo) : 3 lignes de texte + marges, pour sa taille de police (plaqueWidth / 10.8).
const PLAQUE_LINES_EM = 3.3;

function MountedPrint({ base, plate, mount, art, collection, focused, light, directLight, onSelect, onFrame }) {
  const t = useT();
  const [naturalRatio, setNaturalRatio] = useState(null);
  const ratio = naturalRatio || art.ratio || 1;
  const fit = fitMount(mount, ratio);
  const [left, nearTop, right, farTop, farBottom, nearBottom] = mount.opening;
  const x = fit.x(left), y = fit.y(nearTop);
  const height = fit.y(nearBottom) - y;
  const width = height * ratio;
  const k = height / (fit.y(farBottom) - fit.y(farTop));
  const transform = 'matrix3d(' + [
    (fit.x(right) - x) * k / width, (fit.y(farTop) - y) * k / width, 0, (k - 1) / width,
    0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
  ].join(',') + ')';
  const rim = Math.max(1.3, Math.min(height, width) * .034);
  // Sample the broad illumination of this exact patch of the photographed wall.
  const projectedWidth = fit.x(right) - x;
  const lightTop = fit.y((nearTop + farTop) / 2);
  const projectedHeight = fit.y((nearBottom + farBottom) / 2) - lightTop;
  // Lumière adaptative : carte et direction déduites de la photo de la scène (toute exposition, même importée demain) ;
  // un réglage fait à la main pour la galerie (lightByPlate) reste prioritaire pour la direction.
  const room = useRoomLight(base, plate);
  const auto = useMemo(() => (room ? sampleLight(room, {
    x, y: lightTop, width: projectedWidth, height: projectedHeight,
  }, 1672, 941) : null), [room, x, lightTop, projectedWidth, projectedHeight]);
  const lit = light || (auto ? [auto.direction, auto.shade] : []);
  // Lumière réelle du mur connue : elle remplace l'ancienne carte et son dégradé ; il ne reste de ce calque que l'ombre
  // du cadre sur la toile (photo illisible : on garde l'ancienne carte, comme avant).
  const real = Boolean(room?.wall && auto);
  const lighting = real ? { backgroundImage: 'none', '--print-shade': 0 }
    : wallLight(base, plate, { x, y: lightTop, width: projectedWidth, height: projectedHeight }, 1672, 941);
  const plaqueWidth = focused ? 132 : Math.max(width, height) * .18;
  const plaqueTop = height + rim + plaqueWidth * .19;
  // Vue rapprochée : haut du cadre et bas de la plaque (en px de la photo), pour centrer ce bloc à l'écran en portrait.
  const frameTop = y - rim;
  const blockBottom = y + plaqueTop + (plaqueWidth / 10.8) * PLAQUE_LINES_EM;
  useLayoutEffect(() => {
    // Cadrage de la vue rapprochée (fractions de la photo) : centre vertical du bloc tableau + plaque, centre horizontal
    // du tableau, largeur du tableau et hauteur du bloc (téléphone : zoom calculé pour chaque œuvre).
    if (focused && naturalRatio && onFrame) onFrame({
      y: (frameTop + blockBottom) / 2 / 941,
      x: (x + projectedWidth / 2) / 1672,
      w: (projectedWidth + 2 * rim) / 1672,
      h: (blockBottom - frameTop) / 941,
    });
  }, [focused, naturalRatio, onFrame, frameTop, blockBottom, x, projectedWidth, rim]);
  // Project the same plate onto each surface, using its own position on the wall.
  const scaleX = width / projectedWidth;
  const scaleY = height / projectedHeight;
  // Le tableau reçoit la MÊME lumière que le mur nu derrière lui (roomLight.js) : la photo du mur en niveaux de gris,
  // multipliée sur la toile, le cadre et la plaque. « gain » règle le niveau, « floor » garde les coins sombres lisibles.
  const size = (1672 * scaleX) + 'px ' + (941 * scaleY) + 'px';
  const roomLight = (offsetX, offsetY) => {
    const position = (-x * scaleX - offsetX) + 'px ' + (-lightTop * scaleY - offsetY) + 'px';
    if (!real) return room === false ? {
      backgroundImage: 'url(' + base + plate + '-light.png)', backgroundSize: size, backgroundPosition: position,
      mixBlendMode: 'soft-light', filter: 'brightness(.62) contrast(2.4)',
    } : { display: 'none' };
    const grey = Math.round(auto.floor * 255);
    const floor = 'rgb(' + grey + ' ' + grey + ' ' + grey + ')';
    return {
      backgroundImage: 'linear-gradient(' + floor + ', ' + floor + '), url(' + room.wall + ')',
      backgroundBlendMode: 'lighten, normal',
      backgroundSize: 'auto, ' + size,
      backgroundPosition: '0 0, ' + position,
      filter: 'brightness(' + auto.gain.toFixed(3) + ')',
    };
  };
  const sunlight = (offsetX, offsetY) => ({
    backgroundImage: 'url(' + base + directLight + ')',
    backgroundSize: (1672 * scaleX) + 'px ' + (941 * scaleY) + 'px',
    backgroundPosition: (-x * scaleX - offsetX) + 'px ' + (-lightTop * scaleY - offsetY) + 'px',
  });
  return <div className={'print-mount' + (focused ? ' print-mount--lit' : '')}
    style={{ position: 'absolute', left: x, top: y, width, height, transform, transformOrigin: '0 0', ...finish(...lit),
      visibility: naturalRatio ? 'visible' : 'hidden' }}>
      <button className="alluvions__print gallery-print" type="button" disabled={!onSelect}
        aria-label={art.title} onClick={onSelect} style={{ width, height, '--rim': rim + 'px' }}>
        <img src={art.image} alt="" draggable="false" onLoad={({ currentTarget: img }) => {
          if (img.naturalHeight) setNaturalRatio(img.naturalWidth / img.naturalHeight);
        }} />
        <span className="gallery-print__light" aria-hidden="true" style={lighting} />
        {/* Jeux de lumière de LA PIÈCE : la lumière que la photo montre sur le mur nu (cône d'un spot, jour d'une
            fenêtre, coin d'ombre) éclaire et assombrit toile + cadre exactement comme le mur à cet endroit. */}
        <span className="gallery-print__glow" aria-hidden="true" style={{ ...roomLight(-rim, -rim), inset: -rim }} />
        {real && <span className="gallery-print__tint" aria-hidden="true" style={{ inset: -rim, '--room-tint': auto.tint }} />}
        <FrameMoulding />
        {directLight && <span className="alluvions__sunlight alluvions__sunlight--frame" aria-hidden="true"
          style={{ ...sunlight(-rim, -rim), inset: -rim }} />}
      </button>
      {/* Œuvre regardée : flèche dorée courbe HORS du tableau, qui pointe vers son coin (un clic ouvre la loupe). */}
      {focused && onSelect && (
        <span className="print-hint" aria-hidden="true"
          style={{ left: width + rim * 0.6, top: -rim, fontSize: Math.max(7, Math.min(width, height) / 17) }}>
          <svg viewBox="0 0 60 60" className="print-hint__arrow">
            <path className="print-hint__line print-hint__line--under" d="M56 6 C 34 2, 12 16, 8 46" />
            <path className="print-hint__head print-hint__head--under" d="M2 37 L8 48 L16 39" />
            <path className="print-hint__line" d="M56 6 C 34 2, 12 16, 8 46" />
            <path className="print-hint__head" d="M2 37 L8 48 L16 39" />
          </svg>
        </span>
      )}
      {/* Plaque en laiton : son reflet prend la couleur et la force de la lumière de la scène (lues sur la photo). */}
      <div className="hybrid__plaque alluvions__plaque" style={{ width: plaqueWidth,
        top: plaqueTop, fontSize: plaqueWidth / 10.8,
        ...(real && { '--hot-color': auto.lightColor, '--hot-power': auto.power.toFixed(2) }) }}>
        <strong style={{ fontSize: Math.min(1, 17 / art.title.length) + 'em' }}>{art.title}</strong>
        {focused && collection && <em>{t('Collection {name}', { name: collection })}</em>}
        <small>Studio Mimiarte</small>
        {/* La plaque est dans la même lumière que le mur, un peu adoucie pour rester lisible. */}
        {real && <span className="gallery-print__glow gallery-print__glow--plaque" aria-hidden="true"
          style={roomLight((width - plaqueWidth) / 2, plaqueTop)} />}
        {directLight && <span className="alluvions__sunlight alluvions__sunlight--plaque" aria-hidden="true"
          style={sunlight((width - plaqueWidth) / 2, plaqueTop)} />}
      </div>
    </div>;
}

function GalleryPlate({ gallery, plate, view, artworks, collection, intro, active, onSelect, onArrive, attempt, onFailure }) {
  const [ready, setReady] = useState(false);
  const scene = useRef(null);
  useLayoutEffect(() => {
    const element = scene.current;
    const resize = () => element.style.setProperty('--plate-scale', element.clientWidth / 1672);
    resize();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(element);
    window.addEventListener('resize', resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);
  useEffect(() => {
    if (active && ready) onArrive(view);
  }, [active, ready, onArrive, view]);
  const focused = typeof view === 'number';
  // Centre vertical (0–1 de la hauteur de la photo) du tableau et de sa plaque en vue rapprochée : en portrait, la photo
  // est placée pour que ce bloc tombe dans la zone libre de l'écran, au-dessus du cartel (AlluvionsRoom.css).
  const [focusY, setFocusY] = useState(null);
  const source = gallery.base + plate + '.webp?v=bare-stone';
  const className = focused ? ' hybrid__focus' : view === 'overview' ? ' ' + (gallery.overviewClass || '') : '';
  return <>
    <div className="alluvions__surround" aria-hidden="true" style={{ backgroundImage: 'url(' + source + ')' }} />
    <div ref={scene} className={'alluvions__scene' + className}
      style={focused && focusY != null ? {
        '--focus-y': focusY.y.toFixed(4), '--focus-x': focusY.x.toFixed(4),
        '--focus-w': focusY.w.toFixed(4), '--focus-h': focusY.h.toFixed(4),
      } : undefined}>
      <div className="alluvions__plate">
        <img className="alluvions__backdrop" key={view + ':' + attempt} src={source} alt="" draggable="false"
          onLoad={() => { onFailure(false); setReady(true); }} onError={() => onFailure(true)} />
        {gallery.mountsFor(view).map((mount, i) => {
          const assigned = mount.artworkIndex;
          const index = focused ? view : (artworks[assigned]?.image ? assigned : i);
          const art = artworks[index];
          return art?.image && <MountedPrint key={i + art.image} base={gallery.base} plate={plate} mount={mount} art={art} collection={collection}
            focused={focused} light={mount.light ?? gallery.lightByPlate?.[plate]} directLight={gallery.directLightByPlate?.[plate]}
            onSelect={intro ? undefined : () => onSelect(index)} onFrame={focused ? setFocusY : undefined} />;
        })}
      </div>
    </div>
  </>;
}

// Keep the current room on screen until the next photograph has decoded.
function Walkthrough({ gallery, view, exhibition, engine, onSelect, onArrive, attempt, onFailure }) {
  const [camera, setCamera] = useState({ at: view, from: null, direction: 1 });
  useEffect(() => {
    let active = true;
    if (view === camera.at) return;
    const image = new Image();
    image.src = gallery.base + gallery.plateFor(view) + '.webp?v=bare-stone';
    image.decode().then(() => {
      if (!active) return;
      const back = typeof view === 'number' && typeof camera.at === 'number' && view < camera.at;
      setCamera({ at: view, from: camera.at, direction: back ? -1 : 1 });
      onFailure(false);
    }).catch(() => { if (active) onFailure(true); });
    return () => { active = false; };
  }, [gallery, view, camera.at, attempt, onFailure]);
  useEffect(() => {
    if (camera.from == null) return;
    const timer = setTimeout(() => setCamera(c => ({ ...c, from: null })), 380);
    return () => clearTimeout(timer);
  }, [camera.at, camera.from]);
  return <div className="hybrid__walk" style={{ '--travel': camera.direction }}>
    {[camera.from, camera.at].map(stop => {
      if (stop == null) return null;
      const current = stop === camera.at;
      const moving = camera.from != null;
      return <div key={stop} aria-hidden={!current} inert={!current ? true : undefined}
        className={'hybrid__walk-camera' + (moving ? current ? ' is-entering' : ' is-leaving' : '')}>
        <GalleryPlate gallery={gallery} plate={gallery.plateFor(stop)} view={stop} artworks={exhibition.artworks}
          collection={engine.layout.placements[stop]?.artwork?.collectionName} intro={stop === 'intro'}
          active={current && stop === view} onSelect={onSelect} onArrive={onArrive}
          attempt={attempt} onFailure={onFailure} />
      </div>;
    })}
  </div>;
}

export default function AlluvionsRoom({ gallery = alluvionsGallery, exhibition, engine, view, onSelect, onArrive, onExplore }) {
  const t = useT();
  const [orbitAt, setOrbitAt] = useState(null);
  const [lastView, setLastView] = useState(view);
  if (lastView !== view) { setLastView(view); setOrbitAt(null); }
  const exploring = Boolean(onExplore) && orbitAt === view;
  const focused = typeof view === 'number';
  const intro = view === 'intro';
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return <div className="hybrid alluvions" data-gallery={(gallery.base || '').split('/exhibitions/')[1]?.split('/')[0]} data-frame-finish={gallery.frameFinish ?? "noyer"} data-view={String(view)} data-panorama={exploring}>
    {exploring ? <Room3D exhibition={exhibition} engine={engine} view={view} onSelect={onSelect} onArrive={onArrive} />
      : <Walkthrough gallery={gallery} view={view} exhibition={exhibition} engine={engine} onSelect={onSelect}
          onArrive={onArrive} attempt={attempt} onFailure={setFailed} />}
    {!exploring && failed && <button className="hybrid__status" onClick={() => setAttempt(n => n + 1)}>{t('Réessayer')}</button>}
    {!exploring && !intro && !focused && <button className="hybrid__step" onClick={() => onSelect(0)}>
      <span aria-hidden="true">⌃</span><strong>{t('Avancer')}</strong>
    </button>}
    {onExplore && !intro && supportsWebGL && <button className="hybrid__orbit" type="button" onClick={() => {
      onExplore();
      setOrbitAt(exploring ? null : view);
    }}>{exploring ? t('Retour au cadrage') : t('Explorer à 360°')}</button>}
  </div>;
}
