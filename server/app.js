// Every /api address, and who may use it. Nothing here trusts the page: each request is checked again.
import { Refusal, currentUser, json, refuse, setUp } from "./core.js";
import * as auth from "./auth.js";
import * as reader from "./reader.js";
import * as admin from "./admin.js";

const ROUTES = {
  "GET ready": [auth.ready, "anyone"],
  "POST auth/code": [auth.sendCode, "anyone"],
  "POST auth/check": [auth.checkCode, "anyone"],
  "GET auth/google": [auth.googleStart, "anyone"],
  "GET auth/google/done": [auth.googleDone, "anyone"],
  "GET me": [reader.me, "visitor"],
  "POST preorder": [reader.preorder, "visitor"],
  "POST auth/out": [reader.signOut, "visitor"],
  "PUT me": [reader.saveProfile, "reader"],
  "PUT saved": [reader.setSaved, "reader"],
  "PUT progress": [reader.setProgress, "reader"],
  "POST events": [reader.addEvents, "reader"],
  "GET orders": [reader.myOrders, "reader"],
  "POST orders": [reader.placeOrder, "reader"],
  "POST orders/cancel": [reader.cancelMine, "reader"],
  "GET my-data": [reader.myData, "reader"],
  "POST close-account": [reader.closeAccount, "reader"],
  "GET admin/overview": [admin.overview, "helper"],
  "GET admin/orders": [admin.orders, "helper"],
  "POST admin/order": [admin.setOrder, "helper"],
  "GET admin/preorders": [admin.preorders, "owner"],
  "POST admin/preorder": [admin.dropPreorder, "owner"],
  "GET admin/people": [admin.people, "owner"],
  "GET admin/person": [admin.person, "owner"],
  "POST admin/person": [admin.setPerson, "owner"],
  "GET admin/team": [admin.team, "owner"],
  "POST admin/team": [admin.setTeam, "owner"],
  "GET admin/download": [admin.download, "owner"],
};

export async function handle(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  try {
    const route = ROUTES[`${request.method} ${url.pathname.replace(/^\/api\//, "")}`];
    if (!route) refuse(404, "Not found.");
    // Changes are accepted only from this website's own pages
    if (request.method !== "GET" && request.headers.get("Origin") !== url.origin) refuse(403, "That request did not come from this website.");
    if (!env.DB) refuse(503, "Accounts open very soon.");
    await setUp(env.DB);
    const [run, who] = route;
    const user = who === "anyone" ? null : await currentUser(env.DB, request);
    if (!["anyone", "visitor"].includes(who) && !user) refuse(401, "Please sign in first.");
    if (who === "owner" && user.role !== "owner") refuse(403, "Only the owner can open this.");
    if (who === "helper" && !["owner", "helper"].includes(user.role)) refuse(403, "This page is for the PKOG Library team.");
    return await run({ db: env.DB, env, request, url, user, ip: request.headers.get("CF-Connecting-IP") || "local", later: (p) => context.waitUntil(p.catch((e) => console.error(e))) });
  } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
