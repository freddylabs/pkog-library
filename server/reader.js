// What a signed-in reader can do: their details, saved books, progress, activity and orders.
import { AGES, DAY, HOUR, body, cookie, COOKIE, country, email, json, limit, mail, readCookie, refuse, secret, sha, text } from "./core.js";
import BOOKS from "./books.json";
import SOON from "./soon.json";

export const bookOf = (id) => BOOKS.find((b) => b.id === id);
const known = (id) => bookOf(id) || refuse(400, "That book was not found.");
export const STATUSES = ["new", "paid", "packed", "sent", "done", "cancelled"];
const all = async (statement) => (await statement.all()).results;

const profile = (u) => ({ email: u.email, name: u.name, phone: u.phone, country: u.country, age: u.age_group, news: !!u.news, track: !!u.track, role: u.role, since: u.created_at });

export async function me({ db, user }) {
  if (!user) return json({ user: null });
  const [saved, owned, progress, reads] = await db.batch([
    db.prepare("SELECT book_id FROM saved WHERE user_id = ? ORDER BY created_at").bind(user.id),
    db.prepare("SELECT book_id FROM owned WHERE user_id = ? ORDER BY created_at").bind(user.id),
    db.prepare("SELECT book_id, percent FROM progress WHERE user_id = ? ORDER BY updated_at DESC").bind(user.id), // the latest book first
    db.prepare("SELECT created_at FROM events WHERE user_id = ? AND kind = 'read' AND created_at > ? ORDER BY id DESC LIMIT 200").bind(user.id, Date.now() - 8 * DAY),
  ]);
  return json({
    user: profile(user), saved: saved.results.map((r) => r.book_id), owned: owned.results.map((r) => r.book_id),
    progress: Object.fromEntries(progress.results.map((r) => [r.book_id, r.percent])),
    readAt: reads.results.map((r) => r.created_at),
  });
}

export async function saveProfile({ db, user, request }) {
  const d = await body(request);
  const age = d.age ? (AGES.includes(d.age) ? d.age : refuse(400, "Please choose an age group.")) : "";
  await db.prepare("UPDATE users SET name = ?, phone = ?, country = ?, age_group = ?, news = ?, track = ? WHERE id = ?")
    .bind(text(d.name, 80, "your name", true), text(d.phone, 30, "your phone number"), country(d.country), age, d.news === true ? 1 : 0, d.track === true ? 1 : 0, user.id).run();
  if (d.track !== true) await db.prepare("DELETE FROM events WHERE user_id = ?").bind(user.id).run();
  return json({ ok: true });
}

