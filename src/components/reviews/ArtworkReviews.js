import { useEffect, useState } from 'react';
import { Link } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { getReviews } from '../../lib/api/reviewApi';
import ReviewCard from './ReviewCard';
import ReviewsInfo from './ReviewsInfo';
import { ReviewSummary } from './ReviewsPage';
import { StarRating, useFormatRating } from './Stars';

// Avis d'une œuvre (3 derniers + résumé). Sans identifiant (œuvre pas encore chargée) : rien n'est demandé.
export const useArtworkReviews = (artworkId) => {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!artworkId) { setData(null); return undefined; }
    let alive = true;
    getReviews({ artwork: artworkId, pageSize: 3, sort: 'recent' })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch(() => { if (alive) setData(null); });   // les avis ne doivent jamais bloquer la page produit
    return () => { alive = false; };
  }, [artworkId]);
  return data;
};

// Près du titre : « ★★★★☆ 4,6 · 12 avis » (lien vers la section). Rien tant qu'il n'y a aucun avis publié.
export const RatingSummaryLink = ({ data }) => {
  const t = useT();
  const formatRating = useFormatRating();
  const s = data?.summary;
  if (!s?.count) return null;
  return (
    <a href="#avis" className="rv-inline" aria-label={t('Note moyenne {rating} sur 5, {count} avis : voir les avis', { rating: formatRating(s.average), count: s.count })}>
      <StarRating value={s.average} size={15} />
      <span>{formatRating(s.average)}</span>
      <span className="rv-inline__count">· {t('{count} avis', { count: s.count })}</span>
    </a>
  );
};

// Adresse absolue d'une image (données structurées).
const absolute = (url) => {
  if (!url) return undefined;
  try { return new URL(url, window.location.origin).href; } catch { return undefined; }
};

// SEO : schema.org Product + AggregateRating + Review, UNIQUEMENT avec de vrais avis publiés (rien d'inventé).
export const productJsonLd = (art, data) => {
  const s = data?.summary;
  if (!art || !s?.count) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: art.title,
    ...(art.image ? { image: absolute(art.image) } : {}),
    ...(art.description ? { description: art.description } : {}),
    url: absolute(`/artworks/${art.slug}`),
    brand: { '@type': 'Brand', name: 'Mimiarte' },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: s.average,
      reviewCount: s.count,
      bestRating: 5,
      worstRating: 1,
    },
    review: (data.items ?? []).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.author },
      datePublished: String(r.createdAt).slice(0, 10),
      ...(r.title ? { name: r.title } : {}),
      reviewBody: r.body,
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
    })),
  };
};

// Section « Avis sur cette œuvre » de la page produit.
const ArtworkReviewsSection = ({ art, data }) => {
  const t = useT();
  const s = data?.summary;
  // Première page servie par le serveur : il a déjà placé les données produit (avec les avis) ; pas de doublon.
  const serverLd = typeof document !== 'undefined' && document.querySelector('script[type="application/ld+json"][data-seo]');
  const jsonLd = serverLd ? null : productJsonLd(art, data);
  return (
    <section className="rv-artwork" id="avis" aria-labelledby="rv-artwork-title">
      <header className="rv-artwork__head">
        <h2 id="rv-artwork-title" className="rv-artwork__title">{t('Avis sur cette œuvre')}</h2>
        <Link to="/avis" className="rv-artwork__all">{t('Voir tous les avis')}</Link>
      </header>
      {s?.count ? (
        <div className="rv-artwork__grid">
          <ReviewSummary summary={s} />
          <div className="rv-list">
            {data.items.map((r) => <ReviewCard key={r.id} review={r} showArtwork={false} reportReasons={data.reportReasons} />)}
          </div>
        </div>
      ) : (
        <p className="rv-artwork__empty">
          {t('Aucun avis publié sur cette œuvre pour le moment. Les avis sont écrits par des clients qui l’ont reçue, après la livraison.')}
        </p>
      )}
      <ReviewsInfo policy={data?.policy} compact />
      {jsonLd && (
        // Échappement de « < » : aucun texte d'avis ne peut refermer la balise.
        <script type="application/ld+json" data-testid="rv-jsonld" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      )}
    </section>
  );
};

export default ArtworkReviewsSection;
