// Tries the accounts server the way real people, and people up to no good, would use it. Run with: npm test
import assert from 'node:assert/strict';
import {handle} from './app.js';
import {testDatabase} from './dev';

const db = await testDatabase(':memory:');
const env: any = {DEV: '1', DB: db, OWNER_EMAIL: 'owner@example.test'};
const site = 'https://library.example';
let mails: string[] = [];
const quiet = console.log;
console.log = (...a) => { if (String(a[0]).startsWith('[email')) mails.push(String(a[0])); else quiet(...a); };

let ipCount = 0;
const browser = (ip = `10.0.0.${++ipCount}`) => {
  let cookies: Record<string, string> = {};
  const call = async (method: string, address: string, data?: any, extra: Record<string, string> = {}) => {
    const headers: Record<string, string> = {'CF-Connecting-IP': ip, Cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; '), ...(method === 'GET' ? {} : {Origin: site, 'Content-Type': 'application/json'}), ...extra};
    const res: Response = await handle({request: new Request(`${site}/api/${address}`, {method, headers, body: data === undefined ? undefined : typeof data === 'string' ? data : JSON.stringify(data)}), env, waitUntil() {}});
    for (const c of res.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); cookies[k] = v; }
    const raw = await res.text();
    let body: any = raw;
    try { body = JSON.parse(raw); } catch { /* a file */ }
    return {status: res.status, body, headers: res.headers};
  };
  const signIn = async (email: string) => {
    mails = [];
    assert.equal((await call('POST', 'auth/code', {email})).status, 200);
    const code = /code is (\d{6})/.exec(mails[0])![1];
    const res = await call('POST', 'auth/check', {email, code});
    assert.equal(res.status, 200);
    return {code, res};
  };
  return {call, signIn, cookies: () => cookies, clear: () => { cookies = {}; }};
};
const sql = async (q: string, ...a: any[]) => (await db.prepare(q).bind(...a).all()).results as any[];
let count = 0;
const check = async (name: string, run: () => Promise<void>) => { await run(); count++; quiet(`  ok  ${name}`); };
const ship = {name: 'Ama', phone: '+233 20', address: '1 High St', city: 'Accra', country: 'GH'};

const ama = browser(), kofi = browser(), owner = browser(), helper = browser(), stranger = browser();

