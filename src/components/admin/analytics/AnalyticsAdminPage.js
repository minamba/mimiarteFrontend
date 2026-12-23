import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getAnalyticsReport } from '../../../lib/api/analyticsApi';
import { getErrorMessage } from '../../../lib/api/errors';
import VisitsChart from './VisitsChart';
import { HoursChart, RecentVisits } from './VisitHours';
import { CALENDAR_VIEWS, isCalendarView, labelOf, rangeOf, shift, todayIso } from './calendarPeriods';
import {
  countryFlag, countryLabel, deviceLabel, evolution, formatDecimal, formatEuros, formatNumber, formatShare,
  formatLongDay, pageLabel, share,
} from './format';

export const PERIODS = [
  { key: '7', label: '7 jours' },
  { key: '30', label: '30 jours' },
  { key: '90', label: '90 jours' },
  { key: '365', label: '12 mois' },
];

// Évolution par rapport à la période précédente (▲ / ▼). « inverse » : une baisse est une bonne nouvelle (taux de rebond).
const Trend = ({ current, previous, inverse = false, unit = '%' }) => {
  if (previous == null) return null;
  if (unit === 'pts') {
    const diff = Math.round(current - previous);
    if (diff === 0) return <span className="freq-trend">= stable</span>;
    const good = inverse ? diff < 0 : diff > 0;
    return <span className={`freq-trend ${good ? 'is-up' : 'is-down'}`}>{diff > 0 ? '▲' : '▼'} {Math.abs(diff)} pt{Math.abs(diff) > 1 ? 's' : ''}</span>;
  }
  const e = evolution(current, previous);
  if (e === null) return current > 0 ? <span className="freq-trend is-up">nouveau</span> : null;
  if (e === 0) return <span className="freq-trend">= stable</span>;
  const good = inverse ? e < 0 : e > 0;
  return (
    <span className={`freq-trend ${good ? 'is-up' : 'is-down'}`} title="Par rapport à la période précédente">
      {e > 0 ? '▲' : '▼'} {Math.abs(e)} %
    </span>
  );
};

// Compteur à part des pages vues NON comptées (23/12/2026) : robots (user-agent connu, navigateur piloté, sans langue…),
// appareils et comptes de l'équipe, pages d'administration. Gardées, jamais mêlées aux visiteurs.
const EXCLUDED_LABELS = { robot: 'robots', equipe: 'équipe', admin: 'administration' };
export const ExcludedNote = ({ excluded }) => {
  if (!excluded) return null;
  const reasons = (excluded.reasons ?? []).filter((r) => r.pageviews > 0);
  return (
    <p className="freq-excluded" data-testid="freq-excluded">
      <strong>Robots / équipe exclus : {formatNumber(excluded.pageviews ?? 0)} page{excluded.pageviews > 1 ? 's' : ''} vue{excluded.pageviews > 1 ? 's' : ''}</strong>
      {reasons.length > 0 && (
        <> ({reasons.map((r) => `${formatNumber(r.pageviews)} ${EXCLUDED_LABELS[r.reason] ?? r.reason}`).join(', ')})</>
      )}
      {' '}: non comptées dans les chiffres ci-dessus.
    </p>
  );
};

// Barre de part (décorative : la valeur est écrite à côté).
const Bar = ({ value }) => (
  <span className="freq-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></span>
);

const Card = ({ title, sub, children, className = '' }) => (
  <section className={`freq-card ${className}`}>
    <header className="freq-card__head">
      <h2 className="freq-card__title">{title}</h2>
      {sub && <p className="freq-card__sub">{sub}</p>}
    </header>
    {children}
  </section>
);

const ratios = (t) => ({
  perVisit: t.visits ? t.pageviews / t.visits : 0,
  bounce: t.visits ? (t.bounces / t.visits) * 100 : 0,
});

