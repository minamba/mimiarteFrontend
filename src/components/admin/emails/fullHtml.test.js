import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import EmailComposer from './EmailComposer';
import NewMessageDialog from './NewMessageDialog';
import * as api from '../../../lib/api/emailAdminApi';
import * as mail from '../../../lib/api/mailboxApi';
import {
  FULL_HTML_COMMERCIAL_WITHOUT_UNSUBSCRIBE, FULL_HTML_EMPTY, FULL_HTML_MAX, FULL_HTML_TOO_LONG, fullHtmlProblem, htmlHasUnsubscribe,
  informationProblem,
} from './emailRules';
import { automationProblem } from './automationRules';

// LE MODE « HTML COMPLET » (repris de School IA) dans les trois écrans : diffusion, courriels automatiques et
// « Nouveau message » de la Messagerie. Le texte et le HTML sont gardés tous les deux ; une offre en HTML complet
// porte {{lien_desinscription}} ; l'aperçu reste dans le cadre isolé.

jest.mock('../../../lib/api/emailAdminApi');
jest.mock('../../../lib/api/mailboxApi');

const MAQUETTE = '<!DOCTYPE html>\n<html lang="fr"><body><h1>Bonjour {{prenom}}</h1></body></html>';
const OFFRE = '<!DOCTYPE html>\n<html lang="fr"><body><p>-20 %</p><a href="{{lien_desinscription}}">Se désinscrire</a></body></html>';
const PLACEHOLDER = '<!DOCTYPE html>\n<html lang="fr">\n…\n</html>';

const triggers = [
  { code: 'commande_livree', label: 'Commande livrée', eventPhrase: 'après la livraison', forcedPurpose: null, orderBased: true },
  { code: 'inactivite', label: 'Client inactif', eventPhrase: 'après la dernière visite', forcedPurpose: 'commercial', orderBased: false },
];

const settings = {
  sender: { address: 'no-reply@mimiarte.com', name: 'Mimiarte' },
  devRedirect: 'boite-test@example.com',
  unsubscribeAvailable: true,
  maxPiecesBytes: 5242880,
  variables: [{ key: 'prenom', label: 'Prénom du client' }, { key: 'nom', label: 'Nom du client' }, { key: 'lien_desinscription', label: 'Lien de désinscription' }],
  segments: [],
  automation: { triggers, themes: ['Avis'], intervalMinutes: 5, enabled: true },
};

const automatic = {
  id: 11, nature: 'automatique', name: 'Relance', theme: 'Avis', subject: 'Votre avis, {{prenom}}', title: '',
  body: 'Bonjour {{prenom}},\n\nTexte gardé.', fullHtml: '', isFullHtml: false, pieces: [], system: false,
  variables: [{ key: 'prenom', label: 'Le prénom du client' }, { key: 'lien_desinscription', label: 'Lien de désinscription' }],
  automation: {
    active: false, purpose: 'service', trigger: 'commande_livree', delayValue: 7, delayUnit: 'jours', sendHour: '10:00',
    frequency: null, weekDay: null, monthDay: null, segments: [], summary: '7 jours après la livraison', stats: null,
  },
};

beforeEach(() => {
  jest.resetAllMocks();
  api.getEmailSettings.mockResolvedValue({ data: settings });
  api.getEmailCampaignState.mockResolvedValue({ data: { running: false } });
  api.getEmailAudience.mockImplementation(({ promotion }) => Promise.resolve({ data: { count: promotion ? 3 : 12, groups: [] } }));
  api.searchEmailRecipients.mockResolvedValue({ data: [] });
  api.getEmailTemplates.mockImplementation((nature) => Promise.resolve({
    data: nature === 'automatique'
      ? [{ id: 11, nature: 'automatique', name: 'Relance', theme: 'Avis', active: false, deletable: true },
        { id: 14, nature: 'automatique', name: 'Confirmation de commande', theme: 'Commandes', active: false, system: true, deletable: false }]
      : [{ id: 5, nature: 'diffusion', name: 'Black Friday', theme: 'Promotions', isFullHtml: true }],
  }));
  api.getEmailTemplate.mockResolvedValue({ data: automatic });
});

