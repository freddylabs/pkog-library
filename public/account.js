/* Accounts, shared by every page: signing in, placing orders, and keeping saved books in step.
   The server checks everything again, so nothing here is trusted on its own. */
(() => {
  const SAVED = "pkog_ebooks_saved_v1", PROGRESS = "pkog_ebooks_progress_v1", HINT = "pkog_account_v1";
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
  const write = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };

  /* Everything put into the page goes through html``, which makes any typed text harmless */
  class Safe { constructor(text) { this.text = text; } toString() { return this.text; } }
  const esc = (v) => (v instanceof Safe ? v.text : Array.isArray(v) ? v.map(esc).join("") : String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`));
  const html = (parts, ...values) => new Safe(parts.reduce((out, part, i) => out + esc(values[i - 1]) + part));
  const ico = (name) => html`<svg class="ico" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
  const money = (cents) => `$${(cents / 100).toFixed(2)}`;

  async function api(method, address, data) {
    let res;
    try {
      res = await fetch(`/api/${address}`, { method, credentials: "same-origin", cache: "no-store", ...(method === "GET" ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data ?? {}) }) });
    } catch (_) { throw new Error("The internet connection dropped. Please try again."); }
    // A copy of the site without the accounts server answers with a page instead
    if (!(res.headers.get("Content-Type") || "").includes("json")) throw Object.assign(new Error("Accounts open very soon."), { status: 503 });
    const answer = await res.json();
    if (!res.ok) {
      if (res.status === 401 && me.user) forget();
      throw Object.assign(new Error(answer.error), { status: res.status });
    }
    return answer;
  }

  /* ---------- Who is here ---------- */
  const hint = () => read(HINT, null);
  const me = { user: null, saved: [], owned: hint()?.owned || [], progress: {}, readAt: [] };
  const tell = () => {
    if (window.PKOG) window.PKOG.owned = me.owned;
    for (const el of document.querySelectorAll("[data-account]")) {
      const name = hint()?.name?.split(" ")[0];
      el.querySelector("[data-account-name]").textContent = hint() ? (name && name.length < 13 ? name : "My account") : "Sign in";
    }
    document.dispatchEvent(new CustomEvent("pkog:account"));
  };
  function forget() {
    const known = me.user || hint();
    Object.assign(me, { user: null, saved: [], owned: [], progress: {}, readAt: [] });
    write(HINT, null);
    if (known) for (const key of [SAVED, PROGRESS]) write(key, null); // the next person on this device starts fresh
    tell();
  }
  async function load() {
    const answer = await api("GET", "me");
    if (!answer.user) { if (hint()) forget(); return null; }
    Object.assign(me, answer);
    write(HINT, { name: me.user.name, owned: me.owned });
    write(SAVED, me.saved);
    write(PROGRESS, me.progress);
    tell();
    return me.user;
  }
  // Just signed in: bring along the books saved on this device before
  async function arrive() {
    const before = read(SAVED, []);
    write(HINT, { name: "" });
    if (Array.isArray(before) && before.length) await api("PUT", "saved", { ids: before }).catch(() => {});
    return load();
  }
  async function signOut(everywhere = false) {
    await api("POST", "auth/out", { everywhere });
    forget();
  }
  const save = (id, on) => { if (hint()) api("PUT", "saved", { id, on }).catch(() => {}); if (on) track("save", id); };
  let progressTimer;
  const progress = (id, percent) => { if (!hint()) return; clearTimeout(progressTimer); progressTimer = setTimeout(() => api("PUT", "progress", { id, percent }).catch(() => {}), 700); };

  /* ---------- Activity: only for signed-in readers who allow it ---------- */
  let queue = [], sending;
  const flush = () => {
    clearTimeout(sending);
    if (!queue.length) return;
    const events = queue.splice(0, 20);
    fetch("/api/events", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events }) }).catch(() => {});
  };
  // A search counts once the person pauses typing
  let searching, lastSearch = "";
  function searched(words) {
    clearTimeout(searching);
    const detail = words.trim();
    searching = setTimeout(() => { if (detail.length > 2 && detail !== lastSearch) track("search", null, lastSearch = detail); }, 1500);
  }
  function track(kind, id, detail) {
    if (!hint() || (me.user && !me.user.track)) return;
    queue.push({ kind, id, detail });
    clearTimeout(sending);
    sending = setTimeout(flush, 4000);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });

  /* ---------- Small helpers for forms ---------- */
  // Runs a form's work with its button resting, and shows any problem under the form
  function onSubmit(form, run) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const button = form.querySelector("[type=submit]"), problem = form.querySelector(".ac-problem");
      if (button.disabled) return;
      problem.textContent = "";
      button.disabled = true;
      try { await run(new FormData(form)); } catch (err) { problem.textContent = err.message; }
      button.disabled = false;
    });
  }
  let places;
  const countries = () => {
    if (places) return places;
    const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
    const skip = new Set(["EU", "EZ", "UN", "XA", "XB", "ZZ", "QO", "AC", "CP", "DG", "EA", "IC", "TA", "CQ"]);
    const old = /^(AN|BU|CS|DD|DY|FX|HV|NH|NT|RH|SU|TP|UK|VD|YD|YU|ZR|NQ|PU|PZ|WK|MI|JT|FQ|CT|PC|QU)$/;
    places = [];
    for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) {
      const code = String.fromCharCode(a, b);
      if (skip.has(code) || old.test(code)) continue;
      const name = names.of(code);
      if (name) places.push([code, name]);
    }
    return places.sort((x, y) => x[1].localeCompare(y[1]));
  };
  const countryName = (code) => countries().find(([c]) => c === code)?.[1] || code;
  const countryField = (value, needed) => html`<label>Country${needed ? "" : html` <i>optional</i>`}<select name="country" autocomplete="country" ${needed ? "required" : ""}><option value="">Choose</option>${countries().map(([code, name]) => html`<option value="${code}" ${code === value ? "selected" : ""}>${name}</option>`)}</select></label>`;

  /* ---------- Signing in ---------- */
  async function signInForm(box, why = "", from = location.pathname + location.search) {
    let ready;
    box.innerHTML = html`<p class="ac-wait">One moment…</p>`;
    try { ready = await api("GET", "ready"); } catch (e) {
      box.innerHTML = html`<h2>Accounts open soon</h2><p>${e.status === 503 ? "We are putting the finishing touches to PKOG Library accounts. Please come back shortly." : e.message}</p>`;
      return new Promise(() => {});
    }
    return new Promise((done) => {
      const askEmail = (typed = "") => {
        const back = encodeURIComponent(from);
        box.innerHTML = html`<h2>Sign in or join</h2><p>${why || "Keep your books, orders and saved titles together, on any device."}</p>
          ${ready.google ? html`<a class="ac-btn ac-google" href="/api/auth/google?back=${back}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.500 12.200c0-.8-.1-1.500-.2-2.200H12v4.200h5.900a5 5 0 0 1-2.200 3.300v2.700h3.500c2.100-1.900 3.300-4.700 3.300-8Z"/><path fill="#34A853" d="M12 23c3 0 5.500-1 7.300-2.700l-3.600-2.800a6.600 6.600 0 0 1-9.800-3.500H2.200v2.900A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.900 14a6.600 6.600 0 0 1 0-4.200V7H2.200a11 11 0 0 0 0 9.900L5.900 14Z"/><path fill="#EA4335" d="M12 5.400c1.600 0 3.100.6 4.200 1.700l3.200-3.200A11 11 0 0 0 2.200 7l3.700 2.900A6.600 6.600 0 0 1 12 5.400Z"/></svg>Continue with Google</a><p class="ac-or"><span>or</span></p>` : ""}
          ${ready.email ? html`<form class="ac-form"><label>Your email<input type="email" name="email" autocomplete="email" inputmode="email" required maxlength="200" value="${typed}" /></label>
          <p class="ac-problem" role="alert"></p><button type="submit" class="ac-btn is-main">Email me a code</button></form>` : ""}
          <p class="ac-small">For ages 13 and up. By continuing you agree to how we look after your details in our <a href="/privacy">privacy page</a>.</p>`;
        const form = box.querySelector("form");
        if (!form) return;
        if (matchMedia("(hover: hover)").matches) form.email.focus({ preventScroll: true });
        onSubmit(form, async (d) => { const email = d.get("email").trim(); await api("POST", "auth/code", { email }); askCode(email); });
      };
      const askCode = (email) => {
        box.innerHTML = html`<h2>Check your email</h2><p>We sent a 6-digit code to <b>${email}</b>. It works for 10 minutes.</p>
          <form class="ac-form"><label>Your code<input class="ac-code" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9 ]{6,8}" maxlength="8" required /></label>
          <p class="ac-problem" role="alert"></p><button type="submit" class="ac-btn is-main">Sign in</button></form>
          <p class="ac-small">Nothing there? Look in your spam folder, <button type="button" data-again>send a new code</button> or <button type="button" data-change>use another email</button>.</p>`;
        const form = box.querySelector("form");
        form.code.focus({ preventScroll: true });
        onSubmit(form, async (d) => { await api("POST", "auth/check", { email, code: d.get("code") }); done(await arrive()); });
        form.code.addEventListener("input", () => { if (/^\d{6}$/.test(form.code.value.replace(/\s/g, ""))) form.requestSubmit(); });
        box.querySelector("[data-change]").addEventListener("click", () => askEmail(email));
        box.querySelector("[data-again]").addEventListener("click", async (e) => {
          e.target.disabled = true;
          const problem = box.querySelector(".ac-problem");
          try { await api("POST", "auth/code", { email }); problem.textContent = "A new code is on its way."; } catch (err) { problem.textContent = err.message; }
        });
      };
      askEmail();
    });
  }

  /* ---------- The window used on every page ---------- */
  function openWindow() {
    const dialog = document.createElement("dialog");
    dialog.className = "ac-window ac";
    dialog.innerHTML = html`<button type="button" class="ac-close" aria-label="Close"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="ac-box"></div>`;
    document.body.append(dialog);
    dialog.querySelector(".ac-close").addEventListener("click", () => dialog.close());
    // Keys and swipes in here must not turn the page's own books
    for (const kind of ["keydown", "wheel", "touchstart", "touchmove", "pointerdown"]) dialog.addEventListener(kind, (e) => e.stopPropagation(), { passive: true });
    dialog.addEventListener("close", () => dialog.remove());
    dialog.showModal();
    return { dialog, box: dialog.querySelector(".ac-box") };
  }

  /* ---------- Placing an order ----------
     Gives back { number, total, count } once the server has the order, or null if the window was closed */
  function checkout(cart) {
    const { FORMATS, formatOf, linePrice, BOOKS } = window.PKOG;
    const { dialog, box } = openWindow();
    return new Promise((done) => {
      dialog.addEventListener("close", () => done(null));
      (async () => {
        try { if (hint()) await load(); } catch (e) { if (e.status !== 503) { box.innerHTML = html`<h2>Please try again</h2><p>${e.message}</p>`; return; } }
        if (!me.user) await signInForm(box, "Sign in to place your order and follow it from your account.", "/explore?order=1");
        const u = me.user;
        const printed = cart.some((it) => formatOf(it) !== "ebook");
        const total = cart.reduce((sum, it) => sum + Math.round(linePrice(it) * 100) * it.qty, 0);
        box.innerHTML = html`<h2>Place your order</h2>
          <ul class="ac-lines">${cart.map((it) => html`<li><span>${it.qty > 1 ? `${it.qty} × ` : ""}${BOOKS.find((b) => b.id === it.id).title}<small>${FORMATS[formatOf(it)]}</small></span><b>${money(Math.round(linePrice(it) * 100) * it.qty)}</b></li>`)}<li><span>Total</span><b>${money(total)}</b></li></ul>
          <form class="ac-form ac-two"><label class="is-wide">Full name<input name="name" autocomplete="name" required maxlength="80" value="${u.name}" /></label>
          ${countryField(u.country, true)}
          <label>Phone${printed ? "" : html` <i>optional</i>`}<input name="phone" type="tel" autocomplete="tel" maxlength="30" ${printed ? "required" : ""} value="${u.phone}" /></label>
          ${printed ? html`<label class="is-wide">Street address<input name="address" autocomplete="street-address" required maxlength="200" /></label>
          <label>Town or city<input name="city" autocomplete="address-level2" required maxlength="80" /></label>
          <label>State or region <i>optional</i><input name="region" autocomplete="address-level1" maxlength="80" /></label>
          <label>Postcode <i>optional</i><input name="postcode" autocomplete="postal-code" maxlength="20" /></label>` : ""}
          <label class="is-wide">Note for us <i>optional</i><textarea name="note" rows="2" maxlength="500"></textarea></label>
          <p class="ac-small is-wide">Nothing is charged now. We will email ${u.email} about payment${printed ? " and delivery" : ""}.</p>
          <p class="ac-problem is-wide" role="alert"></p><button type="submit" class="ac-btn is-main is-wide">Place order, ${money(total)}</button></form>`;
        dialog.scrollTo(0, 0);
        onSubmit(box.querySelector("form"), async (d) => {
          const order = await api("POST", "orders", { ...Object.fromEntries(d), items: cart.map((it) => ({ id: it.id, format: formatOf(it), qty: it.qty })) });
          done(order);
          dialog.close();
        });
      })();
    });
  }

  /* ---------- Preorders ----------
     No account needed: people leave their details, and hear from us when the book comes out */
  function preorder(book, format = "paperback") {
    const { FORMATS } = window.PKOG;
    const { dialog, box } = openWindow();
    const u = me.user || {};
    box.innerHTML = html`<h2>Preorder ${book.title}</h2><p>Leave your details and we will write to you as soon as this book is out. There is nothing to pay now.</p>
      <form class="ac-form ac-two"><label class="is-wide">Full name<input name="name" autocomplete="name" required maxlength="80" value="${u.name}" /></label>
      <label class="is-wide">Email<input type="email" name="email" autocomplete="email" inputmode="email" required maxlength="200" value="${u.email}" /></label>
      ${countryField(u.country, true)}
      <label>Phone <i>optional</i><input name="phone" type="tel" autocomplete="tel" maxlength="30" value="${u.phone}" /></label>
      <label>Which kind<select name="format">${Object.entries(FORMATS).map(([key, name]) => html`<option value="${key}" ${key === format ? "selected" : ""}>${name}</option>`)}</select></label>
      <label data-copies>How many copies<input name="qty" type="number" inputmode="numeric" min="1" max="99" value="1" required /></label>
      <p class="ac-small is-wide">We use these details only for your preorder. Read our <a href="/privacy">privacy page</a>. For ages 13 and up.</p>
      <p class="ac-problem is-wide" role="alert"></p><button type="submit" class="ac-btn is-main is-wide">Send my preorder</button></form>`;
    dialog.setAttribute("aria-label", `Preorder ${book.title}`);
    const form = box.querySelector("form"), copies = box.querySelector("[data-copies]");
    const sync = () => { copies.hidden = form.format.value === "ebook"; }; // an ebook is one copy
    form.format.addEventListener("change", sync);
    sync();
    onSubmit(form, async (d) => {
      try { await api("POST", "preorder", { ...Object.fromEntries(d), id: book.id, qty: Number(d.get("qty")) }); }
      catch (e) { throw e.status === 503 ? new Error("Preorders open very soon. Please come back shortly.") : e; }
      box.innerHTML = html`<h2 tabindex="-1">Thank you, ${d.get("name").trim().split(" ")[0]}</h2><p>Your preorder for <b>${book.title}</b> is saved. We will write to ${d.get("email").trim()} when it is out.</p><button type="button" class="ac-btn is-main">Keep browsing</button>`;
      box.querySelector("button").addEventListener("click", () => dialog.close());
      box.querySelector("h2").focus();
    });
  }

  window.PKOGAccount = { preorder, me, api, load, arrive, forget, signOut, save, progress, track, searched, signInForm, checkout, onSubmit, html, ico, money, countryField, countryName, hint };

  // Back from Google: finish arriving and tidy the address
  const query = new URLSearchParams(location.search);
  const fresh = query.has("signed");
  if (fresh) {
    query.delete("signed");
    history.replaceState(history.state, "", location.pathname + (String(query) && `?${query}`) + location.hash);
  }
  // Other tabs, and pages the browser kept from before
  addEventListener("storage", (e) => { if (e.key === HINT) { if (hint()) load().catch(() => {}); else { Object.assign(me, { user: null, saved: [], owned: [], progress: {}, readAt: [] }); tell(); } } });
  addEventListener("pageshow", (e) => { if (e.persisted) { if (hint()) load().catch(() => {}); else if (me.user) forget(); } });
  tell();
  window.PKOGAccount.ready = fresh ? arrive().catch(() => null) : hint() ? load().catch(() => null) : Promise.resolve(null);
})();
