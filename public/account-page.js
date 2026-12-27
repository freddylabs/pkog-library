/* The reader's own dashboard at /account */
(() => {
  const { me, api, load, forget, signOut, save, signInForm, onSubmit, html, ico, money, countryField, countryName, hint } = window.PKOGAccount;
  const { BOOKS, SHEET, FORMATS, CATEGORIES, isOut, stage, PREORDER } = window.PKOG;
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

  const flat = (b) => html`<span class="book-flat"><img src="${cover(b)}" alt="" width="500" height="700" loading="lazy" /></span>`;
  const price = (b) => (b.price && !PREORDER ? `$${b.price.toFixed(2)}` : stage(b));
  const saveButton = (b) => html`<button type="button" class="db-save" data-keep="${b.id}" aria-pressed="${me.saved.includes(b.id)}" aria-label="Save ${b.title}" title="Save for later">${ico("saved")}</button>`;
  // The ebook opened last and not finished, or else the first one waiting
  const current = () => byId(Object.keys(me.progress).find((id) => me.owned.includes(id) && me.progress[id] < 100) || me.owned.find((id) => (me.progress[id] || 0) < 100));

  const bookCard = (b, extra) => html`<li><a href="/explore?book=${b.assetKey}">${flat(b)}<b>${b.title}</b></a>${extra}</li>`;
  const ebookCard = (b) => {
    const read = me.progress[b.id] || 0;
    return html`<li><a href="/ebooks?read=${b.id}">${flat(b)}<b>${b.title}</b></a><span class="ac-bar"><span style="width:${read}%"></span></span><small>${read >= 100 ? "Finished" : read ? `${read}% read` : "Not started"}</small></li>`;
  };
  // An order of ebooks only is never packed or sent
  const steps = (o) => {
    const path = o.items.some((i) => i.format !== "ebook") ? ["new", "paid", "packed", "sent", "done"] : ["new", "paid", "done"];
    const at = path.indexOf(o.status);
    return at < 0 ? "" : html`<ol class="ac-steps">${path.map((s, i) => html`<li class="${i <= at ? "is-done" : ""}" ${i === at ? html`aria-current="step"` : ""}>${STAGES[s]}</li>`)}</ol>`;
  };
  const orderCard = (o) => html`<article class="ac-card ac-order"><header><b>${o.number}</b><time>${day(o.created_at)}</time><span class="ac-stage" data-stage="${o.status}">${STAGES[o.status]}</span></header>
    ${steps(o)}<ul class="ac-lines">${o.items.map((i) => html`<li>${byId(i.book_id) ? html`<img src="${cover(byId(i.book_id))}" alt="" loading="lazy" />` : html`<span></span>`}<span>${i.qty > 1 ? `${i.qty} × ` : ""}${i.title}<small>${FORMATS[i.format]}</small></span><b>${money(i.price_cents * i.qty)}</b></li>`)}<li><span>Total</span><b>${money(o.total_cents)}</b></li></ul>
    ${o.address ? html`<address>To ${[o.name, o.address, o.city, o.region, o.postcode, countryName(o.country)].filter(Boolean).join(", ")}</address>` : ""}
    ${o.status === "new" ? html`<p class="ac-small">Nothing has been charged yet. We will email you about payment. <button type="button" data-cancel="${o.number}">Cancel this order</button></p>` : ""}</article>`;
  const nothing = (words, link, label) => html`<div class="ac-card is-soft"><p>${words}</p><a class="ac-btn" href="${link}">${label}</a></div>`;
  const getOrders = async () => (orders ??= (await api("GET", "orders")).orders);

  const dated = (b) => String(b.released || b.year || "");
  // Books from the shelves this reader already uses, then others to fill the row
  function choose(star) {
    const mine = [...me.owned, ...me.saved].map(byId).filter(Boolean);
    const last = mine.at(-1);
    const near = (b) => mine.filter((m) => m.catIdx === b.catIdx).length;
    const picks = BOOKS.filter((b) => isOut(b) && b !== star && !me.owned.includes(b.id) && !me.saved.includes(b.id)).sort((a, b) => near(b) - near(a)).slice(0, 4);
    const close = picks.some(near);
    return { picks, why: close ? `Because you ${me.saved.includes(last.id) ? "saved" : "have"} ${last.title}` : "Good books to begin with" };
  }
  // Monday to Sunday, with the days an ebook was opened
  function week() {
    const now = new Date(), today = now.toDateString();
    const read = new Set(me.readAt.map((t) => new Date(t).toDateString()));
    const days = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + i));
    const count = days.filter((d) => read.has(d.toDateString())).length;
    return html`<section><h2>Your reading week</h2><ol class="db-week">${days.map((d) => { const key = d.toDateString(); return html`<li class="${read.has(key) ? "is-read" : ""} ${key === today ? "is-today" : ""}">${d.toLocaleDateString("en-GB", { weekday: "short" })}<b aria-label="${d.getDate()}${read.has(key) ? ", you read" : ""}">${d.getDate()}</b></li>`; })}</ol>
      <p>${!me.user.track ? html`Turn on “Keep my activity” in <a href="#details">your details</a> to see your reading days.` : count ? `You have read on ${count} ${count === 1 ? "day" : "days"} this week.` : "The days you open an ebook are marked here."}</p></section>`;
  }

  // By the clock on the reader's own phone or computer
  const greeting = (hour = new Date().getHours()) => (hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening");

  const DRAW = {
    async home() {
      const list = await getOrders();
      const first = me.user.name.split(" ")[0];
      const b = current(), read = b ? me.progress[b.id] || 0 : 0;
      const newest = [...BOOKS].filter(isOut).sort((x, y) => dated(y).localeCompare(dated(x)));
      const star = b || newest.find((x) => !me.owned.includes(x.id)) || newest[0];
      const open = list.find((o) => !["done", "cancelled"].includes(o.status));
      const missing = !me.user.name || !me.user.country || !me.user.age;
      const { picks, why } = choose(star);
      const soon = BOOKS.filter((x) => !isOut(x));
      const link = b ? `/ebooks?read=${b.id}` : `/explore?book=${star.assetKey}`;
      return html`<div class="db-home">
        <div class="db-hello"><h1><em>Shalom ${greeting()}${first ? "," : ""}</em>${first}</h1>
          <p>${b ? (read ? "Your book is open where you left it. Carry on whenever you are ready." : "Your ebook is ready. Find a quiet corner and start the first page.") : me.owned.length ? "You have finished all your ebooks. Well done! Here is another one to enjoy." : "Your ebooks, orders and saved books are kept here. Choose a book to begin."}</p>
          <a class="ac-btn is-main" href="${b ? link : "/ebooks"}">${b ? (read ? "Continue reading" : "Start reading") : "Choose an ebook"}${ico("arrow")}</a></div>
        <a class="db-open" href="${link}" aria-label="${b ? "Read" : "See"} ${star.title}"><span class="ob" style="--tone:${star.tone}" aria-hidden="true"><span class="ob-l"><b>${star.title}</b><i lang="en">${star.about || star.synopsis}</i></span><span class="ob-r"><img src="${cover(star)}" alt="" width="500" height="700" /></span></span></a>
        <div class="db-now-reading"><h2>${star.title}</h2>
          ${b ? html`<small><strong>${read}%</strong> read</small><span class="ac-bar"><span style="width:${read}%"></span></span>` : html`<small>${star.romaji}</small>`}
          <p class="db-blurb">${star.synopsis}</p>${b ? "" : html`<a href="${link}">See this book${PREORDER ? "" : `, ${price(star)}`}</a>`}</div>
        <div class="db-left">
          ${missing ? html`<div class="db-ask"><p>Add your name, country and age group, so we can choose books and events that suit you.</p><a class="ac-btn" href="#details">Finish my details</a></div>` : ""}
          <section><div class="ac-head"><h2>New releases</h2><div class="db-arrows"><button type="button" data-reel="-1" aria-label="Earlier books">${ico("arrow")}</button><button type="button" data-reel="1" aria-label="More books">${ico("arrow")}</button></div></div>
            <ul class="db-reel" id="reel">${newest.map((x) => html`<li><a href="/explore?book=${x.assetKey}"><span class="db-lit"><img src="${cover(x)}" alt="" loading="lazy" /></span>${flat(x)}<span class="db-words"><b>${x.title}</b><small>${x.synopsis}</small></span></a></li>`)}</ul></section>
          <section><div class="ac-head"><div><h2>Chosen for you</h2><p>${why}</p></div><a href="/books">All books</a></div>
            <ul class="db-picks">${picks.map((x) => html`<li><a href="/explore?book=${x.assetKey}" tabindex="-1" aria-hidden="true">${flat(x)}</a><div><b><a href="/explore?book=${x.assetKey}">${x.title}</a></b><small>${price(x)}</small>${saveButton(x)}</div></li>`)}</ul></section>
        </div>
        <div class="db-right">
          ${week()}
          ${open ? html`<section class="db-order"><div class="ac-head"><h2>Your order</h2><a href="#orders">See order</a></div><p>${open.number}, ${money(open.total_cents)}</p>${steps(open)}</section>` : ""}
          ${soon.length ? html`<section><h2>Coming soon</h2><ul class="db-soon">${soon.map((x) => html`<li>${flat(x)}<a href="/explore?book=${x.assetKey}">${x.title}<small>${CATEGORIES[x.catIdx].short}</small></a>${saveButton(x)}</li>`)}</ul></section>` : ""}
        </div></div>`;
    },
    ebooks: () => html`<h1>My ebooks</h1>${me.owned.length ? html`<ul class="ac-books">${me.owned.map(byId).filter(Boolean).map(ebookCard)}</ul>` : nothing("You have no ebooks yet. Once an order is paid, its ebooks open here.", "/ebooks", "Choose an ebook")}`,
    async orders() {
      const list = await getOrders();
      return html`<h1>Orders</h1>${list.length ? list.map(orderCard) : nothing("You have not ordered anything yet.", "/books", "See all books")}`;
    },
    saved: () => html`<h1>Saved books</h1>${me.saved.length ? html`<ul class="ac-books">${me.saved.map(byId).filter(Boolean).reverse().map((b) => bookCard(b, html`<small>${price(b)}</small><button type="button" data-unsave="${b.id}" aria-label="Remove ${b.title}">Remove</button>`))}</ul>` : nothing("Press “Save for later” on any book to keep it here.", "/books", "See all books")}`,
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

  const letters = () => (me.user.name || me.user.email).split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase();
  function drawSide() {
    const now = part();
    const u = me.user, count = { ebooks: me.owned.length, saved: me.saved.length };
    const shelves = CATEGORIES.map((c, i) => [c, new Set([...me.owned, ...me.saved].filter((id) => byId(id)?.catIdx === i)).size]).filter(([, n]) => n);
    const b = now === "home" ? null : current();
    $("side").innerHTML = html`<a class="ac-brand" href="/" aria-label="PKOG Library Home"><img src="/pkog-logo-ink.png" alt="PKOG" /><span class="brand-word">Library</span></a>
      <div class="ac-who"><span class="ac-face" aria-hidden="true">${letters()}</span><div><b>${u.name || "Your library"}</b><small>Joined ${new Date(u.since).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</small></div></div>
      ${Object.entries(PARTS).map(([key, [icon, name]]) => html`<a href="#${key}" title="${name}" ${key === now ? html`aria-current="page"` : ""}>${ico(icon)}${name}${count[key] ? html`<small>${count[key]}</small>` : ""}</a>`)}
      ${shelves.length ? html`<h2>Your shelves</h2><div class="ac-shelves">${shelves.map(([c, n]) => html`<a href="/books?category=${c.id}">${ico(`cat-${c.icon}`)}${c.short}<small>${n}</small></a>`)}</div>` : ""}<hr />
      ${u.role !== "reader" ? html`<a href="/admin">${ico("chart")}Admin</a>` : ""}<button type="button" data-out="one">${ico("leave")}Sign out</button>
      ${b ? html`<a class="db-now" href="/ebooks?read=${b.id}"><img src="${cover(b)}" alt="" /><span><small>Continue reading</small><b>${b.title}</b><span class="ac-bar"><span style="width:${me.progress[b.id] || 0}%"></span></span></span></a>` : ""}`;
    $("face").textContent = letters();
    // On phones the menu is a row: bring the chosen one into view without moving the page
    const chosen = $("side").querySelector("[aria-current]");
    $("side").scrollLeft = chosen.offsetLeft - ($("side").clientWidth - chosen.offsetWidth) / 2;
  }
  const keepSaved = (list) => { me.saved = list; try { localStorage.setItem("pkog_ebooks_saved_v1", JSON.stringify(list)); } catch (_) {} };
  function setUpReel() {
    const reel = $("reel");
    if (!reel) return;
    const [back, on] = document.querySelectorAll("[data-reel]");
    const sync = () => { back.disabled = reel.scrollLeft < 6; on.disabled = reel.scrollLeft > reel.scrollWidth - reel.clientWidth - 6; };
    for (const b of [back, on]) b.addEventListener("click", () => reel.scrollBy({ left: b.dataset.reel * reel.clientWidth, behavior: "smooth" }));
    reel.addEventListener("scroll", sync, { passive: true });
    sync();
  }
  let turn = 0;
  async function draw(focus) {
    if (!me.user) return welcome();
    const mine = ++turn, name = part();
    $("page").classList.remove("is-alone");
    document.body.classList.add("is-in");
    $("side").hidden = false;
    drawSide();
    let view;
    try { view = await DRAW[name](); } catch (e) { if (!me.user) return welcome(); view = html`<h1>${PARTS[name][1]}</h1><p>${e.message}</p>`; }
    if (mine !== turn) return;
    document.body.classList.toggle("is-home", name === "home");
    main.innerHTML = view;
    setUpReel();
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
    document.body.classList.remove("is-in", "is-home");
    $("page").classList.add("is-alone");
    main.innerHTML = html`<div class="ac-card ac-box"></div>`;
    const problem = new URLSearchParams(location.search).has("problem") ? "Google could not sign you in. Please try again, or use your email." : "";
    await signInForm(main.firstElementChild, words || problem);
    history.replaceState(null, "", location.pathname + location.hash);
    draw(true);
  }

  document.addEventListener("click", async (e) => {
    const d = e.target.closest("[data-out], [data-unsave], [data-cancel], [data-keep]");
    if (!d) return;
    try {
      if (d.dataset.out) { await signOut(d.dataset.out === "all"); return welcome("You are signed out."); }
      if (d.dataset.keep) { // only this button changes, so the page stays where it is
        const id = d.dataset.keep, on = !me.saved.includes(id);
        save(id, on);
        keepSaved(on ? [...me.saved, id] : me.saved.filter((x) => x !== id));
        d.setAttribute("aria-pressed", on);
        drawSide();
        return toast(on ? "Saved for later" : "Taken out of your saved books");
      }
      if (d.dataset.unsave) { save(d.dataset.unsave, false); keepSaved(me.saved.filter((id) => id !== d.dataset.unsave)); return draw(); }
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