const htmlBox = () => screen.getByRole('checkbox', { name: 'HTML complet' });

describe('règles du HTML complet', () => {
  test('vide, trop long, et offre sans {{lien_desinscription}} (un commentaire ne compte pas)', () => {
    expect(fullHtmlProblem({ isFullHtml: false, fullHtml: '', commercial: true })).toBeNull();
    expect(fullHtmlProblem({ isFullHtml: true, fullHtml: '  ', commercial: false })).toBe(FULL_HTML_EMPTY);
    expect(fullHtmlProblem({ isFullHtml: true, fullHtml: 'a'.repeat(FULL_HTML_MAX + 1), commercial: false })).toBe(FULL_HTML_TOO_LONG);
    expect(fullHtmlProblem({ isFullHtml: true, fullHtml: MAQUETTE, commercial: true })).toBe(FULL_HTML_COMMERCIAL_WITHOUT_UNSUBSCRIBE);
    expect(fullHtmlProblem({ isFullHtml: true, fullHtml: OFFRE, commercial: true })).toBeNull();
    expect(htmlHasUnsubscribe('<p>a</p><!-- {{lien_desinscription}} -->')).toBe(false);
  });

  test('en HTML complet, c’est le HTML qui est jugé (le texte gardé ne compte pas)', () => {
    const form = { subject: 'Info', title: '', body: 'texte {{lien_desinscription}}', fullHtml: MAQUETTE };
    expect(informationProblem({ promotion: false, ...form, isFullHtml: true })).toBeNull();
    expect(informationProblem({ promotion: false, ...form, isFullHtml: false })).toMatch(/c’est une offre/);
    expect(informationProblem({ promotion: false, ...form, fullHtml: OFFRE, isFullHtml: true })).toMatch(/c’est une offre/);
  });

  test('un automatique commercial allumé en HTML complet doit porter le lien', () => {
    const settingsOn = { active: true, purpose: 'commercial', trigger: 'commande_livree', delayValue: 7, delayUnit: 'jours', sendHour: '10:00' };
    expect(automationProblem({ settings: settingsOn, subject: 'S', title: '', body: MAQUETTE, isFullHtml: true }))
      .toBe(FULL_HTML_COMMERCIAL_WITHOUT_UNSUBSCRIBE);
    expect(automationProblem({ settings: settingsOn, subject: 'S', title: '', body: OFFRE, isFullHtml: true })).toBeNull();
    // Éteint : on peut finir d'écrire la maquette.
    expect(automationProblem({ settings: { ...settingsOn, active: false }, subject: 'S', title: '', body: MAQUETTE, isFullHtml: true })).toBeNull();
  });
});