export async function setSaved({ db, user, request }) {
  const d = await body(request);
  // A list comes once, just after signing in, to bring along what was saved before
  const ids = [...new Set(Array.isArray(d.ids) ? d.ids.slice(0, 200) : [d.id])].filter(bookOf);
  if (!ids.length) return json({ ok: true });
  await db.batch(ids.map((id) => d.on === false
    ? db.prepare("DELETE FROM saved WHERE user_id = ? AND book_id = ?").bind(user.id, id)
    : db.prepare("INSERT INTO saved (user_id, book_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(user.id, id, Date.now())));
  return json({ ok: true });
}

export async function setProgress({ db, user, request }) {
  const d = await body(request);
  known(d.id);
  const percent = Number.isInteger(d.percent) && d.percent >= 0 && d.percent <= 100 ? d.percent : refuse(400, "That could not be saved.");
  const has = await db.prepare("SELECT 1 AS yes FROM owned WHERE user_id = ? AND book_id = ?").bind(user.id, d.id).first();
  if (!has) refuse(403, "This book opens once you have bought it.");
  await db.prepare("INSERT INTO progress (user_id, book_id, percent, updated_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(user_id, book_id) DO UPDATE SET percent = ?3, updated_at = ?4").bind(user.id, d.id, percent, Date.now()).run();
  return json({ ok: true });
}

const KINDS = ["open", "video", "search", "save", "read"];
export async function addEvents({ db, user, request }) {
  const d = await body(request);
  if (!user.track || !Array.isArray(d.events)) return json({ ok: true });
  await limit(db, `events:${user.id}`, 200, HOUR);
  const now = Date.now();
  const rows = d.events.slice(0, 20).filter((e) => e && KINDS.includes(e.kind) && (e.kind === "search" ? typeof e.detail === "string" && e.detail.trim() : bookOf(e.id)));
  if (rows.length) {
    await db.batch([
      ...rows.map((e) => db.prepare("INSERT INTO events (user_id, kind, book_id, detail, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(user.id, e.kind, e.kind === "search" ? null : e.id, e.kind === "search" ? text(e.detail.slice(0, 80), 80, "the search") : "", now)),
      db.prepare("DELETE FROM events WHERE created_at < ?").bind(now - 365 * DAY), // activity is kept for a year
    ]);
  }
  return json({ ok: true });
}

export const itemsFor = async (db, orders) => {
  if (!orders.length) return [];
  const items = [];
  for (let i = 0; i < orders.length; i += 90) { // the database takes at most 100 values at a time
    const part = orders.slice(i, i + 90);
    items.push(...await all(db.prepare(`SELECT * FROM order_items WHERE order_id IN (${part.map(() => "?").join()})`).bind(...part.map((o) => o.id))));
  }
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id).map(({ order_id, ...i }) => i) }));
};

export async function myOrders({ db, user }) {
  const orders = await all(db.prepare("SELECT id, number, status, total_cents, created_at, name, phone, address, city, region, postcode, country FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").bind(user.id));
  return json({ orders: (await itemsFor(db, orders)).map(({ id, ...o }) => o) });
}

export async function placeOrder({ db, env, user, request, later }) {
  const d = await body(request);
  if (!Array.isArray(d.items) || !d.items.length || d.items.length > 60) refuse(400, "Your order is empty.");
  // Titles and prices always come from our own list, never from the page
  const lines = new Map();
  for (const it of d.items) {
    const b = known(it?.id);
    const cents = Object.hasOwn(b.prices, it.format) ? b.prices[it.format] : null;
    if (!cents) refuse(400, `“${b.title}” cannot be ordered yet.`);
    const ebook = it.format === "ebook";
    const qty = ebook ? 1 : it.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) refuse(400, "Please check how many copies you want.");
    const key = `${b.id}:${it.format}`;
    if (lines.has(key)) refuse(400, "Please check your order: one book is listed twice.");
    lines.set(key, { id: b.id, title: b.title, format: it.format, qty, cents });
  }
  const list = [...lines.values()];
  const ebooks = list.filter((l) => l.format === "ebook").map((l) => l.id);
  if (ebooks.length) {
    const has = await db.prepare(`SELECT book_id FROM owned WHERE user_id = ? AND book_id IN (${ebooks.map(() => "?").join()})`).bind(user.id, ...ebooks).first();
    if (has) refuse(400, `You already own the ebook “${bookOf(has.book_id).title}”. Please take it out of your order.`);
  }
  const printed = list.some((l) => l.format !== "ebook");
  const to = {
    name: text(d.name, 80, "your name", true), phone: text(d.phone, 30, "your phone number", printed),
    address: text(d.address, 200, "your address", printed), city: text(d.city, 80, "your town or city", printed),
    region: text(d.region, 80, "your state or region"), postcode: text(d.postcode, 20, "your postcode"),
    country: country(d.country, true), note: text(d.note, 500, "your note"),
  };
  await limit(db, `order:${user.id}`, 10, HOUR);
  const id = crypto.randomUUID(), now = Date.now();
  const number = `PK-${secret(4).toUpperCase()}`;
  const total = list.reduce((sum, l) => sum + l.cents * l.qty, 0);
  await db.batch([
    db.prepare("INSERT INTO orders (id, number, user_id, status, total_cents, email, name, phone, address, city, region, postcode, country, note, created_at, updated_at) VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, number, user.id, total, user.email, to.name, to.phone, to.address, to.city, to.region, to.postcode, to.country, to.note, now, now),
    ...list.map((l) => db.prepare("INSERT INTO order_items (order_id, book_id, title, format, qty, price_cents) VALUES (?, ?, ?, ?, ?, ?)").bind(id, l.id, l.title, l.format, l.qty, l.cents)),
    // Fill in the gaps of the profile, without changing what the reader already told us
    db.prepare("UPDATE users SET name = CASE WHEN name = '' THEN ?1 ELSE name END, phone = CASE WHEN phone = '' THEN ?2 ELSE phone END, country = CASE WHEN country = '' THEN ?3 ELSE country END WHERE id = ?4").bind(to.name, to.phone, to.country, user.id),
  ]);
  const summary = list.map((l) => `${l.qty} x ${l.title} (${l.format}), $${(l.cents * l.qty / 100).toFixed(2)}`).join("\n") + `\n\nTotal: $${(total / 100).toFixed(2)}`;
  later(mail(env, user.email, `We have your order ${number}`, `Thank you, ${to.name}. We have your order ${number}.\n\n${summary}\n\nNothing has been charged yet. We will write to you about payment${printed ? " and delivery" : ""}. You can follow the order in your PKOG Library account.`));
  if (env.OWNER_EMAIL) later(mail(env, env.OWNER_EMAIL, `New order ${number}`, `${to.name} placed an order.\n\n${summary}\n\nOpen the admin side to see it.`));
  return json({ number, total, count: list.reduce((n, l) => n + l.qty, 0) });
}

// Anyone may ask to be told when a book comes out. The answer never says whether an email was already on the list.
const FORMATS = ["paperback", "hardcover", "ebook"];
export async function preorder({ db, user, request, ip }) {
  const d = await body(request);
  const book = bookOf(d.id) || SOON.find((b) => b.id === d.id) || refuse(400, "That book was not found.");
  if (!FORMATS.includes(d.format)) refuse(400, "Please choose paperback, hardcover or ebook.");
  const qty = d.format === "ebook" ? 1 : d.qty;
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) refuse(400, "Please check how many copies you want.");
  const who = { email: email(d.email), name: text(d.name, 80, "your name", true), phone: text(d.phone, 30, "your phone number"), country: country(d.country, true) };
  await limit(db, `preorder:${ip}`, 40, HOUR);
  // Only the signed-in owner of an email can change what it asked for before
  const mine = user?.email === who.email;
  await db.prepare(`INSERT INTO preorders (id, book_id, title, email, name, phone, country, format, qty, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(book_id, email) DO ${mine ? "UPDATE SET name = excluded.name, phone = excluded.phone, country = excluded.country, format = excluded.format, qty = excluded.qty" : "NOTHING"}`)
    .bind(crypto.randomUUID(), book.id, book.title, who.email, who.name, who.phone, who.country, d.format, qty, Date.now()).run();
  return json({ ok: true });
}

