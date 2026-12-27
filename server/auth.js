// Signing in: a six-digit code by email, or Google. There are no passwords to steal.
import { MIN, HOUR, body, canMail, cookie, email, json, limit, mail, openSession, readCookie, refuse, sameText, secret, sha, sixDigits, text } from "./core.js";

const hasGoogle = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const STATE = "__Host-pkog_google";

// Only ever send people back to a page of this website
const safePath = (value) => (typeof value === "string" && /^\/(?![/\\])[\w\-/?=&.%]*$/.test(value) && value.length < 300 ? value : "/account");

async function findOrMake(db, env, address, googleId = null, name = "") {
  await db.prepare("INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .bind(crypto.randomUUID(), address, name, Date.now()).run();
  const user = await db.prepare("SELECT * FROM users WHERE email = ?").bind(address).first();
  if (user.blocked) refuse(403, "This account is closed. Please contact PKOG Library.");
  const owner = !!env.OWNER_EMAIL && address === env.OWNER_EMAIL.trim().toLowerCase();
  if ((owner && user.role !== "owner") || (googleId && !user.google_id)) {
    await db.prepare("UPDATE users SET role = ?, google_id = COALESCE(google_id, ?) WHERE id = ?").bind(owner ? "owner" : user.role, googleId, user.id).run();
  }
  return user.id;
}

export const ready = ({ env }) => json({ email: canMail(env), google: hasGoogle(env) });

export async function sendCode({ db, env, request, ip }) {
  if (!canMail(env)) refuse(503, "Signing in by email is not open yet.");
  const data = await body(request);
  const address = email(data.email);
  await limit(db, `code-ip:${ip}`, 20, HOUR);
  await limit(db, `code:${address}`, 5, HOUR);
  const code = sixDigits();
  await db.prepare("INSERT INTO codes (email, code_hash, tries, expires_at) VALUES (?1, ?2, 0, ?3) ON CONFLICT(email) DO UPDATE SET code_hash = ?2, tries = 0, expires_at = ?3")
    .bind(address, await sha(`${address}:${code}`), Date.now() + 10 * MIN).run();
  const sent = await mail(env, address, `${code} is your PKOG Library code`,
    `Your PKOG Library sign-in code is ${code}\n\nIt works once, for the next 10 minutes. Nobody from PKOG Library will ever ask you for it.\n\nIf you did not ask for this code, you can ignore this email.`);
  if (!sent) refuse(502, "The email could not be sent. Please try again in a moment.");
  return json({ ok: true });
}

export async function checkCode({ db, env, request, ip }) {
  const data = await body(request);
  const address = email(data.email);
  const code = text(data.code, 12, "the code", true).replace(/\s/g, "");
  await limit(db, `check-ip:${ip}`, 60, HOUR);
  // Counting the try and reading the code happen together, so guesses cannot race each other
  const row = await db.prepare("UPDATE codes SET tries = tries + 1 WHERE email = ? AND expires_at > ? AND tries < 5 RETURNING code_hash").bind(address, Date.now()).first();
  if (!row || !sameText(row.code_hash, await sha(`${address}:${code}`))) refuse(400, "That code is not right, or it has run out. Check it, or ask for a new one.");
  const used = await db.prepare("DELETE FROM codes WHERE email = ? AND code_hash = ? RETURNING email").bind(address, row.code_hash).first();
  if (!used) refuse(400, "That code was already used. Please ask for a new one.");
  const id = await findOrMake(db, env, address);
  return json({ ok: true }, 200, { "Set-Cookie": await openSession(db, id) });
}

export async function googleStart({ env, url }) {
  if (!hasGoogle(env)) refuse(404, "Not found.");
  const state = secret(16);
  const back = safePath(url.searchParams.get("back"));
  const to = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  to.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${url.origin}/api/auth/google/done`, response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
  return new Response(null, { status: 302, headers: { Location: to.href, "Cache-Control": "no-store", "Set-Cookie": cookie(STATE, `${state}.${encodeURIComponent(back)}`, 600) } });
}

export async function googleDone({ db, env, request, url }) {
  if (!hasGoogle(env)) refuse(404, "Not found.");
  const kept = readCookie(request, STATE); // 32 letters of state, a dot, then the page to return to
  const state = kept.slice(0, 32), back = kept.slice(33);
  const go = (path, extra = []) => {
    const headers = new Headers({ Location: path, "Cache-Control": "no-store" });
    headers.append("Set-Cookie", cookie(STATE, "", 0));
    for (const c of extra) headers.append("Set-Cookie", c);
    return new Response(null, { status: 302, headers });
  };
  const failed = () => go("/account?problem=google");
  const code = url.searchParams.get("code");
  if (!code || state.length !== 32 || !sameText(state, url.searchParams.get("state") || "")) return failed();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${url.origin}/api/auth/google/done`, grant_type: "authorization_code" }),
  });
  if (!res.ok) return failed();
  // This token came straight from Google over a secure line; still check it was made for this site
  let who;
  try {
    const part = (await res.json()).id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    who = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
  } catch { return failed(); }
  const real = ["https://accounts.google.com", "accounts.google.com"].includes(who.iss) && who.aud === env.GOOGLE_CLIENT_ID && who.exp * 1000 > Date.now() && who.email_verified === true;
  if (!real) return failed();
  let id;
  try { id = await findOrMake(db, env, email(who.email), String(who.sub), String(who.name || "").slice(0, 80)); } catch { return failed(); }
  const path = safePath(decodeURIComponent(back));
  return go(`${path}${path.includes("?") ? "&" : "?"}signed=1`, [await openSession(db, id)]);
}