describe('diffusion de masse', () => {
  test('la case ouvre le champ HTML ; décocher et recocher garde le texte ET le HTML', async () => {
    render(<EmailComposer />);
    await screen.findByText(/no-reply@mimiarte.com/);
    fireEvent.change(screen.getByLabelText(/^Message/), { target: { value: 'Mon texte' } });

    fireEvent.click(htmlBox());
    const field = screen.getByLabelText('HTML du courriel');
    expect(field).toHaveAttribute('placeholder', PLACEHOLDER);
    expect(field).toHaveClass('fullhtml__code');
    expect(screen.queryByLabelText(/^Message/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Titre affiché/)).not.toBeInTheDocument();
    expect(screen.getByText(/il part tel quel, sans le gabarit du site/)).toBeInTheDocument();
    expect(screen.getByText(/Remplies automatiquement à l’envoi/)).toBeInTheDocument();
    fireEvent.change(field, { target: { value: MAQUETTE } });

    fireEvent.click(htmlBox());
    expect(screen.getByLabelText(/^Message/)).toHaveValue('Mon texte');
    fireEvent.click(htmlBox());
    expect(screen.getByLabelText('HTML du courriel')).toHaveValue(MAQUETTE);
  });

  test('aperçu : le HTML part au serveur et revient dans le cadre isolé', async () => {
    api.previewEmail.mockResolvedValue({ data: '<html><body>Maquette nettoyée</body></html>' });
    render(<EmailComposer />);
    await screen.findByText(/no-reply@mimiarte.com/);
    fireEvent.change(screen.getByLabelText(/^Objet/), { target: { value: 'Collection' } });
    fireEvent.click(htmlBox());
    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: MAQUETTE } });
    fireEvent.click(screen.getByRole('button', { name: 'Voir l’aperçu' }));
    await waitFor(() => expect(api.previewEmail).toHaveBeenCalledWith(expect.objectContaining({
      subject: 'Collection', fullHtml: MAQUETTE, isFullHtml: true, promotion: false,
    })));
    const frame = await screen.findByTitle('Aperçu de l’e-mail');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain('Maquette nettoyée');
  });

  test('une offre en HTML complet sans {{lien_desinscription}} est refusée, avec le lien elle part', async () => {
    render(<EmailComposer />);
    await screen.findByText(/no-reply@mimiarte.com/);
    fireEvent.change(screen.getByLabelText(/^Objet/), { target: { value: 'Soldes' } });
    fireEvent.click(htmlBox());
    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: MAQUETTE } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Offre \/ nouveauté/ }));
    expect(await screen.findByText(/ne contient pas \{\{lien_desinscription\}\}/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Envoyer l’offre aux 3 clients inscrits aux offres' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Voir l’aperçu' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'M’envoyer un test' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: OFFRE } });
    expect(screen.queryByText(/ne contient pas \{\{lien_desinscription\}\}/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Envoyer l’offre aux 3 clients inscrits aux offres' })).toBeEnabled();
  });

  test('une pastille insère la variable dans le HTML', async () => {
    render(<EmailComposer />);
    await screen.findByText(/no-reply@mimiarte.com/);
    fireEvent.click(htmlBox());
    fireEvent.click(screen.getByRole('button', { name: /Insérer \{\{prenom\}\}/ }));
    expect(screen.getByLabelText('HTML du courriel')).toHaveValue('{{prenom}}');
    // Sans « Offre », le lien de désinscription n'est pas proposé.
    expect(screen.getByRole('button', { name: /Insérer \{\{lien_desinscription\}\}/ })).toBeDisabled();
  });

  test('un modèle en HTML complet s’ouvre case cochée et s’enregistre avec son HTML', async () => {
    api.getEmailTemplate.mockResolvedValue({ data: {
      id: 5, nature: 'diffusion', name: 'Black Friday', theme: 'Promotions', subject: 'Black Friday', title: '', body: 'Version texte',
      fullHtml: OFFRE, isFullHtml: true, pieces: [],
    } });
    api.updateEmailTemplate.mockImplementation((id, data) => Promise.resolve({ data: { id, pieces: [], ...data } }));
    render(<EmailComposer />);
    fireEvent.click(await screen.findByRole('button', { name: /Promotions/ }));
    fireEvent.click(screen.getByText('Black Friday'));
    expect((await screen.findAllByDisplayValue('Black Friday')).length).toBeGreaterThan(0);
    expect(htmlBox()).toBeChecked();
    expect(screen.getByLabelText('HTML du courriel')).toHaveValue(OFFRE);

    fireEvent.click(htmlBox());
    expect(screen.getByLabelText(/^Message/)).toHaveValue('Version texte');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
    await waitFor(() => expect(api.updateEmailTemplate).toHaveBeenCalledWith(5, expect.objectContaining({
      body: 'Version texte', fullHtml: OFFRE, isFullHtml: false,
    })));
  });
});

