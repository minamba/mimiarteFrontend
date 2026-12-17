import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, SRGBColorSpace, ACESFilmicToneMapping,
  TextureLoader, CanvasTexture, RepeatWrapping, ClampToEdgeWrapping,
  PlaneGeometry, BoxGeometry, CylinderGeometry, DoubleSide,
  MeshStandardMaterial, MeshBasicMaterial, Mesh, Group,
  HemisphereLight, AmbientLight, SpotLight, Object3D,
  Raycaster, Vector2, Vector3, AdditiveBlending, MathUtils, BackSide,
  SphereGeometry, TubeGeometry, CatmullRomCurve3, Sprite, SpriteMaterial, PMREMGenerator,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCanvas } from 'html-to-image';
import { normalizeFraming } from '../../../lib/images/framing';
import { matAllowedFor } from '../../../lib/content/printOptions';
import solUrl from '../../../assets/museum/sol.webp';
import murUrl from '../../../assets/museum/mur.webp';
import plafondUrl from '../../../assets/museum/plafond.webp';

// Salle d'exposition en WebGL (three.js) : la carte graphique dessine la scène comme un jeu vidéo.
// Mémoire maîtrisée (textures de taille fixe, résolution plafonnée), éclairage réel (un spot par œuvre),
// et l'image n'est redessinée que lorsque quelque chose bouge.
//
// Repère : 1 unité = 1 px de l'ancienne salle CSS. y vers le haut, la caméra regarde vers -z.

const HW = 700;                // demi-largeur de la salle
const H = 760;                 // hauteur sous plafond (sol à -380, plafond à +380)
const FLOOR = -H / 2;
const EYE = 20;                // hauteur des yeux
const ART_Y = 30;              // hauteur du centre des œuvres
const FIRST_Z = 650;
const GAP = 1000;
const VIEW = 900;              // distance de contemplation devant une œuvre
const MOVE_MS = 1500;          // même durée que le reste de la page

// Position de chaque œuvre : en vis-à-vis sur les murs, la dernière au fond.
const layoutRoom = (count) => {
  const onWalls = Math.max(0, count - 1);
  const pairs = Math.max(1, Math.ceil(onWalls / 2));
  const depth = FIRST_Z + (pairs - 1) * GAP + 1000;
  const spots = Array.from({ length: count }, (_, i) => {
    if (i === count - 1) return { wall: 'back', z: -depth };
    return { wall: i % 2 === 0 ? 'left' : 'right', z: -(FIRST_Z + Math.floor(i / 2) * GAP) };
  });
  const benches = Array.from({ length: pairs }, (_, k) => -(FIRST_Z + GAP / 2 + k * GAP));
  return { depth, spots, benches };
};

// Caméra (x, z, orientation en radians) pour chaque vue.
const cameraFor = (view, layout) => {
  if (view === 'intro') return { x: 0, z: 700, yaw: 0 };   // juste devant l'entrée : la salle remplit l'écran
  if (view === 'overview') return { x: 0, z: 420, yaw: 0 };
  const spot = layout.spots[view];
  if (!spot) return { x: 0, z: 420, yaw: 0 };
  if (spot.wall === 'left') return { x: -HW + VIEW, z: spot.z, yaw: Math.PI / 2 };
  if (spot.wall === 'right') return { x: HW - VIEW, z: spot.z, yaw: -Math.PI / 2 };
  return { x: 0, z: spot.z + VIEW + 80, yaw: 0 };
};

const artSize = (ratio, big) => {
  const h = Math.min(big ? 440 : 380, (big ? 640 : 520) / ratio);
  return { w: Math.round(h * ratio), h: Math.round(h) };
};

// Courbe d'accélération proche de cubic-bezier(0.65, 0.05, 0.25, 1).
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

// Niveau de qualité selon l'appareil : « léger » sur téléphone et petites machines.
// Léger = pas de spots dynamiques (le halo peint suffit), pas d'anticrénelage, résolution 1×.
export const detectQuality = () => {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory;          // Go (Chrome / Edge)
  const cores = navigator.hardwareConcurrency;
  if (coarse || (mem && mem <= 4) || (cores && cores <= 4)) return 'low';
  return 'high';
};

