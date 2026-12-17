import { useEffect, useRef, useState } from 'react';
import ArtImage from '../ArtImage';
import { useT } from '../../lib/i18n/I18nProvider';
import { matAllowedFor } from '../../lib/content/printOptions';

// Salle d'exposition en 3D (CSS 3D, sans bibliothèque) :
// les œuvres sont accrochées en vis-à-vis sur les murs, la dernière au fond.
// La « caméra » se déplace jusqu'à l'œuvre choisie et se tourne vers elle.

const STAGE_W = 1400;          // taille de la scène (px), mise à l'échelle pour remplir l'écran
const STAGE_H = 800;
const P = 1000;                // perspective : distance de l'œil à l'écran
const HW = 700;                // demi-largeur de la salle
const H = 760;                 // hauteur sous plafond
const EYE_Y = -20;             // hauteur des yeux (négatif = au-dessus du centre)
const FIRST_Z = 650;           // profondeur de la première paire d'œuvres
const GAP = 1000;              // écart entre deux paires
const VIEW = 900;              // distance de contemplation devant une œuvre
const DOOR_W = 980;            // ouverture de l'entrée
const DOOR_H = 620;

// Mur d'entrée : 4 blocs autour de l'ouverture (pas de masque de découpe : bien plus léger à afficher).
// Il ne couvre que ce que la caméra voit depuis l'entrée.
const PORTAL_W = 2400;
const PORTAL_H = 1400;
const PX0 = -PORTAL_W / 2;            // coin haut-gauche du mur (repère de la salle)
const PY0 = -PORTAL_H / 2;
const DOOR_TOP = H / 2 - DOOR_H;      // l'ouverture est posée sur le sol
const PORTAL_Z = 6;                   // légèrement devant l'entrée de la salle
const PORTAL_PIECES = [
  { x: PX0, y: PY0, w: PORTAL_W, h: DOOR_TOP - PY0, title: true },                       // linteau
  { x: PX0, y: DOOR_TOP, w: PORTAL_W / 2 - DOOR_W / 2, h: DOOR_H },                       // gauche
  { x: DOOR_W / 2, y: DOOR_TOP, w: PORTAL_W / 2 - DOOR_W / 2, h: DOOR_H },                // droite
  { x: PX0, y: H / 2, w: PORTAL_W, h: PORTAL_H / 2 - H / 2 },                             // soubassement
];

// Position de chaque œuvre dans la salle.
export const layoutRoom = (count) => {
  const onWalls = Math.max(0, count - 1);
  const pairs = Math.max(1, Math.ceil(onWalls / 2));
  const depth = FIRST_Z + (pairs - 1) * GAP + 1000;
  const spots = Array.from({ length: count }, (_, i) => {
    if (i === count - 1) return { wall: 'back', z: -depth };
    return { wall: i % 2 === 0 ? 'left' : 'right', z: -(FIRST_Z + Math.floor(i / 2) * GAP) };
  });
  // Banquettes de musée au centre, entre les paires d'œuvres.
  const benches = Array.from({ length: pairs }, (_, k) => -(FIRST_Z + GAP / 2 + k * GAP));
  return { depth, spots, benches };
};

// Banquette en 3D : assise capitonnée posée sur un socle en bois (boîte à 5 faces visibles).
const BENCH = { w: 70, l: 220, h: 46 };
const Bench = ({ z }) => {
  const { w, l, h } = BENCH;
  const top = H / 2 - h - 2;                   // hauteur de l'assise, 2 px au-dessus du sol (pas d'arête commune)
  const face = (cls, width, height, transform) => (
    <div className={`bench__face ${cls}`} style={{ width, height, transform: `translate(-50%, -50%) ${transform}` }} />
  );
  return (
    <div className="bench" style={{ transform: `translate3d(0, 0, ${z}px)` }} aria-hidden="true">
      {face('bench__top', w, l, `translate3d(0, ${top}px, 0) rotateX(90deg)`)}
      {face('bench__side', l, h, `translate3d(${-w / 2}px, ${top + h / 2}px, 0) rotateY(90deg)`)}
      {face('bench__side', l, h, `translate3d(${w / 2}px, ${top + h / 2}px, 0) rotateY(-90deg)`)}
      {face('bench__end', w, h, `translate3d(0, ${top + h / 2}px, ${l / 2}px)`)}
      {face('bench__end', w, h, `translate3d(0, ${top + h / 2}px, ${-l / 2}px) rotateY(180deg)`)}
      <div className="bench__shadow" style={{ width: w + 70, height: l + 90, transform: `translate(-50%, -50%) translate3d(0, ${H / 2 - 1}px, 0) rotateX(90deg)` }} />
    </div>
  );
};

