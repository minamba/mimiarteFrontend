import { useEffect, useRef } from 'react';
import GalleryScene from './GalleryScene';
import { useT } from '../../../lib/i18n/I18nProvider';

// Salle 3D en WebGL. La scène est créée une fois par exposition ; changer de vue anime seulement la caméra.
const RoomGL = ({ exhibition: source, view, onSelect }) => {
  const t = useT();
  // Technique dessinée sur les cartels : traduite si c'est notre texte par défaut (les textes de l'API restent tels quels).
  const exhibition = { ...source, artworks: source.artworks.map((a) => ({ ...a, technique: a.technique ? t(a.technique) : a.technique })) };
  const boxRef = useRef(null);
  const sceneRef = useRef(null);
  const viewRef = useRef(view);
  const onSelectRef = useRef(onSelect);
  viewRef.current = view;
  onSelectRef.current = onSelect;

  // L'objet exposition est recréé à chaque rendu : on ne reconstruit la salle que si son contenu change.
  const key = `${exhibition.slug}|${exhibition.artworks.map((a) => `${a.image ?? a.placeholder}~${a.technique ?? ''}`).join(',')}`;

  useEffect(() => {
    const scene = new GalleryScene(boxRef.current, {
      exhibition,
      view: viewRef.current,
      onSelect: (i) => onSelectRef.current?.(i),
    });
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { sceneRef.current?.setView(view); }, [view]);

  return (
    <div className="room room--gl" ref={boxRef}>
      <div className="room__vignette" aria-hidden="true" />
    </div>
  );
};

export default RoomGL;
