import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import EmailComposer from './EmailComposer';
import NewMessageDialog from './NewMessageDialog';
import TemplatesPanel from './TemplatesPanel';
import * as api from '../../../lib/api/emailAdminApi';
import * as mail from '../../../lib/api/mailboxApi';
import { filterTemplates, groupByTheme, knownThemes, normalize, withoutGreeting } from './templateThemes';
import { automationPayload, automationProblem, describeAutomation, templateBadge } from './automationRules';

jest.mock('../../../lib/api/emailAdminApi');
jest.mock('../../../lib/api/mailboxApi');

const triggers = [
  { code: 'inscription', label: 'Création du compte', eventPhrase: 'après la création du compte', forcedPurpose: null, orderBased: false },
  { code: 'commande_livree', label: 'Commande livrée', eventPhrase: 'après la livraison', forcedPurpose: null, orderBased: true },
  { code: 'inactivite', label: 'Client inactif', eventPhrase: 'après la dernière visite', forcedPurpose: 'commercial', orderBased: false },
  { code: 'programme', label: 'Envoi programmé', eventPhrase: 'à date fixe', forcedPurpose: null, orderBased: false },
];

const settings = {
  sender: { address: 'no-reply@mimiarte.com', name: 'Mimiarte' },
  devRedirect: 'boite-test@example.com',
  unsubscribeAvailable: true,
  maxPiecesBytes: 5242880,
  variables: [{ key: 'prenom', label: 'Prénom' }],
  segments: [{ code: 'commande', label: 'Clients ayant commandé' }, { code: 'nouveaux', label: 'Nouveaux clients (30 jours)' }],
  automation: { triggers, themes: ['Avis', 'Fidélité'], intervalMinutes: 5, enabled: true },
};

const automatics = [
  { id: 11, nature: 'automatique', name: 'Demande d’avis après la livraison', description: 'Sept jours après la livraison', theme: 'Avis', active: false, deletable: false },
  { id: 12, nature: 'automatique', name: 'Un an après la première commande', theme: 'Fidélité', active: true, deletable: false },
  { id: 13, nature: 'automatique', name: 'Clients inactifs', theme: 'Fidélité', active: false, deletable: false },
  { id: 14, nature: 'automatique', name: 'Confirmation de commande', theme: 'Commandes', active: false, system: true, deletable: false },
];

const detail = {
  id: 11, nature: 'automatique', name: 'Demande d’avis après la livraison', theme: 'Avis', subject: 'Votre avis sur « {{oeuvre}} »', title: '',
  body: 'Bonjour {{prenom}},\n\nVotre œuvre…', pieces: [], system: false,
  variables: [{ key: 'prenom', label: 'Le prénom du client' }, { key: 'oeuvre', label: 'Le titre de l’œuvre' }],
  automation: {
    active: false, purpose: 'service', trigger: 'commande_livree', delayValue: 7, delayUnit: 'jours', sendHour: '10:00',
    frequency: null, weekDay: null, monthDay: null, segments: [], summary: '7 jours après la livraison, à 10:00 (heure de Paris)',
    stats: { sentTotal: 4, sent30Days: 2, failedTotal: 0 },
  },
};

beforeEach(() => {
  jest.resetAllMocks();
  api.getEmailSettings.mockResolvedValue({ data: settings });
  api.getEmailCampaignState.mockResolvedValue({ data: { running: false } });
  api.getEmailAudience.mockResolvedValue({ data: { count: 3, groups: [] } });
  api.searchEmailRecipients.mockResolvedValue({ data: [] });
  api.getEmailTemplates.mockImplementation((nature) => Promise.resolve({
    data: nature === 'automatique' ? automatics : [{ id: 1, nature: 'diffusion', name: 'Soldes d’hiver', theme: 'Promotions' }],
  }));
  api.getEmailTemplate.mockResolvedValue({ data: detail });
});

