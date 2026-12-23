import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { tk } from '../../lib/i18n/keys';
import { renderMontage, saveMontage } from '../../lib/images/exportMontage';
import useZoomPan from '../../lib/hooks/useZoomPan';
import ArtImage from '../ArtImage';
import { PDP_SIZES } from '../../lib/images/media';
import Icon from '../Icons';
import { matCm, matAllowedFor, FRAME_TONES, FLOAT_FRAME, isFloatingFrame, defaultSelection, nextSelection, describeSelection, findPrice, sizeLabel } from '../../lib/content/printOptions';
import useArtworkOffer from '../../lib/hooks/useArtworkOffer';
import salonIvoire from '../../assets/rooms/salon-ivoire.webp';
import salonGrege from '../../assets/rooms/salon-grege.webp';
import salonSauge from '../../assets/rooms/salon-sauge.webp';
import salonTerracotta from '../../assets/rooms/salon-terracotta.webp';
import salonNuit from '../../assets/rooms/salon-nuit.webp';
import cosyIvoire from '../../assets/rooms/cosy-ivoire.webp';
import cosyGrege from '../../assets/rooms/cosy-grege.webp';
import cosySauge from '../../assets/rooms/cosy-sauge.webp';
import cosyTerracotta from '../../assets/rooms/cosy-terracotta.webp';
import cosyNuit from '../../assets/rooms/cosy-nuit.webp';
import cosyIvoireMur from '../../assets/rooms/cosy-ivoire-mur.webp';
import cosyGregeMur from '../../assets/rooms/cosy-grege-mur.webp';
import cosySaugeMur from '../../assets/rooms/cosy-sauge-mur.webp';
import cosyTerracottaMur from '../../assets/rooms/cosy-terracotta-mur.webp';
import cosyNuitMur from '../../assets/rooms/cosy-nuit-mur.webp';
// (versions « mur nu » du salon chaleureux, sans l’olivier : servent seulement à prolonger le mur vers le haut)
import chambreIvoire from '../../assets/rooms/chambre-ivoire.webp';
import chambreGrege from '../../assets/rooms/chambre-grege.webp';
import chambreSauge from '../../assets/rooms/chambre-sauge.webp';
import chambreTerracotta from '../../assets/rooms/chambre-terracotta.webp';
import chambreNuit from '../../assets/rooms/chambre-nuit.webp';
import salleAMangerIvoire from '../../assets/rooms/salle-a-manger-ivoire.webp';
import salleAMangerGrege from '../../assets/rooms/salle-a-manger-grege.webp';
import salleAMangerSauge from '../../assets/rooms/salle-a-manger-sauge.webp';
import salleAMangerTerracotta from '../../assets/rooms/salle-a-manger-terracotta.webp';
import salleAMangerNuit from '../../assets/rooms/salle-a-manger-nuit.webp';
import bureauIvoire from '../../assets/rooms/bureau-ivoire.webp';
import bureauGrege from '../../assets/rooms/bureau-grege.webp';
import bureauSauge from '../../assets/rooms/bureau-sauge.webp';
import bureauTerracotta from '../../assets/rooms/bureau-terracotta.webp';
import bureauNuit from '../../assets/rooms/bureau-nuit.webp';

// Mise en situation, deux décors :
//   - « Pièce type » : 5 pièces photographiées (générées), chacune en 5 couleurs de mur ; l'œuvre est accrochée
//     au-dessus du meuble de référence, à l'échelle réelle (couleur du mur, format) ;
//   - « Ma pièce » : le visiteur prend ou choisit une photo de chez lui et y place l'œuvre
//     (glisser pour déplacer, poignée ou curseur pour la taille, réglage de la lumière).
//     La photo reste sur l'appareil : elle n'est envoyée nulle part.

export const WALLS = [
  { id: 'ivoire', label: tk('Ivoire'), color: '#ece5d8', light: 1 },
  { id: 'grege', label: tk('Grège'), color: '#cdc1ae', light: 0.98 },
  { id: 'sauge', label: tk('Sauge'), color: '#a7b09a', light: 0.96 },
  { id: 'terracotta', label: tk('Terracotta'), color: '#c07a5a', light: 0.95 },
  { id: 'nuit', label: tk('Bleu nuit'), color: '#26313d', light: 0.82 },
];