await check('signing in sets a cookie scripts cannot read', async () => {
  const {res} = await ama.signIn('Ama@Example.test');
  const c = res.headers.getSetCookie()[0];
  for (const word of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(c.includes(word), word);
  assert.equal((await ama.call('GET', 'me')).body.user.email, 'ama@example.test');
});
await check('the database never holds a usable code or session', async () => {
  const token = Object.values(ama.cookies())[0];
  assert.equal((await sql('SELECT * FROM sessions WHERE id_hash = ?', token)).length, 0);
});
await check('a code works once only', async () => {
  const b = browser();
  const {code} = await b.signIn('once@example.test');
  assert.equal((await b.call('POST', 'auth/check', {email: 'once@example.test', code})).status, 400);
});
await check('guessing a code stops after five tries', async () => {
  const b = browser();
  mails = [];
  await b.call('POST', 'auth/code', {email: 'guess@example.test'});
  const code = /code is (\d{6})/.exec(mails[0])![1];
  const wrong = code === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) assert.equal((await b.call('POST', 'auth/check', {email: 'guess@example.test', code: wrong})).status, 400);
  assert.equal((await b.call('POST', 'auth/check', {email: 'guess@example.test', code})).status, 400);
});
await check('an old code stops working', async () => {
  const b = browser();
  mails = [];
  await b.call('POST', 'auth/code', {email: 'late@example.test'});
  const code = /code is (\d{6})/.exec(mails[0])![1];
  await sql('UPDATE codes SET expires_at = 1 WHERE email = ?', 'late@example.test');
  assert.equal((await b.call('POST', 'auth/check', {email: 'late@example.test', code})).status, 400);
});
await check('one address cannot be flooded with codes', async () => {
  let last = 0;
  for (let i = 0; i < 6; i++) last = (await browser().call('POST', 'auth/code', {email: 'flood@example.test'})).status;
  assert.equal(last, 429);
});
await check('strangers get nothing', async () => {
  for (const [m, a] of [['GET', 'orders'], ['GET', 'my-data'], ['PUT', 'me'], ['POST', 'orders'], ['PUT', 'saved'], ['GET', 'admin/overview'], ['GET', 'admin/people'], ['GET', 'admin/download?list=people'], ['POST', 'admin/team'], ['POST', 'admin/order']])
    assert.equal((await stranger.call(m, a, m === 'GET' ? undefined : {})).status, 401, a);
  assert.equal((await stranger.call('GET', 'me')).body.user, null);
});
await check('changes from another website are refused', async () => {
  assert.equal((await ama.call('PUT', 'saved', {id: 'star'}, {Origin: 'https://evil.example'})).status, 403);
  assert.equal((await ama.call('PUT', 'saved', '{"id":"star"}', {'Content-Type': 'text/plain'})).status, 415);
});
await check('readers cannot reach the admin side or raise their own role', async () => {
  for (const a of ['admin/overview', 'admin/orders', 'admin/people', 'admin/team', 'admin/download?list=orders']) assert.equal((await ama.call('GET', a)).status, 403, a);
  await ama.call('PUT', 'me', {name: 'Ama', role: 'owner', news: true, track: true, email: 'owner@example.test'});
  const {user} = (await ama.call('GET', 'me')).body;
  assert.equal(user.role, 'reader');
  assert.equal(user.email, 'ama@example.test');
});
await check('prices come from the server, not the page', async () => {
  const res = await ama.call('POST', 'orders', {...ship, items: [{id: 'star', format: 'hardcover', qty: 2, price: 1, price_cents: 1}, {id: 'star', format: 'ebook', qty: 50}], total: 1});
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 2899 * 2 + 1899);
  assert.equal(res.body.count, 3);
});
await check('strange orders are refused', async () => {
  for (const items of [[], [{id: 'nope', format: 'paperback', qty: 1}], [{id: 'star', format: 'constructor', qty: 1}], [{id: 'star', format: 'paperback', qty: -5}], [{id: 'star', format: 'paperback', qty: 1.5}], [{id: 'star', format: 'paperback', qty: 1e9}], [{id: 'rhema', format: 'paperback', qty: 1}], [null]])
    assert.equal((await ama.call('POST', 'orders', {...ship, items})).status, 400, JSON.stringify(items));
  assert.equal((await ama.call('POST', 'orders', {name: 'Ama', items: [{id: 'star', format: 'paperback', qty: 1}]})).status, 400);
});
await check('one reader never sees another reader', async () => {
  await kofi.signIn('kofi@example.test');
  assert.equal((await kofi.call('GET', 'orders')).body.orders.length, 0);
  const number = (await ama.call('GET', 'orders')).body.orders[0].number;
  assert.equal((await kofi.call('POST', 'orders/cancel', {number})).status, 400);
  assert.ok(!JSON.stringify((await kofi.call('GET', 'my-data')).body).includes('ama@'));
});
await check('ebooks open only after the owner marks the order paid', async () => {
  assert.equal((await ama.call('PUT', 'progress', {id: 'star', percent: 20})).status, 403);
  await owner.signIn('owner@example.test');
  assert.equal((await owner.call('GET', 'me')).body.user.role, 'owner');
  assert.equal((await owner.call('POST', 'admin/team', {email: 'helper@example.test', helper: true})).status, 200);
  await helper.signIn('helper@example.test');
  const [order] = (await helper.call('GET', 'admin/orders')).body.orders;
  assert.equal((await helper.call('POST', 'admin/order', {id: order.id, status: 'paid'})).status, 403);
  assert.deepEqual((await ama.call('GET', 'me')).body.owned, []);
  assert.equal((await owner.call('POST', 'admin/order', {id: order.id, status: 'paid'})).status, 200);
  assert.deepEqual((await ama.call('GET', 'me')).body.owned, ['star']);
  assert.equal((await ama.call('PUT', 'progress', {id: 'star', percent: 20})).status, 200);
  assert.equal((await helper.call('POST', 'admin/order', {id: order.id, status: 'packed'})).status, 200);
  assert.equal((await ama.call('POST', 'orders/cancel', {number: order.number})).status, 400);
  assert.equal((await ama.call('POST', 'orders', {name: 'Ama', items: [{id: 'star', format: 'ebook', qty: 1}]})).status, 400);
});
await check('cancelling a paid order takes its ebooks back', async () => {
  const [order] = (await owner.call('GET', 'admin/orders')).body.orders;
  await owner.call('POST', 'admin/order', {id: order.id, status: 'cancelled'});
  assert.deepEqual((await ama.call('GET', 'me')).body.owned, []);
});
await check('helpers see orders only', async () => {
  for (const a of ['admin/people', 'admin/person?id=x', 'admin/team', 'admin/download?list=people']) assert.equal((await helper.call('GET', a)).status, 403, a);
  assert.equal((await helper.call('POST', 'admin/team', {email: 'kofi@example.test', helper: true})).status, 403);
  const view = (await helper.call('GET', 'admin/overview')).body;
  assert.ok(!view.people && !view.recent && !view.sales);
});
await check('the owner cannot be removed or closed', async () => {
  assert.equal((await owner.call('POST', 'admin/team', {email: 'owner@example.test', helper: false})).status, 400);
  const id = (await owner.call('GET', 'admin/people?q=owner')).body.people[0].id;
  assert.equal((await owner.call('POST', 'admin/person', {id, action: 'block'})).status, 400);
});
await check('search words cannot break into the database', async () => {
  for (const q of ["' OR 1=1 --", '%', '_', "'; DROP TABLE users; --"]) assert.equal((await owner.call('GET', `admin/people?q=${encodeURIComponent(q)}`)).body.people.length, 0, q);
  assert.ok((await owner.call('GET', 'admin/people?q=AMA')).body.people.length >= 1);
});
await check('activity is kept only with permission, and bad entries are dropped', async () => {
  await ama.call('POST', 'events', {events: [{kind: 'open', id: 'star'}, {kind: 'open', id: 'nope'}, {kind: 'hack', id: 'star'}, {kind: 'search', detail: '=cmd()'}, null]});
  assert.equal((await ama.call('GET', 'my-data')).body.activity.length, 2);
  const over = (await owner.call('GET', 'admin/overview')).body;
  assert.equal(over.books.find((b: any) => b.id === 'star').opened, 1);
  assert.equal(over.recent.length, 2);
  await ama.call('POST', 'events', {events: [{kind: 'read', id: 'star'}]});
  assert.equal((await ama.call('GET', 'me')).body.readAt.length, 1);
  await ama.call('PUT', 'me', {name: 'Ama', track: false});
  await ama.call('POST', 'events', {events: [{kind: 'open', id: 'star'}]});
  assert.equal((await ama.call('GET', 'my-data')).body.activity.length, 0);
  assert.equal((await ama.call('GET', 'me')).body.readAt.length, 0);
});
await check('downloaded lists cannot run formulas', async () => {
  await kofi.call('PUT', 'me', {name: '=HYPERLINK("http://evil")', news: true, track: true});
  const {body} = await owner.call('GET', 'admin/download?list=news');
  assert.ok(body.includes('"\'=HYPERLINK(""http://evil"")"'));
  assert.ok(!body.includes('ama@'));
});
await check('closing an account signs the person out and keeps them out', async () => {
  const id = (await owner.call('GET', 'admin/people?q=kofi')).body.people[0].id;
  await owner.call('POST', 'admin/person', {id, action: 'block'});
  assert.equal((await kofi.call('GET', 'orders')).status, 401);
  mails = [];
  await kofi.call('POST', 'auth/code', {email: 'kofi@example.test'});
  assert.equal((await kofi.call('POST', 'auth/check', {email: 'kofi@example.test', code: /code is (\d{6})/.exec(mails[0])![1]})).status, 403);
});
await check('removing a helper works at once', async () => {
  await owner.call('POST', 'admin/team', {email: 'helper@example.test', helper: false});
  assert.equal((await helper.call('GET', 'admin/orders')).status, 403);
});
await check('Google sign-in needs a matching state and returns only to this site', async () => {
  env.GOOGLE_CLIENT_ID = 'id'; env.GOOGLE_CLIENT_SECRET = 'secret';
  const b = browser();
  const start = await b.call('GET', 'auth/google?back=https://evil.example');
  assert.ok(start.headers.get('Location')!.startsWith('https://accounts.google.com/'));
  assert.ok(Object.values(b.cookies())[0].endsWith('.%2Faccount'));
  assert.equal((await b.call('GET', 'auth/google/done?code=x&state=wrong')).headers.get('Location'), '/account?problem=google');
  const state = new URL(start.headers.get('Location')!).searchParams.get('state')!;
  const real = globalThis.fetch;
  const answer = (claims: any) => { globalThis.fetch = (async () => Response.json({id_token: `x.${btoa(JSON.stringify(claims))}.x`})) as any; };
  const good = {iss: 'https://accounts.google.com', aud: 'id', exp: Date.now() / 1000 + 60, email: 'g@example.test', email_verified: true, sub: '1', name: 'Gee'};
  for (const [claims, to] of [[{...good, aud: 'other'}, '/account?problem=google'], [{...good, email_verified: false}, '/account?problem=google'], [good, '/account?signed=1']] as const) {
    const c = browser();
    const s = new URL((await c.call('GET', 'auth/google?back=/account')).headers.get('Location')!).searchParams.get('state')!;
    answer(claims);
    assert.equal((await c.call('GET', `auth/google/done?code=x&state=${s}`)).headers.get('Location'), to);
    if (claims === good) assert.equal((await c.call('GET', 'me')).body.user.name, 'Gee');
  }
  globalThis.fetch = real;
  assert.equal(state.length, 32);
});
await check('anyone can preorder a book, with checked details and no duplicates', async () => {
  const b = browser();
  const good = {id: 'fire', name: 'Esi', email: 'Esi@Example.test', country: 'GH', format: 'paperback', qty: 2};
  assert.equal((await b.call('POST', 'preorder', good)).status, 200);
  assert.equal((await b.call('POST', 'preorder', {...good, id: 'soon-zoe', format: 'ebook', qty: 50})).status, 200);
  for (const bad of [{id: 'nope'}, {name: ' '}, {email: 'x'}, {country: ''}, {format: 'gold'}, {qty: 0}, {qty: 1.5}, {qty: 100}, {name: 'x'.repeat(81)}]) assert.equal((await b.call('POST', 'preorder', {...good, ...bad})).status, 400);
  assert.equal((await b.call('POST', 'preorder', good, {Origin: 'https://evil.example'})).status, 403);
  // A stranger using someone's email learns nothing and changes nothing
  const again = await stranger.call('POST', 'preorder', {...good, name: 'Mallory', qty: 9});
  assert.deepEqual([again.status, again.body], [200, {ok: true}]);
  assert.deepEqual((await sql('SELECT book_id, name, email, qty FROM preorders ORDER BY qty')).map((r) => ({...r})), [{book_id: 'soon-zoe', name: 'Esi', email: 'esi@example.test', qty: 1}, {book_id: 'fire', name: 'Esi', email: 'esi@example.test', qty: 2}]);
  await b.signIn('esi@example.test');
  await b.call('POST', 'preorder', {...good, qty: 5});
  assert.equal((await sql("SELECT qty FROM preorders WHERE book_id = 'fire'"))[0].qty, 5);
  assert.equal((await b.call('GET', 'my-data')).body.preorders.length, 2);
});
await check('only the owner sees preorders', async () => {
  for (const who of [stranger, helper, kofi]) for (const page of ['admin/preorders', 'admin/download?list=preorders']) assert.ok([401, 403].includes((await who.call('GET', page)).status));
  const {body} = await owner.call('GET', 'admin/preorders?book=fire');
  assert.deepEqual([body.books.length, body.preorders.length, body.books.find((x: any) => x.id === 'fire').copies], [2, 1, 5]);
  assert.ok((await owner.call('GET', 'admin/download?list=preorders')).body.includes('esi@example.test'));
  assert.equal((await helper.call('POST', 'admin/preorder', {id: body.preorders[0].id})).status, 403);
  assert.equal((await owner.call('POST', 'admin/preorder', {id: body.preorders[0].id})).status, 200);
  assert.equal((await sql('SELECT * FROM preorders')).length, 1);
});
await check('preorders cannot be flooded, and go when the account is deleted', async () => {
  const b = browser();
  let last = 0;
  for (let i = 0; i < 41; i++) last = (await b.call('POST', 'preorder', {id: 'star', name: 'Bot', email: `bot${i}@example.test`, country: 'GH', format: 'ebook'})).status;
  assert.equal(last, 429);
  const esi = browser();
  await esi.signIn('esi@example.test');
  assert.equal((await esi.call('POST', 'close-account', {confirm: 'esi@example.test'})).status, 200);
  assert.equal((await sql("SELECT * FROM preorders WHERE email = 'esi@example.test'")).length, 0);
});
await check('signing out everywhere ends every session', async () => {
  const phone = browser();
  await phone.signIn('ama@example.test');
  await ama.call('POST', 'auth/out', {everywhere: true});
  assert.equal((await phone.call('GET', 'orders')).status, 401);
});
await check('deleting an account wipes the person but keeps nameless sales', async () => {
  await ama.signIn('ama@example.test');
  assert.equal((await ama.call('POST', 'close-account', {confirm: 'wrong'})).status, 400);
  assert.equal((await ama.call('POST', 'close-account', {confirm: 'ama@example.test'})).status, 200);
  const everything = JSON.stringify([await sql('SELECT * FROM users'), await sql('SELECT * FROM orders'), await sql('SELECT * FROM events')]);
  assert.ok(!everything.includes('ama@') && !everything.includes('High St'));
  assert.equal((await sql('SELECT * FROM orders')).length, 1);
});
await check('orders cannot be flooded', async () => {
  await ama.signIn('ama@example.test');
  let last = 0;
  for (let i = 0; i < 11; i++) last = (await ama.call('POST', 'orders', {...ship, items: [{id: 'star', format: 'paperback', qty: 1}]})).status;
  assert.equal(last, 429);
});
await check('without a database the site says accounts are not open yet', async () => {
  assert.equal((await handle({request: new Request(`${site}/api/me`), env: {}, waitUntil() {}})).status, 503);
});
quiet(`\n${count} checks passed`);
