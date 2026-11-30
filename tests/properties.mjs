#!/usr/bin/env node
/**
 * Property checks for the Whales reference build.
 *
 * Usage:
 *   CHROME_PATH=/path/to/chrome node tests/properties.mjs http://127.0.0.1:8790/index.html
 *
 * Every check encodes a bug that was fixed or an invariant the page must hold.
 * No dependencies: Node 22+ (global WebSocket) and a Chrome/Chromium binary.
 */

const URL_ARG = process.argv[2];
const CHROME = process.env.CHROME_PATH;
if (!URL_ARG || !CHROME) {
  console.error('usage: CHROME_PATH=/path/to/chrome node tests/properties.mjs <url>');
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  static async connect(wsUrl) {
    const c = new CDP(); c.n = 1; c.pending = new Map();
    c.ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { c.ws.onopen = res; c.ws.onerror = () => rej(new Error('cannot connect to devtools')); });
    c.ws.onmessage = (ev) => {
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
      if (m.id && c.pending.has(m.id)) {
        const p = c.pending.get(m.id); c.pending.delete(m.id); clearTimeout(p.t);
        m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
      }
    };
    return c;
  }
  send(method, params = {}, sessionId, ms = 30000) {
    const id = this.n++;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.pending.delete(id); rej(new Error('timeout: ' + method)); }, ms);
      this.pending.set(id, { res, rej, t });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const proc = (await import('node:child_process')).spawn(
  CHROME,
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=/tmp/whales-props-${Date.now()}`,
    '--no-first-run', '--hide-scrollbars', '--disable-gpu', '--window-size=1440,900', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] }
);

const wsUrl = await new Promise((res, rej) => {
  let buf = '';
  proc.stderr.on('data', (d) => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) res(m[1]);
  });
  setTimeout(() => rej(new Error('chrome did not start')), 15000);
});

const cdp = await CDP.connect(wsUrl);
const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
await cdp.send('Runtime.enable', {}, sessionId);
await cdp.send('Page.enable', {}, sessionId);

const go = async (width = 1440, height = 900) => {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }, sessionId);
  await cdp.send('Page.navigate', { url: URL_ARG }, sessionId);
  await sleep(900);
};

const evalv = async (expression) => {
  const ev = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (ev.exceptionDetails) throw new Error(ev.exceptionDetails.exception?.description || 'eval failed');
  return ev.result.value;
};

try {
  /* ---------- document invariants ---------- */
  await go(1440);

  const doc = await evalv(`(() => {
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
    const dup = [...new Set(ids.filter((v,i) => ids.indexOf(v) !== i))];
    const anchors = [...document.querySelectorAll('a[href^="#"]')]
      .map(a => a.getAttribute('href'))
      .filter(h => h !== '#' && !document.querySelector(h));
    const labels = [...document.querySelectorAll('input:not([type=hidden]), textarea, select')]
      .filter(e => !(e.labels && e.labels.length)).map(e => e.name || e.type);
    const imgs = [...document.images].filter(i => i.alt === null);
    const ordered = [...document.querySelectorAll('main > section')].map(s => s.id);
    const external = [...document.querySelectorAll('a[target="_blank"]')]
      .filter(a => !/noopener/.test(a.rel || '')).map(a => a.href);
    const remote = [...document.querySelectorAll('link[href^="http"], script[src^="http"], img[src^="http"]')]
      .map(e => e.href || e.src);
    const legal = (document.querySelector('.footer-legal') || {}).textContent || '';
    const required = [...document.querySelectorAll('[required]')]
      .filter(e => !e.getAttribute('aria-describedby') && e.type !== 'radio').map(e => e.name);
    return {
      h1: document.querySelectorAll('h1').length,
      main: document.querySelectorAll('main').length,
      dup, anchors, labels, imgs, ordered, external, remote, required,
      legalName: /WHALE SOLUTIONS LIMITED/.test(legal),
      legalCorp: /BC1554940/.test(legal),
      legalOffice: /1353 Ellis Street/.test(legal),
      fintrac: /N300000252/.test(legal),
      noEndorsement: /not a licence, endorsement, or approval/i.test(legal),
      noAuthorised: !/authorised by|authorized by/i.test(legal),
      h1Text: document.querySelector('h1').textContent.replace(/\\s+/g, ' ').trim()
    };
  })()`);

  check('one h1 and one main landmark', doc.h1 === 1 && doc.main === 1, `h1=${doc.h1} main=${doc.main}`);
  check('all element ids are unique', doc.dup.length === 0, doc.dup.join(','));
  check('every in-page anchor resolves', doc.anchors.length === 0, doc.anchors.join(','));
  check('every form control has a label', doc.labels.length === 0, doc.labels.join(','));
  check('every image has an alt attribute', doc.imgs.length === 0);
  check('sections are in reference order', doc.ordered.join(',') === 'top,services,relations,flow,contact', doc.ordered.join(','));
  check('external links are noopener', doc.external.length === 0, doc.external.join(','));
  check('no third-party resources', doc.remote.length === 0, doc.remote.join(','));
  check('required fields expose their error node', doc.required.length === 0, doc.required.join(','));
  check('footer carries the legal identity', doc.legalName && doc.legalCorp && doc.legalOffice);
  check('footer publishes the FINTRAC number', doc.fintrac);
  check('footer never presents registration as an endorsement', doc.noEndorsement && doc.noAuthorised);

  /* ---------- responsive invariants ---------- */
  let overflow = [];
  for (const w of [320, 390, 760, 861, 1024, 1440]) {
    await go(w, 900);
    const r = await evalv(`(() => {
      const els = [...document.querySelectorAll('main *')].filter(e => {
        const b = e.getBoundingClientRect();
        return b.width > 0 && (b.right > innerWidth + 1.5 || b.left < -1.5) && !e.closest('.honey');
      }).slice(0,3).map(e => e.tagName + '.' + [...e.classList].join('.'));
      return { over: document.documentElement.scrollWidth > innerWidth + 1, scrollW: document.documentElement.scrollWidth, els };
    })()`);
    if (r.over || r.els.length) overflow.push(`${w}px:${r.scrollW}${r.els.length ? ' ' + r.els.join('|') : ''}`);
  }
  check('no horizontal overflow at 320–1440', overflow.length === 0, overflow.join('; '));

  /* ---------- navigation invariants ---------- */
  await go(861, 900);
  const deskNav = await evalv(`(() => ({ nav: getComputedStyle(document.getElementById('site-nav')).display, menu: getComputedStyle(document.querySelector('[data-menu]')).display }))()`);
  check('desktop nav visible above 860px', deskNav.nav === 'flex' && deskNav.menu === 'none', JSON.stringify(deskNav));

  await go(390, 844);
  const menu = await evalv(`(() => {
    const b = document.querySelector('[data-menu]');
    const n = document.getElementById('site-nav');
    b.click();
    const open = { display: getComputedStyle(n).display, expanded: b.getAttribute('aria-expanded') };
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    const closed = { display: getComputedStyle(n).display, expanded: b.getAttribute('aria-expanded') };
    return { open, closed };
  })()`);
  check('mobile menu opens and reports state', menu.open.display === 'flex' && menu.open.expanded === 'true', JSON.stringify(menu.open));
  check('Escape closes the mobile menu', menu.closed.display === 'none' && menu.closed.expanded === 'false', JSON.stringify(menu.closed));

  /* ---------- service diagram motion ---------- */
  await go(1440);
  const idle = await evalv(`(() => {
    const marks = [...document.querySelectorAll('.dia-run, .dia-orbit')];
    return {
      live: document.querySelector('.cards').classList.contains('is-live'),
      animated: marks.filter(e => e.getAnimations().length).length,
      packets: marks.filter(e => e.classList.contains('dia-run')).map(e => +getComputedStyle(e).opacity)
    };
  })()`);
  check('diagrams wait until the cards are reached', !idle.live && idle.animated === 0 && idle.packets.every(o => o === 0), JSON.stringify(idle));

  const moving = await evalv(`new Promise((res) => {
    document.querySelector('.cards').scrollIntoView({ block: 'center' });
    setTimeout(() => {
      const spec = [['.dia-run-a', 4800], ['.dia-run-b', 4800], ['.dia-orbit', 14400]];
      const seen = spec.map(([sel, dur]) => {
        const a = document.querySelector(sel).getAnimations()[0];
        return { name: a ? a.animationName : 'none', ms: a ? a.effect.getTiming().duration : 0, dur };
      });
      res({
        live: document.querySelector('.cards').classList.contains('is-live'),
        ok: seen.every(s => s.name !== 'none' && s.ms === s.dur),
        detail: seen.map(s => s.name + ':' + s.ms).join(' '),
        packets: [...document.querySelectorAll('.dia-run')].map(e => +getComputedStyle(e).opacity)
      });
    }, 700);
  })`);
  check('all three marks start moving at one pace', moving.live && moving.ok && moving.packets.every(o => o > 0.5), moving.detail);

  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, sessionId);
  await go(1440);
  const calm = await evalv(`new Promise((res) => {
    document.querySelector('.cards').scrollIntoView({ block: 'center' });
    setTimeout(() => {
      const marks = [...document.querySelectorAll('.dia-run, .dia-orbit')];
      res({
        live: document.querySelector('.cards').classList.contains('is-live'),
        running: marks.filter(e => e.getAnimations().some(a => a.playState === 'running')).length,
        packets: marks.filter(e => e.classList.contains('dia-run')).map(e => +getComputedStyle(e).opacity)
      });
    }, 500);
  })`);
  await cdp.send('Emulation.setEmulatedMedia', { features: [] }, sessionId);
  check('reduced motion leaves the drawings at rest', calm.live && calm.running === 0 && calm.packets.every(o => o === 0), JSON.stringify(calm));

  /* ---------- diagram labels and drawing sets ---------- */
  await go(1440);
  const captions = await evalv(`(() => {
    const figs = [...document.querySelectorAll('.card-figure')];
    const banned = /AGREED RATE|AGREED ROUTE|SINGLE INSTRUCTION|IN-SCOPE LEG/i;
    return {
      notes: document.querySelectorAll('.dia-note').length,
      hits: figs.map(f => f.textContent).filter(t => banned.test(t))
    };
  })()`);
  check('the four caption labels are gone', captions.notes === 0 && captions.hits.length === 0, JSON.stringify(captions));

  /* ---------- footer links ---------- */
  await go(1440);
  const footer = await evalv(`(() => {
    const cols = [...document.querySelectorAll('.footer-menu-title')].map(e => e.textContent.trim());
    const links = [...document.querySelectorAll('.footer-links a')].map(a => a.textContent.trim());
    const cta = document.querySelector('.footer-cta');
    const target = cta && cta.getAttribute('href');
    const resolves = !!target && target.startsWith('#') && document.querySelector(target);
    const registry = document.querySelector('.footer-legal a[target="_blank"]');
    return { cols, links, target, resolves, registryRel: registry ? registry.rel : '' };
  })()`);
  check('footer keeps Resources and Legal columns', footer.cols.join('|') === 'Resources|Legal', footer.cols.join('|'));
  check('footer CTA resolves to the inquiry form', footer.target === '#contact' && footer.resolves, footer.target);
  check('registry link opens safely', /noopener/.test(footer.registryRel) && /noreferrer/.test(footer.registryRel), footer.registryRel);

  /* ---------- form invariants (no endpoint) ---------- */
  await go(1440);
  const empty = await evalv(`(() => {
    const f = document.querySelector('[data-form]');
    const href = location.href;
    f.requestSubmit();
    return {
      href: location.href, same: location.href === href,
      errors: [...f.querySelectorAll('.field-error')].filter(e => !e.hidden).length,
      status: f.querySelector('[data-status]').textContent,
      focus: document.activeElement.id
    };
  })()`);
  check('empty submit blocks and reports every field', empty.same && empty.errors === 5, `errors=${empty.errors}`);
  check('empty submit focuses the first invalid field', empty.focus === 'name', empty.focus);

  const valid = await evalv(`(() => {
    const f = document.querySelector('[data-form]');
    f.elements.name.value = 'Test User';
    f.elements.email.value = 'test@example.com';
    f.elements.company.value = 'Example Co';
    f.elements.message.value = 'Testing the property suite.';
    f.querySelector('input[name=topic]').checked = true;
    f.requestSubmit();
    const s = f.querySelector('[data-status]');
    return { tone: s.dataset.tone, text: s.textContent, hidden: s.hidden, reset: f.elements.name.value === '' };
  })()`);
  check('valid submit never claims a send', !valid.hidden && /nothing was sent/i.test(valid.text), valid.text.slice(0, 60));
  check('valid submit resets the form', valid.reset === true);

  const honey = await evalv(`(() => {
    const f = document.querySelector('[data-form]');
    f.elements.name.value = 'Bot';
    f.elements.email.value = 'bot@example.com';
    f.elements.company.value = 'Bot Co';
    f.elements.message.value = 'spam';
    f.querySelector('input[name=topic]').checked = true;
    f.elements.website.value = 'http://spam.example';
    const s = f.querySelector('[data-status]');
    s.hidden = true; s.textContent = '';
    f.requestSubmit();
    return { hidden: s.hidden, text: s.textContent };
  })()`);
  check('honeypot is silently dropped', honey.hidden === true && honey.text === '');

  /* ---------- assets ---------- */
  const assets = await evalv(`(async () => {
    const get = (u) => new Promise(r => { const i = new Image(); i.onload = () => r({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => r(null); i.src = u; });
    const brand = document.querySelector('.brand img');
    const rendered = brand ? Math.round(brand.getBoundingClientRect().width) : 0;
    return { hero: await get('assets/whales-waterfront.webp'), logo: await get('assets/whales-logo.png'), rendered };
  })()`);
  check('hero image has a real source', assets.hero && assets.hero.w > 1000, assets.hero && assets.hero.w + 'w');
  check(
    'logo asset is at least 2x its rendered width',
    assets.logo && assets.rendered > 0 && assets.logo.w >= assets.rendered * 2,
    `natural=${assets.logo && assets.logo.w} rendered=${assets.rendered}`
  );
} catch (err) {
  check('suite ran without throwing', false, err.message);
} finally {
  try { await cdp.send('Browser.close'); } catch {}
  await sleep(100);
  try { proc.kill('SIGKILL'); } catch {}
}

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
