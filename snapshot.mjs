// Copies the public pages of the Suntara site from the server that draws them (the booking system
// on suntara.nongkhiawlaos.com) into ./site, ready to be published as suntaravilla.com on GitHub
// Pages. Starts from the sitemap, follows every link and file the pages use, and stops with an
// error (so the last published copy stays) if the server does not answer properly.
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const FROM = process.env.FROM || 'https://suntara.nongkhiawlaos.com';
const SITE = 'https://suntaravilla.com';
const OUT = 'site';
const SKIP = /^\/(admin|api|preview|cron|ical)(\/|$)/;

const get = async (path) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(FROM + path, { redirect: 'manual', headers: { 'User-Agent': 'suntara-snapshot' } });
      if (r.status >= 500 && r.status !== 503 && i < 3) throw new Error(`status ${r.status}`);
      return r;
    } catch (e) { if (i >= 3) throw new Error(`${path}: ${e.message}`); await new Promise((ok) => setTimeout(ok, 3000 * (i + 1))); }
  }
};
const save = async (file, data) => { const f = join(OUT, file); await mkdir(dirname(f), { recursive: true }); await writeFile(f, data); };
// Every address on this site that a page or stylesheet mentions.
const refs = (text, base) => {
  const out = new Set();
  const add = (u) => { try { const x = new URL(u.replace(/&amp;/g, '&'), SITE + base); if (x.origin === SITE) out.add(x.pathname); } catch { /* not an address */ } };
  for (const m of text.matchAll(/(?:href|src|poster|data-full|data-src)=["']([^"'#]+)["']/g)) add(m[1]);
  for (const m of text.matchAll(/srcset=["']([^"']+)["']/g)) for (const part of m[1].split(',')) add(part.trim().split(/\s+/)[0]);
  for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) if (!m[1].startsWith('data:')) add(m[1]);
  for (const m of text.matchAll(/content=["'](https:\/\/suntaravilla\.com\/[^"']+)["']/g)) add(m[1]);
  return out;
};

await rm(OUT, { recursive: true, force: true });
const home = await get('/');
if (home.status === 503) {
  // The owner has switched the website off in the dashboard: every address shows "Opening soon".
  const soon = await home.text();
  if (!/<html/i.test(soon)) throw new Error('the server answered 503 without a page');
  await save('index.html', soon); await save('404.html', soon);
  const mark = await get('/mark.svg'); if (mark.status === 200) await save('mark.svg', Buffer.from(await mark.arrayBuffer()));
  console.log('website is switched off: published the "Opening soon" page');
} else {
  if (home.status !== 200) throw new Error(`home page answered ${home.status}`);
  const todo = ['/', '/robots.txt', '/sitemap.xml'], seen = new Set(todo);
  const want = (p) => { if (!seen.has(p) && !SKIP.test(p)) { seen.add(p); todo.push(p); } };
  const map = await (await get('/sitemap.xml')).text();
  for (const m of map.matchAll(/https:\/\/suntaravilla\.com(\/[^<"]*)/g)) want(m[1]);
  let pages = 0, files = 0;
  while (todo.length) {
    const path = todo.shift();
    const r = path === '/' ? home : await get(path);
    if (r.status >= 300 && r.status < 400) { const to = new URL(r.headers.get('location'), SITE + path); if (to.origin === SITE) want(to.pathname); continue; }
    if (r.status !== 200) { console.warn(`skipped ${path}: ${r.status}`); continue; }
    const type = r.headers.get('content-type') || '';
    if (type.includes('text/html')) {
      const text = await r.text();
      if (!text.includes('</html>')) throw new Error(`${path}: the page is cut short`);
      await save(path.endsWith('/') ? `${path}index.html` : `${path}.html`, text); pages++;
      for (const p of refs(text, path)) want(p);
    } else if (/css|xml|text\/plain|javascript/.test(type)) {
      const text = await r.text(); await save(path, text); files++;
      if (type.includes('css')) for (const p of refs(text, path)) want(p);
    } else { await save(path, Buffer.from(await r.arrayBuffer())); files++; }
  }
  if (pages < 5) throw new Error(`only ${pages} pages were found`);
  const missing = await get('/404');
  await save('404.html', await missing.text());
  console.log(`copied ${pages} pages and ${files} files`);
}
await save('CNAME', 'suntaravilla.com\n');
await save('.nojekyll', '');