// Cartel de musée dessiné dans un canvas (coordonnées en pixels du canvas).
const drawCartel = (ctx, W, Hc, art, collection) => {
  const u = W / 176;                                   // unité : 1 « px » de la plaque
  // Moulure dorée
  const gold = ctx.createLinearGradient(0, 0, W, Hc);
  gold.addColorStop(0, '#8a6a32'); gold.addColorStop(0.35, '#e2c58d'); gold.addColorStop(0.55, '#b8954f');
  gold.addColorStop(0.8, '#f0d9a6'); gold.addColorStop(1, '#7d5f2c');
  ctx.fillStyle = gold;
  ctx.fillRect(0, 0, W, Hc);
  // Filet sombre puis papier
  const b = 5 * u;
  ctx.fillStyle = '#2b2116';
  ctx.fillRect(b, b, W - 2 * b, Hc - 2 * b);
  const paper = ctx.createLinearGradient(0, b, 0, Hc - b);
  paper.addColorStop(0, '#f6f1e6'); paper.addColorStop(1, '#e9e1d1');
  ctx.fillStyle = paper;
  ctx.fillRect(b + u, b + u, W - 2 * (b + u), Hc - 2 * (b + u));
  // Liseré doré intérieur
  ctx.strokeStyle = 'rgba(165, 138, 88, 0.75)';
  ctx.lineWidth = 0.8 * u;
  const m = b + 4 * u;
  ctx.strokeRect(m, m, W - 2 * m, Hc - 2 * m);
  // Ornements d'angle : petite fleur de lys stylisée (losange + deux volutes)
  const corner = (x, y, sx, sy) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#a58a58';
    ctx.strokeStyle = '#a58a58';
    ctx.lineWidth = 0.7 * u;
    ctx.beginPath();
    ctx.moveTo(0, -2.2 * u); ctx.lineTo(2.2 * u, 0); ctx.lineTo(0, 2.2 * u); ctx.lineTo(-2.2 * u, 0); ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.arc(5 * u, 0, 2.4 * u, Math.PI, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 5 * u, 2.4 * u, Math.PI * 1.6, Math.PI * 0.5, true); ctx.stroke();
    ctx.restore();
  };
  const c = m + 0.5 * u;
  corner(c, c, 1, 1);
  corner(W - c, c, -1, 1);
  corner(c, Hc - c, 1, -1);
  corner(W - c, Hc - c, -1, -1);
  // Textes
  const x0 = m + 9 * u;
  const maxW = W - 2 * x0;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1d1915';
  ctx.font = `700 ${15 * u}px "Playfair Display", Georgia, serif`;
  ctx.fillText(art.title, x0, m + 22 * u, maxW);
  // Séparateur doré avec losange
  const sy = m + 30 * u;
  ctx.strokeStyle = 'rgba(165, 138, 88, 0.9)';
  ctx.lineWidth = 0.8 * u;
  ctx.beginPath(); ctx.moveTo(x0, sy); ctx.lineTo(x0 + 26 * u, sy); ctx.stroke();
  ctx.fillStyle = '#a58a58';
  ctx.beginPath();
  ctx.moveTo(x0 + 30 * u, sy - 2 * u); ctx.lineTo(x0 + 32 * u, sy); ctx.lineTo(x0 + 30 * u, sy + 2 * u); ctx.lineTo(x0 + 28 * u, sy);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x0 + 34 * u, sy); ctx.lineTo(x0 + 60 * u, sy); ctx.stroke();
  ctx.fillStyle = '#4a433b';
  ctx.font = `italic 500 ${11 * u}px "Playfair Display", Georgia, serif`;
  ctx.fillText(collection, x0, sy + 15 * u, maxW);
  // Technique : plus grande et plus contrastée (lisible même de loin)
  ctx.fillStyle = '#3f3830';
  ctx.font = `500 ${8.6 * u}px Inter, system-ui, sans-serif`;
  ctx.fillText(art.technique, x0, sy + 28 * u, maxW);
};

export default class GalleryScene {
  constructor(container, { exhibition, view, onSelect }) {
    this.container = container;
    this.exhibition = exhibition;
    this.onSelect = onSelect;
    this.layout = layoutRoom(exhibition.artworks.length);
    this.disposables = [];
    this.clickable = [];
    this.glows = [];
    this.lights = [];        // par œuvre : spot, voile, halo, toile… (intensités animées quand on s'arrête dessus)
    this.focus = [];         // 0 → 1 : mise en lumière de chaque œuvre
    this.alive = true;
    this.reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.quality = detectQuality();
    this.frameTimes = [];

    // --- Rendu
    const high = this.quality === 'high';
    const renderer = new WebGLRenderer({ antialias: high, powerPreference: high ? 'high-performance' : 'low-power' });
    // Résolution en mouvement plafonnée (fluidité garantie) ; à l'arrêt, une image nette à la résolution de l'écran :
    // la scène ne se redessine qu'en cas de changement, cette image unique ne coûte presque rien.
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, high ? 1.5 : 1.25);
    // Appareil puissant : image à l'arrêt calculée en double résolution puis réduite par le navigateur (suréchantillonnage).
    this.restRatio = high ? 2 : Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    renderer.setPixelRatio(this.restRatio);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = 'room__canvas';
    container.prepend(renderer.domElement);
    this.renderer = renderer;
    this.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    this.scene = new Scene();
    this.scene.background = new Color(0x0c0a08);
    this.scene.fog = new Fog(0x0c0a08, 2600, 5200);
    this.camera = new PerspectiveCamera(44, 1, 10, 9000);
    this.camera.rotation.order = 'YXZ';

    this.loader = new TextureLoader();

    // Reflets des métaux (laiton des appliques, liseré doré, plaques) : sans environnement à refléter,
    // un métal paraît plat et brun. Calculé une seule fois, utilisé seulement par ces matériaux.
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.envMap = this.track(pmrem.fromScene(room, 0.04).texture);
    room.dispose?.();
    pmrem.dispose();

