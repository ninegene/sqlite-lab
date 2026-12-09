// "Your progress" on the home page: how many labs are completed, where to continue,
// and a completed mark on each lab. Without JavaScript the page shows every lab as new.
import { clearProgress, readCompleted } from './progress';

const section = document.querySelector<HTMLElement>('[data-progress]');
const labs = [...document.querySelectorAll<HTMLElement>('[data-lab]')];

function render() {
  if (!section) return;
  const done = readCompleted();
  const completed = labs.filter((lab) => done.has(lab.dataset.lab!));
  section.querySelector('[data-count]')!.textContent = String(completed.length);
  const bar = section.querySelector<HTMLElement>('[data-bar]')!;
  bar.style.width = `${(completed.length / labs.length) * 100}%`;
  section
    .querySelector('[role="progressbar"]')!
    .setAttribute('aria-valuenow', String(completed.length));

  for (const lab of labs) {
    const isDone = done.has(lab.dataset.lab!);
    lab.toggleAttribute('data-done', isDone);
    lab.querySelector<HTMLElement>('[data-status]')!.hidden = !isDone;
  }

  const next = labs.find((lab) => !done.has(lab.dataset.lab!));
  const link = section.querySelector<HTMLAnchorElement>('[data-continue]')!;
  const finished = section.querySelector<HTMLElement>('[data-finished]')!;
  const reset = section.querySelector<HTMLElement>('[data-reset]')!;
  link.hidden = !next || completed.length === 0;
  if (next) {
    link.href = next.querySelector('a')!.getAttribute('href')!;
    link.textContent = `Continue with ${next.querySelector('strong')!.textContent} →`;
  }
  finished.hidden = !!next;
  reset.hidden = completed.length === 0 || !next;
}

function removeProgress(question: string, done: string) {
  if (!section || !confirm(question)) return;
  const message = section.querySelector<HTMLElement>('[data-message]')!;
  message.textContent = clearProgress()
    ? done
    : 'Your browser would not let this site change its saved data.';
  render();
}

section
  ?.querySelector('[data-reset]')
  ?.addEventListener('click', () =>
    removeProgress(
      'Remove your saved progress from this browser?',
      'Your progress was removed.',
    ),
  );
section
  ?.querySelector('[data-restart]')
  ?.addEventListener('click', () =>
    removeProgress(
      'Start over? This clears your completed labs in this browser.',
      'Fresh start. Good luck with the first lab!',
    ),
  );

render();
