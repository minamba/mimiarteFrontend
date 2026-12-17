import { quote } from '../lib/content/homeContent';
import { useT } from '../lib/i18n/I18nProvider';

// Bandeau citation de fin de page (signature de la marque).
const QuoteSection = () => {
  const t = useT();
  return (
    <section className="quote" aria-label={t('La sélection Mimiarte')}>
      <svg className="quote__brush" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
        <path d="M10 120 C 140 40, 300 20, 590 60" />
        <path d="M40 150 C 200 90, 380 80, 560 110" />
      </svg>
      <div className="container quote__inner">
        <blockquote className="quote__text">
          <span className="quote__mark" aria-hidden="true">“</span>
          <p>{t(quote.text)}</p>
          <span className="quote__mark quote__mark--end" aria-hidden="true">”</span>
        </blockquote>
        <p className="quote__signature">
          {quote.signature.map((line) => (
            <span key={line}>{t(line)}</span>
          ))}
        </p>
      </div>
    </section>
  );
};

export default QuoteSection;
