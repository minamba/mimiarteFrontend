// Encart obligatoire (art. L111-7-2 et D111-17 du Code de la consommation) :
// comment les avis sont collectés, contrôlés, classés, conservés, et comment en signaler un.
import { useT } from '../../lib/i18n/I18nProvider';

export const DEFAULT_POLICY = { moderationDays: 3, retentionYears: 3, minBody: 20, maxBody: 2000, maxTitle: 120, maxPhotos: 3 };

export const PolicyList = ({ policy }) => {
  const t = useT();
  const p = { ...DEFAULT_POLICY, ...(policy ?? {}) };
  return (
    <ul className="rv-info__list">
      <li>
        <strong>{t('Réservés aux clients ayant reçu leur commande.')}</strong>{' '}
        {t('Chaque avis est rattaché à une commande livrée (mention « Achat vérifié ») ; il est déposé depuis le lien reçu par e-mail après la livraison ou depuis l’espace client.')}
      </li>
      <li><strong>{t('Aucune contrepartie')}</strong> {t('n’est offerte en échange d’un avis.')}</li>
      <li>
        <strong>{t('Relus avant publication')}</strong>
        {t(', sous {days} jours ouvrés. Les avis négatifs sont publiés comme les autres. Un avis n’est refusé que s’il contient des propos injurieux, des données personnelles, un contenu hors sujet ou sans rapport avec l’achat, de la publicité ou un contenu illicite ; son auteur est informé du motif.', { days: p.moderationDays })}
      </li>
      <li>
        <strong>{t('Classement :')}</strong> {t('du plus récent au plus ancien par défaut. La note moyenne tient compte de tous les avis publiés.')}
      </li>
      <li>
        <strong>{t('Modification :')}</strong> {t('l’auteur peut modifier son avis à tout moment ; un avis modifié est relu à nouveau avant d’être republié.')}
      </li>
      <li><strong>{t('Conservation :')}</strong> {t('les avis restent affichés {years} ans après leur dépôt.', { years: p.retentionYears })}</li>
      <li>
        <strong>{t('Dates :')}</strong>{' '}
        {t('chaque avis indique la date de son dépôt et celle de l’expérience (la livraison). Un avis vous semble contraire à ces règles ? Utilisez le bouton « Signaler cet avis ».')}
      </li>
    </ul>
  );
};

const ReviewsInfo = ({ policy, compact = false }) => {
  const t = useT();
  return compact ? (
    <details className="rv-info rv-info--compact">
      <summary>{t('Comment les avis sont-ils collectés et modérés ?')}</summary>
      <PolicyList policy={policy} />
    </details>
  ) : (
    <aside className="rv-info" id="moderation" aria-labelledby="rv-info-title">
      <h2 id="rv-info-title" className="rv-info__title">{t('Comment les avis sont-ils collectés et modérés ?')}</h2>
      <PolicyList policy={policy} />
    </aside>
  );
};

export default ReviewsInfo;
