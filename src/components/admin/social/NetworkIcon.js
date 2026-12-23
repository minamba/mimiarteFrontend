// Logos en couleur des réseaux (onglets d'Admin › Réseaux sociaux), en SVG pour rester nets à toute taille.
const ICONS = {
  facebook: (
    <>
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path fill="#fff" d="M13.4 19.5v-6.2h2.1l.3-2.5h-2.4V9.3c0-.7.2-1.2 1.2-1.2h1.3V5.9c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.2-3.2 3.3v1.8H8.7v2.5h2.1v6.2z" />
    </>
  ),
  instagram: (
    <>
      <defs>
        <radialGradient id="ig-grad" cx="0.3" cy="1.07" r="1.3">
          <stop offset="0" stopColor="#FDDC80" />
          <stop offset="0.25" stopColor="#F77737" />
          <stop offset="0.5" stopColor="#E1306C" />
          <stop offset="0.75" stopColor="#C13584" />
          <stop offset="1" stopColor="#5851DB" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6.5" fill="url(#ig-grad)" />
      <rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="16.4" cy="7.6" r="1.05" fill="#fff" />
    </>
  ),
  x: (
    <>
      <rect width="24" height="24" rx="6" fill="#000" />
      <path fill="#fff" d="M13.3 10.9 18.5 5h-1.2l-4.5 5.1L9.2 5H5l5.4 7.8L5 19h1.2l4.8-5.4 3.8 5.4H19zm-1.7 1.9-.6-.8-4.4-6.1h1.9l3.5 5 .6.8 4.6 6.5h-1.9z" />
    </>
  ),
  youtube: (
    <>
      <rect x="0.5" y="4" width="23" height="16" rx="4.5" fill="#FF0000" />
      <path fill="#fff" d="m9.7 8.6 6.1 3.4-6.1 3.4z" />
    </>
  ),
  tiktok: (
    <>
      <rect width="24" height="24" rx="6" fill="#010101" />
      <path fill="#25F4EE" d="M10.3 10.6v-.7a5 5 0 0 0-.7 0 4.6 4.6 0 0 0-2.6 8.4 4.6 4.6 0 0 1 3.3-7.7z" />
      <path fill="#25F4EE" d="M10.4 18.4a2.1 2.1 0 0 0 2.1-2V6.1h1.9a3.5 3.5 0 0 1-.1-.7h-2.5v10.1a2.1 2.1 0 0 1-3.1 1.8 2.1 2.1 0 0 0 1.7 1.1zm7.6-8.7v-.7a3.5 3.5 0 0 1-1.9-.6 3.5 3.5 0 0 0 1.9 1.3z" />
      <path fill="#FE2C55" d="M16.1 8.4a3.5 3.5 0 0 1-.9-2.3h-.7a3.5 3.5 0 0 0 1.6 2.3zm-6.4 5a2.1 2.1 0 0 0-1 4 2.1 2.1 0 0 1 2.3-3.3v-2.6a4.6 4.6 0 0 0-.7 0v2a2.1 2.1 0 0 0-.6-.1zm8.3-3.7v2a6 6 0 0 1-3.5-1.1v5.1a4.6 4.6 0 0 1-7.2 3.8 4.6 4.6 0 0 0 7.9-3.2v-5.1a6 6 0 0 0 3.5 1.1V9.8a3.5 3.5 0 0 1-.7-.1z" />
      <path fill="#fff" d="M14.5 15.5v-5.1a6 6 0 0 0 3.5 1.1v-2a3.5 3.5 0 0 1-1.9-1.1 3.5 3.5 0 0 1-1.6-2.3h-1.9v10.3a2.1 2.1 0 0 1-3.8 1.2 2.1 2.1 0 0 1 1-4 2.1 2.1 0 0 1 .6.1v-2a4.6 4.6 0 0 0-3.3 7.7 4.6 4.6 0 0 0 7.4-3.9z" />
    </>
  ),
  planning: (
    <>
      <rect x="2.5" y="4" width="19" height="17.5" rx="3.5" fill="#fff" stroke="#A58A58" strokeWidth="1.4" />
      <path d="M2.5 7.5a3.5 3.5 0 0 1 3.5-3.5h12a3.5 3.5 0 0 1 3.5 3.5V9h-19z" fill="#C9A86A" />
      <rect x="7" y="2" width="1.8" height="4.2" rx=".9" fill="#7A6238" />
      <rect x="15.2" y="2" width="1.8" height="4.2" rx=".9" fill="#7A6238" />
      <g fill="#C9A86A">
        <rect x="6" y="11.5" width="2.6" height="2.2" rx=".5" /><rect x="10.7" y="11.5" width="2.6" height="2.2" rx=".5" />
        <rect x="15.4" y="11.5" width="2.6" height="2.2" rx=".5" /><rect x="6" y="15.6" width="2.6" height="2.2" rx=".5" />
        <rect x="10.7" y="15.6" width="2.6" height="2.2" rx=".5" fill="#E1306C" />
      </g>
    </>
  ),
};

const NetworkIcon = ({ name, size = 18 }) => (
  ICONS[name] ? (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="net-icon">{ICONS[name]}</svg>
  ) : null
);

export default NetworkIcon;
