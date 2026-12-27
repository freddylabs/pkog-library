// Shared safety pieces: answers, sessions, rate limits and checks on everything that comes in.
import { SCHEMA } from "./schema.js";

export const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const SESSION_DAYS = 30;

export class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const refuse = (status, message) => { throw new Refusal(status, message); };

export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
});

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha = async (text) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
export const secret = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sixDigits = () => {
  // Numbers above the last whole million are drawn again, so every code is equally likely
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0];
    if (n < 4294000000) return String(n % 1e6).padStart(6, "0");
  }
};
export const sameText = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

let ready = null;
export const setUp = (db) => (ready ??= db.batch(SCHEMA.map((s) => db.prepare(s))).catch((e) => { ready = null; throw e; }));

/* ---------- Cookies ---------- */
export const COOKIE = "__Host-pkog_session";
export const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
export const readCookie = (request, name) => {
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const at = part.indexOf("=");
    if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return "";
};

/* ---------- Limits: at most `max` tries for each key in a stretch of time ---------- */
export async function limit(db, key, max, span) {
  const now = Date.now();
  const row = await db.prepare(
    `INSERT INTO limits (key, count, reset_at) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET count = CASE WHEN reset_at < ?3 THEN 1 ELSE count + 1 END, reset_at = CASE WHEN reset_at < ?3 THEN ?2 ELSE reset_at END
     RETURNING count`).bind(await sha(key), now + span, now).first();
  if (row.count > max) refuse(429, "Too many tries. Please wait a little and try again.");
}

/* ---------- Checking what people send ---------- */
export const text = (value, max, label, needed = false) => {
  const clean = typeof value === "string" ? value.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : "";
  if (needed && !clean) refuse(400, `Please fill in ${label}.`);
  if (clean.length > max) refuse(400, `Please make ${label} shorter.`);
  return clean;
};
export const email = (value) => {
  const clean = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (clean.length > 200 || !/^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[a-z0-9-]{2,}$/.test(clean)) refuse(400, "Please check the email address.");
  return clean;
};
export const country = (value, needed) => {
  if (!value && !needed) return "";
  if (typeof value !== "string" || !/^[A-Z]{2}$/.test(value)) refuse(400, "Please choose a country.");
  return value;
};
export const AGES = ["13-17", "18-21", "22-35", "36-59", "60+"];

export async function body(request) {
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) refuse(415, "That could not be read.");
  const raw = await request.text();
  if (raw.length > 20000) refuse(413, "That is too long.");
  let data;
  try { data = JSON.parse(raw); } catch { refuse(400, "That could not be read."); }
  if (!data || typeof data !== "object" || Array.isArray(data)) refuse(400, "That could not be read.");
  return data;
}

/* ---------- Sessions ---------- */
export async function openSession(db, userId) {
  const token = secret();
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    db.prepare("INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(await sha(token), userId, now, now + SESSION_DAYS * DAY),
    db.prepare("UPDATE users SET seen_at = ? WHERE id = ?").bind(now, userId),
  ]);
  return cookie(COOKIE, token, SESSION_DAYS * 86400);
}

export async function currentUser(db, request) {
  const token = readCookie(request, COOKIE);
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const now = Date.now();
  const user = await db.prepare(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ? AND s.expires_at > ? AND u.blocked = 0").bind(await sha(token), now).first();
  if (user && now - (user.seen_at || 0) > HOUR) await db.prepare("UPDATE users SET seen_at = ? WHERE id = ?").bind(now, user.id).run();
  return user;
}

/* ---------- Email (Resend) ---------- */
export const canMail = (env) => !!(env.DEV || (env.RESEND_API_KEY && env.MAIL_FROM));
export async function mail(env, to, subject, words) {
  if (env.DEV) { console.log(`[email to ${to}] ${subject}\n${words}`); return true; }
  if (!canMail(env)) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text: words }),
  });
  if (!res.ok) console.error("Email was not sent", res.status);
  return res.ok;
}
