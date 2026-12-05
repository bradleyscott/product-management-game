import { outcomeFromShareToken, shareTitle } from './engine/share';
import type { Outcome } from './engine/types';

function byId<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const element = byId<HTMLElement>(id);
  if (element) element.textContent = text;
}

function setList(id: string, items: string[]): void {
  const list = byId<HTMLUListElement>(id);
  if (!list) return;
  list.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }),
  );
}

function showOutcome(outcome: Outcome): void {
  const card = byId<HTMLElement>('share-card');
  if (card) card.className = `card grade-${outcome.grade}`;

  setText('share-grade', outcome.grade);
  setText('share-score', String(outcome.score));
  setText('share-archetype', outcome.archetype);
  setText('share-headline', outcome.headline);
  setText('share-demo', outcome.demoText);
  setList('share-recap', outcome.retro);
  setList('share-lessons', outcome.lessons);
  document.title = shareTitle(outcome);

  const loading = byId<HTMLElement>('share-loading');
  if (loading) loading.hidden = true;
  const detail = byId<HTMLElement>('share-detail');
  if (detail) detail.hidden = false;
}

const token = new URLSearchParams(window.location.search).get('r') ?? '';
const outcome = outcomeFromShareToken(token);

if (outcome) {
  showOutcome(outcome);
} else {
  const loading = byId<HTMLElement>('share-loading');
  if (loading) {
    loading.textContent = 'This result link is incomplete or out of date.';
    loading.hidden = false;
  }
}