describe('règles des templates et des automatiques', () => {
  test('filtre sans accents ni majuscules, catégories triées, « Autres » en dernier', () => {
    expect(normalize('  Fidélité ')).toBe('fidelite');
    expect(filterTemplates(automatics, 'FIDELITE', ['theme']).map((t) => t.id)).toEqual([12, 13]);
    expect(filterTemplates(automatics, 'avis').map((t) => t.id)).toEqual([11]);
    const groups = groupByTheme([...automatics, { id: 20, theme: '' }, { id: 21, theme: 'avis' }]);
    expect(groups.map((g) => `${g.theme} ${g.templates.length}`)).toEqual(['Avis 2', 'Commandes 1', 'Fidélité 2', 'Autres 1']);
    expect(knownThemes([{ theme: 'Noël' }], ['Avis'])).toEqual(['Avis', 'Noël']);
  });

  test('la salutation du modèle est retirée dans la Messagerie (le serveur l’ajoute)', () => {
    expect(withoutGreeting('Bonjour {{prenom}},\n\nVoici votre facture.')).toBe('Voici votre facture.');
    expect(withoutGreeting('Voici votre facture.')).toBe('Voici votre facture.');
  });

  test('résumé, garde-fous et charge utile de la programmation', () => {
    const s = { trigger: 'commande_livree', delayValue: 7, delayUnit: 'jours', sendHour: '10:00' };
    expect(describeAutomation(s, triggers)).toBe('7 jours après la livraison, à 10:00 (heure de Paris)');
    expect(describeAutomation({ trigger: 'inscription', delayValue: 0 }, triggers)).toBe('Juste après la création du compte');
    expect(describeAutomation({ trigger: 'programme', frequency: 'semaine', weekDay: 1, sendHour: '09:00' }, triggers)).toBe('Chaque lundi à 09:00');
    expect(automationProblem({ settings: { ...s, purpose: 'service' }, subject: 'a', body: '{{lien_desinscription}}' })).toMatch(/c’est une offre/);
    expect(automationProblem({ settings: { ...s, purpose: 'commercial' }, subject: 'a', body: '{{lien_desinscription}}' })).toBeNull();
    expect(automationProblem({ settings: { ...s, active: true }, subject: '', body: '' })).toMatch(/avant d’activer/);
    expect(automationProblem({ settings: { ...s, delayValue: 500 }, subject: 'a', body: 'b' })).toMatch(/400 jours/);
    expect(automationPayload({ ...s, active: true, purpose: 'service', forcedPurpose: 'commercial', segments: ['x'] }))
      .toEqual(expect.objectContaining({ active: true, purpose: 'commercial', delayValue: 7, frequency: null, segments: [] }));
    expect(templateBadge({ nature: 'automatique', active: false }, () => '').text).toBe('Désactivé');
    expect(templateBadge({ nature: 'automatique', system: true, active: false }, () => '').text).toBe('Texte d’origine');
  });
});

