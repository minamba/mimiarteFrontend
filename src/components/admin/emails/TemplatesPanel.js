import { useEffect, useState } from 'react';
import { getEmailTemplates } from '../../../lib/api/emailAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { formatDateTime } from './emailRules';
import { templateBadge } from './automationRules';
import { filterTemplates, groupByTheme } from './templateThemes';

const NATURES = [
  { key: 'diffusion', label: 'Diffusion de masse' },
  { key: 'automatique', label: 'Automatique' },
];

/**
 * LE PANNEAU « TEMPLATES », À DROITE DU FORMULAIRE (repris de School IA, ColonneModeles + ListeParTheme).
 *
 * - « Nouveau message » vide le formulaire ; dans « Automatique », il ouvre la création d'un courriel automatique.
 * - Deux onglets, « Diffusion de masse | Automatique » ; `fixedNature` les masque (la Messagerie n'a que les diffusions :
 *   un courriel automatique part tout seul).
 * - « Filtrer… » agit à la frappe (nom et description, sans tenir compte des majuscules ni des accents).
 * - Les catégories sont REPLIÉES par défaut, avec leur nombre ; un clic sur l'en-tête déplie ou replie ; pendant un
 *   filtre, les catégories vides disparaissent et celles qui restent sont ouvertes.
 * - Supprimer demande une confirmation dans la ligne ; les courriels créés d'office ne se suppriment pas (ils s'éteignent).
 *
 * `load` : la lecture des modèles (par défaut celle de l'admin · E-mails ; la Messagerie passe la sienne).
 */
const TemplatesPanel = ({
  nature = 'diffusion',
  onNature,
  fixedNature = false,
  selectedId,
  onSelect,
  onNew,
  onDelete,
  onLoaded,
  revision = 0,
  load = getEmailTemplates,
  newLabel = 'Nouveau message',
}) => {
  const [templates, setTemplates] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(() => new Set());
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve(load(nature))
      .then((r) => {
        if (!alive) return;
        const list = Array.isArray(r?.data) ? r.data : [];
        setTemplates(list);
        setError(null);
        onLoaded?.(list);
      })
      .catch((e) => {
        if (!alive) return;
        setTemplates((current) => current ?? []);
        setError(getErrorMessage(e) || 'La liste des templates n’a pas pu être chargée.');
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nature, revision, load]);

  const filtering = query.trim() !== '';
  const groups = groupByTheme(filterTemplates(templates ?? [], query));

  const toggle = (theme) => setOpen((before) => {
    const after = new Set(before);
    if (after.has(theme)) after.delete(theme); else after.add(theme);
    return after;
  });

  const remove = async (t) => {
    setToDelete(null);
    try {
      await onDelete(t);
      setTemplates((list) => (list ?? []).filter((x) => x.id !== t.id));
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const empty = nature === 'automatique'
    ? 'Aucun courriel automatique. Cliquez sur « Nouveau message » pour en créer un.'
    : 'Aucun template. Écrivez un message puis enregistrez-le : un message envoyé est aussi enregistré ici.';

  return (
    <aside className="mails__templates tpl" aria-label="Templates de courriel">
      <div className="mails__templates-head">
        <h2>Templates</h2>
        {onNew && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={onNew}>{newLabel}</button>}
      </div>

      {!fixedNature && (
        <div className="tpl__tabs" role="tablist" aria-label="Type de template">
          {NATURES.map((n) => (
            <button key={n.key} type="button" role="tab" aria-selected={nature === n.key}
              className={`tpl__tab ${nature === n.key ? 'is-active' : ''}`} onClick={() => onNature?.(n.key)}>
              {n.label}
            </button>
          ))}
        </div>
      )}

      <div className="tpl__filter">
        <input type="search" placeholder="Filtrer…" aria-label="Filtrer les templates" autoComplete="off"
          value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && <button type="button" className="tpl__clear" aria-label="Vider le filtre" onClick={() => setQuery('')}>×</button>}
      </div>

      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {templates === null && <p className="muted">Chargement…</p>}
      {templates?.length === 0 && <p className="muted">{empty}</p>}
      {filtering && templates?.length > 0 && groups.length === 0 && <p className="muted">Aucun template ne correspond.</p>}

      <div className="tpl__groups">
        {groups.map(({ theme, templates: list }) => {
          const expanded = filtering || open.has(theme);
          return (
            <section key={theme} className="tpl__group" aria-label={`${theme} (${list.length})`}>
              <button type="button" className="tpl__group-head" aria-expanded={expanded} onClick={() => toggle(theme)}>
                <span className="tpl__chevron" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                <span className="tpl__group-title">{theme}</span>
                <span className="tpl__count">{list.length}</span>
              </button>
              {expanded && (
                <ul>
                  {list.map((t) => {
                    const badge = templateBadge(t, formatDateTime);
                    return (
                      <li key={t.id} className={selectedId === t.id ? 'is-active' : ''}>
                        <button type="button" className="mails__template" aria-pressed={selectedId === t.id} onClick={() => onSelect(t.id, t)}>
                          <strong>{t.name}</strong>
                          {t.description && <span className="muted">{t.description}</span>}
                          <span className={`tag ${badge.on ? 'tag--online' : ''}`}>{badge.text}</span>
                        </button>
                        {onDelete && t.deletable !== false && (toDelete === t.id ? (
                          <span className="tpl__confirm">
                            <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={() => remove(t)}>Confirmer la suppression</button>
                            <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setToDelete(null)}>Annuler</button>
                          </span>
                        ) : (
                          <button type="button" className="abtn abtn--danger-text abtn--sm" aria-label={`Supprimer le template ${t.name}`}
                            onClick={() => setToDelete(t.id)}>Supprimer</button>
                        ))}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
};

export default TemplatesPanel;
