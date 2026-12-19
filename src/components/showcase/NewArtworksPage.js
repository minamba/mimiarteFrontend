import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from '../../lib/i18n/router';
import Icon from '../Icons';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import useReveal from '../../lib/hooks/useReveal';
import useOverlayNav from '../../lib/hooks/useOverlayNav';
import { NEW_PERIOD_DAYS, groupByMonth, newArtworks, newHighlights } from './showcaseData';
import { Fav, Inspect, Price, essayText } from './SelectionPages';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';

// Page « Les nouveautés » (maquette « Nouveautés », 19/12/2026) : un bandeau (jusqu'à 3 nouveautés, fond flouté tiré
// de l'œuvre) puis « Les dernières entrées », groupées par mois, avec un filtre par mois.
// Œuvres publiées ces 60 derniers jours, les plus récentes d'abord ; liste vide : invitation à visiter les collections.

const capitalize = (s) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);

// Dates dans la langue du visiteur : « 18 décembre », « Décembre » + « 2026 ».
const useDates = () => {
  const { locale } = useFormat();
  return useMemo(() => {
    const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
    const month = new Intl.DateTimeFormat(locale, { month: 'long' });
    return {
      day: (iso) => (iso ? day.format(new Date(iso)) : ''),
      month: (d) => (d ? capitalize(month.format(d)) : ''),
      year: (d) => (d ? String(d.getFullYear()) : ''),
    };
  }, [locale]);
};

const two = (n) => String(n).padStart(2, '0');

