import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { sendContact } from '../../lib/api/contactApi';
import { getErrorMessage } from '../../lib/api/errors';
import { fetchAccount } from '../../lib/actions/accountActions';
import { isAuthenticated } from '../../lib/reducers/authReducer';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';

// Mêmes sujets que le serveur (ContactController.Subjects). Code envoyé tel quel ; libellé traduit à l'affichage.
export const SUBJECTS = [
  ['commande', tk('Ma commande')],
  ['livraison', tk('Livraison')],
  ['oeuvre', tk('Une question sur une œuvre')],
  ['retour', tk('Œuvre abîmée ou non conforme')],
  ['compte', tk('Mon compte')],
  ['partenariat', tk('Partenariat, presse')],
  ['autre', tk('Autre demande')],
];
const WITH_ORDER = ['commande', 'livraison', 'retour'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Page « Contact » : le message arrive dans la boîte Support ; un client connecté retrouve son nom et son e-mail.
const ContactPage = () => {
  const t = useT();
  const dispatch = useDispatch();
  const auth = useSelector((s) => s.auth);
  const account = useSelector((s) => s.account);
  const signedIn = isAuthenticated(auth);
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: '', email: '', subject: params.get('sujet') ?? '', orderNumber: params.get('commande') ?? '', message: '', website: '',
  });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { document.title = `${t('Contact')} · Mimiarte`; }, [t]);
  useEffect(() => {
    if (signedIn && !account.loaded && !account.loading && !account.error) dispatch(fetchAccount());
  }, [signedIn, account.loaded, account.loading, account.error, dispatch]);

  // Client connecté : nom et e-mail repris du compte (sans écraser ce qu'il a déjà tapé).
  useEffect(() => {
    if (!signedIn) return;
    const p = account.profile;
    const name = [p?.firstName || auth.user?.firstName, p?.lastName || auth.user?.lastName].filter(Boolean).join(' ');
    const email = p?.email || auth.user?.email || '';
    setForm((f) => ({ ...f, name: f.name || name, email: f.email || email }));
  }, [signedIn, account.profile, auth.user]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const message = form.message.trim();
  const todo = form.name.trim().length < 2 ? t('Indiquez votre nom.')
    : !EMAIL.test(form.email.trim()) ? t('Indiquez une adresse e-mail valide.')
    : !form.subject ? t('Choisissez le sujet de votre message.')
    : message.length < 10 ? t('Écrivez votre message (10 caractères au moins).')
    : null;

  const submit = async (e) => {
    e.preventDefault();
    if (todo || sending) { setError(todo); return; }
    setSending(true);
    setError(null);
    try {
      await sendContact({ ...form, name: form.name.trim(), email: form.email.trim(), message, orderNumber: form.orderNumber.trim() || null });
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <section className="contact container">
        <div className="contact__done" role="status">
          <p className="eyebrow eyebrow--line">{t('Message envoyé')}</p>
          <h1 className="contact__title">{t('Merci,')} <em>{t('c’est bien reçu.')}</em></h1>
          <p>{t('Notre équipe vous répond au plus vite, en général sous 48 heures ouvrées. Un accusé de réception vient de vous être envoyé par e-mail.')}</p>
          <Link to="/" className="btn btn--gold">{t('Retour à la galerie')}</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="contact container">
      <header className="contact__head">
        <p className="eyebrow eyebrow--line">{t('Une question ?')}</p>
        <h1 className="contact__title">{t('Contactez-')}<em>{t('nous')}</em></h1>
        <p className="contact__intro">
          {t('Une question sur une œuvre, une commande ou une livraison ? Écrivez-nous : nous répondons en général sous 48 heures ouvrées.')}
        </p>
      </header>

      <form className="contact__form" onSubmit={submit} noValidate>
        <div className="contact__row">
          <label className="contact__field">
            <span>{t('Nom')}</span>
            <input value={form.name} onChange={set('name')} autoComplete="name" maxLength={100} required />
          </label>
          <label className="contact__field">
            <span>{t('E-mail')}</span>
            <input type="email" value={form.email} onChange={set('email')} autoComplete="email" maxLength={256} required />
          </label>
        </div>
        <div className="contact__row">
          <label className="contact__field">
            <span>{t('Sujet')}</span>
            <select value={form.subject} onChange={set('subject')} required>
              <option value="">{t('Choisissez un sujet…')}</option>
              {SUBJECTS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
            </select>
          </label>
          {WITH_ORDER.includes(form.subject) && (
            <label className="contact__field">
              <span>{t('N° de commande')} <small>{t('(facultatif)')}</small></span>
              <input value={form.orderNumber} onChange={set('orderNumber')} placeholder="MA-2026-0001" maxLength={30} />
            </label>
          )}
        </div>
        <div className="contact__field">
          <label htmlFor="contact-message">{t('Message')}</label>
          <textarea id="contact-message" value={form.message} onChange={set('message')} rows={7} maxLength={3000} required
            aria-describedby="contact-count" />
          <small id="contact-count" className="contact__count">{form.message.length} / 3 000</small>
        </div>
        {/* Champ piège pour les robots : invisible pour les visiteurs */}
        <label className="contact__trap" aria-hidden="true">
          {t('Site web')} <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
        </label>

        {error && <p className="alert alert--error" role="alert">{error}</p>}
        <p className="contact__legal">
          {t('Vos coordonnées servent uniquement à vous répondre.')} <Link to="/legal/confidentialite">{t('Politique de confidentialité')}</Link>
        </p>
        <button type="submit" className="btn btn--gold contact__send" disabled={sending || Boolean(todo)}>
          {sending ? t('Envoi…') : t('Envoyer mon message')}
        </button>
        {todo && !error && <p className="contact__todo">{todo}</p>}
      </form>
    </section>
  );
};

export default ContactPage;
