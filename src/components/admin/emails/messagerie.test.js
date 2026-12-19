import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Messagerie, { othersInThread, pageList, replySubject } from './Messagerie';
import MessageriePage, { initialMailbox } from './MessageriePage';
import MailboxConnect, { isSiteAddress } from './MailboxConnect';
import SignaturesPanel, { displayProblem } from './SignaturesPanel';
import * as mail from '../../../lib/api/mailboxApi';
import * as api from '../../../lib/api/emailAdminApi';

jest.mock('../../../lib/api/mailboxApi');
jest.mock('../../../lib/api/emailAdminApi');

const inbox = {
  configured: true, address: 'support@mimiarte.com', folder: 'reception', page: 1, size: 10, total: 221, unread: 3,
  messages: [
    { id: 41, fromName: 'Camille Durand', fromAddress: 'camille@exemple.fr', subject: 'Ma commande', excerpt: 'Bonjour, où en est…', date: '2026-12-10T10:00:00Z', read: false, answered: false, hasAttachments: false, hasDraft: false },
    { id: 40, fromName: 'Paul', fromAddress: 'paul@exemple.fr', subject: 'Merci', excerpt: 'Super', date: '2026-12-09T10:00:00Z', read: true, answered: true, hasAttachments: true, hasDraft: false },
  ],
};
const detail = {
  id: 41, fromName: 'Camille Durand', fromAddress: 'camille@exemple.fr', subject: 'Ma commande', date: '2026-12-10T10:00:00Z',
  recipients: [{ name: 'Support', address: 'support@mimiarte.com' }, { name: 'Léa', address: 'lea@exemple.fr' }], copies: [],
  html: '<p>Bonjour</p><img data-src-bloquee="https://t.example/p.gif">', imagesBlocked: true, attachments: [],
};

beforeEach(() => {
  jest.resetAllMocks();
  mail.getMessages.mockResolvedValue({ data: inbox });
  mail.getMailboxCounters.mockResolvedValue({ data: { inbox: 221, unread: 3, sent: 11, drafts: 0 } });
  mail.getMessage.mockResolvedValue({ data: detail });
  mail.saveDraft.mockResolvedValue({ data: { id: 1 }, status: 200 });
  mail.replyToMessage.mockResolvedValue({ data: { recipient: 'camille@exemple.fr', cc: ['lea@exemple.fr'], bcc: ['cache@exemple.fr'], copySaved: true } });
  mail.getMailboxContacts.mockResolvedValue({ data: [] });
});

describe('règles', () => {
  test('pagination « 1 2 … 23 », objet de réponse, autres personnes du fil', () => {
    expect(pageList(0, 23)).toEqual([0, 1, '…', 22]);
    expect(pageList(10, 23)).toEqual([0, '…', 9, 10, 11, '…', 22]);
    expect(replySubject('Ma commande')).toBe('Re : Ma commande');
    expect(replySubject('RE: Ma commande')).toBe('RE: Ma commande');
    expect(othersInThread(detail, 'support@mimiarte.com')).toEqual(['lea@exemple.fr']);
  });

  test('« Ma boîte » : seulement le domaine mimiarte.com ; Support ouvert d’office s’il est permis', () => {
    expect(isSiteAddress('min@mimiarte.com')).toBe(true);
    expect(isSiteAddress('min@gmail.com')).toBe(false);
    expect(isSiteAddress('min@sub.mimiarte.com')).toBe(false);
    expect(initialMailbox(true, null)).toBe('support');
    expect(initialMailbox(true, 'moi')).toBe('moi');
    expect(initialMailbox(false, 'support')).toBe('moi');
  });

  test('fonction et adresse affichées vérifiées comme le serveur', () => {
    expect(displayProblem('Service client', 'contact@mimiarte.com')).toBeNull();
    expect(displayProblem('', '')).toBeNull();
    expect(displayProblem('x'.repeat(81), '')).toMatch(/80 caractères/);
    expect(displayProblem('', 'pas-une-adresse')).toMatch(/valide/);
  });
});