    this.build();

    // --- Caméra : position initiale, puis déplacements animés
    const start = cameraFor(view, this.layout);
    this.cam = { ...start };
    this.active = typeof view === 'number' ? view : null;   // œuvre regardée dès l'ouverture : mise en lumière
    this.tween = null;
    this.look = { yaw: 0, pitch: 0, tYaw: 0, tPitch: 0 };
    this.needsRender = true;

    // --- Évènements
    this.raycaster = new Raycaster();
    this.pointer = new Vector2();
    this.onResize = this.onResize.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(container);
    container.addEventListener('pointermove', this.onPointerMove);
    container.addEventListener('pointerleave', this.onPointerLeave);
    container.addEventListener('pointerdown', this.onPointerDown);
    container.addEventListener('pointerup', this.onPointerUp);
    this.onResize();

    if (process.env.NODE_ENV === 'development') { window.__gallery = this; }   // inspection en développement
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ------------------------------------------------------------------ construction
  track(obj) { this.disposables.push(obj); return obj; }

  texture(url, rx = 1, ry = 1) {
    const t = this.loader.load(url, () => this.invalidate());
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = this.maxAniso;
    return this.track(t);
  }

  mesh(geometry, material) {
    this.track(geometry);
    this.track(material);
    return new Mesh(geometry, material);
  }

