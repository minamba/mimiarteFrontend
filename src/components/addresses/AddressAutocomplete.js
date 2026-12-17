import { useEffect, useId, useRef, useState } from 'react';
import { suggestAddresses } from '../../lib/api/accountApi';
import { useI18n } from '../../lib/i18n/I18nProvider';

// Champ « Adresse » avec suggestions (choix de l'utilisateur, 2026-12-17) : dès 3 caractères, jusqu'à 5 adresses du
// PAYS CHOISI (IGN pour la France, Geoapify ailleurs, via l'Api). Choisir une suggestion remplit aussi le code postal
// et la ville (onPick). La saisie libre reste toujours possible. Accessible : liste « combobox », flèches, Entrée, Échap.
const AddressAutocomplete = ({ value, onChange, onPick, country, label, inputProps = {}, className, disabled }) => {
  const { t, lang } = useI18n();
  const id = useId();
  const [items, setItems] = useState([]);
  const [provider, setProvider] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = useRef(false);   // suggestions seulement quand le client tape (pas au chargement d'une adresse)
  const lastPicked = useRef(null);

  useEffect(() => {
    const q = (value ?? '').trim();
    if (!typed.current || q.length < 3 || q === lastPicked.current) { setItems([]); return undefined; }
    let alive = true;
    const timer = setTimeout(() => {
      suggestAddresses(q, country, lang)
        .then(({ data }) => {
          if (!alive) return;
          setItems(data?.items ?? []);
          setProvider(data?.provider ?? null);
          setActive(-1);
          setOpen(true);
        })
        .catch(() => { if (alive) setItems([]); });
    }, 280);
    return () => { alive = false; clearTimeout(timer); };
  }, [value, country, lang]);

  const pick = (s) => {
    lastPicked.current = s.line1;
    typed.current = false;
    setOpen(false);
    setItems([]);
    onPick(s);
  };

  const onKeyDown = (e) => {
    if (!open || items.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? items.length - 1 : i - 1)); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };

  const showList = open && items.length > 0;
  return (
    <label className={`${className ?? ''} addrac`}>
      <span>{label}</span>
      <div className="addrac__box">
        <input
          {...inputProps}
          value={value ?? ''}
          disabled={disabled}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && active >= 0 ? `${id}-o${active}` : undefined}
          onChange={(e) => { typed.current = true; lastPicked.current = null; onChange(e.target.value); }}
          onKeyDown={onKeyDown}
          onFocus={() => { if (items.length) setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {showList && (
          <ul className="addrac__list" id={`${id}-list`} role="listbox" aria-label={t('Adresses suggérées')}>
            {items.map((s, i) => (
              <li key={`${s.label}-${i}`} id={`${id}-o${i}`} role="option" aria-selected={i === active}
                className={i === active ? 'is-active' : ''}
                onMouseDown={(e) => { e.preventDefault(); pick(s); }}
                onMouseEnter={() => setActive(i)}>
                {s.label}
              </li>
            ))}
            {provider === 'geoapify' && (
              // Condition de l'offre gratuite de Geoapify : la mention de la source.
              <li className="addrac__credit" aria-hidden="true">
                Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> · © OpenStreetMap
              </li>
            )}
          </ul>
        )}
      </div>
    </label>
  );
};

export default AddressAutocomplete;
