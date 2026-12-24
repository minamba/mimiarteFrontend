import { useEffect, useState } from 'react';
import { getPriceAdvice } from '../../../lib/api/pricingApi';
import { getErrorMessage } from '../../../lib/api/errors';

const euro = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: v % 1 ? 2 : 0 }).format(v);
const pct = (v) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(v)} %`;

// Cellule « prix · marge (taux) ».
const Cell = ({ d }) => (d
  ? <>{euro(d.price)} <small>· {euro(d.margin)} ({pct(d.rate)})</small></>
  : <span className="padv__na">—</span>);

// Conseil de prix de l'œuvre : d'après les proportions de l'image, le coût réel de la version de base
// (tirage d'art encadré, plus petit format compatible, cadre noir) et la marge de chaque option au prix saisi.
const PriceAdvisor = ({ ratio, price, pixels, onPick }) => {
  const [advice, setAdvice] = useState(null);
  const [error, setError] = useState(null);
  const value = Number(String(price ?? '').replace(',', '.'));
  const priceParam = Number.isFinite(value) && value > 0 ? value : null;

  const pxW = pixels?.width;
  const pxH = pixels?.height;
  const pxHd = Boolean(pixels?.hd);

  useEffect(() => {
    if (!ratio) return undefined;
    let alive = true;
    const id = setTimeout(() => {
      getPriceAdvice(ratio, priceParam, pxW ? { width: pxW, height: pxH, hd: pxHd } : null)
        .then(({ data }) => { if (alive) { setAdvice(data); setError(null); } })
        .catch((e) => alive && setError(getErrorMessage(e)));
    }, 350);   // attend la fin de la saisie
    return () => { alive = false; clearTimeout(id); };
  }, [ratio, priceParam, pxW, pxH, pxHd]);

  if (!ratio) return <p className="padv padv--empty">Ajoutez l’image de l’œuvre pour obtenir un prix conseillé.</p>;
  if (error) return <p className="padv padv--empty">{error}</p>;
  if (!advice) return <p className="padv padv--empty">Calcul du prix conseillé…</p>;
  if (!advice.available) return <p className="padv padv--empty">{advice.message}</p>;

  const { reference: ref, suggestions, current, assumptions, resolution } = advice;
  // Libellés selon le statut : en franchise de TVA (micro-entreprise), pas de « TTC / HT » ; « il vous reste » = après cotisations.
  const franchise = Boolean(assumptions.vatFranchise);
  const social = Number(assumptions.socialRate) || 0;
  const ttc = franchise ? '' : ' TTC';
  const ht = franchise ? '' : ' HT';
  const kept = social > 0 ? 'il vous reste' : 'marge';
  const pctLabel = (v) => String(Math.round(v * 1000) / 10).replace('.', ',');

  return (
    <div className="padv">
      <p className="padv__title">{franchise ? 'Prix de vente conseillé' : 'Prix conseillé (TTC)'}</p>
      <p className="padv__ref">
        Version de base pour ces proportions : <strong>{ref.support} {ref.size} · {/^(sans|cadre)/i.test(ref.frame) ? ref.frame.toLowerCase() : `cadre ${ref.frame.toLowerCase()}`}</strong>,
        {franchise ? (
          <> qui vous coûte <strong>{euro(ref.costPaid ?? ref.cost)} TTC</strong>, TVA non récupérable en franchise
            {' '}({euro(ref.cost)} HT : fabrication {euro(ref.production)} + livraison {euro(ref.shipping)}).</>
        ) : (
          <> qui vous coûte <strong>{euro(ref.cost)} HT</strong>, soit <strong>{euro(Math.round(ref.cost * (1 + assumptions.vatRate) * 100) / 100)} TTC</strong>
            {' '}(fabrication {euro(ref.production)} + livraison {euro(ref.shipping)}, HT).</>
        )}
      </p>

      {resolution && (
        <p className={`padv__res ${resolution.source === 'hd' ? '' : 'is-web'}`}>
          {resolution.source === 'hd' ? 'Fichier HD' : 'Image du site (pas de fichier HD)'} : {resolution.width} × {resolution.height} px,
          formats proposés jusqu’à <strong>{resolution.maxSize}</strong> ({resolution.minPpi} ppp minimum).
        </p>
      )}

      <div className="padv__suggestions">
        {suggestions.map((s) => (
          <button key={s.label} type="button" className={`padv__pick ${priceParam === s.details.price ? 'is-active' : ''}`}
            onClick={() => onPick(String(s.details.price))} title={`Prix du marché pour ce format × ${String(s.factor ?? 1).replace('.', ',')}`}>
            <span className="padv__pick-label">{s.label}</span>
            <strong>{euro(s.details.price)}{ttc}</strong>
            <small>{kept} {euro(s.details.margin)}{ht} ({pct(s.details.rate)})</small>
          </button>
        ))}
      </div>

      {current && (
        <>
          <p className="padv__current">
            À <strong>{euro(current.reference.price)}{ttc}</strong>, {social > 0 ? 'il vous reste' : 'votre marge est de'}{' '}
            <strong>{euro(current.reference.margin)}{ht} ({pct(current.reference.rate)})</strong> sur la version de base.
            Sur l’ensemble des options : de {pct(current.minRate)} à {pct(current.maxRate)}, jusqu’à {euro(current.maxMargin)}{ht} par vente.
            {current.fromLadder && ' Ces prix viennent de la grille par format (Tarifs › Échelle) : le prix saisi ici ne sert qu’aux formats hors grille.'}
          </p>
          {current.reference.margin <= 0 && <p className="alert alert--error">Ce prix ne couvre pas le coût de fabrication et de livraison.</p>}
          <details className="padv__details" open>
            <summary>Formats disponibles pour cette œuvre ({current.rows.length}) · prix et {kept}</summary>
            <div className="ptable__wrap">
              <table className="ptable ptable--cards">
                <thead>
                  <tr><th>Support</th><th>Format</th><th>{franchise ? 'Prix · il vous reste' : `Prix TTC · ${kept}${ht}`}</th><th>Toile avec cadre</th></tr>
                </thead>
                <tbody>
                  {current.rows.map((r) => (
                    <tr key={`${r.support}-${r.size}`}>
                      <td>{r.support}</td>
                      <td>{r.size}</td>
                      <td><Cell d={r.bare} /></td>
                      <td><Cell d={r.framed} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <p className="padv__note">
        {franchise
          ? <>Micro-entreprise en franchise de TVA : le prix payé par le client est votre chiffre d’affaires, et la TVA du fournisseur n’est pas récupérable (coût TTC).</>
          : <>Prix TTC (TVA {Math.round(assumptions.vatRate * 100)} %), marges hors taxes.</>}
        {' '}Calcul après coût fournisseur (livraison offerte comprise), frais de paiement estimés
        ({String(assumptions.feePercent).replace('.', ',')} % + {euro(assumptions.feeFixed)})
        {social > 0 ? <> et cotisations sociales ({pctLabel(social)} % du chiffre d’affaires)</> : null}.
      </p>
    </div>
  );
};

export default PriceAdvisor;