  build() {
    const { scene, layout } = this;
    const { depth } = layout;
    const amb = this.exhibition.ambiance;
    const light = new Color(`rgb(${amb.light})`);

    // Lumières d'ambiance (douces) — les spots des œuvres font le reste.
    const high = this.quality === 'high';
    scene.add(new HemisphereLight(0xfff1df, 0x2a2119, high ? 0.8 : 1.15));
    scene.add(new AmbientLight(0xffffff, high ? 0.12 : 0.22));

    // Sol : parquet ciré (lattes dans le sens de la salle), légèrement brillant sous les spots.
    const floor = this.mesh(new PlaneGeometry(HW * 2, depth + 1400), new MeshStandardMaterial({
      map: this.texture(solUrl, (HW * 2) / 620, (depth + 1400) / 620), roughness: 0.55, metalness: 0, color: 0xd6c2a8,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, FLOOR, -(depth - 1400) / 2);
    scene.add(floor);

    // Plafond : verrière centrale et rails de spots (légèrement lumineux).
    const ceilTex = this.texture(plafondUrl, 1, depth / (HW * 2));
    const ceiling = this.mesh(new PlaneGeometry(HW * 2, depth), new MeshStandardMaterial({
      map: ceilTex, emissiveMap: ceilTex, emissive: 0xffffff, emissiveIntensity: 0.22, color: 0x6b6762, roughness: 1,
    }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, -FLOOR, -depth / 2);
    scene.add(ceiling);

    // Murs : enduit de galerie teinté par l'ambiance de la collection, plinthe sombre.
    const wallMat = (len) => new MeshStandardMaterial({
      map: this.texture(murUrl, len / 520, H / 520), color: new Color(amb.wall).multiplyScalar(2.3), roughness: 0.95,
    });
    const plinth = new MeshStandardMaterial({ color: 0x15110d, roughness: 0.8 });
    this.track(plinth);
    const addWall = (len, x, z, ry) => {
      const wall = this.mesh(new PlaneGeometry(len, H), wallMat(len));
      wall.position.set(x, 0, z);
      wall.rotation.y = ry;
      scene.add(wall);
      const base = new Mesh(this.track(new BoxGeometry(len, 22, 3)), plinth);
      base.position.set(x, FLOOR + 11, z);
      base.rotation.y = ry;
      base.translateZ(1.5);
      scene.add(base);
    };
    addWall(depth, -HW, -depth / 2, Math.PI / 2);
    addWall(depth, HW, -depth / 2, -Math.PI / 2);
    addWall(HW * 2, 0, -depth, 0);

    // Nom de l'exposition en lettres dorées en haut du mur du fond.
    const sig = this.textPlane(1000, 80, (ctx, w, h) => {
      ctx.font = `italic 700 ${h * 0.62}px "Playfair Display", Georgia, serif`;
      ctx.fillStyle = 'rgba(211, 180, 122, 0.92)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.exhibition.name, w / 2, h / 2);
    });
    sig.position.set(0, 300, -depth + 3);       // près du plafond, au-dessus du grand tableau
    scene.add(sig);

    // Banquettes de musée : assise en cuir capitonné sur un piètement métallique fin.
    const leather = this.track(new MeshStandardMaterial({ color: 0x5b3d2a, roughness: 0.48 }));
    const seam = this.track(new MeshStandardMaterial({ color: 0x3a271b, roughness: 0.6 }));
    const steel = this.track(new MeshStandardMaterial({ color: 0x1b1a19, roughness: 0.35, metalness: 0.85 }));
    const legGeo = this.track(new BoxGeometry(4, 40, 4));
    const railGeo = this.track(new BoxGeometry(4, 4, 196));
    layout.benches.forEach((z) => {
      const g = new Group();
      const cushion = new Mesh(this.track(new BoxGeometry(66, 14, 216)), leather);
      cushion.position.y = FLOOR + 47;
      g.add(cushion);
      // capitons : fines coutures transversales
      for (let k = -2; k <= 2; k += 1) {
        const line = new Mesh(this.track(new BoxGeometry(66.4, 1.2, 1.5)), seam);
        line.position.set(0, FLOOR + 54.2, k * 40);
        g.add(line);
      }
      [-26, 26].forEach((x) => {
        [-96, 96].forEach((zz) => {
          const leg = new Mesh(legGeo, steel);
          leg.position.set(x, FLOOR + 20, zz);
          g.add(leg);
        });
        const rail = new Mesh(railGeo, steel);
        rail.position.set(x, FLOOR + 38, 0);
        g.add(rail);
      });
      // ombre douce au sol
      const sh = this.mesh(new PlaneGeometry(120, 280), new MeshBasicMaterial({
        map: this.shadowTexture(), transparent: true, depthWrite: false, opacity: 0.8,
      }));
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = FLOOR + 0.6;
      g.add(sh);
      g.position.z = z;
      scene.add(g);
    });

    // Pénombre dans les angles (jonctions murs / sol / plafond) : casse l'aspect « 3D trop propre ».
    const ao = (width, length, setup) => {
      const m = this.mesh(new PlaneGeometry(width, length), new MeshBasicMaterial({
        map: this.aoTexture(), transparent: true, depthWrite: false, side: DoubleSide, opacity: 0.85,
      }));
      setup(m);
      scene.add(m);
    };
    // au sol, le long des murs (gradient sombre côté mur)
    ao(170, depth, (m) => { m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(-HW + 85, FLOOR + 0.4, -depth / 2); });
    ao(170, depth, (m) => { m.rotation.set(-Math.PI / 2, 0, Math.PI); m.position.set(HW - 85, FLOOR + 0.4, -depth / 2); });
    ao(170, HW * 2, (m) => { m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); m.position.set(0, FLOOR + 0.4, -depth + 85); });
    // bas et haut des murs latéraux et du fond
    const wallAo = (x, z, ry, len) => {
      ao(110, len, (m) => { m.rotation.set(0, ry, Math.PI / 2); m.position.set(x, FLOOR + 55, z); m.translateZ(0.8); });
      ao(110, len, (m) => { m.rotation.set(0, ry, -Math.PI / 2); m.position.set(x, -FLOOR - 55, z); m.translateZ(0.8); });
    };
    wallAo(-HW, -depth / 2, Math.PI / 2, depth);
    wallAo(HW, -depth / 2, -Math.PI / 2, depth);
    wallAo(0, -depth, 0, HW * 2);

    // Œuvres, cartels et spots.
    this.exhibition.artworks.forEach((art, i) => this.addArtwork(art, i, light));
  }

  // Plan transparent portant un texte dessiné dans un canvas.
  textPlane(w, h, draw, scale = 2) {
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const paint = () => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      draw(ctx, canvas.width, canvas.height);
      tex.needsUpdate = true;
      this.invalidate();
    };
    const tex = this.track(new CanvasTexture(canvas));
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    paint();
    document.fonts?.ready.then(() => { if (this.alive) paint(); });   // redessine une fois les polices chargées
    return this.mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  }

  // Ombre douce (rectangle flouté), réutilisée pour les cadres et les banquettes.
  shadowTexture() {
    if (this.shadowTex) return this.shadowTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.filter = 'blur(16px)';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(44, 44, 168, 168);
    this.shadowTex = this.track(new CanvasTexture(c));
    return this.shadowTex;
  }

  // Dégradé de pénombre : sombre en u = 0, transparent en u = 1.
  aoTexture() {
    if (this.aoTex) return this.aoTex;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 4;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
    g.addColorStop(0.35, 'rgba(0, 0, 0, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 4);
    this.aoTex = this.track(new CanvasTexture(c));
    return this.aoTex;
  }

  // Lumière de l'applique sur la toile : chaude en haut au centre, qui s'éteint vers le bas et les côtés.
  washTexture(rgb) {
    if (this.washTex) return this.washTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    // Tache de lumière ovale qui part du haut, au centre (et non un simple dégradé horizontal).
    const g = ctx.createRadialGradient(128, -30, 0, 128, -30, 300);
    g.addColorStop(0, `rgba(${rgb}, 0.6)`);
    g.addColorStop(0.4, `rgba(${rgb}, 0.22)`);
    g.addColorStop(0.85, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    this.washTex = this.track(new CanvasTexture(c));
    this.washTex.colorSpace = SRGBColorSpace;
    return this.washTex;
  }

  // Laiton poli des appliques (reflète l'environnement : c'est ce qui le rend crédible).
  brassMaterial() {
    if (!this.brass) {
      this.brass = this.track(new MeshStandardMaterial({
        color: 0xd9b46c, roughness: 0.24, metalness: 1, envMap: this.envMap, envMapIntensity: 1.35,
      }));
    }
    return this.brass;
  }

  // Applique de tableau en laiton, comme dans les musées : platine murale, bras en col de cygne avec rotule,
  // réflecteur incliné vers la toile, intérieur et tube lumineux, léger éclat autour de la source.
  pictureLamp(w, frameTop) {
    const lamp = new Group();
    const brass = this.brassMaterial();
    const len = Math.min(Math.max(w * 0.62, 110), 340);
    const reach = 66;                                   // distance du réflecteur au mur
    const y = frameTop + 34;                            // hauteur du réflecteur, au-dessus du cadre
    const R = 11;                                       // rayon du réflecteur

    // Platine murale et départ du bras
    const plate = new Mesh(this.track(new CylinderGeometry(9, 9.5, 3, 28)), brass);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(0, y + 16, 1.5);
    const boss = new Mesh(this.track(new SphereGeometry(4.2, 16, 12)), brass);
    boss.position.set(0, y + 16, 4);

    // Bras en col de cygne : monte légèrement, s'avance, redescend vers le réflecteur
    const curve = new CatmullRomCurve3([
      new Vector3(0, y + 16, 4),
      new Vector3(0, y + 24, reach * 0.35),
      new Vector3(0, y + 20, reach * 0.72),
      new Vector3(0, y + 9, reach),
    ]);
    const arm = new Mesh(this.track(new TubeGeometry(curve, 40, 1.9, 10, false)), brass);
    const knuckle = new Mesh(this.track(new SphereGeometry(3.4, 16, 12)), brass);
    knuckle.position.set(0, y + 9, reach);

    // Réflecteur : demi-cylindre ouvert vers le bas, incliné vers le tableau
    const head = new Group();
    head.position.set(0, y, reach);
    head.rotation.x = 0.6;
    const gap = Math.PI * 0.62;                         // ouverture (centrée vers le bas)
    const hoodGeo = this.track(new CylinderGeometry(R, R, len, 32, 1, true, Math.PI * 1.5 + gap / 2, Math.PI * 2 - gap));
    const hood = new Mesh(hoodGeo, brass);
    hood.rotation.z = Math.PI / 2;
    // Intérieur du réflecteur : réfléchit la lumière du tube (visible quand on regarde l'applique d'en bas)
    if (!this.lampInner) this.lampInner = this.track(new MeshBasicMaterial({ color: 0xffe2a8, side: BackSide, toneMapped: false }));
    const inner = new Mesh(hoodGeo, this.lampInner);
    inner.rotation.z = Math.PI / 2;
    inner.scale.set(0.96, 1, 0.96);
    // Embouts bombés
    const caps = [-1, 1].map((sx) => {
      const cap = new Mesh(this.track(new CylinderGeometry(R + 0.8, R + 0.8, 2.4, 32)), brass);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = sx * (len / 2 + 1.2);
      return cap;
    });
    // Tube lumineux
    if (!this.lampTube) this.lampTube = this.track(new MeshBasicMaterial({ color: 0xfff7ea, toneMapped: false }));
    const tube = new Mesh(this.track(new CylinderGeometry(2.6, 2.6, len - 8, 12)), this.lampTube);
    tube.rotation.z = Math.PI / 2;
    tube.position.y = -3;
    head.add(hood, inner, ...caps, tube);

    // Éclat de la source (toujours face à la caméra)
    if (!this.flareMat) {
      this.flareMat = this.track(new SpriteMaterial({
        map: this.glowTexture('255, 226, 170'), blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, toneMapped: false,
      }));
    }
    const flare = new Sprite(this.flareMat);
    flare.scale.set(len * 1.25, 42, 1);
    flare.position.set(0, y - 9, reach - 6);

    lamp.add(plate, boss, arm, knuckle, head, flare);
    // Point d'où part la lumière : sous le réflecteur, côté mur
    lamp.userData = { y: y - 8, reach: reach - 7, len };
    return lamp;
  }

  // Lumière qui tombe de l'applique sur le mur, jusqu'au haut du cadre (éventail très doux).
  spillTexture(rgb) {
    if (this.spillTex) return this.spillTex;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    // Ellipse étirée vers le bas, nulle sur les bords : aucun contour visible sur le mur.
    ctx.scale(1, 2);
    const g = ctx.createRadialGradient(128, 0, 0, 128, 0, 128);
    g.addColorStop(0, `rgba(${rgb}, 0.7)`);
    g.addColorStop(0.35, `rgba(${rgb}, 0.25)`);
    g.addColorStop(0.75, `rgba(${rgb}, 0.05)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    this.spillTex = this.track(new CanvasTexture(c));
    this.spillTex.colorSpace = SRGBColorSpace;
    return this.spillTex;
  }

  // Halo de lumière (dégradé radial) derrière une œuvre.
  glowTexture(rgb) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 110, 0, 128, 128, 128);
    g.addColorStop(0, `rgba(${rgb}, 0.55)`);
    g.addColorStop(0.5, `rgba(${rgb}, 0.16)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const t = this.track(new CanvasTexture(c));
    t.colorSpace = SRGBColorSpace;
    return t;
  }

  addArtwork(art, index, lightColor) {
    const { scene, layout } = this;
    const spot = layout.spots[index];
    const big = spot.wall === 'back';
    const { w, h } = artSize(art.ratio, big);
    const g = new Group();

    // Halo sur le mur
    if (!this.glowTex) this.glowTex = this.glowTexture(this.exhibition.ambiance.light);
    const glow = this.mesh(new PlaneGeometry(w * 2.2, h * 2.3), new MeshBasicMaterial({
      map: this.glowTex, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.55, toneMapped: false,
    }));
    glow.position.set(0, h * 0.12, 1);
    g.add(glow);
    this.glows[index] = glow;

    // Cadre noir à liseré doré, passe-partout (seulement s'il est vendu pour ce format), toile
    const inset = matAllowedFor(art.ratio) ? 32 : 0;
    const gold = this.mesh(new BoxGeometry(w + 24, h + 24, 5), new MeshStandardMaterial({ color: 0xb89657, roughness: 0.3, metalness: 0.9, envMap: this.envMap, envMapIntensity: 1.1 }));
    gold.position.z = 3;
    const frame = this.mesh(new BoxGeometry(w + 20, h + 20, 8), new MeshStandardMaterial({ color: 0x15120f, roughness: 0.5 }));
    frame.position.z = 4;
    // Mode léger : toile et passe-partout affichés avec leurs vraies couleurs, sans calcul d'éclairage.
    const lit = this.quality === 'high';
    const mat = this.mesh(new PlaneGeometry(w, h), lit
      ? new MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.9 })
      : new MeshBasicMaterial({ color: 0xe6dfd2 }));
    mat.position.z = 8.2;
    mat.visible = inset > 0;
    const canvasMat = lit ? new MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }) : new MeshBasicMaterial({ color: 0xf0f0f0 });
    const canvas = this.mesh(new PlaneGeometry(w - inset, h - inset), canvasMat);
    canvas.position.z = 8.4;
    [frame, mat, canvas].forEach((m) => { m.userData.index = index; this.clickable.push(m); });
    g.add(gold, frame, mat, canvas);

    // Ombre de contact du cadre sur le mur (légèrement décalée vers le bas)
    const shadow = this.mesh(new PlaneGeometry((w + 24) * 1.25, (h + 24) * 1.22), new MeshBasicMaterial({
      map: this.shadowTexture(), transparent: true, depthWrite: false, opacity: 0.75,
    }));
    shadow.position.set(4, -10, 0.6);
    g.add(shadow);

    // Applique au-dessus du tableau et voile de lumière sur la toile
    const lamp = this.pictureLamp(w, h / 2 + 12);
    g.add(lamp);
    // Lumière visible sur le mur, de l'applique jusqu'au cadre
    const spillH = lamp.userData.y - h / 2 + h * 0.25;
    const spill = this.mesh(new PlaneGeometry(lamp.userData.len * 1.9, spillH), new MeshBasicMaterial({
      map: this.spillTexture(this.exhibition.ambiance.light), transparent: true, depthWrite: false,
      blending: AdditiveBlending, opacity: 0.32, toneMapped: false,
    }));
    spill.position.set(0, lamp.userData.y - spillH / 2 + 4, 0.8);
    g.add(spill);
    const wash = this.mesh(new PlaneGeometry(w - inset, h - inset), new MeshBasicMaterial({
      map: this.washTexture(this.exhibition.ambiance.light), transparent: true, depthWrite: false,
      blending: AdditiveBlending, opacity: lit ? 0.35 : 0.9, toneMapped: false,
    }));
    wash.position.z = 8.6;
    g.add(wash);
    this.loadArtTexture(art, (w - inset) / (h - inset)).then((tex) => {
      if (!this.alive || !tex) return;
      canvasMat.map = this.track(tex);
      // L'œuvre regardée s'éclaircit légèrement (émission de sa propre image, dosée par la mise en lumière).
      if (lit) {
        canvasMat.emissive = new Color(0xffffff);
        canvasMat.emissiveMap = tex;
        canvasMat.emissiveIntensity = 0.22 * (this.focus[index] ?? 0);
      }
      canvasMat.needsUpdate = true;
      this.invalidate();
    });

    // Cartel à droite de l'œuvre : petite plaque encadrée (moulure dorée, ornements d'angle), en haute définition.
    const LW = 176; const LH = 92;
    const label = this.textPlane(LW, LH, (ctx, cw, ch) => drawCartel(ctx, cw, ch, art, this.exhibition.name), 6);
    label.material.transparent = false;
    label.material.depthWrite = true;
    label.material.map.anisotropy = this.maxAniso;
    // Socle en relief derrière la plaque (ombre portée sur le mur)
    const plaque = this.mesh(new BoxGeometry(LW + 6, LH + 6, 4), new MeshStandardMaterial({ color: 0x8a6f40, roughness: 0.35, metalness: 0.85, envMap: this.envMap, envMapIntensity: 1 }));
    const lx = w / 2 + 48 + LW / 2;
    const ly = -h / 2 + h * 0.08 + LH / 2;
    plaque.position.set(lx, ly, 2);
    label.position.set(lx, ly, 4.2);
    g.add(plaque, label);

    // Accrochage
    if (spot.wall === 'left') { g.position.set(-HW + 1, ART_Y, spot.z); g.rotation.y = Math.PI / 2; }
    else if (spot.wall === 'right') { g.position.set(HW - 1, ART_Y, spot.z); g.rotation.y = -Math.PI / 2; }
    else g.position.set(0, ART_Y - 45, spot.z + 1);   // un peu plus bas : laisse la place au nom de l'exposition
    scene.add(g);

    const entry = { glow, wash, spill, canvasMat, washBase: lit ? 0.4 : 0.9, sp: null, spBase: 0 };
    this.lights[index] = entry;
    this.focus[index] = 0;

    // Lumière réelle de l'applique (qualité haute seulement : le voile peint suffit en mode léger).
    // Elle part du réflecteur et éclaire la toile de haut en bas, plus fort en haut, comme une vraie applique.
    if (this.quality !== 'high') return;
    const sp = new SpotLight(lightColor, 300, 0, MathUtils.degToRad(62), 0.75, 1);
    entry.sp = sp;
    entry.spBase = sp.intensity;
    const from = new Object3D();
    const to = new Object3D();
    g.add(from, to);
    from.position.set(0, lamp.userData.y - 2, lamp.userData.reach);
    to.position.set(0, -h * 0.15, 0);
    g.updateMatrixWorld(true);
    from.getWorldPosition(sp.position);
    to.getWorldPosition(sp.target.position);
    scene.add(sp, sp.target);
    // Lumière douce de la pièce sur le mur autour (plafond)
    const fill = new SpotLight(lightColor, 1.1, 0, MathUtils.degToRad(big ? 38 : 34), 0.8, 0);
    const front = new Object3D();
    g.add(front);
    front.position.set(0, -ART_Y + (-FLOOR) - 20, 380);
    g.updateMatrixWorld(true);
    front.getWorldPosition(fill.position);
    fill.target.position.copy(g.position);
    scene.add(fill, fill.target);
  }

