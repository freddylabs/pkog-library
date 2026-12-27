// For this computer only: runs /api inside the preview, with a small test database in .data/
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import type {Plugin} from 'vite';

// The titles people can preorder, and the prices the server charges, come from the same list the pages show (public/catalogue.js)
function writeBooks(root: string) {
  const window: any = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'public/catalogue.js'), 'utf8'), {window, document: {addEventListener() {}}});
  const {BOOKS, CATEGORIES, SHEET, priceOf, titleId} = window.PKOG;
  const cents = (v: number | null) => (v ? Math.round(v * 100) : null);
  const list = BOOKS.map((b: any) => ({
    id: b.id, title: b.title, cover: SHEET[`cover_${b.assetKey}`][0],
    prices: {paperback: cents(priceOf(b.id, 'paperback')), hardcover: cents(priceOf(b.id, 'hardcover')), ebook: cents(priceOf(b.id, 'ebook'))},
  }));
  const soon = CATEGORIES.flatMap((c: any) => c.books.filter((b: any) => !b.assetKey).map((b: any) => ({id: titleId(b.title), title: b.title})));
  for (const [name, data] of [['books', list], ['soon', soon]] as const) {
    const file = path.join(root, `server/${name}.json`);
    const next = JSON.stringify(data, null, 1) + '\n';
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== next) fs.writeFileSync(file, next);
  }
}

// The parts of Cloudflare D1 that server/ uses, on top of Node's own SQLite
export async function testDatabase(file: string) {
  const {DatabaseSync} = await import('node:sqlite');
  const db = new DatabaseSync(file);
  const statement = (sql: string, args: any[] = []): any => {
    const rows = () => db.prepare(sql).all(...args).map((r) => ({...r}));
    return {
      bind: (...next: any[]) => statement(sql, next),
      rows,
      all: async () => ({results: rows()}),
      run: async () => ({results: rows()}),
      first: async () => rows()[0] ?? null,
    };
  };
  return {
    prepare: (sql: string) => statement(sql),
    batch: async (list: any[]) => {
      db.exec('BEGIN');
      try {
        const out = list.map((s) => ({results: s.rows()}));
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

export function accounts(): Plugin {
  let root = '';
  return {
    name: 'accounts',
    configResolved(config) { root = config.root; },
    buildStart() { writeBooks(root); },
    async configureServer(server) {
      const settings: Record<string, string> = {};
      const file = path.join(root, '.dev.vars');
      if (fs.existsSync(file)) for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const [, key, value] = /^([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/.exec(line) ?? [];
        if (key) settings[key] = value;
      }
      fs.mkdirSync(path.join(root, '.data'), {recursive: true});
      const env = {...settings, DEV: '1', DB: await testDatabase(path.join(root, '.data/pkog.db'))};
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        try {
          const parts: Buffer[] = [];
          for await (const part of req) parts.push(part as Buffer);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (v && !k.startsWith(':')) headers.set(k, Array.isArray(v) ? v.join('; ') : v);
          const request = new Request(`http://${req.headers.host}${req.url}`, {method: req.method, headers, body: parts.length ? Buffer.concat(parts) : undefined});
          const {handle} = await server.ssrLoadModule('/server/app.js');
          const answer: Response = await handle({request, env, waitUntil() {}});
          res.statusCode = answer.status;
          answer.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
          const cookies = answer.headers.getSetCookie();
          if (cookies.length) res.setHeader('Set-Cookie', cookies);
          res.end(Buffer.from(await answer.arrayBuffer()));
        } catch (e) {
          next(e);
        }
      });
    },
  };
}