// Fréquentation (admin) : mesure maison (sans cookie) + rappel Google Analytics.
// Priorité de la page : d'où viennent les visiteurs (sources) et de quel pays.
const AnalyticsAdminPage = () => {
  const [params, setParams] = useSearchParams();
  const period = PERIODS.some((p) => p.key === params.get('periode')) ? params.get('periode') : '30';
  // Vue calendrier (Jour, Semaine, Mois, Année) avec navigation ; sinon période glissante (7, 30, 90 jours, 12 mois).
  // Par défaut (aucun choix dans l'adresse) : la journée d'aujourd'hui (demande de l'utilisateur, 20/12/2026).
  const rolling = PERIODS.some((p) => p.key === params.get('periode'));
  const view = isCalendarView(params.get('vue')) ? params.get('vue') : rolling ? null : 'jour';
  const today = todayIso();
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date') : today;
  const range = view ? rangeOf(view, anchor) : null;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    getAnalyticsReport(range ? { from: range.from, to: range.to } : { period: Number(period) })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [period, range?.from, range?.to]);   // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (key) => {
    const next = new URLSearchParams(params);
    next.delete('vue'); next.delete('date');
    next.set('periode', key);   // toujours écrit : sans paramètre, la page s'ouvre sur « Jour »
    setParams(next, { replace: true });
  };
  const showCalendar = (v, date = anchor) => {
    const next = new URLSearchParams(params);
    next.delete('periode');
    next.set('vue', v);
    if (date === today) next.delete('date'); else next.set('date', date);
    setParams(next, { replace: true });
  };
  // Pas de période suivante au-delà d'aujourd'hui.
  const nextAnchor = view ? shift(view, anchor, 1) : null;
  const canGoNext = view && rangeOf(view, nextAnchor).from <= today;

  const t = data?.totals;
  const p = data?.previous?.totals;
  const now = t ? ratios(t) : null;
  const before = p ? ratios(p) : null;
  const empty = data && t.pageviews === 0;
  const visitors = t?.visitors ?? 0;
  const visits = t?.visits ?? 0;
  const periodLabel = view ? labelOf(view, anchor) : PERIODS.find((x) => x.key === period)?.label;

  return (
    <section className="apage apage--wide freq">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Fréquentation</h1>
          <p className="apage__sub">
            D’où viennent vos visiteurs, de quel pays, et ce qu’ils regardent. Mesure anonyme, sans cookie :
            chaque visiteur compte pour un par jour.
          </p>
        </div>
        <div className="freq-periods">
          <div className="segmented" role="group" aria-label="Période du calendrier">
            {CALENDAR_VIEWS.map((x) => (
              <button key={x.key} type="button" className={`segmented__btn ${view === x.key ? 'is-active' : ''}`}
                aria-pressed={view === x.key} onClick={() => showCalendar(x.key)}>{x.label}</button>
            ))}
          </div>
          <div className="segmented segmented--quiet" role="group" aria-label="Derniers jours">
            {PERIODS.map((x) => (
              <button key={x.key} type="button" className={`segmented__btn ${!view && period === x.key ? 'is-active' : ''}`}
                aria-pressed={!view && period === x.key} onClick={() => choose(x.key)}>{x.label}</button>
            ))}
          </div>
        </div>
      </header>

      {view && (
        <nav className="freq-nav" aria-label="Changer de période">
          <button type="button" className="freq-nav__arrow" aria-label="Période précédente" onClick={() => showCalendar(view, shift(view, anchor, -1))}>‹</button>
          <span className="freq-nav__label" aria-live="polite">{labelOf(view, anchor)}</span>
          <button type="button" className="freq-nav__arrow" aria-label="Période suivante" disabled={!canGoNext}
            onClick={() => showCalendar(view, nextAnchor)}>›</button>
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={rangeOf(view, anchor).to >= today && rangeOf(view, anchor).from <= today}
            onClick={() => showCalendar(view, today)}>Aujourd’hui</button>
        </nav>
      )}

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {loading && !data && <p className="state">Chargement de la fréquentation…</p>}

      {data && (
        <div className={`freq__body ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
          <p className="freq__range">
            Du {formatLongDay(data.from)} au {formatLongDay(data.to)}
            <span className="muted"> · comparé aux {data.days} jours précédents</span>
          </p>

          <ul className="kpis freq-kpis" aria-label={`Chiffres clés sur ${periodLabel}`}>
            <li className="kpi">
              <span className="kpi__value">{formatNumber(t.visitors)}</span>
              <span className="kpi__label">visiteurs uniques</span>
              <Trend current={t.visitors} previous={p?.visitors} />
            </li>
            <li className="kpi">
              <span className="kpi__value">{formatNumber(t.pageviews)}</span>
              <span className="kpi__label">pages vues</span>
              <Trend current={t.pageviews} previous={p?.pageviews} />
            </li>
            <li className="kpi">
              <span className="kpi__value">{formatNumber(t.visits)}</span>
              <span className="kpi__label">visites</span>
              <Trend current={t.visits} previous={p?.visits} />
            </li>
            <li className="kpi">
              <span className="kpi__value">{formatDecimal(now.perVisit)}</span>
              <span className="kpi__label">pages par visite</span>
              {p?.visits ? <Trend current={now.perVisit} previous={before.perVisit} /> : null}
            </li>
            <li className="kpi">
              <span className="kpi__value">{t.visits ? `${Math.round(now.bounce)} %` : '—'}</span>
              <span className="kpi__label">taux de rebond <small>(visites d’une seule page)</small></span>
              {p?.visits && t.visits ? <Trend current={now.bounce} previous={before.bounce} inverse unit="pts" /> : null}
            </li>
          </ul>
          <ExcludedNote excluded={data.excluded} />

          {empty ? (
            <div className="empty">
              <p className="empty__title">Pas encore de visite sur cette période</p>
              <p>Les visites s’afficheront ici dès les premiers passages sur le site (les vôtres et celles de l’équipe ne comptent pas).</p>
            </div>
          ) : (
            <>
              {view === 'jour' ? (
                // Une seule journée : la courbe par jour n'aurait qu'un point, on montre la journée heure par heure.
                <Card title="Visites de la journée, heure par heure" sub="Heure de Paris" className="freq-card--chart">
                  <HoursChart hours={data.hours} />
                </Card>
              ) : (
                <Card title="Visites par jour" className="freq-card--chart">
                  <VisitsChart series={data.series} />
                </Card>
              )}

              <div className={`freq-grid ${view === 'jour' ? '' : 'freq-grid--hours'}`}>
                {view !== 'jour' && (
                  <Card title="Heures de visite" sub="À quelle heure les visiteurs arrivent (heure de Paris)">
                    <HoursChart hours={data.hours} />
                  </Card>
                )}
                <Card title="Dernières visites" sub="Les 50 plus récentes de la période, une par ligne (anonymes)" className="freq-card--visits">
                  <RecentVisits visits={data.recentVisits} />
                </Card>
              </div>

              <div className="freq-grid freq-grid--main">
                <Card title="Pays" sub="De quel pays viennent vos visiteurs" className="freq-card--feature">
                  {data.countries.length === 0 ? <p className="muted">Aucun pays connu sur la période.</p> : (
                    <table className="freq-table">
                      <caption className="sr-only">Visiteurs par pays</caption>
                      <thead><tr><th scope="col">Pays</th><th scope="col" className="num">Visiteurs</th><th scope="col" className="num">Part</th></tr></thead>
                      <tbody>
                        {data.countries.map((c) => (
                          <tr key={c.key ?? 'inconnu'}>
                            <th scope="row">
                              <span className="freq-flag" aria-hidden="true">{countryFlag(c.key)}</span>
                              {countryLabel(c.key)}
                              <Bar value={share(c.visitors, visitors)} />
                            </th>
                            <td className="num">{formatNumber(c.visitors)}</td>
                            <td className="num freq-share">{formatShare(c.visitors, visitors)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {!data.geoIp?.available && (
                    <p className="freq-note">
                      Base des pays pas encore chargée sur le serveur : les nouvelles visites restent « inconnues » en attendant.
                      {data.geoIp?.problem
                        ? <> Dernier essai{data.geoIp.lastAttemptAt ? ` (${new Date(data.geoIp.lastAttemptAt).toLocaleString('fr-FR')})` : ''} : <strong>{data.geoIp.problem}</strong>. Emplacement : <code>{data.geoIp.path}</code>. Nouvel essai automatique toutes les heures.</>
                        : data.geoIp?.lastAttemptAt
                          ? <> Téléchargement en cours ou à venir (emplacement : <code>{data.geoIp.path}</code>).</>
                          : <> Si ce message reste après le redémarrage de l’API, l’API en ligne n’a pas encore la mise à jour qui télécharge la base.</>}
                    </p>
                  )}
                </Card>

                <Card title="Sources" sub="Comment les visiteurs arrivent sur le site" className="freq-card--feature">
                  <table className="freq-table">
                    <caption className="sr-only">Visites par source</caption>
                    <thead><tr><th scope="col">Source</th><th scope="col" className="num">Visites</th><th scope="col" className="num">Part</th></tr></thead>
                    <tbody>
                      {data.channels.map((c) => (
                        <tr key={c.key}>
                          <th scope="row">{c.key}<Bar value={share(c.visits, visits)} /></th>
                          <td className="num">{formatNumber(c.visits)}</td>
                          <td className="num freq-share">{formatShare(c.visits, visits)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {data.referrers.length > 0 && (
                    <>
                      <h3 className="freq-card__subtitle">Sites qui vous envoient des visiteurs</h3>
                      <ul className="freq-list">
                        {data.referrers.map((r) => (
                          <li key={r.key}><span>{r.key}</span><span className="num">{formatNumber(r.visits)} visite{r.visits > 1 ? 's' : ''}</span></li>
                        ))}
                      </ul>
                    </>
                  )}
                  {data.campaigns?.length > 0 && (
                    <>
                      <h3 className="freq-card__subtitle">Campagnes (utm_campaign)</h3>
                      <ul className="freq-list">
                        {data.campaigns.map((r) => (
                          <li key={r.key}><span>{r.key}</span><span className="num">{formatNumber(r.visits)} visite{r.visits > 1 ? 's' : ''}</span></li>
                        ))}
                      </ul>
                    </>
                  )}
                </Card>
              </div>

              <div className="freq-grid">
                <Card title="Pages les plus vues">
                  <table className="freq-table">
                    <caption className="sr-only">Pages les plus vues</caption>
                    <thead><tr><th scope="col">Page</th><th scope="col" className="num">Vues</th><th scope="col" className="num">Visiteurs</th></tr></thead>
                    <tbody>
                      {data.pages.map((pg) => (
                        <tr key={pg.path}>
                          <th scope="row">
                            <a href={pg.path} target="_blank" rel="noreferrer" className="freq-link">
                              {pageLabel(pg.path) ?? pg.path}
                            </a>
                            {pageLabel(pg.path) && <span className="freq-path">{pg.path}</span>}
                          </th>
                          <td className="num">{formatNumber(pg.pageviews)}</td>
                          <td className="num">{formatNumber(pg.visitors)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>

                <Card title="Œuvres les plus vues">
                  {data.artworks.length === 0 ? <p className="muted">Aucune page d’œuvre vue sur la période.</p> : (
                    <table className="freq-table">
                      <caption className="sr-only">Œuvres les plus vues</caption>
                      <thead><tr><th scope="col">Œuvre</th><th scope="col" className="num">Vues</th><th scope="col" className="num">Visiteurs</th></tr></thead>
                      <tbody>
                        {data.artworks.map((a) => (
                          <tr key={a.slug}>
                            <th scope="row">
                              <a href={`/artworks/${a.slug}`} target="_blank" rel="noreferrer" className="freq-link">{a.title ?? a.slug}</a>
                            </th>
                            <td className="num">{formatNumber(a.views)}</td>
                            <td className="num">{formatNumber(a.visitors)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {data.exhibitions?.length > 0 && (
                    <>
                      <h3 className="freq-card__subtitle">Expositions virtuelles</h3>
                      <ul className="freq-list">
                        {data.exhibitions.map((x) => (
                          <li key={x.slug}>
                            <a href={`/expositions/${x.slug}`} target="_blank" rel="noreferrer" className="freq-link">{x.title ?? x.slug}</a>
                            <span className="num">{formatNumber(x.views)} vue{x.views > 1 ? 's' : ''}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </Card>
              </div>

              <div className="freq-grid">
                <Card title="Appareils">
                  <ul className="freq-devices">
                    {data.devices.map((d) => (
                      <li key={d.key ?? 'inconnu'}>
                        <span className="freq-devices__label">{deviceLabel(d.key)}</span>
                        <Bar value={share(d.visitors, visitors)} />
                        <span className="num freq-share">{formatShare(d.visitors, visitors)}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card title="Entonnoir de vente" sub="Visites ayant atteint chaque étape">
                  <Funnel funnel={data.funnel} />
                </Card>
              </div>
            </>
          )}

          <GoogleAnalyticsCard ga={data.googleAnalytics} />

          <ClarityCard clarity={data.clarity} />

          <p className="freq-credits">
            {data.geoIp?.attribution ?? 'Géolocalisation : DB-IP, CC BY 4.0'}
            {' '}(<a href="https://db-ip.com" target="_blank" rel="noreferrer">db-ip.com</a>)
            {' · '}Données conservées {data.retentionMonths ?? 25} mois, puis supprimées automatiquement.
          </p>
        </div>
      )}
    </section>
  );
};

const FUNNEL_STEPS = [
  { key: 'artworkViews', label: 'Vues d’une œuvre' },
  { key: 'addToCart', label: 'Ajouts au panier' },
  { key: 'beginCheckout', label: 'Débuts de paiement' },
  { key: 'purchases', label: 'Achats' },
];

const Funnel = ({ funnel }) => {
  const first = funnel?.artworkViews ?? 0;
  return (
    <>
      <ol className="freq-funnel">
        {FUNNEL_STEPS.map((s, i) => {
          const value = funnel?.[s.key] ?? 0;
          const prev = i ? funnel?.[FUNNEL_STEPS[i - 1].key] ?? 0 : null;
          return (
            <li key={s.key} className="freq-funnel__step">
              <span className="freq-funnel__label">{s.label}</span>
              <span className="freq-funnel__value">{formatNumber(value)}</span>
              <Bar value={first ? share(value, first) : 0} />
              {i > 0 && <span className="freq-funnel__rate">{prev ? `${formatShare(value, prev)} de l’étape précédente` : '—'}</span>}
            </li>
          );
        })}
      </ol>
      <p className="freq-funnel__total">
        Conversion : <strong>{first ? formatShare(funnel.purchases, first) : '—'}</strong> des visites ayant vu une œuvre
        {funnel?.revenue > 0 && <> · {formatEuros(funnel.revenue)} de ventes mesurées</>}
      </p>
    </>
  );
};

const GoogleAnalyticsCard = ({ ga }) => (
  <section className={`freq-ga ${ga?.configured ? 'is-on' : ''}`} aria-labelledby="freq-ga-title">
    <div>
      <h2 id="freq-ga-title" className="freq-card__title">Google Analytics</h2>
      {ga?.configured ? (
        <p>Configuré (<code>{ga.measurementId}</code>). Chargé seulement pour les visiteurs qui l’acceptent dans le bandeau cookies.</p>
      ) : (
        <p>Non configuré : renseignez l’identifiant de mesure (G-…) dans le réglage <code>Analytics:GoogleMeasurementId</code> de l’API, puis redémarrez-la. Le bandeau cookies apparaîtra alors sur le site.</p>
      )}
      <p className="freq-note">
        Google Analytics ne voit que les visiteurs ayant accepté les cookies : ses chiffres sont donc plus bas
        que ceux de cette page, qui compte tout le monde de façon anonyme.
      </p>
    </div>
    <a className="abtn abtn--ghost abtn--sm" href="https://analytics.google.com/" target="_blank" rel="noreferrer">
      Ouvrir Google Analytics
    </a>
  </section>
);

// Microsoft Clarity : enregistrements de sessions et cartes de chaleur (consultés sur le site de Microsoft).
const ClarityCard = ({ clarity }) => (
  <section className={`freq-ga ${clarity?.configured ? 'is-on' : ''}`} aria-labelledby="freq-clarity-title">
    <div>
      <h2 id="freq-clarity-title" className="freq-card__title">Microsoft Clarity</h2>
      {clarity?.configured ? (
        <p>Configuré (<code>{clarity.projectId}</code>). Enregistre les parcours des visiteurs qui acceptent le bandeau cookies, pages personnelles masquées. Jamais vos visites ni celles de l’équipe.</p>
      ) : (
        <p>Non configuré : renseignez l’identifiant du projet dans le réglage <code>Analytics:ClarityProjectId</code> de l’API, puis redémarrez-la.</p>
      )}
    </div>
    <a className="abtn abtn--ghost abtn--sm" href="https://clarity.microsoft.com/" target="_blank" rel="noreferrer">Ouvrir Clarity</a>
  </section>
);

export default AnalyticsAdminPage;
