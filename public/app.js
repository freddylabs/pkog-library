/* Older links (/landing.html, /bookshelf.html?view=all, /bookshelf.html?category=kids) open the same page
   under its clean address. This file loads in the head, before the pages read the address. */
(() => {
  const query = new URLSearchParams(location.search);
  let path = location.pathname.replace(/\.html$/, "").replace(/(.)\/$/, "$1");
  if (path === "/landing" || path === "/index") path = "/";
  if (path === "/bookshelf") {
    const section = query.get("category");
    path = query.get("view") === "all" ? "/books" : "/explore";
    if (["kids", "games", "devotionals", "journals", "cafe"].includes(section)) path = `/${section}`;
    query.delete("view");
    query.delete("category");
  }
  if (path === "/") query.delete("v");
  if (path === location.pathname) return;
  const rest = query.toString();
  history.replaceState(history.state, "", path + (rest ? `?${rest}` : "") + location.hash);
})();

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