  // Texture de l'œuvre : vraie image (recadrée comme sur le site) ou visuel de démonstration CSS rendu en image.
  async loadArtTexture(art, planeRatio) {
    try {
      if (art.image) {
        // Adresse propre à la 3D : ne réutilise jamais une copie en cache chargée sans CORS par une page du site
        // (WebGL refuserait l'image et le tableau resterait blanc).
        const url = `${art.image}${art.image.includes('?') ? '&' : '?'}gl=1`;
        const tex = await this.loader.loadAsync(url);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = this.maxAniso;
        tex.wrapS = ClampToEdgeWrapping;
        tex.wrapT = ClampToEdgeWrapping;
        const imgRatio = tex.image.width / tex.image.height;
        const f = normalizeFraming(art.framing).desktop;
        const rx = Math.min(1, planeRatio / imgRatio) / f.zoom;
        const ry = Math.min(1, imgRatio / planeRatio) / f.zoom;
        tex.repeat.set(rx, ry);
        tex.offset.set((1 - rx) * (f.x / 100), (1 - ry) * (1 - f.y / 100));
        return tex;
      }
      const W = 512;
      const Hh = Math.round(W / planeRatio);
      const host = document.createElement('div');
      // À l'écran mais derrière l'exposition (plein écran) : invisible, et capturable (hors écran, la capture est vide).
      host.style.cssText = `position:fixed;left:0;top:0;z-index:-1;width:${W}px;height:${Hh}px;overflow:hidden;pointer-events:none;`;
      const inner = document.createElement('div');
      inner.className = `art art--${art.placeholder} art-var-${art.variant}`;
      inner.style.cssText = 'position:absolute;inset:0;';
      host.appendChild(inner);
      document.body.appendChild(host);
      try {
        const c = await toCanvas(host, { pixelRatio: 1, skipFonts: true });
        const tex = new CanvasTexture(c);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = this.maxAniso;
        return tex;
      } finally {
        host.remove();
      }
    } catch {
      return null;
    }
  }

