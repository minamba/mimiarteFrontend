import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import EmailComposer from './EmailComposer';
import SignaturesPanel from './SignaturesPanel';
import EmailHistoryPage from './EmailHistoryPage';
import UnsubscribePage from '../../site/UnsubscribePage';
import * as api from '../../../lib/api/emailAdminApi';
import { hasUnsubscribeVariable, informationProblem, insertAt, sendLabel, singleRecipientProblem } from './emailRules';

jest.mock('../../../lib/api/emailAdminApi');

const settings = {
  sender: { address: 'no-reply@mimiarte.com', name: 'Mimiarte' },
  devRedirect: 'boite-test@example.com',
  configurationProblem: null,
  unsubscribeAvailable: true,
  maxPiecesBytes: 5242880,
  variables: [{ key: 'prenom', label: 'Prénom' }, { key: 'lien_desinscription', label: 'Lien' }],
  mySignature: '<p>Ma signature</p>',
};
const groups = [
  { code: 'commande', label: 'Clients ayant commandé', count: 4 },
  { code: 'equipe', label: 'L’équipe', count: 2 },
];

beforeEach(() => {
  jest.resetAllMocks();
  api.getEmailSettings.mockResolvedValue({ data: settings });
  api.getEmailTemplates.mockResolvedValue({ data: [] });
  api.getEmailCampaignState.mockResolvedValue({ data: { running: false } });
  api.getEmailAudience.mockImplementation(({ promotion }) => Promise.resolve({ data: { count: promotion ? 3 : 12, groups } }));
  api.searchEmailRecipients.mockResolvedValue({ data: [] });
});

const type = (label, value) => fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });

describe('règles d’écran', () => {
  test('une information ne peut pas porter le lien de désinscription', () => {
    expect(hasUnsubscribeVariable('Bonjour', 'x {{ lien_desinscription }}')).toBe(true);
    expect(informationProblem({ promotion: false, subject: 'a', title: '', body: '{{lien_desinscription}}' })).toMatch(/c’est une offre/);
    expect(informationProblem({ promotion: true, subject: 'a', title: '', body: '{{lien_desinscription}}' })).toBeNull();
  });

  test('une offre à un client précis exige son consentement', () => {
    expect(singleRecipientProblem({ promotion: true, customer: { offersEmail: false } })).toMatch(/n’a pas accepté/);
    expect(singleRecipientProblem({ promotion: true, customer: null, email: 'x@y.fr' })).toMatch(/inscrit aux offres/);
    expect(singleRecipientProblem({ promotion: true, customer: { offersEmail: true } })).toBeNull();
    expect(singleRecipientProblem({ promotion: false, customer: null, email: 'x@y.fr' })).toBeNull();
  });

  test('le nombre de destinataires est écrit sur le bouton', () => {
    expect(sendLabel({ promotion: false, groups: [], count: 12 })).toBe('Envoyer à tous les clients (12)');
    expect(sendLabel({ promotion: true, groups: [], count: 3 })).toBe('Envoyer l’offre aux 3 clients inscrits aux offres');
    expect(sendLabel({ promotion: false, groups: ['commande'], count: 4 })).toBe('Envoyer aux clients des groupes choisis (4)');
    expect(insertAt('abcd', 1, 3, 'X')).toEqual({ value: 'aXd', caret: 2 });
  });
});

