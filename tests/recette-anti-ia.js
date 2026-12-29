/* ============================================================
   alixoapp.com — scripts de recette « anti-aspiration » (§ 6.2 du cahier des charges), à rejouer après chaque mise à jour.
   Usage : node tests/recette-anti-ia.js [https://alixoapp.com | http://127.0.0.1:4180]
   Sans argument, un serveur statique local est lancé sur le dossier du dépôt (couche page seulement).
   Contre le site en production derrière Cloudflare, les tests réseau (user-agents, débit, cloud) s'ajoutent.
   Chaque test affiche ✓ / ✗ ; le code de sortie vaut 1 si un test échoue. Captures et rapport dans tests/rapport/.
   ============================================================ */
'use strict';
const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const target = process.argv[2];
const results = []; const ok = (n, c, x) => { results.push({ n, ok: !!c, x }); console.log((c ? '✓ ' : '✗ ') + n + (x ? ' — ' + x : '')); if (!c) process.exitCode = 1; };
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.xml': 'application/xml' };
function serve() { return new Promise(r => { const s = http.createServer((q, res) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); res.end('404'); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(b); }); }); s.listen(0, '127.0.0.1', () => r({ base: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); }); }
const BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'PerplexityBot', 'Perplexity-User', 'Bytespider', 'Meta-ExternalAgent', 'Meta-ExternalFetcher', 'Amazonbot', 'cohere-ai', 'Diffbot', 'YouBot', 'omgili', 'ImagesiftBot'];
const PAGES = ['/', '/index.html', '/documentation.html', '/tarifs.html', '/status/', '/cgv.html', '/conditions.html', '/confidentialite.html', '/mentions-legales.html', '/contact.html', '/maintenance.html', '/404.html', '/versions/', '/telecharger/windows/', '/telecharger/windows-portable/', '/telecharger/mac/'];
/* décision du 29/12/2026 : seules ces pages sont ouvertes aux robots d'IA, tout le reste leur est fermé */
const OPEN = ['/', '/index.html', '/documentation.html', '/tarifs.html', '/versions/', '/status/', '/telecharger/windows/', '/telecharger/windows-portable/', '/telecharger/mac/'];
const CLOSED = ['/cgv.html', '/conditions.html', '/confidentialite.html', '/mentions-legales.html', '/contact.html', '/404.html', '/maintenance.html', '/piege/', '/docs/', '/docs/index.html', '/quiz/', '/mentions-data.js', '/defi.js', '/img/logo.png', '/videos/01-premiers-pas.mp4', '/nouvelle-page.html', '/nouveau-dossier/'];
/* fichiers lus par les scripts des pages ouvertes, en plus de ceux trouvés dans leur HTML et dans fonts.css */
const OPEN_DATA = ['/releases.json', '/releases-latest.json', '/sitemap.xml', '/.well-known/tdmrep.json'];
/* motif de chemin commun à robots.txt et à TDMRep : préfixe, « * » = toute suite, « $ » final = fin de l'adresse */
const pathMatch = (pattern, p) => { const end = pattern.endsWith('$'); return new RegExp('^' + (end ? pattern.slice(0, -1) : pattern).split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (end ? '$' : '')).test(p); };
/* robots.txt selon la RFC 9309 : groupes (agents consécutifs, groupes de même agent réunis), règles Allow / Disallow */
function parseRobots(txt) {
  const groups = []; let g = null, inRules = true;
  for (const raw of txt.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(raw.replace(/#.*$/, '')); if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (inRules) { g = { agents: [], rules: [] }; groups.push(g); inRules = false; } g.agents.push(m[2].toLowerCase()); }
    else if ((k === 'allow' || k === 'disallow') && g) { inRules = true; if (m[2]) g.rules.push({ allow: k === 'allow', path: m[2] }); }
  }
  return groups;
}
/* la règle correspondante la plus longue gagne ; à longueur égale, Allow ; sans règle correspondante, autorisé */
function robotsAllowed(groups, agent, p) {
  if (p === '/robots.txt') return true;
  let own = groups.filter(g => g.agents.includes(agent.toLowerCase())); if (!own.length) own = groups.filter(g => g.agents.includes('*'));
  let best = null;
  for (const r of own.flatMap(g => g.rules)) if (pathMatch(r.path, p) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  return best ? best.allow : true;
}
/* TDMRep : la première règle correspondante du tableau gagne */
const tdmValue = (rules, p) => { const r = rules.find(x => pathMatch(x.location, p)); return r ? r['tdm-reservation'] : 0; };
/* données d'identification à ne jamais trouver en clair (noms réels retirés de ce script public : les compléter en local) */
const LEAK = [/mailto:/i, /\btel:/i, /\[adresse postale/i, /\[Prénom NOM/i, /000 000 000/, /Fayze/i, /Kadox/i, /SIREN<\/strong> : [0-9]/];
(async () => {
  const local = target ? null : await serve(); const base = (target || local.base).replace(/\/$/, '');
  const get = (p, headers) => fetch(base + p, { headers: Object.assign({ 'user-agent': 'Mozilla/5.0 (recette Alixo)', accept: 'text/html,*/*', 'accept-language': 'fr' }, headers || {}), redirect: 'manual' });
  /* robots.txt */
  const robots = await (await get('/robots.txt')).text();
  const missing = BOTS.filter(b => !new RegExp('^User-agent: ' + b.replace(/[-]/g, '\\-') + '\\s*$', 'mi').test(robots));
  ok('robots.txt : tous les robots IA de T-01 sont listés', missing.length === 0, missing.join(', '));
  ok('robots.txt : pot de miel, mentions légales et contact interdits', /Disallow: \/piege\//.test(robots) && /Disallow: \/mentions-legales\.html/.test(robots) && /Disallow: \/contact\.html/.test(robots));
  /* accès réel de chaque robot, règle par règle */
  const groups = parseRobots(robots), aiGroup = groups.find(g => g.agents.includes('gptbot')) || { agents: [], rules: [] };
  { const t = parseRobots('User-agent: a\nUser-agent: b\nAllow: /x\nDisallow: /x\nDisallow: /p*.gif$\nAllow: /q/r\nDisallow: /q\n\nUser-agent: *\nDisallow: /');
    ok('évaluateur robots.txt : groupe, plus longue règle, égalité, « * » et « $ »', robotsAllowed(t, 'B', '/x') && !robotsAllowed(t, 'a', '/p/1.gif') && robotsAllowed(t, 'a', '/p/1.gif?v') && robotsAllowed(t, 'a', '/q/r/s') && !robotsAllowed(t, 'a', '/q/s') && !robotsAllowed(t, 'autre', '/x')); }
  /* fichiers chargés par les pages ouvertes (CSS, JS, polices, données) : lus dans leur HTML, donc un ajout oublié se voit */
  const files = new Set(OPEN_DATA);
  for (const p of OPEN) for (const m of (await (await get(p)).text()).matchAll(/<(?:link|script)\b[^>]*?(?:href|src)="([^"]+)"/g)) { const u = new URL(m[1], 'https://alixoapp.com' + p); if (u.hostname === 'alixoapp.com' && /\.(css|js|woff2)$/.test(u.pathname)) files.add(u.pathname); }
  for (const m of (await (await get('/fonts/fonts.css')).text()).matchAll(/url\((\/[^)]+)\)/g)) files.add(m[1]);
  /* pages HTML du dépôt absentes de la liste ouverte : fermées par défaut */
  const htmlIn = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? (/^(\.git|docs|tests|node_modules)$/.test(e.name) ? [] : htmlIn(d + e.name + '/')) : /\.html$/.test(e.name) ? [('/' + d + e.name).replace(/\/index\.html$/, '/')] : []);
  const closed = [...new Set([...CLOSED, ...htmlIn('').filter(p => !OPEN.includes(p))])];
  const bad = [];
  for (const a of aiGroup.agents) { for (const p of [...OPEN, ...files]) if (!robotsAllowed(groups, a, p)) bad.push(a + ' refusé sur ' + p); for (const p of closed) if (robotsAllowed(groups, a, p)) bad.push(a + ' autorisé sur ' + p); }
  ok(`robots.txt : ${aiGroup.agents.length} robots IA, ${OPEN.length} pages ouvertes et ${files.size} fichiers autorisés, ${closed.length} chemins refusés`, aiGroup.agents.length >= 70 && !bad.length, bad.slice(0, 5).join(' ; '));
  const G_YES = [...OPEN, ...files, '/cgv.html', '/conditions.html', '/confidentialite.html', '/img/logo.png', '/videos/01-premiers-pas.mp4', '/mentions-data.js'], G_NO = ['/mentions-legales.html', '/contact.html', '/piege/', '/docs/', '/quiz/', '/404.html', '/maintenance.html'];
  const badG = ['Googlebot', 'Bingbot'].flatMap(a => [...G_YES.filter(p => !robotsAllowed(groups, a, p)), ...G_NO.filter(p => robotsAllowed(groups, a, p))].map(p => a + ' ' + p));
  ok('robots.txt : Googlebot et Bingbot gardent le même accès qu’avant', !badG.length, badG.join(' ; '));
  /* TDM */
  const tdm = await get('/.well-known/tdmrep.json'); let tj = null; try { tj = await tdm.json(); } catch { /* */ }
  const last = Array.isArray(tj) && tj[tj.length - 1];
  ok('tdmrep.json présent et valide, règle « / » réservée en dernier', tdm.status === 200 && last && last.location === '/' && last['tdm-reservation'] === 1 && /conditions\.html#tdm$/.test(last['tdm-policy']));
  const badT = last ? [...OPEN.filter(p => tdmValue(tj, p) !== 0), ...closed.filter(p => tdmValue(tj, p) !== 1)] : ['illisible'];
  ok('tdmrep.json : pages ouvertes à 0, tout le reste à 1', !badT.length, badT.join(', '));
  /* pages : meta, mailto, fuite, protection.js, pot de miel */
  for (const p of PAGES) {
    const r = await get(p); const html = await r.text();
    const open = OPEN.includes(p), want = open ? 0 : 1;
    const tdmMeta = (/<meta name="tdm-reservation" content="([01])">/.exec(html) || [])[1], robotsMeta = ((/<meta name="robots" content="([^"]*)"/.exec(html) || [])[1] || '').split(/\s*,\s*/);
    const metaTdm = tdmMeta === String(want) && !!last && tdmValue(tj, p) === want, metaAi = robotsMeta.includes('noimageai') && robotsMeta.includes('noai') === !open && (!open || robotsMeta.includes('index'));
    const leaks = LEAK.filter(re => re.test(html));
    const prot = /protection\.js/.test(html);
    ok(`page ${p} : balises TDM (${want}, comme tdmrep.json) et ${open ? 'noimageai sans noai' : 'noai, noimageai'}, aucun mailto/tel, aucune donnée d’identification, protection.js`, r.status === 200 && metaTdm && metaAi && leaks.length === 0 && prot, leaks.length ? 'fuite : ' + leaks.map(String).join(' ') : (!metaTdm ? 'meta TDM absente ou en désaccord' : !metaAi ? 'meta robots inattendue' : !prot ? 'protection.js absent' : ''));
    if (/mentions-legales|contact/.test(p)) ok(`page ${p} : noindex`, /noindex/.test(html));
    if (target) ok(`page ${p} : en-tête TDM-Reservation`, r.headers.get('tdm-reservation') === String(want), 'absent ou inattendu (Worker Cloudflare non déployé ?)');
  }
  /* Worker Cloudflare, exercé ici avec une origine simulée (il n'est pas forcément déployé) */
  {
    const src = fs.readFileSync(path.join(ROOT, 'cloudflare', 'worker.js'), 'utf8');
    const worker = (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).default;
    const store = new Map(), env = { BANS: { get: async k => store.get(k) || null, put: async (k, v) => { store.set(k, v); } } };
    const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36', GPT = 'Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)';
    let n = 0; const nextIp = () => '198.51.' + (n >> 8) + '.' + (n++ & 255);
    const run = async (ua, p, cf, ip) => {
      const req = new Request('https://alixoapp.com' + p, { headers: { 'user-agent': ua, accept: 'text/html', 'accept-language': 'fr', 'cf-connecting-ip': ip || nextIp() } });
      Object.defineProperty(req, 'cf', { value: cf || {} });
      const real = globalThis.fetch, waits = []; globalThis.fetch = async () => new Response('origine', { status: 200, headers: { server: 'GitHub.com' } });
      try { return await worker.fetch(req, env, { waitUntil: x => waits.push(x) }); } finally { globalThis.fetch = real; await Promise.all(waits); }
    };
    const badW = [], expect = async (label, ua, p, status, cf) => { const r = await run(ua, p, cf); if (r.status !== status) badW.push(`${label} ${p} : ${r.status}`); return r; };
    const cloud = { asn: 14618, botManagement: { score: 1, verifiedBot: false } };
    for (const ua of [GPT, 'ClaudeBot/1.0', 'PerplexityBot/1.0']) { for (const p of [...OPEN, ...files, '/robots.txt', '/index.html?site']) await expect('IA', ua, p, 200, cloud); for (const p of [...closed, '/telecharger/../cgv.html', '/versions/%2e%2e/cgv.html', '/versions/..%2fcgv.html', '//cgv.html', '/%63gv.html', '/versions/autre.html']) await expect('IA', ua, p, 403); }
    ok('Worker : robots IA servis sur les pages ouvertes (même depuis un cloud), 403 partout ailleurs', !badW.length, badW.slice(0, 5).join(' ; ')); badW.length = 0;
    for (const p of [...OPEN, '/cgv.html', '/conditions.html', '/mentions-legales.html', '/contact.html', '/docs/', '/quiz/', '/img/logo.png']) await expect('navigateur', CHROME, p, 200);
    for (const p of ['/', '/documentation.html', '/cgv.html']) { await expect('Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', p, 200, { asn: 15169 }); for (const ua of ['python-requests/2.31', 'curl/8.4.0', 'Scrapy/2.11', '']) await expect('client générique', ua, p, 403); await expect('navigateur depuis un cloud', CHROME, p, 403, { asn: 14618 }); }
    ok('Worker : navigateurs et Googlebot inchangés, clients génériques et réseaux cloud toujours refusés', !badW.length, badW.slice(0, 5).join(' ; '));
    const o = await run(GPT, '/tarifs.html'), c = await run(CHROME, '/cgv.html'), m = await run(CHROME, '/mentions-legales.html');
    ok('Worker : en-têtes TDM-Reservation et X-Robots-Tag selon la page', o.headers.get('tdm-reservation') === '0' && !o.headers.has('tdm-policy') && o.headers.get('x-robots-tag') === 'noimageai' && c.headers.get('tdm-reservation') === '1' && /#tdm$/.test(c.headers.get('tdm-policy')) && c.headers.get('x-robots-tag') === 'noai, noimageai' && /noindex/.test(m.headers.get('x-robots-tag')) && !o.headers.has('server'));
    await run(GPT, '/piege/', {}, '203.0.113.1'); const banned = await run(GPT, '/', {}, '203.0.113.1');
    let limited = 0; for (let i = 0; i < 31; i++) limited = (await run(GPT, '/', {}, '203.0.113.2')).status;
    ok('Worker : bannissement et limitation de débit appliqués aussi aux robots IA', banned.status === 403 && limited === 429, `banni ${banned.status}, débit ${limited}`);
    /* les modèles (Worker, règle WAF du README, Nginx) nomment les mêmes pages et fichiers */
    const set = name => [...(new RegExp('const ' + name + ' = new Set\\(\\[([\\s\\S]*?)\\]\\)').exec(src) || ['', ''])[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
    const same = (a, b) => [...a].sort().join() === [...new Set(b)].sort().join(), want = [...OPEN, ...files, '/robots.txt'];
    const waf = [...((/^http\.request\.uri\.path in \{(.*)\}$/m.exec(fs.readFileSync(path.join(ROOT, 'cloudflare', 'README.md'), 'utf8')) || [])[1] || '').matchAll(/"([^"]+)"/g)].map(x => x[1]);
    const ngx = [...fs.readFileSync(path.join(ROOT, 'nginx', 'alixoapp.conf'), 'utf8').matchAll(/^    (\/\S*) 1;$/gm)].map(x => x[1]).filter(x => !/^\/.+\/index\.html$/.test(x));
    const diff = [['Worker', [...set('OPEN_PAGES'), ...set('OPEN_FILES')]], ['README', waf], ['Nginx', ngx]].filter(([, l]) => !same(l, want)).map(([k]) => k);
    ok('liste blanche identique dans le Worker, la règle WAF et Nginx', !diff.length, diff.join(', '));
  }
  /* sitemap */
  const sm = await (await get('/sitemap.xml')).text();
  ok('sitemap : ni mentions légales, ni contact, ni piège, ni application', !/mentions-legales|contact\.html|piege|\/docs\//.test(sm) && /documentation\.html/.test(sm));
  /* mentions légales brutes : rien d'exploitable ; données chiffrées */
  const md = await (await get('/mentions-data.js')).text();
  ok('mentions-data.js : rien de lisible (chiffré)', /"ct":"[A-Za-z0-9+/=]{40,}"/.test(md) && !/SIREN|adresse|@alixoapp/i.test(md));
  /* défi : un vrai navigateur, un geste humain, puis les données apparaissent ; un navigateur automatisé est refusé */
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_MODULE || (fs.existsSync('/opt/node-tools/node_modules/playwright') ? '/opt/node-tools/node_modules/playwright' : 'playwright')); } catch { /* */ }
  if (pw) {
    fs.mkdirSync(path.join(__dirname, 'rapport'), { recursive: true });
    const browser = await pw.chromium.launch();
    // 1. navigateur automatisé (navigator.webdriver = true, comme Playwright par défaut)
    const p1 = await browser.newPage(); await p1.goto(base + '/mentions-legales.html'); await p1.waitForTimeout(300);
    ok('défi : navigateur automatisé refusé (navigator.webdriver)', await p1.$eval('#defi-btn', b => b.disabled) && /automatisé/.test(await p1.$eval('#defi-status', e => e.textContent)));
    const honey = await p1.$eval('a[href^="/piege/"]', a => a.getAttribute('aria-hidden') === 'true' && a.getBoundingClientRect().right < 0 && getComputedStyle(a).opacity === '0').catch(() => false);
    ok('pot de miel : lien invisible présent', honey);
    await p1.screenshot({ path: path.join(__dirname, 'rapport', 'defi-automatise.png') });
    // 2. navigateur humain simulé : webdriver masqué + geste souris → données affichées
    const ctx = await browser.newContext(); await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
    const p2 = await ctx.newPage(); await p2.goto(base + '/mentions-legales.html'); await p2.mouse.move(100, 100); await p2.mouse.move(200, 180);
    const before = await p2.content(); ok('mentions légales : HTML initial sans donnée obligatoire', !/Dénomination<\/strong> : [^'<]|000 000 000|\[adresse postale/.test(before) && (await p2.$eval('#editeur-data', e => e.hidden && !e.children.length)));
    await p2.click('#defi-btn'); await p2.waitForSelector('#editeur-data:not([hidden]) li', { timeout: 20000 });
    const shown = await p2.$eval('#editeur-data', e => e.textContent);
    ok('défi : données affichées après la preuve de travail', /Dénomination/.test(shown) && /Directeur de la publication/.test(shown));
    await p2.screenshot({ path: path.join(__dirname, 'rapport', 'defi-humain.png') });
    const p3 = await ctx.newPage(); await p3.goto(base + '/contact.html'); await p3.mouse.move(50, 50); await p3.mouse.move(60, 80); await p3.click('#defi-btn'); await p3.waitForSelector('#contact-data:not([hidden]) a', { timeout: 20000 });
    ok('contact : adresse révélée après défi, construite côté client', /@/.test(await p3.$eval('#contact-data', e => e.textContent)));
    await p3.screenshot({ path: path.join(__dirname, 'rapport', 'contact.png') });
    // tatouage
    const p4 = await ctx.newPage(); await p4.goto(base + '/documentation.html'); await p4.waitForTimeout(400);
    const zw = await p4.evaluate(() => (document.body.innerText.match(/[​‌]/g) || []).length);
    ok('tatouage : marqueurs invisibles présents dans la documentation', zw >= 5, zw + ' marqueur(s)');
    await browser.close();
  } else ok('Playwright disponible pour les tests du défi', false, 'npm i -D playwright');
  /* images : métadonnées */
  const imgDir = path.join(ROOT, 'img'); let exif = 0;
  for (const f of fs.readdirSync(imgDir)) { if (!/\.jpe?g$/i.test(f)) continue; const b = fs.readFileSync(path.join(imgDir, f)); if (b.includes(Buffer.from('Exif\0\0')) || b.includes(Buffer.from('http://ns.adobe.com/xap/'))) exif++; }
  ok('images : aucune métadonnée EXIF / XMP dans img/', exif === 0, exif + ' fichier(s)');
  /* réseau (production seulement) */
  if (target && /alixoapp\.com/.test(target)) {
    for (const ua of ['python-requests/2.31', 'curl/8.4.0', 'Scrapy/2.11']) { const r = await get('/documentation.html', { 'user-agent': ua }); ok(`réseau : ${ua} → 403 ou défi`, r.status === 403 || r.status === 429 || (r.status === 403) || [403, 429, 503].includes(r.status) || r.headers.get('cf-mitigated') === 'challenge', 'HTTP ' + r.status); }
    for (const ua of ['GPTBot/1.0', 'ClaudeBot/1.0']) {
      const o = await get('/documentation.html', { 'user-agent': ua }); ok(`réseau : ${ua} → page ouverte servie`, o.status === 200, 'HTTP ' + o.status);
      const c = await get('/cgv.html', { 'user-agent': ua }); ok(`réseau : ${ua} → page fermée refusée`, [403, 429, 503].includes(c.status) || c.headers.get('cf-mitigated') === 'challenge', 'HTTP ' + c.status);
    }
    const r = await get('/mentions-legales.html', { accept: '*/*', 'accept-language': '' }); ok('réseau : mentions légales refusées sans en-têtes de navigateur', r.status === 403, 'HTTP ' + r.status);
  }
  fs.mkdirSync(path.join(__dirname, 'rapport'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'rapport', 'resultats.json'), JSON.stringify({ base, date: new Date().toISOString(), results }, null, 2));
  console.log(`\n${results.filter(r => r.ok).length}/${results.length} tests réussis`);
  if (local) local.close();
})().catch(e => { console.error(e); process.exit(1); });
