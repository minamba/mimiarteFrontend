import { useMemo, useRef, useState } from 'react';

/**
 * UN CHAMP D'ADRESSES, COMME SUR GMAIL (School IA, ChampAdresses) : copies (Cc) et copies cachées (Cci). Chaque adresse
 * devient une pastille sur Entrée, virgule, point-virgule, espace, ou en quittant le champ ; un collage de plusieurs
 * adresses les sépare toutes ; Retour arrière dans le champ vide retire la dernière. Une adresse mal écrite reste
 * visible, en rouge, pour qu'on la corrige plutôt qu'elle se perde.
 * `suggestions` : [{ name, email, team }] — l'équipe proposée en premier.
 */
export const ADDRESS_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
const SEPARATORS = /[\s,;]+/;

export const addressesValid = (list) => (list ?? []).every((a) => ADDRESS_RE.test(a));

/** « a@x.fr, b@y.fr » (un brouillon) → ['a@x.fr', 'b@y.fr']. */
export const readAddresses = (text) => (text ?? '').split(SEPARATORS).map((a) => a.trim()).filter(Boolean);

const AddressField = ({ id, label, value = [], onChange, suggestions = [], placeholder = 'Ajouter une adresse…', autoFocus = false }) => {
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const current = useRef({ typed, value });
  current.current = { typed, value };

  const add = (raw) => {
    const existing = current.current.value;
    const fresh = readAddresses(raw).filter((a) => !existing.some((v) => v.toLowerCase() === a.toLowerCase()));
    if (fresh.length > 0) onChange([...existing, ...fresh]);
    setTyped('');
  };
  const remove = (address) => onChange(value.filter((a) => a !== address));

  const proposed = useMemo(() => {
    const term = typed.trim().toLowerCase();
    if (!term) return [];
    const seen = new Set(value.map((v) => v.toLowerCase()));
    return suggestions
      .filter((s) => s.email && `${s.name ?? ''} ${s.email}`.toLowerCase().includes(term))
      .filter((s) => { const k = s.email.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => Number(Boolean(b.team)) - Number(Boolean(a.team)))
      .slice(0, 8);
  }, [typed, suggestions, value]);

  return (
    <div className="field addrfield">
      {label && <label className="field__label" htmlFor={id}>{label}</label>}
      {/* Un clic n'importe où dans la zone place le curseur dans le champ. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div className="addrfield__zone" onClick={() => input.current?.focus()}>
        {value.map((a) => (
          <span key={a} className={`addrfield__chip ${ADDRESS_RE.test(a) ? '' : 'is-invalid'}`} title={ADDRESS_RE.test(a) ? a : 'Adresse mal écrite'}>
            {a}
            <button type="button" aria-label={`Retirer ${a}`} onClick={() => remove(a)}>×</button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          type="text"
          inputMode="email"
          autoComplete="off"
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus}
          value={typed}
          placeholder={value.length === 0 ? placeholder : ''}
          onChange={(e) => {
            const text = e.target.value;
            if (SEPARATORS.test(text)) {
              const parts = text.split(SEPARATORS);
              const rest = parts.pop() ?? '';
              add(parts.join(' '));
              setTyped(rest);
            } else setTyped(text);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && typed.trim()) { e.preventDefault(); add(typed); }
            else if (e.key === 'Backspace' && !typed && value.length > 0) remove(value[value.length - 1]);
          }}
          onBlur={() => setTimeout(() => { setOpen(false); if (current.current.typed.trim()) add(current.current.typed); }, 150)}
        />
      </div>
      {open && proposed.length > 0 && (
        <ul className="addrfield__suggestions">
          {proposed.map((s) => (
            <li key={s.email}>
              <button type="button" onMouseDown={() => { add(s.email); setOpen(false); }}>
                <span>{s.name || s.email}{s.team && <span className="tag tag--gold">Équipe</span>}</span>
                {s.name && <span className="muted">{s.email}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!addressesValid(value) && <span className="field__hint field__hint--error">Une adresse en rouge est mal écrite : corrigez-la ou retirez-la.</span>}
    </div>
  );
};

export default AddressField;