describe('écrire aux clients', () => {
  test('aperçu : le message saisi est envoyé au serveur et montré dans un cadre isolé', async () => {
    api.previewEmail.mockResolvedValue({ data: '<html><body>Aperçu serveur</body></html>' });
    render(<EmailComposer />);
    await screen.findByText(/no-reply@mimiarte.com/);
    type('Objet', 'Nouvelle collection');
    type('Message', 'Bonjour {{prenom}},\n\nDécouvrez-la.');
    fireEvent.click(screen.getByRole('button', { name: 'Voir l’aperçu' }));
    await waitFor(() => expect(api.previewEmail).toHaveBeenCalledWith(expect.objectContaining({
      subject: 'Nouvelle collection', body: 'Bonjour {{prenom}},\n\nDécouvrez-la.', promotion: false,
    })));
    const frame = await screen.findByTitle('Aperçu de l’e-mail');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain('Aperçu serveur');
  });

  test('la case « Offre » recompte les destinataires (inscrits seulement) et le bouton le dit', async () => {
    render(<EmailComposer />);
    type('Objet', 'Soldes');
    type('Message', 'Texte');
    expect(await screen.findByRole('button', { name: 'Envoyer à tous les clients (12)' })).toBeEnabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Offre \/ nouveauté/ }));
    expect(await screen.findByRole('button', { name: 'Envoyer l’offre aux 3 clients inscrits aux offres' })).toBeInTheDocument();
    expect(api.getEmailAudience).toHaveBeenLastCalledWith({ promotion: true, segments: [] });
  });

  test('une information avec {{lien_desinscription}} ne peut pas partir', async () => {
    render(<EmailComposer />);
    type('Objet', 'Info');
    type('Message', 'Lien : {{lien_desinscription}}');
    expect(await screen.findByText(/c’est une offre/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Envoyer à tous les clients/ })).toBeDisabled();
  });

  test('envoi groupé : confirmation, modèle enregistré, puis lancement avec les exclus', async () => {
    api.createEmailTemplate.mockResolvedValue({ data: { id: 7, name: 'Info', pieces: [] } });
    api.getAlreadyServed.mockResolvedValue({ data: [{ email: 'a@b.fr', name: 'Ana', reason: 'mail_24h', at: '2026-12-15T10:00:00Z' }] });
    api.sendEmailCampaign.mockResolvedValue({ status: 202, data: {} });
    render(<EmailComposer />);
    type('Objet', 'Info');
    type('Message', 'Texte');
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer à tous les clients (12)' }));
    expect(await screen.findByText(/Un envoi ne s’annule pas/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Ana/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer l’envoi à 11 client(s)' }));
    await waitFor(() => expect(api.sendEmailCampaign).toHaveBeenCalledWith({
      templateId: 7, promotion: false, segments: [], sign: false, excluded: ['a@b.fr'],
    }));
  });

  test('envoi à soi-même : en développement, le message part vers la boîte de test', async () => {
    api.createEmailTemplate.mockResolvedValue({ data: { id: 3, name: 'T', pieces: [] } });
    api.sendTestEmail.mockResolvedValue({ data: { sentTo: 'boite-test@example.com', redirected: true } });
    render(<EmailComposer />);
    type('Objet', 'Essai');
    type('Message', 'Texte');
    fireEvent.click(await screen.findByRole('button', { name: 'M’envoyer un test' }));
    expect(await screen.findByText(/boîte de test \(boite-test@example.com\)/)).toBeInTheDocument();
    expect(api.sendTestEmail).toHaveBeenCalledWith(expect.objectContaining({ templateId: 3 }));
  });

  test('un client précis : sans signature (no-reply) ; une offre refusée s’il n’est pas inscrit', async () => {
    api.searchEmailRecipients.mockResolvedValue({ data: [{ id: 5, email: 'zoe@x.fr', name: 'Zoé', offersEmail: false }] });
    render(<EmailComposer />);
    type('Objet', 'Votre commande');
    type('Message', 'Texte');
    fireEvent.click(await screen.findByRole('button', { name: 'Un client précis' }));
    // Les envois de no-reply@ ne portent plus de signature : la case a disparu.
    expect(screen.queryByRole('checkbox', { name: 'Signer avec ma signature' })).not.toBeInTheDocument();
    expect(screen.getByText(/Sans signature/)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Nom ou e-mail/), { target: { value: 'zoe' } });
    fireEvent.click(await screen.findByRole('option', { name: /Zoé/ }));
    expect(screen.getByRole('button', { name: 'Envoyer à ce client' })).toBeEnabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /Offre \/ nouveauté/ }));
    expect(screen.getByText(/n’a pas accepté de recevoir les offres/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Envoyer à ce client' })).toBeDisabled();
  });
});