// Où se place la caméra pour une vue donnée ('intro', 'overview' ou index d'œuvre).
const cameraFor = (view, layout) => {
  if (view === 'intro') return { x: 0, z: 1150, yaw: 0 };
  if (view === 'overview') return { x: 0, z: 420, yaw: 0 };
  const spot = layout.spots[view];
  if (!spot) return { x: 0, z: 420, yaw: 0 };
  if (spot.wall === 'left') return { x: -HW + VIEW, z: spot.z, yaw: -90 };
  if (spot.wall === 'right') return { x: HW - VIEW, z: spot.z, yaw: 90 };
  return { x: 0, z: spot.z + VIEW + 80, yaw: 0 };
};

// Taille d'une œuvre sur le mur (px) selon ses proportions.
const artSize = (ratio, big) => {
  const h = Math.min(big ? 440 : 380, (big ? 640 : 520) / ratio);
  return { w: Math.round(h * ratio), h: Math.round(h) };
};

const Artwork = ({ art, index, active, big, left, onSelect, collectionName }) => {
  const t = useT();
  const { w, h } = artSize(art.ratio, big);
  return (
    <div className={`r-art ${active ? 'is-active' : ''}`} style={{ left, width: w, height: h }}>
      <span className="r-art__beam" aria-hidden="true" />
      <span className="r-art__glow" aria-hidden="true" />
      <button type="button" className={`r-art__frame ${matAllowedFor(art.ratio) ? '' : 'r-art__frame--nomat'}`} onClick={() => onSelect(index)}
        aria-label={t('Approcher l’œuvre « {title} »', { title: art.title })} tabIndex={-1}>
        <ArtImage image={art.image} placeholder={art.placeholder} framing={art.framing} alt=""
          className={`r-art__canvas art-var-${art.variant}`} />
      </button>
      <span className="r-art__label" aria-hidden="true">
        <strong>{art.title}</strong>
        <span>{collectionName}</span>
        <span>{art.technique ? t(art.technique) : null}</span>
      </span>
    </div>
  );
};