// Bandeau : l'œuvre (fond flouté de la même image), son texte, précédente / suivante.
const Opening = ({ works, onInspect }) => {
  const t = useT();
  const dates = useDates();
  const [index, setIndex] = useState(0);
  const touch = useRef(null);
  const count = works.length;
  const step = useCallback((d) => setIndex((i) => (i + d + count) % count), [count]);
  const w = works[Math.min(index, count - 1)];
  const onKey = (e) => { if (count > 1 && e.key === 'ArrowRight') step(1); if (count > 1 && e.key === 'ArrowLeft') step(-1); };
  const onTouchEnd = (e) => {
    const x0 = touch.current;
    touch.current = null;
    if (x0 == null || count < 2) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) step(dx > 0 ? -1 : 1);
  };

  return (
    <section className="nw__opening" aria-labelledby="new-title">
      <div className="nw__wash" aria-hidden="true"><img key={w.slug} src={w.image} alt="" /></div>
      <div className="nw__inner">
        <div className="nw__copy">
          <p className="sel__kicker">{t('Fraîchement accrochées')}</p>
          <h1 id="new-title">{t('Les')} <em>{t('nouveautés')}</em></h1>
          <div className="nw__story" aria-live="polite">
            <p className="nw__dateline">
              {w.collection && <>{w.collection} <span aria-hidden="true">·</span> </>}{dates.day(w.publishedAt)}
            </p>
            <h2>{w.title}</h2>
            {w.description && <p className="nw__text">{essayText(w.description, 200)}</p>}
            <div className="sel__acts">
              <Link to={`/artworks/${w.slug}`} className="sel__cta nw__cta">{t('Découvrir l’œuvre')} <Icon name="arrowRight" size={16} /></Link>
              <Fav work={w} className="nw__like" />
            </div>
          </div>
        </div>
        <div className="nw__exhibit">
          <button type="button" className="nw__enlarge" onClick={() => onInspect(w)} onKeyDown={onKey}
            onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}
            aria-label={t('Agrandir {title}', { title: w.title })}>
            <img key={w.slug} src={w.image} srcSet={w.srcSet || undefined} sizes={w.srcSet ? '(max-width: 740px) 90vw, 45vw' : undefined} alt={w.alt} />
          </button>
          {count > 1 && (
            <div className="nw__controls">
              <button type="button" onClick={() => step(-1)} aria-label={t('Œuvre précédente')}><Icon name="chevronLeft" size={18} /></button>
              <span className="nw__counter">{two(index + 1)} <i aria-hidden="true" /> {two(count)}</span>
              <button type="button" onClick={() => step(1)} aria-label={t('Œuvre suivante')}><Icon name="chevronRight" size={18} /></button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

const Entry = ({ work, onInspect }) => {
  const t = useT();
  const dates = useDates();
  return (
    <article className="nw__entry" data-reveal>
      <div className="nw__plate">
        <button type="button" onClick={() => onInspect(work)} aria-label={t('Aperçu de {title}', { title: work.title })}>
          <img src={work.image} srcSet={work.srcSet || undefined} sizes={work.srcSet ? '(max-width: 740px) 90vw, 45vw' : undefined}
            alt={work.alt} loading="lazy" decoding="async" />
        </button>
        <Fav work={work} className="sel__like--tile" />
      </div>
      <div className="nw__info">
        <div>
          <small>{dates.day(work.publishedAt)}{work.collection && <> <span aria-hidden="true">·</span> {work.collection}</>}</small>
          <h4><Link to={`/artworks/${work.slug}`}>{work.title}</Link></h4>
        </div>
        <Link to={`/artworks/${work.slug}`} className="nw__price">
          {work.fromPrice != null ? <Price work={work} /> : <>{t('Voir la fiche')} <Icon name="arrowRight" size={14} /></>}
        </Link>
      </div>
    </article>
  );
};

export const NewArtworksPage = () => {
  const t = useT();
  const dates = useDates();
  const dispatch = useDispatch();
  const artworks = useSelector((s) => s.artwork);
  useEffect(() => { if (!artworks.loaded && !artworks.loading) dispatch(fetchArtworks()); }, [dispatch, artworks.loaded, artworks.loading]);
  useEffect(() => { document.title = `${t('Nouveautés')} · Mimiarte`; }, [t]);

  const works = useMemo(() => newArtworks(artworks.items), [artworks.items]);
  const highlights = useMemo(() => newHighlights(works), [works]);
  const months = useMemo(() => groupByMonth(works), [works]);
  const [month, setMonth] = useState('');
  const shown = month ? months.filter((g) => g.key === month) : months;
  const total = shown.reduce((n, g) => n + g.works.length, 0);
  const [inspected, setInspected] = useState(null);
  const closeInspect = useCallback(() => setInspected(null), []);
  const ref = useRef(null);
  useReveal(ref, [works.length, month]);
  useOverlayNav(highlights.length > 0);
  const monthLabel = (g) => (g.date ? `${dates.month(g.date)} ${dates.year(g.date)}` : t('Sans date'));

  return (
    <div className="nw" ref={ref}>
      {highlights.length > 0 && <Opening works={highlights} onInspect={setInspected} />}

      <section className={`nw__journal ${highlights.length ? '' : 'nw__journal--alone'}`} aria-labelledby="journal-title">
        <div className="nw__head">
          <div>
            <p className="sel__kicker">{t('Les {days} derniers jours', { days: NEW_PERIOD_DAYS })}</p>
            {highlights.length > 0
              ? <h2 id="journal-title">{t('Les dernières')} <em>{t('entrées')}</em></h2>
              : <h1 id="journal-title">{t('Les')} <em>{t('nouveautés')}</em></h1>}
          </div>
          {works.length > 0 && (
            <div className="nw__filters">
              <span aria-live="polite">{total > 1 ? t('{n} œuvres', { n: total }) : t('{n} œuvre', { n: total })}</span>
              {months.length > 1 && (
                <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label={t('Filtrer par mois')}>
                  <option value="">{t('Tous les mois')}</option>
                  {months.map((g) => <option key={g.key} value={g.key}>{monthLabel(g)}</option>)}
                </select>
              )}
            </div>
          )}
        </div>

        {!artworks.loaded && <p className="sel__empty">{t('Chargement des œuvres…')}</p>}
        {artworks.loaded && works.length === 0 && (
          <div className="nw__empty">
            <p>{t('Aucune nouvelle œuvre ces {days} derniers jours. Les collections vous attendent.', { days: NEW_PERIOD_DAYS })}</p>
            <Link to="/collections" className="sel__cta">{t('Visiter les collections')}</Link>
          </div>
        )}

        {shown.map((g) => (
          <section key={g.key} className="nw__month" aria-label={monthLabel(g)}>
            <h3>{g.date ? <>{dates.month(g.date)} <i>{dates.year(g.date)}</i></> : t('Sans date')}</h3>
            <div className={`nw__grid nw__grid--${g.works.length === 3 ? 3 : 2}`}>
              {g.works.map((w) => <Entry key={w.slug} work={w} onInspect={setInspected} />)}
            </div>
          </section>
        ))}

        {works.length > 0 && <Link to="/collections" className="sel__line nw__explore">{t('Explorer toutes les collections')} <Icon name="arrowRight" size={14} /></Link>}
      </section>

      {inspected && <Inspect work={inspected} onClose={closeInspect} />}
    </div>
  );
};

export default NewArtworksPage;
