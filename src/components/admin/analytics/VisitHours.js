import { countryFlag, countryLabel, deviceLabel, formatNumber, pageLabel } from './format';

// HEURES DE VISITE (demande de l'utilisateur, 2026-12-17) : à quelle heure les visiteurs arrivent (heure de Paris),
// et les dernières visites une par une, avec leur heure. Toujours anonyme : ni adresse IP, ni identité.

const timeFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' });
const utc = (iso) => new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`);

export const formatVisitTime = (iso) => `${dayFmt.format(utc(iso))} · ${timeFmt.format(utc(iso))}`;

/** Durée lisible entre deux instants : « 3 min », « 45 s », « 1 h 05 ». */
export const formatDuration = (fromIso, toIso) => {
  const s = Math.max(0, Math.round((utc(toIso) - utc(fromIso)) / 1000));
  if (s < 60) return s === 0 ? '—' : `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
};

/** Barres des 24 heures (visites commencées à chaque heure). */
export const HoursChart = ({ hours }) => {
  const list = hours?.length === 24 ? hours : Array.from({ length: 24 }, (_, h) => ({ hour: h, visits: 0, pageviews: 0 }));
  const max = Math.max(1, ...list.map((h) => h.visits));
  const best = list.reduce((a, b) => (b.visits > a.visits ? b : a), list[0]);
  return (
    <div className="freq-hours">
      {best.visits > 0 && (
        <p className="freq-hours__best">Heure la plus fréquentée : <strong>{best.hour} h – {best.hour + 1} h</strong> ({formatNumber(best.visits)} visite{best.visits > 1 ? 's' : ''})</p>
      )}
      <ol className="freq-hours__bars" aria-label="Visites selon l’heure d’arrivée (heure de Paris)">
        {list.map((h) => (
          <li key={h.hour} title={`${h.hour} h – ${h.hour + 1} h : ${h.visits} visite(s), ${h.pageviews} page(s) vue(s)`}>
            <span className="freq-hours__bar" style={{ height: `${(h.visits / max) * 100}%` }} />
            <span className="sr-only">{h.hour} h : {h.visits} visite{h.visits > 1 ? 's' : ''}</span>
            <span className="freq-hours__label" aria-hidden="true">{h.hour % 3 === 0 ? `${h.hour}h` : ''}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

/** Les dernières visites, une par ligne. */
export const RecentVisits = ({ visits }) => {
  if (!visits?.length) return <p className="muted">Aucune visite sur la période.</p>;
  return (
    <div className="freq-table-wrap">
      <table className="freq-table freq-visits">
        <caption className="sr-only">Dernières visites</caption>
        <thead>
          <tr>
            <th scope="col">Arrivée</th>
            <th scope="col">Pays</th>
            <th scope="col">Appareil</th>
            <th scope="col">Source</th>
            <th scope="col">Page d’arrivée</th>
            <th scope="col" className="num">Pages</th>
            <th scope="col" className="num">Durée</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((v) => (
            <tr key={`${v.startedAt}-${v.landingPath}`}>
              <th scope="row" className="freq-visits__time">{formatVisitTime(v.startedAt)}</th>
              <td><span className="freq-flag" aria-hidden="true">{countryFlag(v.country)}</span>{countryLabel(v.country)}</td>
              <td>{deviceLabel(v.device)}</td>
              <td>{v.referrerDomain ?? v.channel}</td>
              <td className="freq-visits__path">{pageLabel(v.landingPath) ?? v.landingPath}</td>
              <td className="num">{formatNumber(v.pages)}</td>
              <td className="num">{formatDuration(v.startedAt, v.lastAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
