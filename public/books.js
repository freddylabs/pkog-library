/* All Books: new releases, search, categories, sorting, saved books and the order summary.
   Saved books, reading progress and the order share their storage with Explore and Ebooks. */
(() => {
  const { SHEET, THEMES, CATEGORIES, BOOKS, FORMATS, formatOf, priceOf, linePrice, lineKey, addLine, owns, choice, bookLook, setUpFormats, isPale, stage, PREORDER, titleId } = window.PKOG;
  const account = window.PKOGAccount;
  const $ = (id) => document.getElementById(id);
  const ico = (name) => `<svg class="ico" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
  const cover = (b) => SHEET[`cover_${b.assetKey}`][0];
  const money = (v) => `$${v.toFixed(2)}`;
  const priceWords = (b, format) => (b.price && !PREORDER ? money(priceOf(b.id, format)) : stage(b));
  const theme = (cat) => THEMES[cat.theme];
  const byId = (id) => BOOKS.find((b) => b.id === id);

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; }
  };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const CART = "pkog_library_cart_v1", SAVED = "pkog_ebooks_saved_v1", PROGRESS = "pkog_ebooks_progress_v1";
  const list = (key) => { const v = read(key, []); return Array.isArray(v) ? v : []; };

  let cart, saved, progress;
  const loadMine = () => {
    cart = list(CART).filter((it) => it && byId(it.id)?.price && it.qty > 0);
    saved = list(SAVED).filter(byId);
    progress = read(PROGRESS, {}) || {};
  };
  loadMine();

  const SORTS = ["category", "title-asc", "released"];
  const query = new URLSearchParams(location.search);
  const view = {
    cat: CATEGORIES.findIndex((c) => c.id === query.get("category")),
    sort: SORTS.includes(query.get("sort")) ? query.get("sort") : "category",
    saved: query.has("saved"),
    q: (query.get("q") || "").slice(0, 80),
  };

  $("search").value = view.q; // a search that began on another page

  /* ---------- Menus ---------- */
  $("sideCats").innerHTML = CATEGORIES.map((c, i) =>
    `<button type="button" data-cat="${i}">${ico(`cat-${c.icon}`)}${c.short}<small>${c.books.length}</small></button>`).join("");

  /* ---------- New releases ---------- */
  const reel = $("reel");
  // One book from each category in turn, so neighbouring cards differ in colour
  const turn = (b) => BOOKS.filter((x) => x.catIdx === b.catIdx).indexOf(b);
  reel.innerHTML = [...BOOKS].sort((a, b) => turn(a) - turn(b)).map((b) => {
    return `<button type="button" class="bk-card${isPale(b.tone) ? " is-pale" : ""}" data-book="${b.id}" style="--card:${b.tone}"><span class="book-flat"><img src="${cover(b)}" alt="" width="1280" height="1792" decoding="async" /></span>
      <span class="bk-copy"><b>${b.title}</b><small>${b.romaji}</small><em>${b.synopsis}</em><i>Read more</i></span></button>`;
  }).join("");
  const syncReel = () => {
    const room = reel.scrollWidth - reel.clientWidth;
    $("relPrev").disabled = reel.scrollLeft < 4;
    $("relNext").disabled = reel.scrollLeft > room - 4;
    // Which books are in full view, and how far along the row we are
    const box = reel.getBoundingClientRect();
    const seen = [...reel.children].flatMap((card, i) => {
      const r = card.getBoundingClientRect();
      return r.left > box.left - 8 && r.right < box.right + 8 ? [i + 1] : [];
    });
    if (seen.length) $("relCount").textContent = `${seen.length > 1 ? `${seen[0]}–${seen.at(-1)}` : seen[0]} of ${BOOKS.length}`;
    const part = reel.clientWidth / reel.scrollWidth;
    $("relBar").style.width = `${part * 100}%`;
    $("relBar").style.left = `${(room > 0 ? reel.scrollLeft / room : 0) * (1 - part) * 100}%`;
    if (reel.scrollLeft > 30) $("relNext").classList.remove("is-calling");
  };
  // Each press moves on by as many books as are in full view
  const slide = (dir) => {
    const step = reel.children[1].offsetLeft - reel.children[0].offsetLeft;
    reel.scrollBy({ left: dir * step * Math.max(1, Math.floor((reel.clientWidth + 8) / step)), behavior: "smooth" });
  };
  $("relTotal").textContent = BOOKS.length;
  $("relNext").classList.add("is-calling"); // a few gentle pulses, until the row is moved
  reel.addEventListener("scroll", syncReel, { passive: true });
  new ResizeObserver(syncReel).observe(reel);
  $("relPrev").addEventListener("click", () => slide(-1));
  $("relNext").addEventListener("click", () => slide(1));

  /* ---------- Lists ---------- */
  const heart = (id) => {
    const on = saved.includes(id);
    return `<button type="button" class="bk-heart" data-save="${id}" aria-pressed="${on}" aria-label="Save ${byId(id).title}">${ico("saved")}${on ? "Saved" : "Save for later"}</button>`;
  };
  const wait = (id, title) => (PREORDER ? `<button type="button" class="bk-pre" data-pre="${id}" aria-label="Preorder ${title}">Preorder</button>` : "");
  const released = (b) => String(b.released || b.year || "");
  const order = (items, titleOf, dateOf) => {
    if (view.sort === "title-asc") return [...items].sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
    if (view.sort === "released") return [...items].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
    return items;
  };

  function render() {
    const q = view.q.trim().toLowerCase();
    const fits = (title, i) => (view.cat < 0 || view.cat === i) &&
      (!q || title.toLowerCase().includes(q) || CATEGORIES[i].name.toLowerCase().includes(q));
    const now = order(BOOKS.filter((b) => fits(b.title, b.catIdx) && (!view.saved || saved.includes(b.id)))
      .sort((a, b) => a.catIdx - b.catIdx), (b) => b.title, released);
    const soon = view.saved ? [] : order(CATEGORIES.flatMap((c, i) =>
      c.books.filter((b) => !b.assetKey && fits(b.title, i)).map((b) => ({ title: b.title, sub: b.sub, cat: c }))), (b) => b.title, () => "");
    const plain = view.cat < 0 && !q && !view.saved;

    $("releases").hidden = !plain;
    const head = $("gridHead");
    head.innerHTML = q ? "<span>Search</span> <b>Results</b>" : view.saved ? "<span>Saved</span> <b>Books</b>"
      : view.cat >= 0 ? `<b>${CATEGORIES[view.cat].name}</b>` : `<span>${PREORDER ? "Preorder" : "Available"}</span> <b>Now</b>`;

    $("grid").innerHTML = now.map((b) => `<article class="bk-item"><button type="button" data-book="${b.id}">
      <span class="book-flat"><img src="${cover(b)}" alt="" width="1280" height="1792" loading="lazy" decoding="async" /></span>
      <span class="bk-label"><b>${b.title}</b><small>${b.romaji}</small>${PREORDER ? "" : `<strong>${priceWords(b)}</strong>`}</span></button>${wait(b.id, b.title)}${heart(b.id)}</article>`).join("");
    const none = $("none");
    none.hidden = now.length > 0;
    none.textContent = view.saved && !q ? "Press “Save for later” under any book to keep it here."
      : soon.length ? "These titles are on their way." : "No books match. Try a shorter word.";

    // Grouped under each category, or one straight list when sorted another way
    const titles = (items) => `<ul>${items.map((s) => `<li>${PREORDER ? `<button type="button" data-pre="${titleId(s.title)}" aria-label="Preorder ${s.title}">${s.title}</button>` : s.title}${s.sub ? `<small>${s.sub}</small>` : ""}</li>`).join("")}</ul>`;
    $("soon").hidden = !soon.length;
    $("soonCount").textContent = `${soon.length} ${soon.length === 1 ? "title" : "titles"} being prepared`;
    $("soonGrid").innerHTML = view.sort !== "category" || view.cat >= 0 ? titles(soon)
      : CATEGORIES.map((c) => [c, soon.filter((s) => s.cat === c)]).filter(([, items]) => items.length)
        .map(([c, items]) => `<section><h3>${ico(`cat-${c.icon}`)}${c.name}</h3>${titles(items)}</section>`).join("");

    $("sort").value = view.sort;
    document.querySelectorAll("[data-cat]").forEach((el) => el.setAttribute("aria-current", String(Number(el.dataset.cat) === view.cat)));
    document.querySelectorAll("[data-view]").forEach((el) => {
      el.setAttribute("aria-current", String(view.cat < 0 && (el.dataset.view === "saved") === view.saved));
    });
    if (plain) syncReel();
  }

  function renderMine() {
    const count = cart.reduce((n, it) => n + it.qty, 0);
    $("orderCount").textContent = `(${count})`;
    $("orderCount").hidden = !count;
    $("savedCount").textContent = saved.length || "";
    const row = (b, note) => `<button type="button" class="bk-row" data-book="${b.id}"><img src="${cover(b)}" alt="" width="42" height="59" loading="lazy" /><span><b>${b.title}</b>${note}</span></button>`;
    const panels = [];
    // The same list serves the side panel and the order window
    const order = count
      ? cart.map((it) => {
          const b = byId(it.id), key = lineKey(it), name = `${b.title}, ${FORMATS[formatOf(it)]}`;
          return `<div class="bk-line"><img src="${cover(b)}" alt="" width="48" height="67" loading="lazy" /><div><b>${b.title}</b><small>${FORMATS[formatOf(it)]}, ${money(linePrice(it))}</small>
            <div class="bk-qty">${formatOf(it) === "ebook" ? "" : `<button type="button" data-less="${key}" aria-label="One fewer of ${name}">−</button><span>${it.qty}</span><button type="button" data-more="${key}" aria-label="One more of ${name}">+</button>`}<button type="button" class="bk-drop" data-drop="${key}" aria-label="Remove ${name}">Remove</button></div></div></div>`;
        }).join("") +
        `<div class="bk-total"><span>Subtotal</span><span>${money(cart.reduce((s, it) => s + linePrice(it) * it.qty, 0))}</span></div><a class="btn fill" href="/explore?order=1">${ico("order")}Review and place order</a>`
      : "<p>Nothing in it yet. Open any book and press “Add to order”.</p>";
    $("orderList").innerHTML = order;
    if (!PREORDER) panels.push(`<section class="bk-panel bk-panel-order"><h2>${ico("order")}Your order</h2>${order}</section>`);
    const reading = Object.keys(progress).filter((id) => byId(id) && owns(id) && progress[id] > 0 && progress[id] < 100).slice(0, 3);
    if (reading.length) panels.push(`<section class="bk-panel"><h2>${ico("cat-word")}Carry on reading</h2>${reading.map((id) =>
      `<a class="bk-row" href="/ebooks?read=${id}"><img src="${cover(byId(id))}" alt="" width="42" height="59" loading="lazy" /><span><b>${byId(id).title}</b><small>${Number(progress[id])}% read</small></span></a>`).join("")}</section>`);
    if (saved.length) panels.push(`<section class="bk-panel"><h2>${ico("saved")}Saved for later</h2>${saved.slice(0, 4).map((id) => row(byId(id), PREORDER ? "" : `<small>${priceWords(byId(id))}</small>`)).join("")}</section>`);
    $("extra").innerHTML = panels.join("");
  }

  /* ---------- Moving around ---------- */
  const setMenu = (open) => {
    const side = $("side");
    if (side.classList.contains("is-open") === open) return;
    side.classList.toggle("is-open", open);
    $("scrim").classList.toggle("is-open", open);
    document.documentElement.classList.toggle("has-menu", open);
    for (const id of ["tabMenu", "sideOpen"]) $(id).setAttribute("aria-expanded", String(open));
    (open ? $("sideClose") : $("sideOpen")).focus({ preventScroll: true });
  };
  function go(changes) {
    Object.assign(view, changes);
    const next = new URLSearchParams();
    if (view.cat >= 0) next.set("category", CATEGORIES[view.cat].id);
    if (view.saved) next.set("saved", "1");
    if (view.sort !== "category") next.set("sort", view.sort);
    history.replaceState(history.state, "", `/books${String(next) && `?${next}`}`);
    render();
  }
  function choose(changes) {
    $("search").value = "";
    go({ q: "", ...changes });
    setMenu(false);
    scrollTo({ top: 0 });
  }

  /* ---------- One book ---------- */
  const dialog = $("book");
  let open = null;
  const syncSave = () => {
    const on = saved.includes(open.id);
    $("bkSave").innerHTML = `${ico("saved")}${on ? "Saved" : "Save for later"}`;
    $("bkSave").setAttribute("aria-pressed", String(on));
  };
  const syncPrice = () => { if (open) $("bkPrice").textContent = priceWords(open, choice.format); };
  setUpFormats(syncPrice);
  function show(id) {
    open = byId(id);
    $("bkStand").innerHTML = bookLook(open);
    $("bkTitle").textContent = open.title;
    $("bkBy").textContent = `${open.romaji}, ${open.year}`;
    $("bkText").textContent = open.synopsis;
    syncPrice();
    $("bkAdd").hidden = PREORDER || !open.price;
    $("bkFormats").hidden = !PREORDER && !open.price;
    $("bkPre").hidden = !PREORDER;
    $("bkPrice").hidden = PREORDER;
    $("bkMore").href = `/explore?book=${open.assetKey}&watch`; // its video, with the full description
    $("bkMore").setAttribute("aria-label", `View more about ${open.title}`);
    syncSave();
    dialog.showModal();
    account.track("open", id);
  }
  let toastTimer;
  const toast = (words) => {
    $("toast").textContent = words;
    $("toast").classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("is-on"), 2200);
  };
  const toggleSave = (id) => {
    saved = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    write(SAVED, saved);
    account.save(id, saved.includes(id));
    renderMine();
    render();
  };

  const setQty = (line, change) => {
    const it = cart.find((x) => lineKey(x) === line);
    if (!it) return;
    it.qty = change ? it.qty + change : 0;
    cart = cart.filter((x) => x.qty > 0);
    write(CART, cart);
    // Redrawing the list replaces the pressed button, so put the keyboard back where it was
    const key = document.activeElement?.closest("[data-less], [data-more]")?.dataset;
    const box = $("orderBox").open ? $("orderList") : $("extra");
    renderMine();
    if (key) box.querySelector(key.more ? `[data-more="${key.more}"]` : `[data-less="${key.less}"]`)?.focus({ preventScroll: true });
  };
  const titled = new Map(CATEGORIES.flatMap((c) => c.books.filter((b) => !b.assetKey).map((b) => [titleId(b.title), b.title])));
  document.addEventListener("click", (e) => {
    const pre = e.target.closest("[data-pre]")?.dataset.pre;
    if (pre) return account.preorder({ id: pre, title: byId(pre)?.title || titled.get(pre) });
    const step = e.target.closest("[data-less], [data-more], [data-drop]")?.dataset;
    if (step) return setQty(step.less || step.more || step.drop, step.less ? -1 : step.more ? 1 : 0);
    const el = e.target.closest("[data-book], [data-save], [data-cat], [data-view]");
    if (!el) return;
    const d = el.dataset;
    if (d.book) show(d.book);
    else if (d.save) toggleSave(d.save);
    else if (d.cat) choose({ cat: Number(d.cat), saved: false });
    else choose({ cat: -1, saved: d.view === "saved" });
  });
  $("bkAdd").addEventListener("click", () => {
    addLine(cart, open.id, choice.format);
    write(CART, cart);
    renderMine();
    dialog.close();
    toast(`Added “${open.title}” in ${choice.format} to your order`);
  });
  $("bkPre").addEventListener("click", () => { dialog.close(); account.preorder(open, choice.format); });
  if (PREORDER) $("soonHint").hidden = false;
  $("bkSave").addEventListener("click", () => { toggleSave(open.id); syncSave(); });
  $("bkClose").addEventListener("click", () => dialog.close());
  $("orderOpen").addEventListener("click", () => $("orderBox").showModal());
  $("orderClose").addEventListener("click", () => $("orderBox").close());
  for (const box of [dialog, $("orderBox")]) box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  $("sort").addEventListener("change", (e) => go({ sort: e.target.value }));
  $("search").addEventListener("input", (e) => { go({ q: e.target.value, cat: -1, saved: false }); account.searched(e.target.value); });
  $("tabMenu").addEventListener("click", () => setMenu(!$("side").classList.contains("is-open")));
  $("sideOpen").addEventListener("click", () => setMenu(true));
  for (const id of ["scrim", "sideClose"]) $(id).addEventListener("click", () => setMenu(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  // Coming back from Explore or Ebooks, or changing the order in another tab
  const refresh = () => { loadMine(); renderMine(); render(); };
  addEventListener("pageshow", (e) => { if (e.persisted) refresh(); });
  addEventListener("storage", refresh);
  document.addEventListener("pkog:account", refresh); // signed in or out, or saved books arrived

  render();
  renderMine();
})();
