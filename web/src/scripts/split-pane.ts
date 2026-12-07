// Drag handle between the lab text and the shell on lesson pages (wide screens only).
// The width is kept as a ratio, so it survives a window resize, and is remembered per
// browser. Sizes are set through the CSSOM, which the site's Content-Security-Policy allows.
const layout = document.querySelector<HTMLElement>('[data-split]');
const handle = layout?.querySelector<HTMLElement>('.split-handle');

if (layout && handle) {
  const KEY = 'sqlite-lab:lab-width';
  const MIN = 0.2;
  const MAX = 0.8;
  const wide = matchMedia('(min-width: 1100px)');

  const clamp = (value: number) => Math.min(MAX, Math.max(MIN, value));

  let ratio = 0.5;
  try {
    const saved = Number(localStorage.getItem(KEY));
    if (saved > 0) ratio = clamp(saved);
  } catch {
    // Storage can be blocked; the default width is fine.
  }

  function apply() {
    if (!wide.matches) {
      layout!.style.gridTemplateColumns = '';
      return;
    }
    const left = Math.round(ratio * 1000);
    layout!.style.gridTemplateColumns = `minmax(16rem, ${left}fr) 1.5rem minmax(16rem, ${1000 - left}fr)`;
    handle!.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  }

  function save() {
    try {
      localStorage.setItem(KEY, String(ratio));
    } catch {
      // Not remembering the width is harmless.
    }
  }

  handle.addEventListener('pointerdown', (event) => {
    handle.setPointerCapture(event.pointerId);
    layout.classList.add('dragging');
    event.preventDefault();
  });

  handle.addEventListener('pointermove', (event) => {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    const box = layout.getBoundingClientRect();
    const width = handle.getBoundingClientRect().width;
    ratio = clamp((event.clientX - box.left - width / 2) / (box.width - width));
    apply();
  });

  const stop = (event: PointerEvent) => {
    if (handle.hasPointerCapture(event.pointerId)) {
      handle.releasePointerCapture(event.pointerId);
    }
    layout.classList.remove('dragging');
    save();
  };
  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);

  handle.addEventListener('dblclick', () => {
    ratio = 0.5;
    apply();
    save();
  });

  handle.addEventListener('keydown', (event) => {
    if (event.key === 'Home' || event.key === 'Escape') ratio = 0.5;
    else if (event.key === 'ArrowLeft') ratio = clamp(ratio - 0.05);
    else if (event.key === 'ArrowRight') ratio = clamp(ratio + 0.05);
    else return;
    event.preventDefault();
    apply();
    save();
  });

  wide.addEventListener('change', apply);
  apply();
}