describe('courriels automatiques', () => {
  const openAutomatic = async () => {
    render(<EmailComposer />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Automatique' }));
    fireEvent.click(await screen.findByRole('button', { name: /Avis/ }));
    fireEvent.click(screen.getByText('Relance'));
    await screen.findByDisplayValue('Votre avis, {{prenom}}');
  };

  test('la case bascule le champ, garde le texte, et le HTML s’enregistre', async () => {
    api.updateEmailTemplate.mockImplementation((id, data) => Promise.resolve({ data: { ...automatic, ...data } }));
    await openAutomatic();
    fireEvent.click(htmlBox());
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: MAQUETTE } });
    fireEvent.click(htmlBox());
    expect(screen.getByLabelText('Message')).toHaveValue('Bonjour {{prenom}},\n\nTexte gardé.');
    fireEvent.click(htmlBox());
    expect(screen.getByLabelText('HTML du courriel')).toHaveValue(MAQUETTE);
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
    await waitFor(() => expect(api.updateEmailTemplate).toHaveBeenCalledWith(11, expect.objectContaining({
      fullHtml: MAQUETTE, isFullHtml: true, body: 'Bonjour {{prenom}},\n\nTexte gardé.',
    })));
  });

  test('commercial sans {{lien_desinscription}} : refus clair, aperçu et test bloqués', async () => {
    api.updateEmailTemplate.mockImplementation((id, data) => Promise.resolve({ data: { ...automatic, ...data } }));
    await openAutomatic();
    fireEvent.change(screen.getByLabelText('Déclencheur'), { target: { value: 'inactivite' } });
    fireEvent.click(htmlBox());
    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: MAQUETTE } });
    expect(screen.getAllByText(/ne contient pas \{\{lien_desinscription\}\}/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Voir l’aperçu' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'M’envoyer un test' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: OFFRE } });
    expect(screen.queryByText(/ne contient pas \{\{lien_desinscription\}\}/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voir l’aperçu' })).toBeEnabled();
  });

  test('un e-mail de commande garde le gabarit : pas de case « HTML complet »', async () => {
    api.getEmailTemplate.mockResolvedValue({ data: { ...automatic, id: 14, name: 'Confirmation de commande', system: true, recap: 'Récapitulatif ajouté.' } });
    render(<EmailComposer />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Automatique' }));
    fireEvent.click(await screen.findByRole('button', { name: /Commandes/ }));
    fireEvent.click(screen.getByText('Confirmation de commande'));
    expect(await screen.findByText('Récapitulatif ajouté.')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'HTML complet' })).not.toBeInTheDocument();
  });
});