describe('signatures', () => {
  test('modèles avec aperçu, et aperçu en direct pendant la saisie', async () => {
    api.getSignatures.mockResolvedValue({ data: {
      models: [{ id: 1, name: 'Signature Mimiarte', closing: 'Belle journée,', freeLine: '', phone: '', showRole: true, showEmail: true, showSite: true, color: '#151515', isDefault: true, accountsCount: 2 }],
      colors: [{ value: '#151515', name: 'Noir' }, { value: '#A58A58', name: 'Or' }],
      signers: [{ userId: 'u1', email: 'min@mimiarte.com', firstName: 'Min', lastName: 'C', roleName: 'Super-admin', signatureId: null }],
    } });
    api.previewSignature.mockImplementation((m) => Promise.resolve({ data: `<b>${m.name || 'vide'}</b>` }));
    render(<SignaturesPanel />);
    expect(await screen.findByText('Signature Mimiarte', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('2 comptes')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Signature de min@mimiarte.com' })).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: '+ Nouveau modèle' }));
    fireEvent.change(screen.getByLabelText('Nom du modèle'), { target: { value: 'Galerie' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Or' }));
    await waitFor(() => expect(api.previewSignature).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Galerie', color: '#A58A58' })));
    api.createSignature.mockResolvedValue({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(api.createSignature).toHaveBeenCalledWith(expect.objectContaining({ name: 'Galerie' })));
  });
});

describe('historique', () => {
  test('lignes avec statut, nature et aperçu', async () => {
    api.getEmailHistory.mockResolvedValue({ data: { total: 2, items: [
      { id: 1, sentAt: '2026-12-15T10:00:00Z', recipient: 'a@b.fr', customerName: 'Ana B', subject: 'Soldes', kind: 'promotion', status: 'envoye', hasPreview: true },
      { id: 2, sentAt: '2026-12-15T11:00:00Z', recipient: 'c@d.fr', subject: 'Confirmez', kind: 'compte', status: 'echec', error: 'SMTP', hasPreview: false },
    ] } });
    api.getEmailHistoryPreview.mockResolvedValue({ data: '<p>parti</p>' });
    render(<EmailHistoryPage />);
    expect(await screen.findByText('Ana B')).toBeInTheDocument();
    expect(screen.getByText('Échec', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Compte (connexion)', { selector: 'td' })).toBeInTheDocument();
    const previews = screen.getAllByRole('button', { name: 'Aperçu' });
    expect(previews[1]).toBeDisabled();
    fireEvent.click(previews[0]);
    await waitFor(() => expect(api.getEmailHistoryPreview).toHaveBeenCalledWith(1));
  });
});

describe('désinscription', () => {
  const renderAt = (path) => render(
    <MemoryRouter initialEntries={[path]}><Routes><Route path="/desinscription" element={<UnsubscribePage />} /></Routes></MemoryRouter>,
  );

  test('ouvrir la page ne désinscrit pas ; le bouton oui, puis « Je me suis trompé »', async () => {
    api.readUnsubscribe.mockResolvedValue({ data: { subscribed: true, email: 'a••@b.fr' } });
    api.confirmUnsubscribe.mockResolvedValue({ data: { subscribed: false, undoToken: 'u' } });
    api.undoUnsubscribe.mockResolvedValue({ data: { subscribed: true } });
    renderAt('/desinscription?jeton=abc');
    fireEvent.click(await screen.findByRole('button', { name: 'Me désinscrire' }));
    expect(api.confirmUnsubscribe).toHaveBeenCalledWith('abc');
    fireEvent.click(await screen.findByRole('button', { name: 'Je me suis trompé, me réinscrire' }));
    await waitFor(() => expect(api.undoUnsubscribe).toHaveBeenCalledWith('abc', 'u'));
  });

  test('lien invalide', async () => {
    api.readUnsubscribe.mockRejectedValue({ response: { status: 400 } });
    renderAt('/desinscription?jeton=faux');
    expect(await screen.findByText('Lien invalide')).toBeInTheDocument();
  });
});