// Repères mesurés sur les photos (en % de l'image) : bords gauche / droit du meuble de référence,
// hauteur de son sommet, sa largeur réelle (cm) et l'espace laissé entre le meuble et l'œuvre (cm).
// Sur chaque pièce, les 5 photos ont exactement le même cadrage : seule la peinture change.
// wallPhotos (facultatif) : la même pièce sans les objets qui montent jusqu'en haut de la photo,
// pour prolonger le mur sans étirer ces objets.
export const ROOMS = [
  { id: 'salon', label: tk('Salon moderne'), ref: tk('Canapé'), left: 20.6, right: 78.2, top: 59.1, cm: 220, gap: 25, photos: { ivoire: salonIvoire, grege: salonGrege, sauge: salonSauge, terracotta: salonTerracotta, nuit: salonNuit } },
  { id: 'cosy', label: tk('Salon chaleureux'), ref: tk('Canapé'), left: 22.5, right: 78.3, top: 55.1, cm: 220, gap: 25, photos: { ivoire: cosyIvoire, grege: cosyGrege, sauge: cosySauge, terracotta: cosyTerracotta, nuit: cosyNuit }, wallPhotos: { ivoire: cosyIvoireMur, grege: cosyGregeMur, sauge: cosySaugeMur, terracotta: cosyTerracottaMur, nuit: cosyNuitMur } },
  { id: 'chambre', label: tk('Chambre'), ref: tk('Tête de lit'), left: 21.1, right: 79.1, top: 51.2, cm: 200, gap: 20, photos: { ivoire: chambreIvoire, grege: chambreGrege, sauge: chambreSauge, terracotta: chambreTerracotta, nuit: chambreNuit } },
  { id: 'salle', label: tk('Salle à manger'), ref: tk('Buffet'), left: 25.4, right: 74.9, top: 56.6, cm: 180, gap: 25, photos: { ivoire: salleAMangerIvoire, grege: salleAMangerGrege, sauge: salleAMangerSauge, terracotta: salleAMangerTerracotta, nuit: salleAMangerNuit } },
  { id: 'bureau', label: tk('Bureau'), ref: tk('Bureau'), left: 33.1, right: 67.2, top: 63.4, cm: 160, gap: 50, photos: { ivoire: bureauIvoire, grege: bureauGrege, sauge: bureauSauge, terracotta: bureauTerracotta, nuit: bureauNuit } },
];


// Appartements : 5 styles × 5 pièces. Les photos des nouveaux styles sont servies depuis /rooms (chargées à la demande) ;
// le style Moderne reprend les 4 pièces d'origine (+ cuisine) et Chaleureux le salon chaleureux d'origine.
const PUBLIC_ROOM = (key) => Object.fromEntries(WALLS.map((w) => [w.id, `${process.env.PUBLIC_URL}/rooms/${key}-${w.id}.webp`]));
const ROOM_LABELS = { salon: [tk('Salon'), tk('Canapé')], chambre: [tk('Chambre'), tk('Tête de lit')], 'salle-a-manger': [tk('Salle à manger'), tk('Buffet')], bureau: [tk('Bureau'), tk('Bureau')], cuisine: [tk('Cuisine'), tk('Plan de travail')] };
// Repères mesurés sur chaque photo (voir ci-dessus) : meuble de référence, largeur réelle, espace au-dessus.
// ceil : bande de plafond visible en haut de la photo (% de sa hauteur) ; l'œuvre ne doit pas y monter.
const MEASURES = {
  'chaleureux-bureau': { left: 30.6, right: 68.8, top: 63.5, cm: 160, gap: 50, ceil: 5 },
  'chaleureux-chambre': { left: 19.3, right: 80.7, top: 48.1, cm: 200, gap: 20, ceil: 3.5 },
  'chaleureux-cuisine': { left: 16.4, right: 83.9, top: 55.9, cm: 240, gap: 35, ceil: 4 },
  'chaleureux-salle-a-manger': { left: 28.8, right: 70.4, top: 61.2, cm: 180, gap: 25, ceil: 4 },
  'cosy-bureau': { left: 31.7, right: 68.5, top: 58.9, cm: 160, gap: 50 },
  'cosy-chambre': { left: 20.9, right: 80.3, top: 48.1, cm: 200, gap: 20 },
  'cosy-cuisine': { left: 22.0, right: 79.0, top: 57.4, cm: 240, gap: 35 },
  // gap 62 : le tableau passe au-dessus du vase de pampa (≈ 54 cm au-dessus du buffet).
  'cosy-salle-a-manger': { left: 29.4, right: 71.0, top: 59.3, cm: 180, gap: 62 },
  'cosy-salon': { left: 21.9, right: 80.8, top: 58.6, cm: 220, gap: 25, ceil: 3 },
  'design-bureau': { left: 27.9, right: 74.8, top: 64.4, cm: 160, gap: 50 },
  'design-chambre': { left: 21.8, right: 78.3, top: 50.2, cm: 200, gap: 20 },
  'design-cuisine': { left: 14.2, right: 87.1, top: 58.6, cm: 240, gap: 35, ceil: 7 },
  'design-salle-a-manger': { left: 30.2, right: 70.8, top: 59.3, cm: 180, gap: 25, ceil: 7.5 },
  'design-salon': { left: 26.4, right: 73.9, top: 63.4, cm: 220, gap: 25, ceil: 6.5 },
  'industriel-bureau': { left: 30.7, right: 70.1, top: 60.6, cm: 160, gap: 50 },
  'industriel-chambre': { left: 39.2, right: 62.1, top: 52.6, cm: 160, gap: 20, ceil: 5.5 },
  'industriel-cuisine': { left: 27.6, right: 73.5, top: 55.3, cm: 240, gap: 35 },
  // gap 62 : au-dessus des branches du vase posé sur le buffet (≈ 58 cm).
  'industriel-salle-a-manger': { left: 29.5, right: 71.8, top: 59.0, cm: 180, gap: 62 },
  'industriel-salon': { left: 26.5, right: 74.6, top: 59.0, cm: 220, gap: 25 },
  'moderne-cuisine': { left: 19.8, right: 79.6, top: 62.7, cm: 240, gap: 35, ceil: 5.5 },
};
const room = (style, id, extra = {}) => ({ id, style, label: ROOM_LABELS[id][0], ref: ROOM_LABELS[id][1], photos: PUBLIC_ROOM(`${style}-${id}`), ...MEASURES[`${style}-${id}`], ...extra });
const legacy = (r, id) => ({ ...r, id, style: 'moderne', label: ROOM_LABELS[id][0] });

