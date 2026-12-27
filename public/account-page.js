/* The reader's own dashboard at /account */
(() => {
  const { me, api, load, forget, signOut, save, signInForm, onSubmit, html, ico, money, countryField, countryName, hint } = window.PKOGAccount;
  const { BOOKS, SHEET, FORMATS } = window.PKOG;
  const $ = (id) => document.getElementById(id);
  const byId = (id) => BOOKS.find((b) => b.id === id);
  const cover = (b) => SHEET[`cover_${b.assetKey}`][0];
  const day = (ms) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const STAGES = { new: "Received", paid: "Paid", packed: "Being packed", sent: "On its way", done: "Finished", cancelled: "Cancelled" };
  const AGES = ["13-17", "18-21", "22-35", "36-59", "60+"];
  const PARTS = { home: ["home", "Overview"], ebooks: ["ebooks", "My ebooks"], orders: ["order", "Orders"], saved: ["saved", "Saved books"], details: ["account", "My details"], privacy: ["lock", "Privacy"] };
  const main = $("main");
  let orders = null;

  let toastTimer;
  const toast = (words) => { $("toast").textContent = words; $("toast").classList.add("is-on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("is-on"), 2600); };
  const part = () => (Object.hasOwn(PARTS, location.hash.slice(1)) ? location.hash.slice(1) : "home");

  const bookCard = (b, extra) => html`<li><a href="/explore?book=${b.assetKey}"><img src="${cover(b)}" alt="" width="500" height="700" loading="lazy" /><b>${b.title}</b></a>${extra}</li>`;
  const ebookCard = (b) => {
    const read = me.progress[b.id] || 0;
    return html`<li><a href="/ebooks?read=${b.id}"><img src="${cover(b)}" alt="" width="500" height="700" loading="lazy" /><b>${b.title}</b></a><span class="ac-bar"><span style="width:${read}%"></span></span><small>${read >= 100 ? "Finished" : read ? `${read}% read` : "Not started"}</small></li>`;
  };
  const orderCard = (o) => html`<article class="ac-card ac-order"><header><b>${o.number}</b><time>${day(o.created_at)}</time><span class="ac-stage" data-stage="${o.status}">${STAGES[o.status]}</span></header>
    <ul class="ac-lines">${o.items.map((i) => html`<li><span>${i.qty > 1 ? `${i.qty} × ` : ""}${i.title}<small>${FORMATS[i.format]}</small></span><b>${money(i.price_cents * i.qty)}</b></li>`)}<li><span>Total</span><b>${money(o.total_cents)}</b></li></ul>
    ${o.address ? html`<address>To ${[o.name, o.address, o.city, o.region, o.postcode, countryName(o.country)].filter(Boolean).join(", ")}</address>` : ""}
    ${o.status === "new" ? html`<p class="ac-small">Nothing has been charged yet. We will email you about payment. <button type="button" data-cancel="${o.number}">Cancel this order</button></p>` : ""}</article>`;
  const nothing = (words, link, label) => html`<div class="ac-card is-soft"><p>${words}</p><a class="ac-btn" href="${link}">${label}</a></div>`;
  const getOrders = async () => (orders ??= (await api("GET", "orders")).orders);

  const DRAW = {
    async home() {
      const list = await getOrders();
      const first = me.user.name.split(" ")[0];
      const reading = me.owned.map(byId).filter((b) => b && (me.progress[b.id] || 0) < 100).slice(0, 4);
      const open = list.find((o) => !["done", "cancelled"].includes(o.status));
      const missing = !me.user.name || !me.user.country || !me.user.age;
      const saved = me.saved.map(byId).filter(Boolean).slice(-4).reverse();
      return html`<h1>${first ? `Welcome, ${first}` : "Welcome to your library"}</h1>
        ${missing ? html`<div class="ac-card is-soft"><h3>Tell us a little about you</h3><p>Your name, country and age group help us choose books and events for our readers.</p><a class="ac-btn is-main" href="#details">Finish my details</a></div>` : ""}
        ${open ? html`<section><div class="ac-head"><h2>Your latest order</h2><a href="#orders">All orders</a></div>${orderCard(open)}</section>` : ""}
        <section><div class="ac-head"><h2>Ready to read</h2>${reading.length ? html`<a href="#ebooks">All my ebooks</a>` : ""}</div>${reading.length ? html`<ul class="ac-books">${reading.map(ebookCard)}</ul>` : nothing(me.owned.length ? "You have finished all your ebooks. Well done!" : "Ebooks you buy will open here.", "/ebooks", "Choose an ebook")}</section>
        ${saved.length ? html`<section><div class="ac-head"><h2>Saved for later</h2><a href="#saved">All saved books</a></div><ul class="ac-books">${saved.map((b) => bookCard(b, html`<small>${b.price ? `$${b.price.toFixed(2)}` : "Coming soon"}</small>`))}</ul></section>` : ""}`;
    },
    ebooks: () => html`<h1>My ebooks</h1>${me.owned.length ? html`<ul class="ac-books">${me.owned.map(byId).filter(Boolean).map(ebookCard)}</ul>` : nothing("You have no ebooks yet. Once an order is paid, its ebooks open here.", "/ebooks", "Choose an ebook")}`,
    async orders() {
      const list = await getOrders();
      return html`<h1>Orders</h1>${list.length ? list.map(orderCard) : nothing("You have not ordered anything yet.", "/books", "See all books")}`;
    },
    saved: () => html`<h1>Saved books</h1>${me.saved.length ? html`<ul class="ac-books">${me.saved.map(byId).filter(Boolean).reverse().map((b) => bookCard(b, html`<small>${b.price ? `$${b.price.toFixed(2)}` : "Coming soon"}</small><button type="button" data-unsave="${b.id}" aria-label="Remove ${b.title}">Remove</button>`))}</ul>` : nothing("Press “Save for later” on any book to keep it here.", "/books", "See all books")}`,
    details() {
      const u = me.user;
      return html`<h1>My details</h1><form class="ac-card ac-form ac-two" id="details">
        <label class="is-wide">Email<input value="${u.email}" readonly /></label>
        <label>Name<input name="name" autocomplete="name" required maxlength="80" value="${u.name}" /></label>
        <label>Phone <i>optional</i><input name="phone" type="tel" autocomplete="tel" maxlength="30" value="${u.phone}" /></label>
        ${countryField(u.country)}
        <label>Age group <i>optional</i><select name="age"><option value="">Choose</option>${AGES.map((a) => html`<option ${a === u.age ? "selected" : ""} value="${a}">${a.replace("-", " to ").replace("+", " and over")}</option>`)}</select></label>
        <label class="ac-check is-wide"><input type="checkbox" name="news" ${u.news ? "checked" : ""} /><span>Email me about new books<small>You can stop at any time.</small></span></label>
        <label class="ac-check is-wide"><input type="checkbox" name="track" ${u.track ? "checked" : ""} /><span>Keep my activity<small>Books I open, videos I watch and what I search for, so PKOG Library can plan better. Turning this off deletes what was kept.</small></span></label>
        <p class="ac-problem is-wide" role="alert"></p><button type="submit" class="ac-btn is-main">Save my details</button></form>`;
    },
    privacy: () => html`<h1>Privacy</h1>
      <section><h2>Your information</h2><p class="ac-lead">See what we keep and why on the <a href="/privacy">privacy page</a>, or download everything we hold about you.</p><p><a class="ac-btn" href="/api/my-data" download>Download my information</a></p></section>
      <section><h2>Signed in somewhere else?</h2><p class="ac-lead">If you left your account open on another phone or computer, sign out of all of them here.</p><p><button type="button" class="ac-btn" data-out="all">Sign out everywhere</button></p></section>
      ${me.user.role === "owner" ? "" : html`<section><h2>Delete my account</h2><p class="ac-lead">This removes your details, saved books, ebooks and activity for good. It cannot be undone.</p>
      <form class="ac-form" id="close"><label>Type ${me.user.email} to confirm<input name="confirm" type="email" required autocomplete="off" /></label><p class="ac-problem" role="alert"></p><button type="submit" class="ac-btn is-bad">Delete my account</button></form></section>`}`,
  };

  function drawSide() {
    const now = part();
    $("side").innerHTML = html`${Object.entries(PARTS).map(([key, [icon, name]]) => html`<a href="#${key}" ${key === now ? html`aria-current="page"` : ""}>${ico(icon)}${name}</a>`)}<hr />
      ${me.user.role !== "reader" ? html`<a href="/admin">${ico("chart")}Admin</a>` : ""}<button type="button" data-out="one">${ico("leave")}Sign out</button>`;
    // On phones the menu is a row: bring the chosen one into view without moving the page
    const chosen = $("side").querySelector("[aria-current]");
    $("side").scrollLeft = chosen.offsetLeft - ($("side").clientWidth - chosen.offsetWidth) / 2;
  }
  let turn = 0;
  async function draw(focus) {
    if (!me.user) return welcome();
    const mine = ++turn, name = part();
    $("page").classList.remove("is-alone");
    $("side").hidden = false;
    drawSide();
    let view;
    try { view = await DRAW[name](); } catch (e) { if (!me.user) return welcome(); view = html`<h1>${PARTS[name][1]}</h1><p>${e.message}</p>`; }
    if (mine !== turn) return;
    main.innerHTML = view;
    document.title = `${PARTS[name][1]} — PKOG Library`;
    if (focus) { main.focus({ preventScroll: true }); scrollTo(0, 0); }
    const details = $("details"), close = $("close");
    if (details) onSubmit(details, async (d) => {
      await api("PUT", "me", { name: d.get("name"), phone: d.get("phone"), country: d.get("country"), age: d.get("age"), news: d.has("news"), track: d.has("track") });
      await load();
      drawSide();
      toast("Your details are saved");
    });
    if (close) onSubmit(close, async (d) => {
      await api("POST", "close-account", { confirm: d.get("confirm").trim().toLowerCase() });
      forget();
      orders = null;
      welcome("Your account is deleted. You are welcome back any time.");
    });
  }

  async function welcome(words = "") {
    turn++;
    orders = null;
    $("side").hidden = true;
    $("page").classList.add("is-alone");
    main.innerHTML = html`<div class="ac-card ac-box"></div>`;
    const problem = new URLSearchParams(location.search).has("problem") ? "Google could not sign you in. Please try again, or use your email." : "";
    await signInForm(main.firstElementChild, words || problem);
    history.replaceState(null, "", location.pathname + location.hash);
    draw(true);
  }

  document.addEventListener("click", async (e) => {
    const d = e.target.closest("[data-out], [data-unsave], [data-cancel]");
    if (!d) return;
    try {
      if (d.dataset.out) { await signOut(d.dataset.out === "all"); return welcome("You are signed out."); }
      if (d.dataset.unsave) { save(d.dataset.unsave, false); me.saved = me.saved.filter((id) => id !== d.dataset.unsave); try { localStorage.setItem("pkog_ebooks_saved_v1", JSON.stringify(me.saved)); } catch (_) {} return draw(); }
      if (!confirm(`Cancel order ${d.dataset.cancel}?`)) return;
      await api("POST", "orders/cancel", { number: d.dataset.cancel });
      orders = null;
      await draw();
      toast("Your order is cancelled");
    } catch (err) { toast(err.message); }
  });
  addEventListener("hashchange", () => { if (me.user) draw(true); });
  window.PKOGAccount.ready.then(() => draw());
})();
