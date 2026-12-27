/* The admin side at /admin. The server decides what each person may see; this page only draws it. */
(() => {
  const { me, api, signInForm, signOut, onSubmit, html, ico, money, countryName } = window.PKOGAccount;
  const { BOOKS, FORMATS } = window.PKOG;
  const $ = (id) => document.getElementById(id);
  const main = $("main");
  const STAGES = { new: "New", paid: "Paid", packed: "Packed", sent: "Sent", done: "Finished", cancelled: "Cancelled" };
  const PARTS = { home: ["chart", "Overview"], orders: ["order", "Orders"], preorders: ["saved", "Preorders"], people: ["people", "People"], books: ["books", "Books"], team: ["lock", "Team"] };
  const FOR_HELPERS = ["orders"];
  const owner = () => me.user?.role === "owner";
  const day = (ms) => (ms ? new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never");
  const time = (ms) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const ago = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : day(ms); };
  const ages = (a) => a.replace("-", " to ").replace("+", " and over");
  const did = (e) => ({ open: `opened “${e.title}”`, video: `watched the video of “${e.title}”`, search: `searched for “${e.detail}”`, save: `saved “${e.title}”`, read: `read “${e.title}”` })[e.kind];
  const get = (address, params = {}) => api("GET", `admin/${address}?${new URLSearchParams(params)}`);
  const where = () => { const [name, id] = location.hash.slice(1).split("/"); const allowed = owner() ? Object.keys(PARTS) : FOR_HELPERS; return { name: allowed.includes(name) ? name : allowed[0], id }; };

  let toastTimer;
  const toast = (words) => { $("toast").textContent = words; $("toast").classList.add("is-on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("is-on"), 2600); };

  const orderCard = (o) => html`<article class="ac-card ac-order"><header><b>${o.number}</b><time>${time(o.created_at)}</time><span class="ac-stage" data-stage="${o.status}">${STAGES[o.status]}</span></header>
    <ul class="ac-lines">${o.items.map((i) => html`<li><span>${i.qty > 1 ? `${i.qty} × ` : ""}${i.title}<small>${FORMATS[i.format]}</small></span><b>${money(i.price_cents * i.qty)}</b></li>`)}<li><span>Total</span><b>${money(o.total_cents)}</b></li></ul>
    <dl class="ac-facts"><dt>Name</dt><dd>${o.name || "Account deleted"}</dd>${o.email ? html`<dt>Email</dt><dd><a href="mailto:${o.email}">${o.email}</a></dd>` : ""}${o.phone ? html`<dt>Phone</dt><dd>${o.phone}</dd>` : ""}
      ${o.address ? html`<dt>Send to</dt><dd>${[o.address, o.city, o.region, o.postcode, countryName(o.country)].filter(Boolean).join(", ")}</dd>` : html`<dt>Country</dt><dd>${countryName(o.country)}</dd>`}${o.note ? html`<dt>Note</dt><dd>${o.note}</dd>` : ""}</dl>
    <label class="ac-tools">Move to <select data-order="${o.id}" data-was="${o.status}" aria-label="Stage of order ${o.number}">${Object.entries(STAGES).map(([key, name]) => html`<option value="${key}" ${key === o.status ? "selected" : ""}>${name}</option>`)}</select></label></article>`;
  const counted = (rows, name) => {
    const top = Math.max(1, ...rows.map((r) => r.n));
    return rows.length ? html`<ul class="ac-count">${rows.map((r) => html`<li><span>${name(r.name)}</span><b>${r.n}</b><span class="ac-bar"><span style="width:${(r.n / top) * 100}%"></span></span></li>`)}</ul>` : html`<p class="ac-small">Nobody has said yet.</p>`;
  };
  // A search box and list that load more as asked; typing waits a moment before searching
  function finder({ box, address, params, key, draw, empty }) {
    let page = 0, rows = [], turn = 0;
    const run = async (fresh) => {
      const mine = ++turn;
      if (fresh) { page = 0; rows = []; }
      const answer = await get(address, { ...params(), page });
      if (mine !== turn) return;
      rows.push(...answer[key]);
      box.innerHTML = rows.length ? html`${draw(rows)}${answer.more ? html`<p><button type="button" class="ac-btn" data-more>Show more</button></p>` : ""}` : html`<p>${empty}</p>`;
      box.querySelector("[data-more]")?.addEventListener("click", () => { page++; run().catch((e) => toast(e.message)); });
    };
    let wait;
    return (delay = 0) => { clearTimeout(wait); wait = setTimeout(() => run(true).catch((e) => { box.innerHTML = html`<p>${e.message}</p>`; }), delay); };
  }

  const DRAW = {
    async home() {
      const d = await get("overview");
      const top = Math.max(1, ...d.perDay), fresh = d.perDay.reduce((a, b) => a + b, 0);
      main.innerHTML = html`<h1>Overview</h1>
        <dl class="ac-tiles"><div><dt>People</dt><dd>${d.people.total}</dd><small>${d.people.fresh} new in 30 days</small></div>
          <div><dt>Active</dt><dd>${d.people.active}</dd><small>in the last 30 days</small></div>
          <div><dt>New orders</dt><dd>${d.counts.new || 0}</dd><small><a href="#orders">Open orders</a></small></div>
          <div><dt>Paid sales</dt><dd>${money(d.sales.total)}</dd><small>${money(d.sales.month)} in 30 days</small></div>
          <div><dt>Want news</dt><dd>${d.people.news}</dd><small><a href="/api/admin/download?list=news" download>Download list</a></small></div></dl>
        <section><div class="ac-head"><h2>New accounts</h2><span class="ac-small">${fresh} in the last 30 days</span></div>
          <div><div class="ac-days" role="img" aria-label="${fresh} new accounts in the last 30 days, at most ${top} in one day">${d.perDay.map((n, i) => html`<i ${n ? "" : "data-none"} style="height:${(n / top) * 100}%" title="${day(Date.now() - (29 - i) * 864e5)}: ${n}"></i>`)}</div><p class="ac-days-foot"><span>30 days ago</span><span>Today</span></p></div></section>
        <div class="ac-pair"><section class="ac-card"><h3>Countries</h3>${counted(d.places, countryName)}</section><section class="ac-card"><h3>Age groups</h3>${counted(d.ages, ages)}</section></div>
        <section><h2>Latest activity</h2>${d.recent.length ? html`<ul class="ac-feed">${d.recent.map((e) => html`<li><span><button type="button" data-person="${e.user}">${e.name || e.email}</button> ${did(e)}</span><time>${ago(e.created_at)}</time></li>`)}</ul>` : html`<p>Activity shows here once signed-in readers start opening books.</p>`}</section>`;
    },
    async orders() {
      main.innerHTML = html`<div class="ac-head"><h1>Orders</h1>${owner() ? html`<a class="ac-btn" href="/api/admin/download?list=orders" download>Download all</a>` : ""}</div>
        <div class="ac-tools"><input type="search" id="find" placeholder="Order number, name or email" aria-label="Find an order" /><select id="stage" aria-label="Stage"><option value="">All stages</option>${Object.entries(STAGES).map(([k, n]) => html`<option value="${k}">${n}</option>`)}</select></div>
        <section id="list"></section>`;
      const go = finder({ box: $("list"), address: "orders", key: "orders", params: () => ({ q: $("find").value, status: $("stage").value }), draw: (rows) => rows.map(orderCard), empty: "No orders here." });
      $("find").addEventListener("input", () => go(300));
      $("stage").addEventListener("change", () => go());
      go();
    },
    async preorders() {
      const { books } = await get("preorders");
      const people = books.reduce((n, b) => n + b.n, 0);
      main.innerHTML = html`<div class="ac-head"><h1>Preorders</h1>${people ? html`<a class="ac-btn" href="/api/admin/download?list=preorders" download>Download all</a>` : ""}</div>
        ${people ? html`<section class="ac-card"><h3>Most wanted</h3>${counted(books.slice(0, 8).map((b) => ({ name: b.title, n: b.n })), String)}</section>
        <div class="ac-tools"><input type="search" id="find" placeholder="Name or email" aria-label="Find a preorder" /><select id="book" aria-label="Book"><option value="">All books</option>${books.map((b) => html`<option value="${b.id}">${b.title} (${b.n})</option>`)}</select></div>` : ""}
        <section id="list"></section>`;
      const go = finder({ box: $("list"), address: "preorders", key: "preorders", params: () => ({ q: $("find")?.value || "", book: $("book")?.value || "" }), empty: people ? "Nobody matches." : "Nobody has preordered yet. Their details will show here.",
        draw: (rows) => html`<div class="ac-scroll"><table class="is-stack"><thead><tr><th>Person</th><th>Book</th><th>Kind</th><th class="is-num">Copies</th><th>Phone</th><th>Country</th><th>Date</th><th></th></tr></thead><tbody>${rows.map((p) => html`<tr>
          <td>${p.name}<small><a href="mailto:${p.email}">${p.email}</a></small></td><td data-label="Book">${p.title}</td><td data-label="Kind">${FORMATS[p.format]}</td><td data-label="Copies" class="is-num">${p.qty}</td><td data-label="Phone">${p.phone || "Not given"}</td><td data-label="Country">${countryName(p.country)}</td><td data-label="Date">${day(p.created_at)}</td>
          <td><button type="button" data-unwait="${p.id}" aria-label="Remove the preorder of ${p.name}">Remove</button></td></tr>`)}</tbody></table></div>` });
      $("find")?.addEventListener("input", () => go(300));
      $("book")?.addEventListener("change", () => go());
      go();
    },
    async people(id) {
      if (id) return person(id);
      main.innerHTML = html`<div class="ac-head"><h1>People</h1><a class="ac-btn" href="/api/admin/download?list=people" download>Download all</a></div>
        <div class="ac-tools"><input type="search" id="find" placeholder="Name or email" aria-label="Find a person" /></div><section id="list"></section>`;
      const go = finder({ box: $("list"), address: "people", key: "people", params: () => ({ q: $("find").value }), empty: "Nobody matches.",
        draw: (rows) => html`<div class="ac-scroll"><table class="is-stack"><thead><tr><th>Person</th><th>Country</th><th>Age</th><th class="is-num">Orders</th><th>Joined</th><th>Last here</th></tr></thead><tbody>${rows.map((p) => html`<tr>
          <td><button type="button" data-person="${p.id}">${p.name || p.email}</button><small>${p.name ? p.email : ""}${p.blocked ? " Closed" : p.role !== "reader" ? ` ${p.role === "owner" ? "Owner" : "Helper"}` : ""}</small></td>
          <td data-label="Country">${p.country ? countryName(p.country) : "Not said"}</td><td data-label="Age">${p.age ? ages(p.age) : "Not said"}</td><td data-label="Orders" class="is-num">${p.orders}</td><td data-label="Joined">${day(p.created_at)}</td><td data-label="Last here">${day(p.seen_at)}</td></tr>`)}</tbody></table></div>` });
      $("find").addEventListener("input", () => go(300));
      go();
    },
    async books() {
      const { books } = await get("overview");
      const LOOKS = { sold: "Most sold", opened: "Most opened", watched: "Most watched", saved: "Most saved" };
      main.innerHTML = html`<h1>Books</h1><p class="ac-lead">What signed-in readers do with each book. Sold counts paid orders, in every format.</p>
        <div class="ac-tools"><select id="by" aria-label="Order books by">${Object.entries(LOOKS).map(([k, n]) => html`<option value="${k}">${n}</option>`)}</select></div><div class="ac-scroll"><table class="is-stack"><thead><tr><th>Book</th><th class="is-num">Sold</th><th class="is-num">Opened</th><th class="is-num">Video</th><th class="is-num">Saved</th></tr></thead><tbody id="rows"></tbody></table></div>`;
      const fill = () => {
        const by = $("by").value;
        $("rows").innerHTML = html`${[...books].sort((a, b) => b[by] - a[by]).map((b) => html`<tr><td>${b.title}</td><td class="is-num" data-label="Sold">${b.sold}</td><td class="is-num" data-label="Opened">${b.opened}</td><td class="is-num" data-label="Video">${b.watched}</td><td class="is-num" data-label="Saved">${b.saved}</td></tr>`)}`;
      };
      $("by").addEventListener("change", fill);
      fill();
    },
    async team() {
      const d = await get("team");
      main.innerHTML = html`<h1>Team</h1><p class="ac-lead">Helpers can see orders and move unpaid or paid ones along. Only you can mark an order as paid, see people, or change the team.</p>
        <section><ul class="ac-feed ac-card">${d.team.map((p) => html`<li><span><b>${p.name || p.email}</b> ${p.name ? p.email : ""}</span>${p.role === "owner" ? html`<span>Owner</span>` : html`<button type="button" data-remove="${p.email}">Remove</button>`}</li>`)}</ul></section>
        <section><h2>Add a helper</h2><form class="ac-card ac-form" id="add"><label>Their email<input type="email" name="email" required maxlength="200" autocomplete="off" /></label><p class="ac-small">They sign in on the account page with this email.</p><p class="ac-problem" role="alert"></p><button type="submit" class="ac-btn is-main">Add helper</button></form></section>
        <section><h2>What the team changed</h2>${d.log.length ? html`<ul class="ac-feed">${d.log.map((l) => html`<li><span>${l.action}<br /><span class="ac-small">${l.admin}</span></span><time>${ago(l.created_at)}</time></li>`)}</ul>` : html`<p>Nothing yet.</p>`}</section>`;
      onSubmit($("add"), async (f) => { await api("POST", "admin/team", { email: f.get("email"), helper: true }); toast("Helper added"); draw(); });
    },
  };

  async function person(id) {
    const d = await get("person", { id });
    const p = d.person, has = new Set(d.owned.map((o) => o.book_id));
    main.innerHTML = html`<p><a href="#people">All people</a></p><h1>${p.name || p.email}</h1>
      <section class="ac-card"><dl class="ac-facts"><dt>Email</dt><dd><a href="mailto:${p.email}">${p.email}</a></dd><dt>Phone</dt><dd>${p.phone || "Not given"}</dd><dt>Country</dt><dd>${p.country ? countryName(p.country) : "Not given"}</dd><dt>Age group</dt><dd>${p.age ? ages(p.age) : "Not given"}</dd>
        <dt>Wants news</dt><dd>${p.news ? "Yes" : "No"}</dd><dt>Joined</dt><dd>${day(p.created_at)}</dd><dt>Last here</dt><dd>${day(p.seen_at)}</dd></dl></section>
      <section><h2>Ebooks</h2>${d.owned.length ? html`<ul class="ac-feed">${d.owned.map((o) => html`<li><span>${o.title}, ${o.percent}% read</span><button type="button" data-take="${o.book_id}" data-id="${p.id}">Take back</button></li>`)}</ul>` : html`<p>None yet.</p>`}
        <div class="ac-tools"><select id="gift" aria-label="Ebook to give">${BOOKS.filter((b) => !has.has(b.id)).map((b) => html`<option value="${b.id}">${b.title}</option>`)}</select><button type="button" class="ac-btn" data-give data-id="${p.id}">Give this ebook</button></div></section>
      <section><h2>Orders</h2>${d.orders.length ? d.orders.map(orderCard) : html`<p>None yet.</p>`}</section>
      <section><h2>Saved books</h2><p>${d.saved.map((s) => s.title).join(", ") || "None yet."}</p></section>
      <section><h2>Activity</h2>${d.events.length ? html`<ul class="ac-feed">${d.events.map((e) => html`<li><span>${did(e)[0].toUpperCase() + did(e).slice(1)}</span><time>${time(e.created_at)}</time></li>`)}</ul>` : html`<p>${p.track ? "Nothing yet." : "This person has turned activity off."}</p>`}</section>
      ${p.role === "owner" ? "" : html`<section><h2>${p.blocked ? "This account is closed" : "Close this account"}</h2><p class="ac-lead">${p.blocked ? "They cannot sign in." : "They are signed out and cannot sign in again until you open it. Nothing is deleted."}</p><p><button type="button" class="ac-btn ${p.blocked ? "" : "is-bad"}" data-block="${p.blocked ? "unblock" : "block"}" data-id="${p.id}">${p.blocked ? "Open account" : "Close account"}</button></p></section>`}`;
  }

  async function draw(focus) {
    const { name, id } = where();
    $("page").classList.remove("is-alone");
    $("side").hidden = false;
    $("side").innerHTML = html`${Object.entries(PARTS).filter(([key]) => owner() || FOR_HELPERS.includes(key)).map(([key, [icon, label]]) => html`<a href="#${key}" ${key === name ? html`aria-current="page"` : ""}>${ico(icon)}${label}</a>`)}<hr /><a href="/account">${ico("account")}My account</a>`;
    try { await DRAW[name](id); } catch (e) { main.innerHTML = html`<h1>${PARTS[name][1]}</h1><p>${e.message}</p>`; }
    if (focus) { main.focus({ preventScroll: true }); scrollTo(0, 0); }
  }

  async function start() {
    await window.PKOGAccount.ready;
    if (!me.user) {
      main.innerHTML = html`<div class="ac-card ac-box"></div>`;
      await signInForm(main.firstElementChild, "This page is for the PKOG Library team.");
    }
    if (me.user.role === "reader") {
      main.innerHTML = html`<div class="ac-card ac-box"><h2>This page is for the team</h2><p>You are signed in as ${me.user.email}, which is not on the PKOG Library team.</p><a class="ac-btn is-main" href="/account">Go to my account</a><button type="button" class="ac-btn" data-out>Use another email</button></div>`;
      return;
    }
    draw();
  }

  document.addEventListener("change", async (e) => {
    const pick = e.target.closest("[data-order]");
    if (!pick) return;
    const was = pick.dataset.was, to = pick.value;
    const words = to === "cancelled" ? "Cancel this order? Any ebooks from it will close for the reader." : to === "paid" && was === "new" ? "Has the money for this order arrived? Its ebooks will open for the reader." : "";
    if (words && !confirm(words)) { pick.value = was; return; }
    try {
      await api("POST", "admin/order", { id: pick.dataset.order, status: to });
      pick.dataset.was = to;
      const stage = pick.closest("article").querySelector(".ac-stage");
      stage.dataset.stage = to;
      stage.textContent = STAGES[to];
      toast("Order updated");
    } catch (err) { pick.value = was; toast(err.message); }
  });
  document.addEventListener("click", async (e) => {
    const el = e.target.closest("[data-person], [data-give], [data-take], [data-block], [data-remove], [data-unwait], [data-out]");
    if (!el) return;
    const d = el.dataset;
    try {
      if (d.person) { location.hash = `people/${d.person}`; return; }
      if ("out" in d) { await signOut(); location.reload(); return; }
      if (d.remove) { if (!confirm(`Remove ${d.remove} from the team?`)) return; await api("POST", "admin/team", { email: d.remove, helper: false }); }
      else if (d.unwait) { if (!confirm("Remove this preorder? Their details will be deleted.")) return; await api("POST", "admin/preorder", { id: d.unwait }); }
      else if (d.block) { if (d.block === "block" && !confirm("Close this account?")) return; await api("POST", "admin/person", { id: d.id, action: d.block }); }
      else if (d.take) { if (!confirm("Take this ebook back?")) return; await api("POST", "admin/person", { id: d.id, action: "take", book: d.take }); }
      else await api("POST", "admin/person", { id: d.id, action: "give", book: $("gift").value });
      toast("Done");
      draw();
    } catch (err) { toast(err.message); }
  });
  addEventListener("hashchange", () => { if (me.user && me.user.role !== "reader") draw(true); });
  start();
})();
