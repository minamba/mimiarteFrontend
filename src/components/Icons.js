// Icônes SVG en trait fin (style de la maquette). Décoratives par défaut (aria-hidden).
const base = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

const paths = {
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.6v.2" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  heart: <path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20Z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6" /></>,
  cart: <><path d="M2.5 3.5h2.6l2.4 11.2h10.8l2.2-8H6.2" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronLeft: <path d="m15 5-7 7 7 7" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  check: <path d="m4.5 12.5 5 5L19.5 6.5" />,
  lock:<><rect x="5" y="10.5" width="14" height="10" rx="1.5" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" /></>,
  canvas: <><path d="M4 5.5 7.5 3.5h13v14l-3.5 3H4z" /><path d="M4 5.5h13v15M17 5.5l3.5-2" /></>,
  paper:<><path d="M5 2.5h14v16H5z" /><path d="M2.5 6v15.5h14" /><path d="M8.5 7h7M8.5 11h5" /></>,
  frame: <><path d="M2.5 3.5h19v17h-19z" /><path d="M5.5 6.5h13v11h-13z" /><path d="m5.5 15.5 4.5-4.5 3.5 3.5 2-2 3 3" /></>,
  grid:<><path d="M3.5 3.5h7v7h-7z" /><path d="M13.5 3.5h7v7h-7z" /><path d="M3.5 13.5h7v7h-7z" /><path d="M13.5 13.5h7v7h-7z" /></>,
  arrowRight: <><path d="M4 12h16" /><path d="m14 6 6 6-6 6" /></>,
  arrowLeft: <><path d="M20 12H4" /><path d="m10 6-6 6 6 6" /></>,
  diamond: <><path d="M6 3.5h12L22 9l-10 12L2 9Z" /><path d="M2 9h20M9 3.5 7.5 9 12 21l4.5-12L15 3.5" /></>,
  truck: <><path d="M2 6h11v10H2zM13 9.5h4.5L21 13v3h-8" /><circle cx="6" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  shield: <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6Z" /><path d="m8.8 12 2.2 2.2 4.3-4.4" /></>,
  menu: <><path d="M3 7h18" /><path d="M3 12h18" /><path d="M3 17h18" /></>,
  close: <><path d="m5 5 14 14" /><path d="M19 5 5 19" /></>,
  cube: <><path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z" /><path d="M3.5 7.5 12 12.2l8.5-4.7M12 12.2v9" /></>,
  sofa: <><path d="M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11" /><path d="M3 12.5a1.8 1.8 0 0 1 3.6 0V14h10.8v-1.5a1.8 1.8 0 0 1 3.6 0V18H3Z" /><path d="M5 18v2M19 18v2" /></>,
  camera: <><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.8l1.6-2.2h6.2L16.7 7h2.8A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z" /><circle cx="12" cy="12.8" r="3.6" /></>,
  sound: <><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4Z" /><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4Z" /><path d="m16 9.5 5 5M21 9.5l-5 5" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  download: <><path d="M12 4v11" /><path d="m7 10.5 5 5 5-5" /><path d="M4.5 19.5h15" /></>,
  play: <path d="M7.5 5.2v13.6L19 12Z" />,
  pause: <><path d="M8 5.5v13M16 5.5v13" /></>,
  overview: <><path d="M3 9V4h5M21 9V4h-5M3 15v5h5M21 15v5h-5" /><rect x="8" y="8.5" width="8" height="7" rx="0.5" /></>,
  // Admin · Utilisateurs et rôles
  pencil: <><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17Z" /><path d="m14.5 7.5 3 3" /></>,
  trash: <><path d="M4 6.5h16" /><path d="M9.5 6.5V4.5h5v2" /><path d="M6.5 6.5 7.5 20h9l1-13.5" /><path d="M10 10.5v6M14 10.5v6" /></>,
  ban: <><circle cx="12" cy="12" r="8.5" /><path d="m6 6 12 12" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  copy: <><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" /><path d="M15.5 8.5V5.5a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8.5-8.5" /><path d="m16.5 6.5 2.5 2.5M14.5 8.5l2 2" /></>,
  userShield: <><circle cx="9.5" cy="8" r="3.5" /><path d="M3 20c.9-3.4 3.4-5.2 6.5-5.2 1 0 1.9.2 2.7.5" /><path d="M17.5 12.5 14 14v2.6c0 2 1.5 3.6 3.5 4.1 2-.5 3.5-2.1 3.5-4.1V14Z" /></>,
  unlock: <><rect x="5" y="11" width="14" height="9.5" rx="1.5" /><path d="M8.5 11V7.5a3.5 3.5 0 0 1 6.8-1.2" /><path d="M12 14.5v2.5" /></>,
  // Carnet d'adresses : adresse favorite (pleine avec fill="currentColor")
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />,
};

const Icon = ({ name, size = 22, ...rest }) => (
  <svg {...base} width={size} height={size} {...rest}>
    {paths[name]}
  </svg>
);

export default Icon;
