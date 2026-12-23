import { Link } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { useCardPromotions } from '../../lib/hooks/usePromotions';
import { FromPrice } from '../promotions/PromoPrice';
import ArtImage from '../ArtImage';
import { cardSizes } from '../../lib/images/media';

// Grille d'œuvres (même présentation que la page d'une collection). `badge(w, i)` : pastille facultative sur la carte.
// label : nom de la liste (déjà traduit par l'appelant).
const ArtworkGrid = ({ works, badge, label }) => {
  const t = useT();
  const { money } = useFormat();
  const promos = useCardPromotions();   // Admin · Promotions : prix remisé calculé par le serveur
  return (
    <ul className="cpage__grid" aria-label={label ?? t('Œuvres')}>
      {works.map((w, i) => (
        <li key={w.slug} className="cpage__item" style={{ '--i': i, '--r': w.ratio }}>
          <Link to={`/artworks/${w.slug}`} className="artcard">
            <span className="artcard__frame" style={{ aspectRatio: w.ratio }}>
              <ArtImage image={w.image} placeholder={w.placeholder} framing={w.framing} alt={w.alt} srcSet={w.srcSet} sizes={cardSizes(w.ratio)} className="artcard__img" />
              {badge?.(w, i) && <span className="artcard__badge">{badge(w, i)}</span>}
            </span>
            <span className="artcard__body">
              <span className="artcard__title">{w.title}</span>
              {w.collection
                ? <span className="artcard__tech">{t('Collection {name}', { name: w.collection })}</span>
                : <span className="artcard__tech">{t(w.technique)}</span>}
              {w.fromPrice != null && <FromPrice from={w.fromPrice} promo={promos.artworks.get(w.id)} format={money} className="artcard__price" />}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

export default ArtworkGrid;
