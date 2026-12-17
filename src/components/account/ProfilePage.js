import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from '../../lib/i18n/router';
import { resetAccountStatus, saveAccount } from '../../lib/actions/accountActions';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import { DIAL_CODES, RESIDENCE_COUNTRIES, dialOf, joinPhone, splitPhone } from '../../lib/content/residenceCountries';

// État du formulaire à partir de la fiche : le téléphone est séparé en indicatif + numéro.
const fromProfile = (p) => {
  const country = p?.country ?? '';
  const { dial, national } = splitPhone(p?.phone, dialOf(country) ?? '+33');
  return { firstName: p?.firstName ?? '', lastName: p?.lastName ?? '', country, dial, national };
};

// Ce qui est enregistré (et comparé pour savoir si quelque chose a changé).
const toPayload = (f) => ({
  firstName: f.firstName.trim(), lastName: f.lastName.trim(), country: f.country, phone: joinPhone(f.dial, f.national),
});

// « Mes informations » : identité, pays (obligatoire pour commander) et téléphone avec indicatif.
// Le pays choisi à l'inscription est déjà sélectionné ; changer de pays règle l'indicatif, sauf s'il a été choisi à la main.
const ProfilePage = () => {
  const t = useT();
  const dispatch = useDispatch();
  const { profile, saving, saveError, saved } = useSelector((s) => s.account);
  const initial = useMemo(() => fromProfile(profile), [profile]);
  const [form, setForm] = useState(initial);
  const [dialChosen, setDialChosen] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { setForm(initial); setDialChosen(false); }, [initial]);
  useEffect(() => () => dispatch(resetAccountStatus()), [dispatch]);

  const payload = toPayload(form);
  const before = toPayload(initial);
  const dirty = Object.keys(payload).some((k) => payload[k] !== before[k]);

  const touch = () => {
    setError(null);
    if (saved || saveError) dispatch(resetAccountStatus());
  };
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); touch(); };
  const setCountry = (e) => {
    const country = e.target.value;
    setForm((f) => ({ ...f, country, dial: !dialChosen && dialOf(country) ? dialOf(country) : f.dial }));
    touch();
  };
  const setDial = (e) => { setDialChosen(true); setForm((f) => ({ ...f, dial: e.target.value })); touch(); };

  // Indicatif hors liste (numéro enregistré avant) : gardé comme option.
  const dialOptions = DIAL_CODES.some((d) => d.dial === form.dial) ? DIAL_CODES : [{ dial: form.dial, label: form.dial }, ...DIAL_CODES];

  const submit = (e) => {
    e.preventDefault();
    if (!payload.firstName || !payload.lastName) { setError(t('Le prénom et le nom sont obligatoires.')); return; }
    if (!payload.country) { setError(t('Choisissez votre pays.')); return; }
    const digits = form.national.replace(/\D/g, '').length;
    if (form.national.trim() && (digits < 6 || digits > 14 || !/^[0-9 ().-]+$/.test(form.national.trim()))) {
      setError(t('Le numéro de téléphone n’est pas valide.'));
      return;
    }
    dispatch(saveAccount(payload));
  };

  const missingForOrder = [!profile?.country && 'country', !profile?.phone && 'phone'].filter(Boolean);
  const MISSING_TEXTS = {
    country: tk('Pour pouvoir commander, indiquez votre pays.'),
    phone: tk('Pour pouvoir commander, indiquez votre téléphone.'),
    both: tk('Pour pouvoir commander, indiquez votre pays et votre téléphone.'),
  };
  const missingText = MISSING_TEXTS[missingForOrder.length > 1 ? 'both' : missingForOrder[0]];

  return (
    <form className="acct__form" onSubmit={submit} noValidate>
      <h2 className="acct__h2">{t('Mes informations')}</h2>

      {missingForOrder.length > 0 && (
        <p className="alert alert--info" role="status">
          {t(missingText)}
        </p>
      )}

      <fieldset className="acct__group">
        <legend>{t('Identité')}</legend>
        <div className="field-row acct__row">
          <label className="field">
            <span>{t('Prénom')}</span>
            <input value={form.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={100} required />
          </label>
          <label className="field">
            <span>{t('Nom')}</span>
            <input value={form.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={100} required />
          </label>
        </div>
        <div className="field-row acct__row">
          <label className="field">
            <span>{t('Adresse e-mail')}</span>
            <input value={profile.email} readOnly aria-describedby="email-hint" className="is-readonly" />
            <small id="email-hint">{t('C’est l’adresse qui vous sert à vous connecter.')}</small>
          </label>
          <label className="field">
            <span>{t('Pays')} <small>{t('(nécessaire pour commander)')}</small></span>
            <select value={form.country} onChange={setCountry} autoComplete="country" required>
              <option value="">{t('Choisissez votre pays')}</option>
              {RESIDENCE_COUNTRIES.map(([code, name]) => <option key={code} value={code}>{t(name)}</option>)}
            </select>
          </label>
        </div>
        <div className="field-row acct__row">
          <div className="field">
            <label htmlFor="acct-phone">{t('Téléphone')} <small>{t('(nécessaire pour commander, uniquement pour le livreur)')}</small></label>
            <div className="acct__phone">
              <select value={form.dial} onChange={setDial} aria-label={t('Indicatif téléphonique')} className="acct__dial">
                {dialOptions.map((d) => <option key={d.dial} value={d.dial}>{d.label}</option>)}
              </select>
              <input id="acct-phone" type="tel" value={form.national} onChange={set('national')} autoComplete="tel-national"
                placeholder="6 12 34 56 78" maxLength={24} aria-describedby="phone-hint" />
            </div>
            <small id="phone-hint">{t('L’indicatif suit votre pays ; vous pouvez en choisir un autre.')}</small>
          </div>
        </div>
      </fieldset>

      <p className="acct__hint acct__hint--links">
        {t('Vos adresses de livraison et de facturation se gèrent dans')} <Link to="/account/adresses">{t('Mes adresses')}</Link>.
      </p>

      {(error || saveError) && <p className="alert alert--error" role="alert">{error || saveError}</p>}
      {saved && !dirty && <p className="alert alert--success" role="status">{t('Vos informations sont enregistrées.')}</p>}

      <div className="acct__actions">
        <button type="submit" className="abtn abtn--primary" disabled={saving || !dirty}>
          {saving ? t('Enregistrement…') : t('Enregistrer')}
        </button>
        {dirty && !saving && (
          <button type="button" className="abtn abtn--ghost" onClick={() => { setForm(initial); setDialChosen(false); setError(null); }}>{t('Annuler')}</button>
        )}
      </div>
    </form>
  );
};

export default ProfilePage;
