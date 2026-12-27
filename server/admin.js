// The admin side. Helpers handle orders only; everything else is for the owner.
import { DAY, body, email, json, refuse, text } from "./core.js";
import { STATUSES, bookOf, itemsFor } from "./reader.js";
import BOOKS from "./books.json";

const all = async (statement) => (await statement.all()).results;
const log = (db, admin, action) => db.prepare("INSERT INTO admin_log (admin, action, created_at) VALUES (?, ?, ?)").bind(admin.email, action, Date.now());
const pageOf = (url) => Math.min(1000, Math.max(0, Number.parseInt(url.searchParams.get("page"), 10) || 0));
const find = (url) => (url.searchParams.get("q") || "").trim().slice(0, 80).toLowerCase();
const has = (columns, n) => `(${columns.map((c) => `instr(lower(${c}), ?${n}) > 0`).join(" OR ")} OR ?${n} = '')`;
const SOLD = "status IN ('paid', 'packed', 'sent', 'done')";

export async function overview({ db, user }) {
  const now = Date.now(), month = now - 30 * DAY;
  const counts = Object.fromEntries((await all(db.prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status"))).map((r) => [r.status, r.n]));
  if (user.role !== "owner") return json({ role: user.role, counts });
  const [people, sales, days, ages, places, books, recent] = await db.batch([
    db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(created_at > ?1), 0) AS fresh, COALESCE(SUM(seen_at > ?1), 0) AS active, COALESCE(SUM(news), 0) AS news FROM users").bind(month),
    db.prepare(`SELECT COALESCE(SUM(total_cents), 0) AS total, COALESCE(SUM(CASE WHEN created_at > ? THEN total_cents END), 0) AS month FROM orders WHERE ${SOLD}`).bind(month),
    db.prepare("SELECT CAST((?1 - created_at) / 86400000 AS INTEGER) AS ago, COUNT(*) AS n FROM users WHERE created_at > ?2 GROUP BY ago").bind(now, month),
    db.prepare("SELECT age_group AS name, COUNT(*) AS n FROM users WHERE age_group != '' GROUP BY age_group ORDER BY age_group"),
    db.prepare("SELECT country AS name, COUNT(*) AS n FROM users WHERE country != '' GROUP BY country ORDER BY n DESC LIMIT 8"),
    db.prepare(`SELECT id, SUM(opened) AS opened, SUM(watched) AS watched, SUM(saved) AS saved, SUM(sold) AS sold FROM (
      SELECT book_id AS id, SUM(kind = 'open') AS opened, SUM(kind = 'video') AS watched, 0 AS saved, 0 AS sold FROM events WHERE book_id IS NOT NULL GROUP BY book_id
      UNION ALL SELECT book_id, 0, 0, COUNT(*), 0 FROM saved GROUP BY book_id
      UNION ALL SELECT book_id, 0, 0, 0, SUM(qty) FROM order_items JOIN orders ON orders.id = order_id WHERE ${SOLD} GROUP BY book_id) GROUP BY id`),
    db.prepare("SELECT e.kind, e.book_id, e.detail, e.created_at, u.name, u.email, u.id AS user FROM events e JOIN users u ON u.id = e.user_id ORDER BY e.id DESC LIMIT 25"),
  ]);
  const perDay = Array.from({ length: 30 }, (_, i) => days.results.find((d) => d.ago === 29 - i)?.n || 0);
  const stats = BOOKS.map((b) => ({ id: b.id, title: b.title, cover: b.cover, opened: 0, watched: 0, saved: 0, sold: 0, ...books.results.find((r) => r.id === b.id) }));
  return json({ role: user.role, counts, people: people.results[0], sales: sales.results[0], perDay, ages: ages.results, places: places.results, books: stats, recent: recent.results.map(named) });
}
const named = (e) => ({ ...e, title: bookOf(e.book_id)?.title || "" });

export async function orders({ db, url }) {
  const status = url.searchParams.get("status") || "";
  const q = find(url);
  const rows = await all(db.prepare(`SELECT * FROM orders WHERE (?1 = '' OR status = ?1) AND ${has(["number", "name", "email"], 2)} ORDER BY created_at DESC LIMIT 31 OFFSET ?3`)
    .bind(STATUSES.includes(status) ? status : "", q, pageOf(url) * 30));
  return json({ orders: (await itemsFor(db, rows.slice(0, 30))).map(({ user_id, ...o }) => o), more: rows.length > 30 });
}

export async function setOrder({ db, user, request }) {
  const d = await body(request);
  if (!STATUSES.includes(d.status)) refuse(400, "That is not an order stage.");
  const order = await db.prepare("SELECT id, number, user_id, status FROM orders WHERE id = ?").bind(text(d.id, 40, "the order", true)).first();
  if (!order) refuse(404, "That order was not found.");
  if (order.status === d.status) return json({ ok: true });
  // Only the owner says that money has come in, because it opens ebooks for reading
  const paid = (s) => ["paid", "packed", "sent", "done"].includes(s);
  if (user.role !== "owner" && paid(order.status) !== paid(d.status)) refuse(403, "Only the owner can mark an order as paid, or cancel a paid one.");
  const now = Date.now();
  const steps = [db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").bind(d.status, now, order.id), log(db, user, `Order ${order.number}: ${order.status} to ${d.status}`)];
  if (paid(d.status) && !paid(order.status) && order.user_id) {
    steps.push(db.prepare("INSERT INTO owned (user_id, book_id, order_id, created_at) SELECT ?1, book_id, ?2, ?3 FROM order_items WHERE order_id = ?2 AND format = 'ebook' ON CONFLICT DO NOTHING").bind(order.user_id, order.id, now));
  } else if (!paid(d.status) && paid(order.status)) {
    steps.push(db.prepare("DELETE FROM owned WHERE order_id = ?").bind(order.id));
  }
  await db.batch(steps);
  return json({ ok: true });
}

export async function preorders({ db, url }) {
  const book = (url.searchParams.get("book") || "").slice(0, 120);
  const [books, rows] = await db.batch([
    db.prepare("SELECT book_id AS id, title, COUNT(*) AS n, SUM(qty) AS copies FROM preorders GROUP BY book_id ORDER BY n DESC, title"),
    db.prepare(`SELECT id, title, email, name, phone, country, format, qty, created_at FROM preorders WHERE (?1 = '' OR book_id = ?1) AND ${has(["name", "email"], 2)} ORDER BY created_at DESC LIMIT 41 OFFSET ?3`)
      .bind(book, find(url), pageOf(url) * 40),
  ]);
  return json({ books: books.results, preorders: rows.results.slice(0, 40), more: rows.results.length > 40 });
}

export async function dropPreorder({ db, user, request }) {
  const d = await body(request);
  const row = await db.prepare("DELETE FROM preorders WHERE id = ? RETURNING title, email").bind(text(d.id, 40, "the preorder", true)).first();
  if (!row) refuse(404, "That preorder was not found.");
  await log(db, user, `Removed the preorder of “${row.title}”: ${row.email}`).run();
  return json({ ok: true });
}

export async function people({ db, url }) {
  const rows = await all(db.prepare(`SELECT id, email, name, country, age_group AS age, news, role, blocked, created_at, seen_at,
      (SELECT COUNT(*) FROM orders WHERE user_id = users.id AND status != 'cancelled') AS orders
    FROM users WHERE ${has(["name", "email"], 1)} ORDER BY created_at DESC LIMIT 41 OFFSET ?2`).bind(find(url), pageOf(url) * 40));
  return json({ people: rows.slice(0, 40), more: rows.length > 40 });
}

export async function person({ db, url }) {
  const u = await db.prepare("SELECT id, email, name, phone, country, age_group AS age, news, track, role, blocked, created_at, seen_at FROM users WHERE id = ?").bind(url.searchParams.get("id") || "").first();
  if (!u) refuse(404, "That person was not found.");
  const [rows, saved, owned, events] = await db.batch([
    db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30").bind(u.id),
    db.prepare("SELECT book_id FROM saved WHERE user_id = ? ORDER BY created_at DESC").bind(u.id),
    db.prepare("SELECT o.book_id, COALESCE(p.percent, 0) AS percent FROM owned o LEFT JOIN progress p ON p.user_id = o.user_id AND p.book_id = o.book_id WHERE o.user_id = ?").bind(u.id),
    db.prepare("SELECT kind, book_id, detail, created_at FROM events WHERE user_id = ? ORDER BY id DESC LIMIT 60").bind(u.id),
  ]);
  return json({ person: u, orders: (await itemsFor(db, rows.results)).map(({ user_id, ...o }) => o), saved: saved.results.map(named), owned: owned.results.map(named), events: events.results.map(named) });
}

export async function setPerson({ db, user, request }) {
  const d = await body(request);
  const target = await db.prepare("SELECT id, email, role, blocked FROM users WHERE id = ?").bind(text(d.id, 40, "the person", true)).first();
  if (!target) refuse(404, "That person was not found.");
  if (d.action === "block" || d.action === "unblock") {
    if (target.role === "owner") refuse(400, "The owner's account cannot be closed.");
    const on = d.action === "block";
    await db.batch([
      db.prepare("UPDATE users SET blocked = ?, role = 'reader' WHERE id = ?").bind(on ? 1 : 0, target.id),
      db.prepare("DELETE FROM sessions WHERE user_id = ? AND ?").bind(target.id, on ? 1 : 0),
      log(db, user, `${on ? "Closed" : "Opened"} the account of ${target.email}`),
    ]);
  } else if (d.action === "give" || d.action === "take") {
    const b = bookOf(d.book) || refuse(400, "That book was not found.");
    await db.batch([
      d.action === "give" ? db.prepare("INSERT INTO owned (user_id, book_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(target.id, b.id, Date.now())
        : db.prepare("DELETE FROM owned WHERE user_id = ? AND book_id = ?").bind(target.id, b.id),
      log(db, user, `${d.action === "give" ? "Gave" : "Took back"} the ebook “${b.title}”: ${target.email}`),
    ]);
  } else refuse(400, "That could not be done.");
  return json({ ok: true });
}

export async function team({ db }) {
  return json({
    team: await all(db.prepare("SELECT id, email, name, role, seen_at FROM users WHERE role != 'reader' ORDER BY role DESC, email")),
    log: await all(db.prepare("SELECT admin, action, created_at FROM admin_log ORDER BY id DESC LIMIT 60")),
  });
}

export async function setTeam({ db, user, request }) {
  const d = await body(request);
  const address = email(d.email);
  const add = d.helper === true;
  if (add) await db.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING").bind(crypto.randomUUID(), address, Date.now()).run();
  const done = await db.prepare("UPDATE users SET role = ? WHERE email = ? AND role != 'owner' AND blocked = 0 RETURNING id").bind(add ? "helper" : "reader", address).first();
  if (!done) refuse(400, "That person cannot be changed here.");
  await log(db, user, `${add ? "Added" : "Removed"} helper ${address}`).run();
  return json({ ok: true });
}

// Lists to open in Excel or Google Sheets. A leading = + - or @ would be run as a formula, so it is made plain.
const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : "");
export async function download({ db, user, url }) {
  const what = url.searchParams.get("list");
  let head, rows;
  if (what === "news") {
    head = ["Email", "Name", "Country"];
    rows = (await all(db.prepare("SELECT email, name, country FROM users WHERE news = 1 AND blocked = 0 ORDER BY email"))).map((r) => [r.email, r.name, r.country]);
  } else if (what === "people") {
    head = ["Email", "Name", "Phone", "Country", "Age group", "News", "Joined", "Last seen"];
    rows = (await all(db.prepare("SELECT * FROM users ORDER BY created_at"))).map((r) => [r.email, r.name, r.phone, r.country, r.age_group, r.news ? "Yes" : "No", day(r.created_at), day(r.seen_at)]);
  } else if (what === "orders") {
    head = ["Number", "Date", "Stage", "Book", "Format", "Copies", "Price each", "Name", "Email", "Phone", "Address", "Town", "Region", "Postcode", "Country", "Note"];
    rows = (await all(db.prepare("SELECT o.*, i.title, i.format, i.qty, i.price_cents FROM orders o JOIN order_items i ON i.order_id = o.id ORDER BY o.created_at")))
      .map((r) => [r.number, day(r.created_at), r.status, r.title, r.format, r.qty, (r.price_cents / 100).toFixed(2), r.name, r.email, r.phone, r.address, r.city, r.region, r.postcode, r.country, r.note]);
  } else if (what === "preorders") {
    head = ["Book", "Name", "Email", "Phone", "Country", "Format", "Copies", "Date"];
    rows = (await all(db.prepare("SELECT * FROM preorders ORDER BY title, created_at"))).map((r) => [r.title, r.name, r.email, r.phone, r.country, r.format, r.qty, day(r.created_at)]);
  } else refuse(404, "That list was not found.");
  await log(db, user, `Downloaded the ${what} list`).run();
  return new Response("\ufeff" + [head, ...rows].map((r) => r.map(cell).join()).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": `attachment; filename="pkog-library-${what}.csv"` } });
}
