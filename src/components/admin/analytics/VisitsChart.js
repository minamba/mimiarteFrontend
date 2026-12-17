import { useId } from 'react';
import { formatDay, formatLongDay, formatNumber } from './format';

const W = 720;
const H = 220;
const PAD = { top: 12, right: 12, bottom: 26, left: 40 };

// Graduation « ronde » au-dessus du maximum (1, 2, 5 × 10^n).
export const niceMax = (max) => {
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow * 4 >= max) * pow;
  return step * 4;
};

// Courbe des visites par jour, en SVG fait main : visiteurs (or, avec aire) et pages vues (noir).
// Accessible : titre et description pour les lecteurs d'écran, tableau des données dépliable.
const VisitsChart = ({ series }) => {
  const id = useId();
  const n = series.length;
  const max = niceMax(Math.max(0, ...series.map((d) => Math.max(d.visitors, d.pageviews))));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v) => PAD.top + innerH - (v / max) * innerH;
  const line = (key) => series.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
  const area = n ? `${line('visitors')} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : '';
  const ticks = [0, 1, 2, 3, 4].map((k) => (max / 4) * k);
  const labelIdx = n <= 1 ? [0] : [...new Set([0, Math.floor((n - 1) / 2), n - 1])];
  const slot = n ? innerW / Math.max(1, n - 1) : innerW;
  const totalVisitors = series.reduce((s, d) => s + d.visitors, 0);
  const best = series.reduce((b, d) => (d.visitors > (b?.visitors ?? -1) ? d : b), null);

  return (
    <figure className="freq-chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="freq-chart__svg" role="img" aria-labelledby={`${id}-t ${id}-d`}>
        <title id={`${id}-t`}>Visiteurs et pages vues par jour</title>
        <desc id={`${id}-d`}>
          {`${formatNumber(totalVisitors)} visiteurs sur ${n} jours`}
          {best && best.visitors > 0 ? `, record le ${formatLongDay(best.day)} avec ${formatNumber(best.visitors)} visiteurs.` : '.'}
        </desc>
        {ticks.map((t) => (
          <g key={t} className="freq-chart__grid">
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end">{formatNumber(t)}</text>
          </g>
        ))}
        <path d={area} className="freq-chart__area" />
        <path d={line('pageviews')} className="freq-chart__line freq-chart__line--pages" />
        <path d={line('visitors')} className="freq-chart__line freq-chart__line--visitors" />
        {labelIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 6} className="freq-chart__xlabel"
            textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}>
            {formatDay(series[i]?.day)}
          </text>
        ))}
        {/* Zones de survol : infobulle native par jour */}
        {series.map((d, i) => (
          <rect key={d.day} x={x(i) - slot / 2} y={PAD.top} width={slot} height={innerH} className="freq-chart__hit">
            <title>{`${formatLongDay(d.day)} : ${formatNumber(d.visitors)} visiteurs, ${formatNumber(d.pageviews)} pages vues`}</title>
          </rect>
        ))}
      </svg>
      <figcaption className="freq-chart__legend">
        <span className="freq-legend freq-legend--visitors">Visiteurs</span>
        <span className="freq-legend freq-legend--pages">Pages vues</span>
      </figcaption>
      <details className="freq-chart__data">
        <summary>Voir les chiffres jour par jour</summary>
        <div className="ptable__wrap">
          <table className="ptable">
            <caption className="sr-only">Visiteurs et pages vues par jour</caption>
            <thead><tr><th scope="col">Jour</th><th scope="col">Visiteurs</th><th scope="col">Pages vues</th></tr></thead>
            <tbody>
              {[...series].reverse().map((d) => (
                <tr key={d.day}><td>{formatLongDay(d.day)}</td><td>{formatNumber(d.visitors)}</td><td>{formatNumber(d.pageviews)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
};

export default VisitsChart;
