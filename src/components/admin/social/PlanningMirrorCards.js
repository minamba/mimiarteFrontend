import React from 'react';
import { networkInfo, statusColor, statusLabel, kindLabel, formatParis } from './socialFormat';
import { mirrorStateColor, mirrorStateLabel, mirrorKindLabel, storyMention, storyFailed, cardTitle } from './planningMirror';
import './planningMirror.css';

// Une mini card (même style que les fiches du calendrier) : réseau, heure, format, titre, couleur de SON état, sa story.
export function MirrorCard({ card }) {
  const unplanned = card.state === 'NonPrevu';
  const story = storyMention(card.story);
  const body = (
    <>
      <span className="plan__post-top">
        <span className="plan__net" style={{ background: unplanned ? '#bbb' : networkInfo(card.network).color }}>{card.short}</span>
        <span className="plan__time">{card.time}</span>
        <span className="plan__kind">{mirrorKindLabel(card.kind)}</span>
      </span>
      <span className="plan__post-title">{card.title}</span>
      <span className="plan__card-state">
        <span data-testid="etat-card">{mirrorStateLabel(card.state)}</span>
        {story ? <> · <span data-testid="story-card" className={storyFailed(card.story) ? 'is-failed' : undefined}>{story}</span></> : null}
      </span>
    </>
  );
  const common = {
    'data-testid': `card-${card.key}`, 'data-network': card.network, 'data-state': card.state, title: cardTitle(card),
    className: `plan__post plan__card ${unplanned ? 'is-unplanned' : ''}`,
    style: { '--status': mirrorStateColor(card.state), '--label': 'transparent' },
  };
  return card.link
    ? <a {...common} href={card.link} target="_blank" rel="noopener noreferrer">{body}</a>
    : <div {...common}>{body}</div>;
}

// Les publications d'un jour : pour chacune, sa card IG puis sa card FB, l'une sous l'autre dans la case.
export function MirrorDay({ pubs = [] }) {
  return pubs.map((p) => (
    <div key={p.itemId} data-testid={`publication-${p.itemId}`} className="plan__pub">
      {p.cards.map((c) => <MirrorCard key={c.key} card={c} />)}
    </div>
  ));
}

// Fiches saisies dans l'admin (anciennes idées, import CSV du 23/12) : À PART, sous le calendrier, clairement marquées.
// La fiche tout juste créée (addedId) est mise en évidence, annoncée et amenée à l'écran.
const reveal = (el) => { if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); };

export function LegacyPosts({ posts = [], addedId = null, onOpen }) {
  if (!posts.length) return <p className="field__hint">Aucune fiche saisie dans l’admin.</p>;
  return (
    <ul data-testid="fiches-hors-planning">
      {posts.map((p) => (
        <li key={p.id} ref={p.id === addedId ? reveal : undefined}>
          {p.id === addedId && <p className="plan__new-msg" role="status">Fiche ajoutée hors planning automatique, l’équipe la programmera.</p>}
          <button type="button" onClick={() => onOpen(p)} title={`${statusLabel(p.status)} · hors planning automatique`}
            className={`plan__post plan__post--legacy ${p.id === addedId ? 'is-new' : ''}`} style={{ '--status': statusColor(p.status), '--label': 'transparent' }}>
            <span className="plan__post-top">
              <span className="plan__net" style={{ background: '#999' }}>{networkInfo(p.network).short}</span>
              <span className="plan__time">{formatParis(p.scheduledAtParis)}</span>
              <span className="plan__kind">{kindLabel(p.kind)}</span>
            </span>
            <span className="plan__post-title">{p.title}</span>
            <span className="plan__card-state">{statusLabel(p.status)} · non validée, hors planning automatique</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