describe('panneau « Templates »', () => {
  test('onglets, catégories repliées avec compteur, dépliage et filtre', async () => {
    const onSelect = jest.fn();
    const onNature = jest.fn();
    render(<TemplatesPanel nature="automatique" onNature={onNature} onSelect={onSelect} onNew={() => {}} />);
    expect(screen.getByRole('tab', { name: 'Diffusion de masse' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Automatique' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Nouveau message' })).toBeInTheDocument();

    const fidelite = await screen.findByRole('button', { name: /Fidélité/ });
    expect(fidelite).toHaveAttribute('aria-expanded', 'false');
    expect(within(fidelite).getByText('2')).toBeInTheDocument();
    expect(screen.queryByText('Clients inactifs')).not.toBeInTheDocument();

    fireEvent.click(fidelite);
    expect(fidelite).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByText('Clients inactifs'));
    expect(onSelect).toHaveBeenCalledWith(13, expect.objectContaining({ id: 13 }));
    expect(screen.getByText('Automatique · activé')).toBeInTheDocument();

    // Filtre : sans accent, les catégories qui restent s'ouvrent, les autres disparaissent.
    fireEvent.change(screen.getByLabelText('Filtrer les templates'), { target: { value: 'avis' } });
    expect(screen.getByText('Demande d’avis après la livraison')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Commandes/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrer les templates'), { target: { value: 'zzz' } });
    expect(screen.getByText('Aucun template ne correspond.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Diffusion de masse' }));
    expect(onNature).toHaveBeenCalledWith('diffusion');
  });

  test('les courriels créés d’office n’ont pas de bouton « Supprimer » ; les autres demandent confirmation', async () => {
    const onDelete = jest.fn().mockResolvedValue();
    api.getEmailTemplates.mockResolvedValue({ data: [
      { id: 30, nature: 'automatique', name: 'Mon relance', theme: 'Fidélité', deletable: true },
      { id: 31, nature: 'automatique', name: 'Créé d’office', theme: 'Fidélité', deletable: false },
    ] });
    render(<TemplatesPanel nature="automatique" onSelect={() => {}} onDelete={onDelete} />);
    fireEvent.click(await screen.findByRole('button', { name: /Fidélité/ }));
    expect(screen.queryByRole('button', { name: 'Supprimer le template Créé d’office' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le template Mon relance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer la suppression' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 30 })));
    await waitFor(() => expect(screen.queryByText('Mon relance')).not.toBeInTheDocument());
  });
});

describe('message de diffusion › Automatique', () => {
  const openAutomatic = async () => {
    render(<EmailComposer />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Automatique' }));
    expect(await screen.findByText(/Choisissez un courriel automatique dans la liste/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /Avis/ }));
    fireEvent.click(screen.getByText('Demande d’avis après la livraison'));
    await screen.findByDisplayValue('Votre avis sur « {{oeuvre}} »');
  };

  test('contenu et programmation d’un courriel automatique : délai, heure, nature, enregistrement', async () => {
    api.saveEmailAutomation.mockImplementation((id, data) => Promise.resolve({ data: { ...detail, automation: { ...detail.automation, ...data } } }));
    await openAutomatic();
    expect(api.getEmailTemplates).toHaveBeenCalledWith('automatique');
    expect(screen.getByText(/4 au total, 2 ces 30 derniers jours/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Insérer \{\{oeuvre\}\}/ })).toBeInTheDocument();
    // Pas d'envoi manuel d'un automatique.
    expect(screen.queryByRole('button', { name: /Envoyer à tous/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Délai'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/^Heure d’envoi/), { target: { value: '18:00' } });
    expect(screen.getByText(/3 jours après la livraison, à 18:00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la programmation' }));
    await waitFor(() => expect(api.saveEmailAutomation).toHaveBeenCalledWith(11, expect.objectContaining({
      active: false, purpose: 'service', trigger: 'commande_livree', delayValue: 3, delayUnit: 'jours', sendHour: '18:00',
    })));
    expect(await screen.findByText('Programmation enregistrée')).toBeInTheDocument();

    // L'interrupteur agit tout de suite.
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(api.saveEmailAutomation).toHaveBeenLastCalledWith(11, expect.objectContaining({ active: true })));
  });

  test('un déclencheur commercial impose la nature ; un envoi programmé choisit fréquence, jour et groupes', async () => {
    api.saveEmailAutomation.mockResolvedValue({ data: detail });
    await openAutomatic();
    fireEvent.change(screen.getByLabelText('Déclencheur'), { target: { value: 'inactivite' } });
    expect(screen.getByRole('radio', { name: /Service/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /Commercial/ })).toBeChecked();

    fireEvent.change(screen.getByLabelText('Déclencheur'), { target: { value: 'programme' } });
    fireEvent.change(screen.getByLabelText('Fréquence'), { target: { value: 'semaine' } });
    fireEvent.change(screen.getByLabelText('Jour'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Heure (Paris)'), { target: { value: '09:30' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Clients ayant commandé' }));
    expect(screen.getByText(/Chaque vendredi à 09:30/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la programmation' }));
    await waitFor(() => expect(api.saveEmailAutomation).toHaveBeenCalledWith(11, expect.objectContaining({
      trigger: 'programme', frequency: 'semaine', weekDay: 5, sendHour: '09:30', segments: ['commande'],
    })));
  });

  test('aperçu et test à soi-même (boîte de test en développement)', async () => {
    api.previewEmailAutomation.mockResolvedValue({ data: '<p>Aperçu automatique</p>' });
    api.sendEmailAutomationTest.mockResolvedValue({ data: { sentTo: 'boite-test@example.com', redirected: true } });
    await openAutomatic();
    fireEvent.click(screen.getByRole('button', { name: 'Voir l’aperçu' }));
    await waitFor(() => expect(api.previewEmailAutomation).toHaveBeenCalledWith(11));
    expect((await screen.findByTitle('Aperçu de l’e-mail')).getAttribute('srcdoc')).toContain('Aperçu automatique');
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'M’envoyer un test' }));
    expect(await screen.findByText(/boîte de test \(boite-test@example.com\)/)).toBeInTheDocument();
  });

  test('« Nouveau message » dans Automatique crée un courriel éteint', async () => {
    api.createEmailTemplate.mockResolvedValue({ data: { ...detail, id: 40 } });
    render(<EmailComposer />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Automatique' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Nouveau message' }));
    expect(screen.getByText(/Nouveau courriel automatique/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nom du courriel automatique'), { target: { value: 'Relance douce' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le courriel automatique' }));
    await waitFor(() => expect(api.createEmailTemplate).toHaveBeenCalledWith(expect.objectContaining({ name: 'Relance douce', nature: 'automatique' })));
    await waitFor(() => expect(api.getEmailTemplate).toHaveBeenCalledWith(40));
  });

  test('e-mail de commande : seul l’interrupteur « Utiliser ce texte », récapitulatif annoncé', async () => {
    api.getEmailTemplate.mockResolvedValue({ data: {
      ...detail, id: 14, name: 'Confirmation de commande', system: true, recap: 'Sous votre texte, le serveur ajoute toujours le récapitulatif : … « TVA non applicable, art. 293 B du CGI » …',
      automation: { ...detail.automation, trigger: null, summary: 'Dès que le paiement est validé — texte d’origine' },
    } });
    api.saveEmailAutomation.mockResolvedValue({ data: detail });
    render(<EmailComposer />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Automatique' }));
    fireEvent.click(await screen.findByRole('button', { name: /Commandes/ }));
    fireEvent.click(screen.getByText('Confirmation de commande'));
    expect(await screen.findByText(/TVA non applicable, art. 293 B du CGI/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Déclencheur')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: /Utiliser ce texte/ }));
    await waitFor(() => expect(api.saveEmailAutomation).toHaveBeenCalledWith(14, expect.objectContaining({ active: true })));
  });
});

describe('Messagerie › Nouveau message : les templates', () => {
  test('choisir un modèle remplit l’objet et le message, et l’envoi porte le modèle', async () => {
    mail.getMailboxTemplates.mockResolvedValue({ data: [
      { id: 7, nature: 'diffusion', name: 'Retard de livraison', description: 'Excuses pour un retard', theme: 'Commandes' },
    ] });
    mail.getMailboxTemplate.mockResolvedValue({ data: {
      id: 7, name: 'Retard de livraison', subject: 'Votre commande, {{prenom}}', body: 'Bonjour {{prenom}},\n\nVotre œuvre aura quelques jours de retard.',
      pieces: [{ id: 1, kind: 'document', fileName: 'conditions.pdf', size: 1000 }],
    } });
    mail.saveDraft.mockResolvedValue({ data: { id: 3 }, status: 200 });
    mail.sendNewMessage.mockResolvedValue({ data: { recipient: 'camille@exemple.fr' } });

    render(<NewMessageDialog mailbox="support" fromAddress="support@mimiarte.com" onClose={() => {}} />);
    expect(screen.queryByRole('tab', { name: 'Automatique' })).not.toBeInTheDocument();   // seulement les diffusions
    fireEvent.click(await screen.findByRole('button', { name: /Commandes/ }));
    fireEvent.click(screen.getByText('Retard de livraison'));

    expect(await screen.findByDisplayValue('Votre commande, {{prenom}}')).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue('Votre œuvre aura quelques jours de retard.');
    expect(screen.getByText(/0 image\(s\) et 1 document\(s\) du modèle seront joints/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('À'), { target: { value: 'camille@exemple.fr' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    await waitFor(() => expect(mail.sendNewMessage).toHaveBeenCalledWith(expect.objectContaining({
      to: 'camille@exemple.fr', subject: 'Votre commande, {{prenom}}', templateId: 7,
    }), 'support'));
  });

  test('une offre ({{lien_desinscription}}) ne part pas depuis la Messagerie', async () => {
    mail.getMailboxTemplates.mockResolvedValue({ data: [] });
    render(<NewMessageDialog mailbox="moi" fromAddress="min@mimiarte.com" onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('À'), { target: { value: 'a@exemple.fr' } });
    fireEvent.change(screen.getByLabelText('Objet'), { target: { value: 'Soldes' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: '-20 % {{lien_desinscription}}' } });
    expect(await screen.findByText(/c’est une offre/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
  });
});