  // ------------------------------------------------------------------ vues et animation
  setView(view) {
    const to = cameraFor(view, this.layout);
    this.active = typeof view === 'number' ? view : null;
    if (this.reduceMotion) {
      this.focus = this.focus.map((_, i) => (i === this.active ? 1 : 0));
      this.applyLights();
      this.cam = { ...to }; this.tween = null; this.invalidate(); return;
    }
    this.tween = { from: { ...this.cam }, to, start: performance.now() };
    this.invalidate();
  }

  invalidate() { this.needsRender = true; }

  // Intensités de chaque œuvre selon sa mise en lumière (0 : dans la salle, 1 : on la regarde).
  applyLights() {
    this.lights.forEach((l, i) => {
      if (!l) return;
      const f = this.focus[i] ?? 0;
      l.glow.material.opacity = 0.5 + 0.4 * f;
      l.wash.material.opacity = l.washBase * (1 + 0.6 * f);
      l.spill.material.opacity = 0.32 + 0.28 * f;
      if (l.sp) l.sp.intensity = l.spBase * (1 + 0.6 * f);
      if (l.canvasMat.emissiveMap) l.canvasMat.emissiveIntensity = 0.22 * f;
    });
  }

  onResize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    const aspect = w / h;
    // Même cadrage que l'ancienne salle : l'image couvre l'écran sans déformation.
    let tanV;
    if (aspect >= 1.75) tanV = 0.7 / aspect;
    else if (aspect >= 1) tanV = 0.4;
    else tanV = Math.min(Math.max(0.35 / aspect, 0.4), 0.725);
    this.camera.fov = MathUtils.radToDeg(2 * Math.atan(tanV));
    this.camera.aspect = aspect;
    // Téléphone en hauteur : on remonte la scène pour laisser la place au cartel en bas.
    if (aspect < 1) this.camera.setViewOffset(w, h, 0, h * 0.1, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.invalidate();
  }

