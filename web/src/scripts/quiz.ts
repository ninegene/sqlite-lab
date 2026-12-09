// The lab quiz (progressive enhancement: the form is plain radio buttons).
// Honest feedback is the goal, so a wrong answer is not marked and its options are
// reshuffled: a retry means reading again, not eliminating choices.
import { markCompleted, readCompleted } from './progress';

const ICONS = { correct: '✓', pass: '✓', incorrect: '✕', retry: '!' } as const;
type State = keyof typeof ICONS;

// Backticks in a message mark code; the parts are built as nodes, never as HTML.
function withCode(text: string): (string | HTMLElement)[] {
  return text.split('`').map((part, i) => {
    if (i % 2 === 0) return part;
    const code = document.createElement('code');
    code.textContent = part;
    return code;
  });
}

// Shows a result in a coloured box with an icon and a label, so colour is never the only cue.
function showResult(
  box: HTMLElement,
  state: State,
  label: string,
  text: string,
) {
  const shown = box.querySelector('p')?.textContent;
  if (
    box.dataset.state === state &&
    shown === `${label} ${text.replaceAll('`', '')}`
  )
    return;
  const icon = document.createElement('span');
  icon.className = 'result-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = ICONS[state];
  const words = document.createElement('p');
  const bold = document.createElement('strong');
  bold.textContent = label;
  words.append(bold, ' ', ...withCode(text));
  box.replaceChildren(icon, words);
  box.dataset.state = state;
  // Restart the entrance animation when the same box is shown again.
  box.classList.remove('result-in');
  void box.offsetWidth;
  box.classList.add('result-in');
}

function shuffleOptions(question: HTMLElement) {
  const labels = [...question.querySelectorAll('label')];
  for (let i = labels.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [labels[i], labels[j]] = [labels[j], labels[i]];
  }
  const anchor = question.querySelector('[data-question-feedback]');
  for (const label of labels) {
    label.querySelector('input')!.checked = false;
    question.insertBefore(label, anchor);
  }
}

// Mark the chosen answer green when it is right.
function markChosen(question: HTMLElement, isCorrect: boolean) {
  for (const label of question.querySelectorAll('label')) {
    label.classList.toggle(
      'is-correct',
      isCorrect && label.querySelector('input')!.checked,
    );
  }
}

const form = document.querySelector<HTMLFormElement>('[data-quiz]');
if (form) {
  const questions = [...form.querySelectorAll<HTMLElement>('[data-question]')];
  questions.forEach(shuffleOptions);

  // Changing an answer after a result dims the old message instead of removing it, so the
  // page does not move under the pointer.
  form.addEventListener('change', (event) => {
    const question = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-question]',
    );
    if (!question?.dataset.state) return;
    question.classList.add('is-stale');
    markChosen(question, false);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const answers = new FormData(form);
    const feedback = form.querySelector<HTMLElement>('[data-quiz-feedback]')!;
    const unanswered = questions.filter(
      (_, index) => !answers.get(`answer-${index}`),
    );
    if (unanswered.length) {
      showResult(
        feedback,
        'retry',
        'Not finished.',
        `Answer all ${questions.length} questions, then check again.`,
      );
      unanswered[0].querySelector('input')!.focus();
      return;
    }
    let correct = 0;
    questions.forEach((question, index) => {
      const isCorrect = answers.get(`answer-${index}`) === 'correct';
      if (isCorrect) correct++;
      showResult(
        question.querySelector<HTMLElement>('[data-question-feedback]')!,
        isCorrect ? 'correct' : 'incorrect',
        isCorrect ? 'Correct.' : 'Not quite.',
        question.dataset.explanation ?? '',
      );
      question.dataset.state = isCorrect ? 'correct' : 'incorrect';
      question.classList.remove('is-stale');
      // A wrong answer gets a fresh order and no selection, so a retry means reading again.
      if (!isCorrect) shuffleOptions(question);
      markChosen(question, isCorrect);
    });
    const score = `${correct} of ${questions.length} correct.`;
    if (correct === questions.length) {
      const saved = markCompleted(form.dataset.lab ?? '');
      const everyLab = (form.dataset.labIds ?? '').split(',');
      const finishedAll =
        saved && everyLab.every((id) => readCompleted().has(id));
      showResult(
        feedback,
        'pass',
        finishedAll ? '🏆 You finished every lab!' : 'Lab complete.',
        `${score} ${
          !saved
            ? 'Your browser would not save your progress.'
            : finishedAll
              ? 'Congratulations: see your progress on the home page.'
              : 'Saved in this browser.'
        }`,
      );
    } else {
      showResult(
        feedback,
        'retry',
        score,
        'Read the explanations, change your answers and check again.',
      );
    }
    feedback.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  });
}
