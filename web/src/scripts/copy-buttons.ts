// Progressive enhancement: a Copy button on each code block. Without
// JavaScript the lessons still show every command.
const status = document.querySelector('.copy-status');

for (const pre of document.querySelectorAll<HTMLPreElement>('.prose pre')) {
  const code = pre.querySelector('code');
  if (!code) continue;
  const button = document.createElement('button');
  button.className = 'copy-button';
  button.type = 'button';
  button.textContent = 'Copy';
  button.setAttribute('aria-label', 'Copy code block');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      button.textContent = 'Copied';
      if (status) status.textContent = 'Copied. Paste it into the shell.';
    } catch {
      if (status)
        status.textContent =
          'Clipboard unavailable. Select and copy the block by hand.';
    }
  });
  pre.append(button);
}

// A block that scrolls sideways must be reachable with the keyboard.
for (const pre of document.querySelectorAll<HTMLElement>('.prose pre')) {
  if (pre.scrollWidth > pre.clientWidth) pre.tabIndex = 0;
}

export {};
