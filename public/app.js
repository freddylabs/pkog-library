/* Page-to-page fades are a nicety: if the browser skips one, carry on quietly */
for (const type of ['pageswap', 'pagereveal']) {
  addEventListener(type, (e) => {
    const vt = e.viewTransition;
    if (vt) [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
  });
}
addEventListener('unhandledrejection', (e) => {
  if (/^Transition was (aborted|skipped)/.test(e.reason?.message || '')) e.preventDefault();
});

/* Focus rings are for keyboard users: remember whether the last input was a mouse/finger or a key */
addEventListener('pointerdown', () => document.documentElement.classList.add('by-pointer'), true);
addEventListener('keydown', () => document.documentElement.classList.remove('by-pointer'), true);