  onPointerMove(e) {
    const r = this.container.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    if (e.pointerType === 'mouse' && !this.reduceMotion) {
      this.look.tYaw = MathUtils.degToRad(-(nx - 0.5) * 10);
      this.look.tPitch = MathUtils.degToRad(-(ny - 0.5) * 7);
    }
    this.pointer.set(nx * 2 - 1, -(ny * 2 - 1));
    this.hoverIndex = this.pick();
    this.container.style.cursor = this.hoverIndex != null ? 'pointer' : '';
  }

  onPointerLeave() { this.look.tYaw = 0; this.look.tPitch = 0; this.container.style.cursor = ''; }

  onPointerDown(e) { this.down = { x: e.clientX, y: e.clientY }; }

  onPointerUp(e) {
    if (!this.down || Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 8) return;
    const r = this.container.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    const i = this.pick();
    if (i != null) this.onSelect?.(i);
  }

  pick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.clickable, false)[0];
    return hit ? hit.object.userData.index : null;
  }

  loop(now) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.loop);
    let moving = false;

    if (this.tween) {
      const t = Math.min(1, (now - this.tween.start) / MOVE_MS);
      const k = ease(t);
      const { from, to } = this.tween;
      this.cam = {
        x: from.x + (to.x - from.x) * k,
        z: from.z + (to.z - from.z) * k,
        yaw: from.yaw + (to.yaw - from.yaw) * k,
      };
      if (t >= 1) this.tween = null;
      moving = true;
    }

    const l = this.look;
    const dy = l.tYaw - l.yaw;
    const dp = l.tPitch - l.pitch;
    if (Math.abs(dy) > 1e-4 || Math.abs(dp) > 1e-4) {
      l.yaw += dy * 0.06;
      l.pitch += dp * 0.06;
      moving = true;
    }

    // Mise en lumière progressive de l'œuvre regardée (et extinction douce des autres).
    let lightsMoving = false;
    this.focus = this.focus.map((f, i) => {
      const target = i === this.active ? 1 : 0;
      if (Math.abs(target - f) < 0.002) return target;
      lightsMoving = true;
      return f + (target - f) * 0.07;
    });
    if (lightsMoving) { this.applyLights(); moving = true; }

    if (moving) this.watchSpeed(now); else this.lastFrame = null;

    // Dès que tout s'arrête : une image en pleine résolution (texte du cartel et matière des œuvres nets).
    if (!moving && this.wasMoving) this.needsRender = true;
    this.wasMoving = moving;
    if (moving || this.needsRender) {
      const ratio = moving ? this.pixelRatio : this.restRatio;
      if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
      this.camera.position.set(this.cam.x, EYE, this.cam.z);
      this.camera.rotation.set(l.pitch, this.cam.yaw + l.yaw, 0);
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
  }

  // Si l'appareil peine (moins de ~40 images/s pendant un mouvement), on baisse la résolution,
  // puis on retire les spots dynamiques. Le visiteur garde une visite fluide.
  watchSpeed(now) {
    if (this.lastFrame != null) this.frameTimes.push(now - this.lastFrame);
    this.lastFrame = now;
    if (this.frameTimes.length < 40) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    if (avg < 25) return;
    if (this.pixelRatio > 0.75) {
      this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.25);   // appliquée pendant les mouvements seulement (voir loop)
    } else if (this.quality === 'high') {
      this.quality = 'low';
      this.scene.traverse((o) => { if (o.isSpotLight) o.visible = false; });
      this.scene.traverse((o) => { if (o.isHemisphereLight) o.intensity = 0.95; });
      this.invalidate();
    }
  }

  // ------------------------------------------------------------------ nettoyage
  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.container;
    c.removeEventListener('pointermove', this.onPointerMove);
    c.removeEventListener('pointerleave', this.onPointerLeave);
    c.removeEventListener('pointerdown', this.onPointerDown);
    c.removeEventListener('pointerup', this.onPointerUp);
    this.disposables.forEach((d) => d.dispose?.());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