describe('sélecteur Ma boîte / Support', () => {
  test('les deux boîtes pour qui a le droit Support, ouvert sur le Support', async () => {
    mail.getMailboxAccount.mockResolvedValue({ data: { connected: false, canSupport: true, domain: 'mimiarte.com', support: { address: 'support@mimiarte.com', configured: true } } });
    render(<MessageriePage />);
    const support = await screen.findByRole('tab', { name: 'Support' });
    expect(support).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Ma boîte' })).toBeInTheDocument();
    await waitFor(() => expect(mail.getMessages).toHaveBeenCalledWith('support', 'reception', 1));
    expect(await screen.findByText('Boîte commune du support')).toBeInTheDocument();

    // « Ma boîte » non connectée : le formulaire de connexion.
    mail.getMessages.mockRejectedValueOnce({ response: { status: 409, data: { code: 'a_configurer', address: null } } });
    fireEvent.click(screen.getByRole('tab', { name: 'Ma boîte' }));
    expect(await screen.findByText('Connectez votre boîte mail')).toBeInTheDocument();
    expect(mail.getMessages).toHaveBeenLastCalledWith('moi', 'reception', 1);
  });

  test('sans le droit Support : seulement « Ma boîte »', async () => {
    mail.getMailboxAccount.mockResolvedValue({ data: { canSupport: false, domain: 'mimiarte.com', support: { address: 'support@mimiarte.com' } } });
    render(<MessageriePage />);
    expect(await screen.findByRole('tab', { name: 'Ma boîte' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'Support' })).not.toBeInTheDocument();
  });
});