export const STYLES = [
  { id: 'moderne', label: tk('Moderne'), rooms: [legacy(ROOMS[0], 'salon'), legacy(ROOMS[2], 'chambre'), legacy(ROOMS[3], 'salle-a-manger'), legacy(ROOMS[4], 'bureau'), room('moderne', 'cuisine')] },
  { id: 'chaleureux', label: tk('Chaleureux'), rooms: [{ ...ROOMS[1], id: 'salon', style: 'chaleureux', label: tk('Salon') }, room('chaleureux', 'chambre'), room('chaleureux', 'salle-a-manger'), room('chaleureux', 'bureau'), room('chaleureux', 'cuisine')] },
  { id: 'cosy', label: tk('Cosy'), rooms: ['salon', 'chambre', 'salle-a-manger', 'bureau', 'cuisine'].map((id) => room('cosy', id)) },
  { id: 'industriel', label: tk('Industriel'), rooms: ['salon', 'chambre', 'salle-a-manger', 'bureau', 'cuisine'].map((id) => room('industriel', id)) },
  { id: 'design', label: tk('Design'), rooms: ['salon', 'chambre', 'salle-a-manger', 'bureau', 'cuisine'].map((id) => room('design', id)) },
];

const ROOM_RATIO = 1920 / 1072;

// Échelle et position de l'œuvre pour une pièce donnée.
const roomScale = (room) => {
  const cm = (room.right - room.left) / room.cm;                 // % de largeur pour 1 cm
  const cmH = cm * ROOM_RATIO;                                    // % de hauteur pour 1 cm
  return { cm, cmH, bottom: 100 - (room.top - room.gap * cmH), center: (room.left + room.right) / 2 };
};


// Dimensions réelles (cm) selon le grand côté choisi et les proportions de l'œuvre.
export const dimensionsFor = (ratio, long) => (ratio >= 1
  ? { w: long, h: Math.round(long / ratio) }
  : { w: Math.round(long * ratio), h: long });

export { matCm, matAllowedFor };   // règle commune (lib/content/printOptions)

// Réglages par défaut de l'œuvre posée sur la photo (en % de la photo).
// tiltX / tiltY : inclinaison verticale / horizontale (degrés, en perspective), rotate : rotation dans le plan.
export const DEFAULT_PHOTO_ROOM = { photo: null, ratio: 4 / 3, width: 1920, x: 50, y: 36, size: 26, light: 1, tiltX: 0, tiltY: 0, rotate: 0, frameCode: null };   // cadre choisi (code de l'offre), gardé d'une œuvre à l'autre quand il existe


// Réglages de perspective proposés dans « Ma pièce » (mur photographié de biais, mur pas droit, photo penchée).
const ANGLES = [
  { key: 'tiltY', label: tk('Inclinaison horizontale'), min: -60, max: 60, hint: tk('mur vu de côté') },
  { key: 'tiltX', label: tk('Inclinaison verticale'), min: -45, max: 45, hint: tk('mur vu d’en haut ou d’en bas') },
  { key: 'rotate', label: tk('Rotation'), min: -30, max: 30, hint: tk('photo ou mur penché') },
];
const artTransform = (r) =>
  `translate(-50%, -50%) perspective(140cqw) rotateX(${-(r.tiltX ?? 0)}deg) rotateY(${r.tiltY ?? 0}deg) rotate(${r.rotate ?? 0}deg)`;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// ------------------------------------------------------------------ Pièce type
// Une photo montre le mur jusqu'à ≈ 2 m du sol. Si l'œuvre choisie monte plus haut (grand format),
// la scène « recule » : on ajoute du mur au-dessus de la photo, en étirant une bande de mur
// (mur uni, lignes verticales), sans jamais changer l'échelle de l'œuvre.
const HEADROOM = 7;                    // marge gardée au-dessus de l'œuvre (% de la hauteur de photo)
const CEIL_MARGIN = 4;                 // marge sous le plafond visible (% de la hauteur de photo)
const MIN_GAP = 8;                     // écart minimal entre le meuble et le bas de l'œuvre (cm)