const Room3D = ({ exhibition, view, onSelect }) => {
  const t = useT();
  const fitRef = useRef(null);
  const lookRef = useRef(null);
  const [scale, setScale] = useState(1);
  const layout = layoutRoom(exhibition.artworks.length);
  const { depth, spots, benches } = layout;
  const cam = cameraFor(view, layout);

  // Le mur d'entrée n'est utile que depuis l'entrée : on le retire après avoir franchi la porte.
  const outside = typeof view !== 'number';
  const [showPortal, setShowPortal] = useState(true);
  useEffect(() => {
    if (outside) { setShowPortal(true); return undefined; }
    const id = setTimeout(() => setShowPortal(false), 1600);
    return () => clearTimeout(id);
  }, [outside]);

  // La scène couvre toute la zone disponible.
  useEffect(() => {
    const el = fitRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      // Écran en hauteur (téléphone) : on recule un peu pour voir l'œuvre entière au-dessus du cartel.
      setScale(width < height
        ? Math.max(width / 700, height / 1450)
        : Math.max(width / STAGE_W, height / STAGE_H));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Regard qui suit légèrement la souris.
  useEffect(() => {
    const el = fitRef.current;
    const look = lookRef.current;
    if (!el || !look || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (!window.matchMedia?.('(hover: hover)').matches) return undefined;
    let frame = 0;
    let pos = { x: 0, y: 0 };
    const apply = () => {
      frame = 0;
      look.style.setProperty('--ly', `${pos.x * 5}deg`);
      look.style.setProperty('--lx', `${pos.y * -3.5}deg`);
    };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      pos = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 };
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => { pos = { x: 0, y: 0 }; if (!frame) frame = requestAnimationFrame(apply); };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const { wall, floor, light } = exhibition.ambiance;
  const style = {
    '--wall': wall,
    '--floor': floor,
    '--light': light,
    '--depth': `${depth}px`,
  };

  const onWall = (side) => exhibition.artworks
    .map((art, i) => ({ art, i, spot: spots[i] }))
    .filter((a) => a.spot.wall === side);

  // Sur le mur gauche, le bord gauche du mur est à l'entrée ; sur le mur droit, il est au fond.
  const leftOf = (side, z) => (side === 'left' ? -z : depth + z);

  return (
    <div className="room" ref={fitRef} style={style}>
      <div className="room__view" style={{ width: STAGE_W, height: STAGE_H, perspective: `${P}px`, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="room__look" ref={lookRef}>
          <div
            className="room__world"
            style={{ transform: `translateZ(${P}px) rotateY(${cam.yaw}deg) translate3d(${-cam.x}px, ${-EYE_Y}px, ${-cam.z}px)` }}
          >
            {/* Sol, plafond, murs */}
            <div className="room__face room__floor" style={{ width: HW * 2, height: depth, transform: `translate(-50%, -50%) translate3d(0, ${H / 2}px, ${-depth / 2}px) rotateX(90deg)` }} />
            <div className="room__face room__ceiling" style={{ width: HW * 2, height: depth, transform: `translate(-50%, -50%) translate3d(0, ${-H / 2}px, ${-depth / 2}px) rotateX(-90deg)` }} />

            {['left', 'right'].map((side) => (
              <div key={side} className={`room__face room__wall room__wall--${side}`}
                style={{ width: depth, height: H, transform: `translate(-50%, -50%) translate3d(${side === 'left' ? -HW : HW}px, 0, ${-depth / 2}px) rotateY(${side === 'left' ? 90 : -90}deg)` }}>
                {onWall(side).map(({ art, i, spot }) => (
                  <Artwork key={art.slug} art={art} index={i} active={view === i} left={leftOf(side, spot.z)}
                    onSelect={onSelect} collectionName={exhibition.name} />
                ))}
              </div>
            ))}

            <div className="room__face room__wall room__wall--back"
              style={{ width: HW * 2, height: H, transform: `translate(-50%, -50%) translateZ(${-depth}px)` }}>
              <p className="room__signature" aria-hidden="true">{exhibition.name}</p>
              {onWall('back').map(({ art, i }) => (
                <Artwork key={art.slug} art={art} index={i} active={view === i} left={HW} big
                  onSelect={onSelect} collectionName={exhibition.name} />
              ))}
            </div>

            {benches.map((z) => <Bench key={z} z={z} />)}

            {/* Mur d'entrée percé d'une grande ouverture (retiré une fois dans la salle).
                Une seule surface plate (4 blocs en 2D à l'intérieur) légèrement avancée : aucune arête commune
                avec les murs, le sol ou le plafond, que certaines cartes graphiques trient mal. */}
            {showPortal && (
              <div className="room__face room__portal-wall"
                style={{ width: PORTAL_W, height: PORTAL_H, transform: `translate3d(${PX0}px, ${PY0}px, ${PORTAL_Z}px)` }}>
                {PORTAL_PIECES.map((pc) => (
                  <div key={`${pc.x}:${pc.y}`} className="room__portal"
                    style={{
                      left: pc.x - PX0,
                      top: pc.y - PY0,
                      width: pc.w,
                      height: pc.h,
                      backgroundSize: `${PORTAL_W}px ${PORTAL_H}px, ${PORTAL_W}px ${PORTAL_H}px, 700px 700px`,
                      backgroundPosition: `${PX0 - pc.x}px ${PY0 - pc.y}px`,
                    }}>
                    {pc.title && (
                      <p className="room__portal-title" aria-hidden="true">
                        <span>Mimiarte · {t('Exposition virtuelle')}</span>
                        {exhibition.name}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="room__vignette" aria-hidden="true" />
    </div>
  );
};

export default Room3D;
