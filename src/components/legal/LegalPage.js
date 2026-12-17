import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Link, NavLink, Navigate } from '../../lib/i18n/router';
import * as FRENCH from './legalDocuments';
import { LEGAL_UPDATED_AT } from '../../lib/content/legal/legalInfo';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';

// Documents traduits, chargés à la demande. SEULE LA VERSION FRANÇAISE FAIT FOI (mention affichée dans les autres langues).
const LOADERS = {
  en: () => import('./legalDocuments.en'),
  de: () => import('./legalDocuments.de'),
  es: () => import('./legalDocuments.es'),
  it: () => import('./legalDocuments.it'),
  ar: () => import('./legalDocuments.ar'),
  zh: () => import('./legalDocuments.zh'),
};
const loaded = { fr: FRENCH };

// Pages légales : mentions légales, CGV, confidentialité, cookies (/legal/:page).
const LegalPage = () => {
  const { page } = useParams();
  const { hash } = useLocation();
  const { lang, t } = useI18n();
  const { date } = useFormat();
  const [docs, setDocs] = useState(() => loaded[lang] ?? FRENCH);

  useEffect(() => {
    let alive = true;
    if (loaded[lang]) { setDocs(loaded[lang]); return undefined; }
    setDocs(FRENCH);
    LOADERS[lang]?.().then((m) => { loaded[lang] = m; if (alive) setDocs(m); }).catch(() => {});
    return () => { alive = false; };
  }, [lang]);

  const doc = docs.findLegalDocument(page);

  useEffect(() => {
    if (!doc) return;
    document.title = `${doc.title} · Mimiarte`;
    // Lien vers une section (ex. /legal/cgv#reclamations) : on s'y rend ; sinon haut de page.
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [doc, hash]);

  if (!doc) return <Navigate to="/legal/mentions-legales" replace />;

  return (
    <section className="legal container">
      <nav className="legal__nav" aria-label={t('Informations légales')}>
        {docs.LEGAL_DOCUMENTS.map((d) => (
          <NavLink key={d.slug} to={`/legal/${d.slug}`} className="legal__navlink">{d.title}</NavLink>
        ))}
      </nav>

      <article className="legal__doc">
        <header className="legal__head">
          <p className="eyebrow eyebrow--line">{t('Informations légales')}</p>
          <h1 className="legal__title">{doc.title}</h1>
          <p className="legal__updated">{t('Dernière mise à jour : {date}', { date: date(`${LEGAL_UPDATED_AT}T12:00:00`) })}</p>
          {lang !== 'fr' && (
            <p className="legal__official" role="note">
              {t('Traduction fournie à titre informatif : seule la version française fait foi.')}{' '}
              <a href={`/legal/${doc.slug}`} lang="fr">{t('Lire la version française')}</a>
            </p>
          )}
          <p className="legal__intro">{doc.intro}</p>
        </header>

        {doc.sections.length > 3 && (
          <nav className="legal__toc" aria-label={t('Sommaire')}>
            <p className="legal__toc-title">{t('Sommaire')}</p>
            <ol>
              {doc.sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title.replace(/^\d+\.\s*/, '')}</a></li>)}
            </ol>
          </nav>
        )}

        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className="legal__section" aria-labelledby={`${s.id}-t`}>
            <h2 id={`${s.id}-t`}>{s.title}</h2>
            {s.body}
          </section>
        ))}

        <p className="legal__back"><Link to="/">← {t('Retour à la galerie')}</Link></p>
      </article>
    </section>
  );
};

export default LegalPage;