export async function cancelMine({ db, user, request }) {
  const d = await body(request);
  const done = await db.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE number = ? AND user_id = ? AND status = 'new' RETURNING id").bind(Date.now(), text(d.number, 20, "the order", true), user.id).first();
  if (!done) refuse(400, "This order is already being prepared, so it cannot be cancelled here. Please contact us.");
  return json({ ok: true });
}

// Everything we hold about the reader, for them to keep
export async function myData({ db, user }) {
  const get = (table, order) => all(db.prepare(`SELECT * FROM ${table} WHERE user_id = ? ORDER BY ${order}`).bind(user.id));
  const strip = (rows) => rows.map(({ user_id, id, ...r }) => r);
  const orders = await itemsFor(db, await get("orders", "created_at"));
  const preorders = (await all(db.prepare("SELECT * FROM preorders WHERE email = ? ORDER BY created_at").bind(user.email))).map(({ id, ...r }) => r);
  const data = { account: profile(user), saved: strip(await get("saved", "created_at")), owned: strip(await get("owned", "created_at")).map(({ order_id, ...r }) => r), progress: strip(await get("progress", "updated_at")), activity: strip(await get("events", "id")), orders: strip(orders), preorders };
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": 'attachment; filename="my-pkog-library-data.json"' } });
}

const gone = { "Set-Cookie": cookie(COOKIE, "", 0) };
export async function signOut({ db, request, user }) {
  const data = await body(request);
  if (user) await (data.everywhere === true ? db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id) : db.prepare("DELETE FROM sessions WHERE id_hash = ?").bind(await sha(readCookie(request, COOKIE)))).run();
  return json({ ok: true }, 200, gone);
}

export async function closeAccount({ db, user, request }) {
  const d = await body(request);
  if (d.confirm !== user.email) refuse(400, "Please type your email address to confirm.");
  if (user.role === "owner") refuse(400, "The owner's account cannot be deleted here.");
  const open = await db.prepare("SELECT number FROM orders WHERE user_id = ? AND status IN ('paid', 'packed', 'sent')").bind(user.id).first();
  if (open) refuse(400, `Order ${open.number} is still on its way. You can delete the account once it is finished.`);
  await db.batch([
    db.prepare("UPDATE orders SET status = 'cancelled' WHERE user_id = ? AND status = 'new'").bind(user.id),
    // Sales records stay for the accounts, with nothing in them that says who it was
    db.prepare("UPDATE orders SET email = '', name = '', phone = '', address = '', city = '', region = '', postcode = '', note = '' WHERE user_id = ?").bind(user.id),
    db.prepare("DELETE FROM codes WHERE email = ?").bind(user.email),
    db.prepare("DELETE FROM preorders WHERE email = ?").bind(user.email),
    db.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
  ]);
  return json({ ok: true }, 200, gone);
}
