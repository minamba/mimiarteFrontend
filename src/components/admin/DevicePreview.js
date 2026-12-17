import { useEffect, useRef, useState } from 'react';

// Affiche la VRAIE page (accueil /?apercu=1, ou page de connexion du serveur d'identité) dans un cadre
// à la taille d'un écran réel, réduit pour tenir dans l'éditeur. Les images et cadrages non enregistrés
// lui sont envoyés en direct.
//  - page / pageOrigin : page à afficher et son origine (par défaut : l'accueil du site).
//  - Pour une autre origine, l'image non enregistrée (adresse blob: valable seulement dans cet onglet)
//    est envoyée sous forme de fichier : la page recrée sa propre adresse.
const DevicePreview = ({
  device, width, height, overrides, scrollTo, offset, measure, onMeasure,
  page = '/?apercu=1', pageOrigin = window.location.origin, pageLabel = 'l’accueil',
}) => {
  const frameRef = useRef(null);
  const boxRef = useRef(null);
  const blobCache = useRef(new Map());   // adresse blob: → fichier, pour ne pas le relire à chaque réglage
  const [ready, setReady] = useState(false);
  const [scale, setScale] = useState(0.3);
  const remote = pageOrigin !== window.location.origin;

  // Ajuste l'échelle à la largeur disponible.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / width)));
    observer.observe(box);
    return () => observer.disconnect();
  }, [width]);

  // La page signale qu'elle est prête à recevoir l'aperçu.
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== pageOrigin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === 'mimiarte:preview-ready') setReady(true);
      if (e.data?.type === 'mimiarte:preview-measure' && onMeasure) onMeasure(e.data.width / e.data.height);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onMeasure, pageOrigin]);

  // Envoie l'image et le cadrage à chaque modification.
  useEffect(() => {
    if (!ready) return undefined;
    let cancelled = false;
    const send = async () => {
      let payload = overrides;
      if (remote && overrides) {
        payload = {};
        await Promise.all(Object.entries(overrides).map(async ([key, o]) => {
          if (o?.src?.startsWith('blob:')) {
            let blob = blobCache.current.get(o.src);
            if (!blob) {
              blob = await fetch(o.src).then((r) => r.blob());
              blobCache.current.set(o.src, blob);
            }
            payload[key] = { ...o, blob };
          } else payload[key] = o;
        }));
      }
      if (cancelled) return;
      frameRef.current?.contentWindow?.postMessage({ type: 'mimiarte:preview', overrides: payload, scrollTo, offset, measure }, pageOrigin);
    };
    send();
    return () => { cancelled = true; };
  }, [ready, overrides, scrollTo, offset, measure, remote, pageOrigin]);

  return (
    <figure className={`device device--${device}`}>
      <figcaption className="device__label">
        {device === 'desktop' ? 'Ordinateur' : 'Téléphone'} <span>{width} × {height}</span>
      </figcaption>
      <div className="device__box" ref={boxRef} style={{ height: height * scale }}>
        <iframe
          ref={frameRef}
          title={`Aperçu de ${pageLabel} — ${device === 'desktop' ? 'ordinateur' : 'téléphone'}`}
          src={page}
          width={width}
          height={height}
          style={{ transform: `scale(${scale})` }}
          className="device__frame"
          tabIndex={-1}
        />
        {!ready && <div className="device__loading">Chargement de l’aperçu…</div>}
      </div>
    </figure>
  );
};

export default DevicePreview;
