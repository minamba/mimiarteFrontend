import { useT } from '../lib/i18n/I18nProvider';

// Page provisoire pour les routes pas encore développées.
// title : texte français (marqué tk() chez l'appelant), traduit ici.
const ComingSoon = ({ title }) => {
  const t = useT();
  return (
    <section className="coming-soon container">
      <p className="eyebrow">{t('Bientôt disponible')}</p>
      <h1>{title ? t(title) : title}</h1>
    </section>
  );
};

export default ComingSoon;