// frameTone : 'black' | 'wood' | 'darkwood' | 'white' | 'none' ; mat : passe-partout autour de l'image.
// format : { long } en cm, + label (taille vendue affichée) ou hidden (œuvre pas encore en vente : pas de taille annoncée).
// Par défaut (exposition) : cadre noir avec passe-partout.
// floating : toile en cadre flottant (baguette + joint creux sombre, à l'échelle, voir FLOAT_FRAME).
// zoom (facultatif) : { style, handlers, badge } fournis par useZoomPan — zoom direct à la molette dans « Chez moi ».
export const ModelRoom = ({ artwork, room, wall, format, light = 1, sceneRef, frameTone = 'black', mat = true, floating = false, zoom }) => {
  const t = useT();
  const { w, h } = dimensionsFor(artwork.ratio, format.long);
  const { cm, cmH, bottom: hung, center } = roomScale(room);
  // Photo avec plafond visible : un grand format descend vers le meuble (jusqu'à MIN_GAP cm) plutôt que d'entrer dans le plafond.
  const ceiling = 100 - (room.ceil ?? 0) - CEIL_MARGIN;
  const lowest = hung - (room.gap - MIN_GAP) * cmH;
  const bottom = room.ceil && hung + h * cmH > ceiling ? Math.max(lowest, ceiling - h * cmH) : hung;
  const artTop = bottom + h * cmH;                                // haut de l'œuvre, en % de la photo
  const extra = Math.max(0, artTop + HEADROOM - 100);             // mur à ajouter au-dessus (% de la photo)
  const total = 100 + extra;
  const ratio = ROOM_RATIO * (100 / total);
  const photo = room.photos[wall.id];
  // Photos de la pièce : celle du mur choisi, puis chaque couleur déjà montrée (fondu entre deux couleurs). Avant, les
  // 5 couleurs étaient dans la page dès l'arrivée : superposées au même endroit, « lazy » ne les retenait pas et la fiche
  // téléchargeait 15 photos (≈ 1,5 Mo sur mobile) pour 3 affichées (audit conversion du 23/12/2026).
  const [shownWalls, setShownWalls] = useState(() => [wall.id]);
  useEffect(() => { setShownWalls((list) => (list.includes(wall.id) ? list : [...list, wall.id])); }, [wall.id]);

  return (
    <div className={`situ__scene situ__scene--photo ${zoom ? 'is-zoomable' : ''} ${zoom?.zoomed ? 'is-zoomed' : ''}`} ref={sceneRef}
      style={{ '--cm': cm, '--ratio': ratio, aspectRatio: ratio }} {...(zoom?.handlers ?? {})}
      onDragStart={(e) => e.preventDefault()}>
      <div className="situ__zoomlayer" style={zoom?.style}>
      {extra > 0 && (
        <div className="situ__ext" style={{ height: `${((extra + 12) / total) * 100}%` }} aria-hidden="true">
          <img src={room.wallPhotos?.[wall.id] ?? photo} alt="" draggable={false} />
        </div>
      )}
      <div className={`situ__photo ${extra > 0 ? 'is-extended' : ''}`} style={{ height: `${(100 / total) * 100}%` }}>
        {WALLS.filter((wl) => wl.id === wall.id || shownWalls.includes(wl.id)).map((wl) => (
          <img key={`${room.id}-${wl.id}`} src={room.photos[wl.id]} alt="" aria-hidden="true" draggable={false}
            className={`situ__room ${wl.id === wall.id ? 'is-active' : 'no-export'}`} loading={wl.id === wall.id ? 'eager' : 'lazy'} />
        ))}
        <div key={artwork.slug} className={`situ__art situ__art--photo situ__art--frame-${frameTone} ${mat ? '' : 'situ__art--nomat'} ${floating ? 'situ__art--float' : ''}`}
          style={{ '--w': w, '--h': h, '--r': artwork.ratio, '--mat': matCm(Math.max(w, h)), '--fj': FLOAT_FRAME.jointCm, '--fb': FLOAT_FRAME.baguetteCm, left: `${center}%`, bottom: `${bottom}%`, filter: `brightness(${wall.light * light})` }}>
          {/* Vignettes (srcset) hors de la page « Voir chez vous » zoomable et exportable : là, toujours l'image pleine taille. */}
          <ArtImage image={artwork.image} placeholder={artwork.placeholder} framing={artwork.framing}
            srcSet={zoom ? undefined : artwork.srcSet} sizes={PDP_SIZES}
            alt={t('{title}, mis en situation : {room}', { title: artwork.title, room: t(room.label).toLowerCase() })} className={`situ__canvas art-var-${artwork.variant}`} />
        </div>
      </div>
      </div>
      {zoom?.badge}
      <p className="situ__scale no-export" aria-hidden="true">
        {t(room.ref)} {room.cm} cm{format.hidden ? '' : ` · ${t('œuvre {size}', { size: format.label ?? `${w} × ${h} cm` })}`}
      </p>
    </div>
  );
};