describe('Messagerie › Nouveau message', () => {
  test('message texte : bouton « Aperçu » qui montre l’e-mail composé par le serveur (signature, salutation)', async () => {
    mail.getMailboxTemplates.mockResolvedValue({ data: [] });
    mail.saveDraft.mockResolvedValue({ data: { id: 9 }, status: 200 });
    mail.previewNewMessage.mockResolvedValue({ data: { subject: 'Bonjour', html: '<html><body>Bonjour Léa,<p>Mon texte</p>Signature</body></html>' } });
    render(<NewMessageDialog mailbox="moi" fromAddress="ceo@mimiarte.com" onClose={() => {}} />);
    const button = screen.getByRole('button', { name: 'Aperçu' });
    expect(button).toBeDisabled();                       // rien à montrer tant que le message est vide
    fireEvent.change(screen.getByLabelText('À'), { target: { value: 'lea@exemple.fr' } });
    fireEvent.change(screen.getByLabelText('Objet'), { target: { value: 'Bonjour' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Mon texte' } });
    fireEvent.click(button);
    expect(await screen.findByTitle('Aperçu : Bonjour')).toHaveAttribute('sandbox', '');
    expect(mail.previewNewMessage).toHaveBeenCalledWith(expect.objectContaining({ body: 'Mon texte', fullHtml: false, subject: 'Bonjour' }), 'moi');
  });

  beforeEach(() => {
    mail.getMailboxTemplates.mockResolvedValue({ data: [] });
    mail.saveDraft.mockResolvedValue({ data: { id: 9 }, status: 200 });
  });

  test('HTML complet : le champ remplace le message (gardé), l’aperçu est isolé, l’envoi porte le HTML', async () => {
    mail.sendNewMessage.mockResolvedValue({ data: { recipient: 'lea@exemple.fr' } });
    render(<NewMessageDialog mailbox="support" fromAddress="support@mimiarte.com" onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('À'), { target: { value: 'lea@exemple.fr' } });
    fireEvent.change(screen.getByLabelText('Objet'), { target: { value: 'Votre œuvre' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Mon texte' } });

    fireEvent.click(htmlBox());
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
    expect(screen.queryByText(/Inutile d’écrire « Bonjour »/)).not.toBeInTheDocument();
    const field = screen.getByLabelText('HTML du courriel');
    expect(field).toHaveAttribute('placeholder', PLACEHOLDER);
    // Jamais de lien de désinscription dans la Messagerie.
    expect(screen.queryByRole('button', { name: /Insérer \{\{lien_desinscription\}\}/ })).not.toBeInTheDocument();
    fireEvent.change(field, { target: { value: MAQUETTE } });

    mail.previewNewMessage.mockResolvedValue({ data: { subject: 'Votre œuvre', html: '<html><body>Nettoyé</body></html>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Voir l’aperçu' }));
    const frame = await screen.findByTitle('Aperçu : Votre œuvre');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toBe('<html><body>Nettoyé</body></html>');   // composé par le serveur
    expect(mail.previewNewMessage).toHaveBeenCalledWith(expect.objectContaining({ fullHtml: true, html: MAQUETTE, to: 'lea@exemple.fr' }), 'support');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer l’aperçu' }));

    fireEvent.click(htmlBox());
    expect(screen.getByLabelText('Message')).toHaveValue('Mon texte');
    fireEvent.click(htmlBox());

    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    await waitFor(() => expect(mail.sendNewMessage).toHaveBeenCalledWith(expect.objectContaining({
      to: 'lea@exemple.fr', subject: 'Votre œuvre', body: 'Mon texte', html: MAQUETTE, fullHtml: true,
    }), 'support'));
  });

  test('le brouillon garde le HTML et la case ; un brouillon en HTML complet se rouvre case cochée', async () => {
    jest.useFakeTimers();
    try {
      render(<NewMessageDialog mailbox="moi" fromAddress="min@mimiarte.com" onClose={() => {}} />);
      fireEvent.click(htmlBox());
      fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: MAQUETTE } });
      await act(async () => { jest.advanceTimersByTime(1600); });
      expect(mail.saveDraft).toHaveBeenLastCalledWith(expect.objectContaining({ html: MAQUETTE, fullHtml: true }), 'moi');
    } finally {
      jest.useRealTimers();
    }
  });

  test('un brouillon ou un modèle en HTML complet s’ouvre case cochée', async () => {
    const { unmount } = render(<NewMessageDialog mailbox="moi" fromAddress="min@mimiarte.com" onClose={() => {}}
      draft={{ id: 4, to: 'a@b.fr', subject: 'S', body: 'texte', html: MAQUETTE, fullHtml: true }} />);
    expect(htmlBox()).toBeChecked();
    expect(screen.getByLabelText('HTML du courriel')).toHaveValue(MAQUETTE);
    unmount();

    mail.getMailboxTemplates.mockResolvedValue({ data: [{ id: 7, nature: 'diffusion', name: 'Maquette', theme: 'Promotions' }] });
    mail.getMailboxTemplate.mockResolvedValue({ data: { id: 7, name: 'Maquette', subject: 'Nouveautés', body: 'Texte', fullHtml: MAQUETTE, isFullHtml: true, pieces: [] } });
    render(<NewMessageDialog mailbox="moi" fromAddress="min@mimiarte.com" onClose={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Promotions/ }));
    fireEvent.click(screen.getByText('Maquette'));
    expect(await screen.findByDisplayValue('Nouveautés')).toBeInTheDocument();
    expect(htmlBox()).toBeChecked();
    expect(screen.getByLabelText('HTML du courriel')).toHaveValue(MAQUETTE);
  });

  test('un HTML avec {{lien_desinscription}} ne part pas depuis la Messagerie', async () => {
    render(<NewMessageDialog mailbox="moi" fromAddress="min@mimiarte.com" onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('À'), { target: { value: 'a@exemple.fr' } });
    fireEvent.change(screen.getByLabelText('Objet'), { target: { value: 'Soldes' } });
    fireEvent.click(htmlBox());
    fireEvent.change(screen.getByLabelText('HTML du courriel'), { target: { value: OFFRE } });
    expect(await screen.findByText(/c’est une offre/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
  });
});
