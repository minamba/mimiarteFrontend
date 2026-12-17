import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

// Fenêtre « Nouvelle œuvre » : création classique (formulaire) ou création par l'IA.
const NewArtworkChoice = ({ open, collectionId, onClose }) => {
  const ref = useRef(null);
  const query = collectionId ? `?collection=${collectionId}` : '';

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog ref={ref} className="confirm newchoice" aria-labelledby="newchoice-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id="newchoice-title" className="confirm__title">Nouvelle œuvre</h2>
      <div className="newchoice__options">
        <Link to={`/admin/artworks/new${query}`} className="newchoice__option" onClick={onClose}>
          <span className="newchoice__icon" aria-hidden="true">✎</span>
          <strong>Création classique</strong>
          <small>Vous importez l’image et remplissez la fiche vous-même.</small>
        </Link>
        <Link to={`/admin/artworks/ai${query}`} className="newchoice__option newchoice__option--ai" onClick={onClose}>
          <span className="newchoice__icon" aria-hidden="true">✦</span>
          <strong>Créer avec l’IA</strong>
          <small>Choisissez une collection et un thème : Claude imagine l’œuvre, kie.ai la peint en 4K, le brouillon est créé avec son fichier d’impression HD.</small>
        </Link>
      </div>
      <div className="confirm__actions">
        <button type="button" className="abtn abtn--ghost" onClick={onClose}>Annuler</button>
      </div>
    </dialog>
  );
};

export default NewArtworkChoice;
