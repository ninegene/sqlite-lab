// Drag handle between fiddle's input and output panels (added by scripts/copy-fiddle.mjs).
// Works side by side and stacked, and with "Swap in/out". Sizes are set through the
// CSSOM (element.style), which the page's Content-Security-Policy allows.
(function () {
  'use strict';
  var wrapper = document.getElementById('main-wrapper');
  var handle = document.getElementById('splitter');
  var input = wrapper && wrapper.querySelector('.zone-wrapper.input');
  var output = wrapper && wrapper.querySelector('.zone-wrapper.output');
  if (!wrapper || !handle || !input || !output) return;

  var MIN = 0.1; // each panel keeps at least 10% of the space

  function sideBySide() {
    return wrapper.classList.contains('side-by-side');
  }

  // Which panel comes first on screen depends on "Swap in/out".
  function firstPanel() {
    var a = input.getBoundingClientRect();
    var b = output.getBoundingClientRect();
    var inputFirst = sideBySide() ? a.left <= b.left : a.top <= b.top;
    return inputFirst ? input : output;
  }

  function setRatio(first, ratio) {
    ratio = Math.min(1 - MIN, Math.max(MIN, ratio));
    var second = first === input ? output : input;
    first.style.flex = Math.round(ratio * 1000) + ' 1 0%';
    second.style.flex = Math.round((1 - ratio) * 1000) + ' 1 0%';
    reportRatio();
  }

  function reset() {
    input.style.flex = '';
    output.style.flex = '';
    reportRatio();
  }

  // aria-valuenow is the share of the panel that comes first on screen.
  function reportRatio() {
    var ratio = currentRatio(firstPanel());
    // The view is hidden until the shell has loaded: nothing to measure yet.
    if (!isFinite(ratio)) return;
    handle.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  }

  function currentRatio(first) {
    var a = first.getBoundingClientRect();
    var b = (first === input ? output : input).getBoundingClientRect();
    var horizontal = sideBySide();
    var sa = horizontal ? a.width : a.height;
    var sb = horizontal ? b.width : b.height;
    return sa / (sa + sb);
  }

  function updateOrientation() {
    handle.setAttribute(
      'aria-orientation',
      sideBySide() ? 'vertical' : 'horizontal',
    );
    reportRatio();
  }

  handle.addEventListener('pointerdown', function (event) {
    handle.setPointerCapture(event.pointerId);
    wrapper.classList.add('resizing');
    event.preventDefault();
  });

  handle.addEventListener('pointermove', function (event) {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    var first = firstPanel();
    var second = first === input ? output : input;
    var f = first.getBoundingClientRect();
    var s = second.getBoundingClientRect();
    var horizontal = sideBySide();
    var start = horizontal ? f.left : f.top;
    var end = horizontal ? s.right : s.bottom;
    var pos = horizontal ? event.clientX : event.clientY;
    setRatio(first, (pos - start) / (end - start));
  });

  function stop(event) {
    if (handle.hasPointerCapture(event.pointerId)) {
      handle.releasePointerCapture(event.pointerId);
    }
    wrapper.classList.remove('resizing');
  }
  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);

  handle.addEventListener('dblclick', reset);
  handle.addEventListener('focus', reportRatio);

  handle.addEventListener('keydown', function (event) {
    var horizontal = sideBySide();
    var back = horizontal ? 'ArrowLeft' : 'ArrowUp';
    var forward = horizontal ? 'ArrowRight' : 'ArrowDown';
    if (event.key === 'Escape' || event.key === 'Home') return reset();
    if (event.key !== back && event.key !== forward) return;
    var first = firstPanel();
    var step = event.key === forward ? 0.05 : -0.05;
    setRatio(first, currentRatio(first) + step);
    event.preventDefault();
  });

  // The side-by-side checkbox changes the layout; keep the separator orientation right.
  document.addEventListener('change', updateOrientation);
  updateOrientation();
  reportRatio();
})();