describe('connexion de la boîte', () => {
  test('refusée hors @mimiarte.com, sans appeler le serveur', async () => {
    render(<MailboxConnect code="a_configurer" />);
    fireEvent.change(screen.getByLabelText('Adresse de la boîte'), { target: { value: 'min@gmail.com' } });
    fireEvent.change(screen.getByLabelText('Mot de passe de la boîte'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connecter ma boîte' }));
    expect(await screen.findByText('Seule une adresse @mimiarte.com peut être connectée.')).toBeInTheDocument();
    expect(mail.connectMailbox).not.toHaveBeenCalled();
  });

  test('le refus du serveur est affiché ; une bonne adresse est envoyée', async () => {
    mail.connectMailbox.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Adresse ou mot de passe refusé par la boîte mail.' } } });
    const onConnected = jest.fn();
    render(<MailboxConnect code="a_configurer" address="min@mimiarte.com" onConnected={onConnected} />);
    fireEvent.change(screen.getByLabelText('Mot de passe de la boîte'), { target: { value: 'faux' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connecter ma boîte' }));
    expect(await screen.findByText('Adresse ou mot de passe refusé par la boîte mail.')).toBeInTheDocument();
    expect(mail.connectMailbox).toHaveBeenCalledWith('min@mimiarte.com', 'faux');
    mail.connectMailbox.mockResolvedValueOnce({});
    fireEvent.click(screen.getByRole('button', { name: 'Connecter ma boîte' }));
    await waitFor(() => expect(onConnected).toHaveBeenCalled());
  });
});

describe('liste, lecture et réponse', () => {
  test('liste, dossiers, lecture dans un cadre isolé et images distantes bloquées', async () => {
    render(<Messagerie mailbox="support" supportAddress="support@mimiarte.com" />);
    expect(await screen.findByText('Ma commande')).toBeInTheDocument();
    expect(screen.getByText('support@mimiarte.com')).toBeInTheDocument();
    expect(screen.getByText('221 messages')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Écrire un nouveau message' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Boîte de réception/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Messages envoyés/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Brouillons/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Tout sélectionner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marquer non lu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeInTheDocument();
    // Le Support ne se déconnecte pas.
    expect(screen.queryByRole('button', { name: 'Déconnecter' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Ma commande'));
    expect(await screen.findByText(/Les images distantes sont bloquées/)).toBeInTheDocument();
    expect(mail.getMessage).toHaveBeenCalledWith(41, false, 'support', 'reception');
    const frame = screen.getByTitle('Contenu du message');
    // Cadre inerte (ni script ni accès à la page) ; seuls les liens peuvent s'ouvrir, dans un nouvel onglet.
    expect(frame).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    expect(frame.getAttribute('sandbox')).not.toMatch(/allow-scripts|allow-same-origin|allow-top-navigation/);
    expect(frame.getAttribute('srcdoc')).toMatch(/^<base target="_blank"><meta name="referrer" content="no-referrer">/);
    expect(screen.getByRole('button', { name: /Agrandir/ })).toBeInTheDocument();
    expect(screen.getByText(/Inutile d’écrire « Bonjour »/)).toBeInTheDocument();

    mail.getMessage.mockResolvedValueOnce({ data: { ...detail, imagesBlocked: false, html: '<img src="https://t.example/p.gif">' } });
    fireEvent.click(screen.getByRole('button', { name: 'Afficher les images' }));
    await waitFor(() => expect(mail.getMessage).toHaveBeenLastCalledWith(41, true, 'support', 'reception'));
    await waitFor(() => expect(screen.queryByText(/Les images distantes sont bloquées/)).not.toBeInTheDocument());
  });

  test('réponse avec Cc / Cci, gardée en brouillon, puis envoyée dans le fil', async () => {
    jest.useFakeTimers();
    try {
      render(<Messagerie mailbox="moi" />);
      fireEvent.click(await screen.findByText('Ma commande'));
      const box = await screen.findByLabelText('Votre réponse');
      expect(screen.getByText(/Elle partira de/)).toHaveTextContent('avec votre signature');

      fireEvent.click(screen.getByRole('button', { name: 'Cc' }));
      const ccInput = screen.getByLabelText('Cc');
      fireEvent.change(ccInput, { target: { value: 'lea@exemple.fr ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Cci' }));
      fireEvent.change(screen.getByLabelText('Cci'), { target: { value: 'cache@exemple.fr,' } });
      fireEvent.change(box, { target: { value: 'Votre colis part demain.' } });

      await act(async () => { jest.advanceTimersByTime(1600); });
      await waitFor(() => expect(mail.saveDraft).toHaveBeenCalledWith(expect.objectContaining({
        originId: 41, body: 'Votre colis part demain.', cc: ['lea@exemple.fr'], bcc: ['cache@exemple.fr'], subject: 'Re : Ma commande',
      }), 'moi'));
      expect(await screen.findByText(/Brouillon enregistré à/)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Envoyer à tous' }));
      await waitFor(() => expect(mail.replyToMessage).toHaveBeenCalledWith(41, {
        body: 'Votre colis part demain.', cc: ['lea@exemple.fr'], bcc: ['cache@exemple.fr'],
      }, 'moi'));
      expect(await screen.findByText(/Envoyée à/)).toHaveTextContent('camille@exemple.fr');
    } finally {
      jest.useRealTimers();
    }
  });

  test('« Ma boîte » se déconnecte', async () => {
    window.confirm = jest.fn(() => true);
    mail.disconnectMailbox.mockResolvedValue({});
    mail.getMessages.mockResolvedValue({ data: { ...inbox, address: 'min@mimiarte.com' } });
    render(<Messagerie mailbox="moi" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Déconnecter' }));
    await waitFor(() => expect(mail.disconnectMailbox).toHaveBeenCalled());
  });
});

describe('signature du Support', () => {
  const sigData = {
    models: [{ id: 1, name: 'Signature Mimiarte', closing: 'Belle journée,', freeLine: '', phone: '', showRole: true, showEmail: true, showSite: true, color: '#151515', isDefault: true, accountsCount: 1 }],
    colors: [{ value: '#151515', name: 'Noir' }],
    signers: [{ userId: 'u1', email: 'ceo@mimiarte.com', firstName: 'Min', lastName: 'C', roleName: 'Super-admin', signatureId: null, title: null, defaultTitle: 'Fondateur de Mimiarte', displayEmail: null, defaultEmail: 'ceo@mimiarte.com' }],
    support: { address: 'support@mimiarte.com', name: 'Support Mimiarte', configured: true, signatureId: null, title: null, defaultTitle: 'Service client', displayEmail: null, defaultEmail: 'support@mimiarte.com' },
  };

  test('la boîte Support reçoit un modèle, une fonction et une adresse, avec aperçu en direct', async () => {
    jest.useFakeTimers();
    try {
      api.getSignatures.mockResolvedValue({ data: sigData });
      api.previewSignature.mockImplementation((m) => Promise.resolve({ data: `<b>${m.title || 'défaut'} ${m.email || ''}</b>` }));
      api.assignSignature.mockResolvedValue({});
      api.setSignatureDisplay.mockResolvedValue({});
      render(<SignaturesPanel />);

      const select = await screen.findByRole('combobox', { name: 'Signature de la boîte Support' });
      fireEvent.change(select, { target: { value: '1' } });
      await waitFor(() => expect(api.assignSignature).toHaveBeenCalledWith('support', 1));

      expect(screen.getByText(/Boîte Support — Support Mimiarte/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Fonction et adresse : boîte Support' }));
      const title = screen.getByLabelText('Fonction affichée pour la boîte Support');
      expect(title).toHaveAttribute('placeholder', 'Service client');
      fireEvent.change(title, { target: { value: 'Relation clients' } });
      fireEvent.change(screen.getByLabelText('Adresse affichée pour la boîte Support'), { target: { value: 'contact@mimiarte.com' } });
      await act(async () => { jest.advanceTimersByTime(400); });
      await waitFor(() => expect(api.previewSignature).toHaveBeenCalledWith(expect.objectContaining({
        title: 'Relation clients', email: 'contact@mimiarte.com', forSupport: true,
      })));

      // Adresse mal écrite : refusée avant l'envoi.
      fireEvent.change(screen.getByLabelText('Adresse affichée pour la boîte Support'), { target: { value: 'contact@' } });
      expect(screen.getByText(/n’est pas une adresse e-mail valide/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();

      fireEvent.change(screen.getByLabelText('Adresse affichée pour la boîte Support'), { target: { value: 'contact@mimiarte.com' } });
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
      await waitFor(() => expect(api.setSignatureDisplay).toHaveBeenCalledWith('support', 'Relation clients', 'contact@mimiarte.com'));
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('connexion de la boîte Support depuis l’écran', () => {
  const notConnected = { response: { status: 409, data: { code: 'support_non_configure', mailbox: 'support', canConnect: false } } };

  test('un admin (non super-admin) attend le super-admin, sans texte technique', async () => {
    mail.getMessages.mockRejectedValue(notConnected);
    render(<Messagerie mailbox="support" supportAddress="support@mimiarte.com" />);
    expect(await screen.findByText('La boîte Support n’est pas encore connectée par le super-admin.')).toBeInTheDocument();
    expect(screen.queryByText(/Mailboxes/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connecter la boîte Support' })).not.toBeInTheDocument();
  });

  test('le super-admin connecte la boîte : échec IMAP affiché, puis succès sans réafficher le mot de passe', async () => {
    mail.getMessages.mockRejectedValueOnce({ response: { status: 409, data: { code: 'support_non_configure', mailbox: 'support', canConnect: true } } });
    mail.connectSupportMailbox
      .mockRejectedValueOnce({ response: { status: 400, data: { message: 'Adresse ou mot de passe refusé par la boîte mail.' } } })
      .mockResolvedValueOnce({});
    render(<Messagerie mailbox="support" supportAddress="support@mimiarte.com" isSuperAdmin />);
    const button = await screen.findByRole('button', { name: 'Connecter la boîte Support' });
    expect(screen.getByLabelText('Adresse de la boîte')).toHaveValue('support@mimiarte.com');
    expect(screen.getByLabelText('Adresse de la boîte')).toHaveAttribute('readonly');
    fireEvent.change(screen.getByLabelText('Mot de passe de la boîte'), { target: { value: 'faux' } });
    fireEvent.click(button);
    expect(await screen.findByText('Adresse ou mot de passe refusé par la boîte mail.')).toBeInTheDocument();
    expect(mail.connectSupportMailbox).toHaveBeenCalledWith('faux');

    fireEvent.change(screen.getByLabelText('Mot de passe de la boîte'), { target: { value: 'Bon!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Connecter la boîte Support' }));
    expect(await screen.findByText('Ma commande')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Bon!')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Déconnecter / changer le mot de passe' })).toBeInTheDocument();
  });
});