// ------------------------------------------------------------------ Ma pièce
const PhotoRoom = ({ artwork, room, onChange, onPick, sceneRef: boxRef, frameTone, withMat, zoom }) => {
  const t = useT();
  const drag = useRef(null);
  const [dragOver, setDragOver] = useState(false);

  // Déplacement (glisser l'œuvre) et redimensionnement (poignée), à la souris comme au doigt.
  const startDrag = (kind) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* pointeur déjà relâché */ }
    drag.current = { kind, x0: e.clientX, y0: e.clientY, start: { ...room } };
  };
  const onMove = (e) => {
    const d = drag.current;
    const box = boxRef.current?.getBoundingClientRect();
    if (!d || !box) return;
    const k = zoom?.scale ?? 1;   // zoomé : un même geste déplace moins l'œuvre
    const dx = ((e.clientX - d.x0) / (box.width * k)) * 100;
    const dy = ((e.clientY - d.y0) / (box.height * k)) * 100;
    if (d.kind === 'move') onChange({ x: clamp(d.start.x + dx, 0, 100), y: clamp(d.start.y + dy, 0, 100) });
    else onChange({ size: clamp(d.start.size + dx * 2, 6, 90) });
  };
  const endDrag = () => { drag.current = null; };

  if (!room.photo) {
    return (
      <div className={`myroom-empty ${dragOver ? 'is-dragover' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) onPick(f); }}>
        <span className="myroom-empty__icon"><Icon name="camera" size={34} /></span>
        <h3>{t('Voyez l’œuvre chez vous')}</h3>
        <p>{t('Prenez en photo le mur où vous l’imaginez, puis placez-y l’œuvre du bout du doigt.')}</p>
        <label className="btn btn--gold">
          <Icon name="camera" size={18} /> {t('Prendre ou choisir une photo')}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
        </label>
        <small>{t('Votre photo reste sur votre appareil : elle n’est envoyée nulle part.')}</small>
      </div>
    );
  }

  return (
    <div className={`myroom ${zoom?.zoomed ? 'is-zoomed' : ''}`} ref={boxRef}
      style={{ '--photo-ratio': room.ratio, aspectRatio: room.ratio }}
      onPointerDown={(e) => { if (!drag.current) zoom?.handlers.onPointerDown(e); }}
      onPointerMove={(e) => { if (drag.current) onMove(e); else zoom?.handlers.onPointerMove(e); }}
      onPointerUp={(e) => { endDrag(); zoom?.handlers.onPointerUp(e); }}
      onPointerCancel={(e) => { endDrag(); zoom?.handlers.onPointerUp(e); }}
      onDoubleClick={(e) => { if (!e.target.closest('.myroom__art')) zoom?.handlers.onDoubleClick(e); }}
      onDragStart={(e) => e.preventDefault()}>
      <div className="situ__zoomlayer" style={zoom?.style}>
      <img src={room.photo} alt={t('Votre pièce')} className="myroom__photo" draggable={false} />
      <div
        className={`myroom__art myroom__art--frame-${frameTone} ${withMat ? '' : 'myroom__art--nomat'}`}
        style={{ left: `${room.x}%`, top: `${room.y}%`, '--aw': room.size, '--matk': 0.06 * Math.max(1, 1 / artwork.ratio), aspectRatio: artwork.ratio, filter: `brightness(${room.light})`, transform: artTransform(room) }}
        onPointerDown={startDrag('move')}
        role="img"
        aria-label={t('{title} placé sur votre photo — faites glisser pour le déplacer', { title: artwork.title })}
      >
        <ArtImage image={artwork.image} placeholder={artwork.placeholder} framing={artwork.framing}
          className={`myroom__canvas art-var-${artwork.variant}`} />
        <span className="myroom__handle no-export" onPointerDown={startDrag('resize')} aria-hidden="true" />
      </div>
      </div>
      {zoom?.badge}
      <p className="myroom__tip no-export" aria-hidden="true">{t('Glissez l’œuvre pour la placer · tirez le coin pour l’agrandir · réglez la perspective pour suivre le mur')}</p>
    </div>
  );
};

// ------------------------------------------------------------------ Vue complète
const SituationView = ({ artwork, room, onRoomChange }) => {
  const t = useT();
  const { money, locale } = useFormat();
  const formatPrice = (v) => (v == null ? null : money(v));
  // Décor choisi, gardé dans « room » (mémorisé par la page) : on le retrouve en revenant d'une fiche œuvre.
  const [scene, setSceneState] = useState(room.scene ?? (room.photo ? 'photo' : 'model'));
  const [styleId, setStyleIdState] = useState(STYLES.some((st) => st.id === room.styleId) ? room.styleId : 'moderne');
  const style = STYLES.find((st) => st.id === styleId);
  const [roomId, setRoomIdState] = useState(style.rooms.some((r) => r.id === room.roomTypeId) ? room.roomTypeId : 'salon');
  const roomType = style.rooms.find((r) => r.id === roomId) ?? style.rooms[0];
  const [wall, setWallState] = useState(WALLS.find((w) => w.id === room.wallId) ?? WALLS[0]);
  const [modelLight, setModelLightState] = useState(room.modelLight ?? 1);   // luminosité de l'œuvre dans la pièce type (en plus du réglage du mur)
  const setScene = (v) => { setSceneState(v); onRoomChange((r) => ({ ...r, scene: v })); };
  const setRoomType = (v) => { setRoomIdState(v.id); onRoomChange((r) => ({ ...r, roomTypeId: v.id })); };
  // Changer de style garde la même pièce (le salon moderne devient le salon industriel…).
  const setStyle = (id) => { setStyleIdState(id); onRoomChange((r) => ({ ...r, styleId: id })); };
  const setWall = (v) => { setWallState(v); onRoomChange((r) => ({ ...r, wallId: v.id })); };
  const setModelLight = (v) => { setModelLightState(v); onRoomChange((r) => ({ ...r, modelLight: v })); };
  const dark = wall.id === 'nuit' || wall.id === 'terracotta';
  const update = (patch) => onRoomChange((r) => ({ ...r, ...patch }));
  // Options réelles de l'œuvre (comme la fiche produit) : on ne montre que ce qui peut être commandé.
  const { offer, loading: offerLoading } = useArtworkOffer(artwork.slug);
  const sellable = Boolean(offer?.supports?.length);
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (!sellable) { setSel(null); return; }
    // Version de base, en gardant si possible le cadre et le passe-partout choisis sur l'œuvre précédente.
    const base = defaultSelection(offer);
    // Retour sur la même œuvre : on reprend exactement la configuration choisie.
    if (room.selection?.slug === artwork.slug) { setSel(nextSelection(offer, base, room.selection.sel)); return; }
    // Seulement sur le même support : un « noir » sur papier (cadre classique) n'est pas un « noir » sur toile (cadre flottant, plus cher).
    const samePref = room.supportCode === base.support;
    const pref = samePref ? { ...(room.frameCode ? { frame: room.frameCode } : {}), ...(room.matCode !== undefined ? { mat: room.matCode } : {}) } : {};
    setSel(nextSelection(offer, base, { ...pref, support: base.support }));
  }, [offer]);   // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (patch) => {
    const next = nextSelection(offer, sel, patch);
    setSel(next);
    update({ supportCode: next.support, frameCode: next.frame, matCode: next.mat, selection: { slug: artwork.slug, sel: next } });   // préférence gardée pour l'œuvre suivante
  };
  const d = sellable && sel ? describeSelection(offer, sel) : null;
  const frameTone = d ? FRAME_TONES[sel.frame] ?? 'black' : 'black';
  const withMat = Boolean(d && sel.mat);
  const floating = Boolean(d) && isFloatingFrame(sel.support, frameTone, withMat);
  const longCm = d?.size ? Math.max(d.size.widthCm, d.size.heightCm) : 90;
  const format = d?.size ? { long: longCm, label: d.dimensions } : { long: longCm, hidden: true };
  const price = d ? findPrice(offer, sel) : null;
  const buyUrl = d
    ? `/artworks/${artwork.slug}?${new URLSearchParams({ support: sel.support, size: sel.size, frame: sel.frame, ...(sel.mat ? { mat: sel.mat } : {}) })}`
    : `/artworks/${artwork.slug}`;

  const options = offerLoading ? null : !d ? (
    <p className="situ__soon">{t('Cette œuvre n’est pas encore disponible à la vente : elle est présentée dans son cadre noir, sans taille annoncée.')}</p>
  ) : (
    <>
      {offer.supports.length > 1 && (
        <fieldset className="situ__group">
          <legend>{t('Support')}</legend>
          <div className="situ__chips">
            {offer.supports.map((sp) => (
              <button key={sp.code} type="button" className={`situ__format ${sp.code === sel.support ? 'is-active' : ''}`}
                aria-pressed={sp.code === sel.support} onClick={() => choose({ support: sp.code })}>{t(sp.label)}</button>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="situ__group situ__frames">
        <legend>{t('Cadre')} <span className="situ__picked">· {t(d.frame?.label)}</span></legend>
        <div className="situ__chips">
          {d.support.frames.map((f) => {
            const tone = FRAME_TONES[f.code] ?? 'none';
            return (
              <button key={f.code} type="button" className={`situ__frame ${f.code === sel.frame ? 'is-active' : ''}`}
                aria-pressed={f.code === sel.frame} title={t(f.label)} onClick={() => choose({ frame: f.code })}>
                <span className={`pdp__swatch pdp__swatch--${tone}`} aria-hidden="true" />
                <span className="sr-only">{t(f.label)}</span>
              </button>
            );
          })}
        </div>
        {d.size?.matAllowed && d.support.mats.length > 0 && (
          <label className="situ__check">
            <input type="checkbox" checked={withMat} onChange={(e) => choose({ mat: e.target.checked ? d.support.mats[0].code : null })} />
            <span>{t(d.support.mats[0].label)}</span>
          </label>
        )}
      </fieldset>
    </>
  );
  const sizes = d && scene === 'model' && (
    <fieldset className="situ__group">
      <legend>{t('Format')}</legend>
      <div className="situ__chips">
        {d.support.sizes.map((z) => (
          <button key={z.code} type="button" className={`situ__format ${z.code === sel.size ? 'is-active' : ''}`}
            aria-pressed={z.code === sel.size} onClick={() => choose({ size: z.code })}>
            {sizeLabel(z, locale)}
          </button>
        ))}
      </div>
    </fieldset>
  );
  const summary = d && (
    <div className="situ__offer">
      <span>{t(d.summary)}</span>
      {/* L'action principale de la vue : acheter exactement ce qui est montré */}
      <Link to={buyUrl} className="btn btn--gold situ__buy" aria-label={price != null ? t('Acheter ce modèle pour {price}', { price: formatPrice(price) }) : t('Acheter ce modèle')}>
        <Icon name="cart" size={18} />
        <span className="situ__buy-text">{t('Acheter')}{price != null && <strong> · {formatPrice(price)}</strong>}</span>
      </Link>
    </div>
  );
  const sceneRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  // Fabrique l'image de la mise en situation affichée, en haute définition (résolution de la photo d'origine),
  // pour l'aperçu (sans télécharger) ou le téléchargement direct. L'aperçu réutilise la même image.
  const [preview, setPreview] = useState(null);   // { url, blob, title }
  const render = async (opts = {}) => {
    const blob = await renderMontage(sceneRef.current, {
      width: opts.width ?? (scene === 'photo' ? room.width : 1920),
      caption: d ? `« ${artwork.title} » · ${d.summary}` : `« ${artwork.title} »`,
      warp: scene === 'photo' ? sceneRef.current.querySelector('.myroom__art') : null,
    });
    return { blob, title: `${artwork.title}-${scene === 'photo' ? 'chez-moi' : `${styleId}-${roomType.id}-${wall.id}`}` };
  };
  const run = (mode) => async () => {
    if (!sceneRef.current || saving) return;
    await unzoom();
    setSaving(mode);
    setSaveError(null);
    try {
      const shot = await render();
      if (mode === 'preview') setPreview({ ...shot, url: URL.createObjectURL(shot.blob) });
      else saveMontage(shot.blob, shot.title);
    } catch {
      setSaveError(mode === 'preview' ? t('L’aperçu n’a pas pu être préparé. Réessayez dans un instant.') : t('Le téléchargement n’a pas abouti. Réessayez dans un instant.'));
    } finally {
      setSaving(false);
    }
  };
  const closePreview = () => setPreview((p) => { if (p) URL.revokeObjectURL(p.url); return null; });
  // Zoom direct sur la scène (molette, deux doigts, double-clic) ; vue entière à chaque changement d'œuvre ou de décor.
  const zp = useZoomPan(sceneRef, { deps: [artwork.slug, scene, roomType.id, styleId, room.photo] });
  const zoom = {
    style: zp.style,
    handlers: zp.handlers,
    zoomed: zp.zoomed,
    scale: zp.view.scale,
    badge: zp.zoomed ? (
      <div className="situ__zoombadge no-export">
        <span>{Math.round(zp.view.scale * 100)} %</span>
        <button type="button" onClick={(e) => { e.stopPropagation(); zp.reset(); }} onPointerDown={(e) => e.stopPropagation()}>{t('Vue entière')}</button>
      </div>
    ) : null,
  };
  // Les images téléchargées et l'aperçu montrent toujours la vue entière.
  const unzoom = async () => {
    if (!zp.zoomed) return;
    zp.reset();
    await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
  };

  // Lecture de la photo en local (URL temporaire), avec ses proportions.
  const pickPhoto = (file) => {
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      onRoomChange((r) => {
        if (r.photo) URL.revokeObjectURL(r.photo);
        return { ...r, photo: url, ratio: img.naturalWidth / img.naturalHeight, width: Math.min(img.naturalWidth, 3000) };
      });
      setScene('photo');
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  return (
    <div className={`situ ${dark && scene === 'model' ? 'situ--dark' : ''}`} style={{ '--wall': wall.color }}>
      {scene === 'model'
        ? <ModelRoom artwork={artwork} room={roomType} wall={wall} format={format} light={modelLight} sceneRef={sceneRef}
            frameTone={frameTone} mat={withMat} floating={floating} zoom={zoom} />
        : <PhotoRoom artwork={artwork} room={room} onChange={update} onPick={pickPhoto} sceneRef={sceneRef} frameTone={frameTone} withMat={withMat} zoom={zoom} />}

      <div className="situ__controls">
        <div className="situ__scenes" role="group" aria-label={t('Décor')}>
          <button type="button" className={scene === 'model' ? 'is-active' : ''} aria-pressed={scene === 'model'} onClick={() => setScene('model')}>
            <Icon name="sofa" size={16} /> {t('Pièce type')}
          </button>
          <button type="button" className={scene === 'photo' ? 'is-active' : ''} aria-pressed={scene === 'photo'} onClick={() => setScene('photo')}>
            <Icon name="camera" size={16} /> {t('Ma pièce')}
          </button>
        </div>

        {scene === 'model' && (
          <>
            {options}
            <fieldset className="situ__group">
              <legend>{t('Style d’appartement')}</legend>
              <div className="situ__chips situ__styles">
                {STYLES.map((st) => (
                  <button key={st.id} type="button" className={`situ__format ${st.id === styleId ? 'is-active' : ''}`}
                    aria-pressed={st.id === styleId} onClick={() => setStyle(st.id)}>{t(st.label)}</button>
                ))}
              </div>
            </fieldset>
            <fieldset className="situ__group">
              <legend>{t('Pièce')}</legend>
              <div className="situ__rooms">
                {style.rooms.map((rm) => (
                  <button key={`${styleId}-${rm.id}`} type="button" className={`situ__roomchip ${rm.id === roomType.id ? 'is-active' : ''}`}
                    aria-pressed={rm.id === roomType.id} onClick={() => setRoomType(rm)}>
                    <img src={rm.photos[wall.id]} alt="" aria-hidden="true" loading="lazy" />
                    <span>{t(rm.label)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="situ__group">
              <legend>{t('Couleur du mur')}</legend>
              <div className="situ__chips">
                {WALLS.map((wl) => (
                  <button key={wl.id} type="button" className={`situ__swatch ${wl.id === wall.id ? 'is-active' : ''}`}
                    style={{ '--c': wl.color }} aria-pressed={wl.id === wall.id} onClick={() => setWall(wl)}>
                    <span className="sr-only">{t(wl.label)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            {sizes}
            <label className="situ__range">
              <span>{t('Lumière')}</span>
              <input type="range" min="0.55" max="1.25" step="0.01" value={modelLight} onChange={(e) => setModelLight(Number(e.target.value))} />
            </label>
          </>
        )}

        {scene === 'photo' && room.photo && (
          <>
            {options}
            <div className="situ__pair">
            <label className="situ__range">
              <span>{t('Taille')}</span>
              <input type="range" min="6" max="90" step="0.5" value={room.size} onChange={(e) => update({ size: Number(e.target.value) })} />
            </label>
            <label className="situ__range">
              <span>{t('Lumière')}</span>
              <input type="range" min="0.55" max="1.25" step="0.01" value={room.light} onChange={(e) => update({ light: Number(e.target.value) })} />
            </label>
            </div>
            <details className="situ__angles" open={ANGLES.some((a) => room[a.key]) || undefined}>
              <summary>
                {t('Perspective')}
                {ANGLES.some((a) => room[a.key])
                  ? <button type="button" className="situ__reset" onClick={(e) => { e.preventDefault(); update({ tiltX: 0, tiltY: 0, rotate: 0 }); }}>{t('Redresser')}</button>
                  : null}
              </summary>
              {ANGLES.map((a) => (
                <label key={a.key} className="situ__angle" title={t(a.hint)}>
                  <span>{t(a.label)} <output>{Math.round(room[a.key] ?? 0)}°</output></span>
                  <input type="range" min={a.min} max={a.max} step="0.5" value={room[a.key] ?? 0}
                    onChange={(e) => update({ [a.key]: Number(e.target.value) })}
                    onDoubleClick={() => update({ [a.key]: 0 })}
                    aria-valuetext={t('{n} degrés', { n: Math.round(room[a.key] ?? 0) })} />
                </label>
              ))}
            </details>
            <div className="situ__photo-actions">
              <label className="situ__format">
                {t('Changer de photo')}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pickPhoto(f); }} />
              </label>
              <button type="button" className="situ__format" onClick={() => { URL.revokeObjectURL(room.photo); update({ photo: null }); }}>
                {t('Retirer')}
              </button>
            </div>
          </>
        )}

        {(scene === 'model' || room.photo) && (
          <>
            {summary}
            <div className="situ__outputs">
              <button type="button" className="situ__format situ__preview-btn" onClick={run('preview')} disabled={Boolean(saving)}>
                <Icon name="eye" size={17} /> {saving === 'preview' ? t('Préparation…') : t('Aperçu')}
              </button>
              <button type="button" className="situ__format situ__preview-btn situ__download" onClick={run('download')} disabled={Boolean(saving)}>
                <Icon name="download" size={17} /> {saving === 'download' ? t('Préparation…') : t('Télécharger')}
              </button>
            </div>
            {saveError && <small className="situ__error" role="alert">{saveError}</small>}
          </>
        )}
      </div>
      {preview && <MontagePreview preview={preview} onClose={closePreview} onSave={() => saveMontage(preview.blob, preview.title)} />}
    </div>
  );
};

// Aperçu plein écran du montage, exactement tel qu'il sera téléchargé (sans poignée ni astuce, avec la signature).
const MontagePreview = ({ preview, onClose, onSave }) => {
  const t = useT();
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="montage" role="dialog" aria-modal="true" aria-label={t('Aperçu du montage')} onClick={onClose}>
      <figure className="montage__stage" onClick={(e) => e.stopPropagation()}>
        <img src={preview.url} alt={t('Aperçu de votre montage')} />
        <figcaption className="montage__bar">
          <span>{t('Aperçu : c’est l’image que vous téléchargerez.')}</span>
          <span className="montage__actions">
            <button type="button" className="situ__format" onClick={onClose}>{t('Retoucher')}</button>
            <button type="button" className="btn btn--gold" onClick={onSave}><Icon name="download" size={17} /> {t('Télécharger')}</button>
          </span>
        </figcaption>
      </figure>
      <button ref={closeRef} type="button" className="montage__close" onClick={onClose} aria-label={t('Fermer l’aperçu')}><Icon name="close" /></button>
    </div>,
    document.body,
  );
};

export default SituationView;
