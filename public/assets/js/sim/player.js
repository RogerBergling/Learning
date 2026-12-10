import { getLayout, pathFor, pctX, pctY } from './layout.js';
import { materialize, KINDS, STORES, decodeJwt, relTime, preview } from '../tokens.js';
import { md, inlineMd } from '../markdown.js';
import { icon, esc, prefersReducedMotion } from '../ui.js';

const CHANNELS = {
  front: 'front channel',
  back: 'back channel',
  cookie: 'cookie',
  attr: 'attribute call',
  internal: 'internal',
  saml: 'SAML',
  cli: 'local CLI',
  engine: 'Docker engine',
  network: 'network path',
  registry: 'registry',
  git: 'Git transport',
  ci: 'CI runner',
  deploy: 'deployment',
  host: 'host / control plane',
  storage: 'storage path',
  guest: 'process context',
  report: 'analysis',
  dns: 'DNS query',
  dnssec: 'DNSSEC',
  xfer: 'zone transfer',
  update: 'dynamic update',
};

const CHANNEL_META = {
  front: { label: 'front channel', color: 'var(--accent)' },
  back: { label: 'back channel', color: 'var(--ok)' },
  cookie: { label: 'cookie', color: 'var(--warn)' },
  attr: { label: 'attribute call', color: 'var(--accent-2)' },
  internal: { label: 'internal', color: 'var(--dim)' },
  saml: { label: 'SAML', color: 'var(--orange)' },
  cli: { label: 'local CLI', color: 'var(--accent)' },
  engine: { label: 'Docker engine', color: 'var(--ok)' },
  network: { label: 'network', color: 'var(--teal)' },
  registry: { label: 'registry', color: 'var(--accent-2)' },
  git: { label: 'Git transport', color: 'var(--orange)' },
  ci: { label: 'CI runner', color: 'var(--pink)' },
  deploy: { label: 'deployment', color: 'var(--warn)' },
  host: { label: 'ESXi host', color: 'var(--warn)' },
  storage: { label: 'storage path', color: 'var(--accent-2)' },
  guest: { label: 'guest I/O', color: 'var(--teal)' },
  report: { label: 'analysis', color: 'var(--ok)' },
  dns: { label: 'DNS query', color: 'var(--teal)' },
  dnssec: { label: 'DNSSEC', color: 'var(--accent-2)' },
  xfer: { label: 'zone transfer', color: 'var(--orange)' },
  update: { label: 'dynamic update', color: 'var(--pink)' },
};

const STORE_ICONS = {
  browser: 'browser', onegate: 'gate', frontend: 'server', backend: 'database',
  idp: 'cloud', sp: 'layers', attr: 'sparkle',
  local: 'terminal', docker: 'server', container: 'box', registry: 'cloud',
  volume: 'database', network: 'network',
  gitrepo: 'database', gitremote: 'cloud', reflog: 'clock', github: 'server', deployment: 'server',
  haproxy: 'proxy', servers: 'server', logs: 'eye', certs: 'lock',
  esxi: 'server', esxtop: 'terminal', capture: 'table', vmguest: 'box',
  datastore: 'database', vswitch: 'network', physical: 'cloud',
  dnsclient: 'terminal', resolver: 'server', internet: 'cloud', authority: 'database',
  zonedata: 'layers', dnssec: 'key', transfer: 'clock', dnslogs: 'eye', home: 'browser', parent: 'cloud', router: 'network',
  ca: 'key', agent: 'key', sshnet: 'network', bastion: 'server', sshd: 'server',
  sshaudit: 'eye', target: 'box', operator: 'terminal', relay: 'cloud',
  egress: 'network', defender: 'shield', evidence: 'eye', shellsession: 'terminal',
  engagement: 'book', recon: 'eye', edge: 'proxy', estate: 'layers', app: 'browser',
  api: 'layers', identity: 'key', ad: 'server', cloud: 'cloud', soc: 'shield',
  creds: 'key', deliverable: 'book',
  keylab: 'key', pki: 'key', trust: 'lock', endpoint: 'server', tls: 'lock',
  sshkeys: 'key', scanner: 'eye', monitor: 'eye', hsm: 'lock', cryptopolicy: 'shield',
  netlab: 'terminal', lan: 'network', wan: 'cloud', nat: 'proxy', conntrack: 'table',
  subnets: 'layers', nd: 'network', routes: 'network', firewall: 'shield', dns: 'database',
};

const STORE_ORDER = [
  'browser', 'local', 'onegate', 'docker', 'container', 'volume', 'network',
  'gitrepo', 'gitremote', 'reflog', 'github', 'registry', 'deployment',
  'haproxy', 'servers', 'certs', 'logs',
  'esxi', 'esxtop', 'capture', 'vmguest', 'datastore', 'vswitch', 'physical',
  'dnsclient', 'home', 'router', 'resolver', 'internet', 'parent', 'authority',
  'zonedata', 'dnssec', 'transfer', 'dnslogs',
  'ca', 'agent', 'sshnet', 'bastion', 'sshd', 'sshaudit',
  'operator', 'relay', 'egress', 'target', 'defender', 'evidence', 'shellsession',
  'engagement', 'recon', 'edge', 'estate', 'app', 'api', 'identity', 'ad', 'cloud',
  'soc', 'creds', 'deliverable',
  'keylab', 'pki', 'trust', 'endpoint', 'tls', 'sshkeys', 'scanner', 'monitor', 'hsm', 'cryptopolicy',
  'netlab', 'lan', 'wan', 'nat', 'conntrack', 'subnets', 'nd', 'routes', 'firewall', 'dns',
  'frontend', 'backend', 'idp', 'sp', 'attr',
];

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export class SimPlayer {
  constructor(root, scenario, opts = {}) {
    this.root = root;
    this.scenario = scenario;
    this.opts = opts;
    this.mode = scenario.variants ? (scenario.defaultMode || 'jwt') : null;
    this.layout = getLayout(scenario.layout || 'onegate');
    this.speed = 1;
    this.index = 0;
    this.playing = false;
    this.animating = false;
    this.raf = null;
    this.timer = null;
    this.vault = new Map();
    this.ctx = {
      scenarioId: scenario.id,
      now: Math.floor(Date.now() / 1000),
      iss: 'https://login.example.com/mg-local/portal',
      sub: 'a1b2c3d4-7f31-4a1e-9d2c-55e0f1a2b3c4',
      aud: 'api.orders',
      clientId: 'portal-web',
      ...(scenario.ctx || {}),
    };
    this.steps = this.pickSteps();
    this.usedActors = this.computeUsedActors();
    this.journey = this.computeJourney();
    this.selectedToken = null;
    this.tab = 'explain';
    this.build();
    this.bind();
    this.go(0, false, true);
  }

  /* ------------------------------------------------------------------ data */

  pickSteps() {
    const s = this.scenario;
    if (s.variants) {
      const v = s.variants[this.mode] || s.variants[Object.keys(s.variants)[0]];
      return v.steps.map((x) => ({ ...x }));
    }
    return s.steps.map((x) => ({ ...x }));
  }

  computeUsedActors() {
    const used = new Set(this.scenario.nodes || []);
    for (const st of this.steps) {
      used.add(st.from);
      used.add(st.to);
    }
    return used;
  }

  computeJourney() {
    const events = [];
    const initial = this.scenario.variants?.[this.mode]?.initial || this.scenario.initial || {};
    for (const [store, items] of Object.entries(initial)) {
      for (const item of items) events.push({ step: -1, store, item, op: 'add' });
    }
    const addEvents = (stepIndex) => {
      for (const op of this.steps[stepIndex].vault || []) {
        if (op.add) events.push({ step: stepIndex, store: op.store, item: op.add, op: 'add' });
        if (op.del) events.push({ step: stepIndex, store: op.store, item: { id: op.del }, op: 'del' });
      }
    };
    for (let i = 0; i < this.steps.length; i++) addEvents(i);
    const groups = new Map();
    for (const e of events) {
      if (!e.item.id) continue;
      if (!groups.has(e.item.id)) groups.set(e.item.id, { id: e.item.id, name: '', kind: '', stores: [], first: null, last: null });
      const g = groups.get(e.item.id);
      if (e.op === 'add') {
        g.name = e.item.name || g.name;
        g.kind = e.item.kind || g.kind;
        if (!g.stores.includes(e.store)) g.stores.push(e.store);
        if (g.first === null) g.first = { step: e.step, store: e.store };
        g.last = { step: e.step, store: e.store, removed: false };
      } else if (g.first) {
        g.last = { step: e.step, store: e.store, removed: true };
      }
    }
    return [...groups.values()].sort((a, b) => (a.first?.step ?? 0) - (b.first?.step ?? 0));
  }

  recomputeVault(upto) {
    const v = new Map();
    for (const st of Object.keys(STORES)) v.set(st, new Map());
    const initial = this.scenario.variants?.[this.mode]?.initial || this.scenario.initial || {};
    for (const [store, items] of Object.entries(initial)) {
      if (!v.has(store)) v.set(store, new Map());
      for (const it of items) {
        const m = materialize(it, this.ctx);
        v.get(store).set(m.id, m);
      }
    }
    for (let i = 0; i <= upto; i++) {
      for (const op of this.steps[i].vault || []) {
        if (!v.has(op.store)) v.set(op.store, new Map());
        const store = v.get(op.store);
        if (op.clearStore) store.clear();
        if (op.del) store.delete(op.del);
        if (op.add) {
          const m = materialize(op.add, this.ctx);
          store.set(m.id, m);
        }
      }
    }
    return v;
  }

  /* ------------------------------------------------------------------- DOM */

  build() {
    const s = this.scenario;
    const guideNote = (s.notes || []).find((n) => !/^\*\*Manual caveat/i.test(n)) || (s.notes || [])[0];
    const guideTrap = (s.pitfalls || [])[0];
    const modeControl = s.variants
      ? `<div class="seg" role="group" aria-label="Token format">
           ${Object.entries(s.variants).map(([k, v]) =>
             `<button type="button" data-mode="${k}" aria-pressed="${k === this.mode ? 'true' : 'false'}" class="${k === this.mode ? 'active' : ''}">${esc(v.label || k)}</button>`).join('')}
         </div>`
      : '';

    this.root.innerHTML = `
      <div class="controls">
        <button class="btn btn-icon" data-act="reset" title="Restart (R)" aria-label="Restart">${icon('reset', 17)}</button>
        <button class="btn btn-icon" data-act="prev" title="Previous step (←)" aria-label="Previous step">${icon('prev', 15)}</button>
        <button class="btn btn-primary" data-act="play" title="Play / pause (Space)">${icon('play', 15)}<span data-play-label>Play</span></button>
        <button class="btn btn-icon" data-act="next" title="Next step (→)" aria-label="Next step">${icon('next', 15)}</button>
        <span class="counter" data-counter aria-live="polite">1 / ${this.steps.length}</span>
        <span class="spacer"></span>
        ${modeControl}
        <label>Speed
          <select class="control-select" data-speed>
            ${[['0.6', '0.6×'], ['1', '1×'], ['1.6', '1.6×'], ['2.4', '2.4×']].map(([value, label]) =>
              `<option value="${value}"${Number(value) === this.speed ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="progress-track"><div class="progress-fill" data-progress></div></div>

      <div class="sim-shell">
        <div class="sim-main">
          <div class="stage-wrap">
            <div class="stage-scroll">
              <div class="stage" data-stage>
                <div class="stage-grid"></div>
                <svg class="wires" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true" data-wires></svg>
                ${this.renderNodes()}
                <div class="packets" data-packets></div>
              </div>
            </div>
            <div class="stage-legend">
              ${this.legendHtml()}
              <span style="margin-left:auto">${this.scenario.topic === 'onegate' ? 'access &amp; refresh tokens never travel in the front channel' : 'artifacts and configuration flow through the selected channel'}</span>
            </div>
          </div>

          <div class="panel">
            <div class="tabs" role="tablist" aria-label="Scenario panels">
              <button class="tab active" id="tab-explain" data-tab="explain" role="tab" aria-selected="true" aria-controls="panel-explain" tabindex="0">Explain</button>
              <button class="tab" id="tab-wire" data-tab="wire" role="tab" aria-selected="false" aria-controls="panel-wire" tabindex="-1">Wire</button>
              <button class="tab" id="tab-tokens" data-tab="tokens" role="tab" aria-selected="false" aria-controls="panel-tokens" tabindex="-1">${this.scenario.topic === 'onegate' ? 'Tokens' : 'Artifacts'} <span class="tab-dot"></span></button>
              <button class="tab" id="tab-setup" data-tab="setup" role="tab" aria-selected="false" aria-controls="panel-setup" tabindex="-1">Setup</button>
              <button class="tab" id="tab-risks" data-tab="risks" role="tab" aria-selected="false" aria-controls="panel-risks" tabindex="-1">Watch out</button>
            </div>
            <div class="tab-body">
              <div class="tab-panel active" id="panel-explain" data-panel="explain" role="tabpanel" aria-labelledby="tab-explain"></div>
              <div class="tab-panel" id="panel-wire" data-panel="wire" role="tabpanel" aria-labelledby="tab-wire"></div>
              <div class="tab-panel" id="panel-tokens" data-panel="tokens" role="tabpanel" aria-labelledby="tab-tokens"></div>
              <div class="tab-panel" id="panel-setup" data-panel="setup" role="tabpanel" aria-labelledby="tab-setup"></div>
              <div class="tab-panel" id="panel-risks" data-panel="risks" role="tabpanel" aria-labelledby="tab-risks"></div>
            </div>
          </div>
        </div>

        <div class="sim-rail">
          <div class="rail-card guide-card">
            <div class="rail-head"><h3>Scenario guide</h3><span class="rail-hint">start here</span></div>
            <div class="scenario-guide">
              <p class="guide-summary">${inlineMd(s.summary)}</p>
              <div class="guide-meta">
                <span class="pill ${s.level === 'advanced' ? 'violet' : 'accent'}">${s.level === 'advanced' ? 'Advanced' : 'Core'}</span>
                <span class="pill">${this.steps.length} hops</span>
                <span class="pill">${s.minutes} min</span>
              </div>
              ${guideNote ? `<details class="guide-note"><summary>One thing to remember</summary><p>${inlineMd(guideNote)}</p></details>` : ''}
              ${guideTrap ? `<details class="guide-note"><summary>First thing to watch out for</summary><p>${inlineMd(guideTrap)}</p></details>` : ''}
              <button class="btn btn-sm" type="button" data-act="watch">${icon('alert', 13)} Open Watch out</button>
            </div>
          </div>
          <div class="rail-card">
            <div class="rail-head"><h3>Live artifact vault</h3><span class="rail-hint">where state lives</span></div>
            <div class="vault" data-vault></div>
          </div>
          <div class="rail-card">
            <div class="rail-head"><h3>Steps</h3><span class="rail-hint">${this.steps.length} hops</span></div>
            <div class="steplist" data-steplist></div>
          </div>
        </div>
      </div>
    `;

    this.$stage = this.q('[data-stage]');
    this.$wires = this.q('[data-wires]');
    this.$packets = this.q('[data-packets]');
    this.$vault = this.q('[data-vault]');
    this.$steplist = this.q('[data-steplist]');
    this.$progress = this.q('[data-progress]');
    this.$counter = this.q('[data-counter]');
    this.$playLabel = this.q('[data-play-label]');
    this.$playBtn = this.q('[data-act="play"]');
    this.wireEls = new Map();

    this.renderStepList();
    this.buildConfig();
  }

  q(sel) { return this.root.querySelector(sel); }
  qa(sel) { return [...this.root.querySelectorAll(sel)]; }

  legendHtml() {
    const used = [...new Set(this.steps.map((step) => step.channel || 'front'))];
    return used.map((channel) => {
      const meta = CHANNEL_META[channel] || CHANNEL_META.front;
      return `<span><i class="lg-dot" style="background:${meta.color}"></i>${esc(meta.label)}</span>`;
    }).join('');
  }

  storeLabel(store) {
    return this.scenario.storeLabels?.[store] || STORES[store]?.label || store;
  }

  actorName(id) {
    const custom = this.scenario.nodeLabels?.[id];
    if (custom?.name) return custom.name;
    if (this.layout.nodes?.[id]) return this.layout.nodes[id].name;
    for (const group of this.layout.groups || []) {
      if (group.id === id) return group.name;
      if (group.subnodes?.[id]) return `${group.name} · ${group.subnodes[id].name}`;
    }
    return id;
  }

  renderNodes() {
    const node = (id, n) => {
      const custom = this.scenario.nodeLabels?.[id] || {};
      const r = n.rect;
      return `<div class="node" data-node="${id}" style="left:${pctX(r.x)}%;top:${pctY(r.y)}%;width:${(r.w / 10)}%;height:${(r.h / 6)}%">
        <div class="node-pulse"></div>
        <div class="node-icon">${icon(n.icon || 'server', 26)}</div>
        <div class="node-name">${esc(custom.name || n.name)}</div>
        <div class="node-sub">${esc(custom.sub || n.sub)}</div>
      </div>`;
    };

    const subnode = (id, sn, group) => {
      const custom = this.scenario.nodeLabels?.[id] || {};
      const left = ((sn.x - group.rect.x) / group.rect.w + 0.5) * 100;
      const top = ((sn.y - group.rect.y) / group.rect.h + 0.5) * 100;
      return `<div class="subnode" data-node="${id}" style="left:${left}%;top:${top}%">
        <span class="sn-dot"></span>
        <span class="sn-name">${esc(custom.name || sn.name)}</span>
        <span class="sn-sub">${esc(custom.sub || sn.sub)}</span>
      </div>`;
    };

    const group = (g) => {
      const custom = this.scenario.nodeLabels?.[g.id] || {};
      return `<div class="og-box actor-group" data-node="${g.id}" style="left:${pctX(g.rect.x)}%;top:${pctY(g.rect.y)}%;width:${g.rect.w / 10}%;height:${g.rect.h / 6}%">
        <div class="og-title">${esc(custom.name || g.name)} <span>${esc(custom.sub || g.sub || '')}</span></div>
        ${Object.entries(g.subnodes || {}).map(([id, sn]) => subnode(id, sn, g)).join('')}
        <div class="og-foot">${esc(custom.footer || g.footer || '')}</div>
      </div>`;
    };

    return [
      ...Object.entries(this.layout.nodes || {}).map(([id, n]) => node(id, n)),
      ...(this.layout.groups || []).map(group),
    ].join('');
  }

  renderStepList() {
    this.$steplist.innerHTML = this.steps.map((st, i) => {
      const from = this.actorName(st.from), to = this.actorName(st.to);
      return `<button class="step-item" data-step="${i}" title="${esc(from)} → ${esc(to)}">
        <span class="si-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="si-main">
          <span class="si-label">${esc(st.badge || st.detail.slice(0, 40) + '…')}</span>
          <span class="si-hop">${esc(from)} → ${esc(to)}</span>
        </span>
      </button>`;
    }).join('');
  }

  buildConfig() {
    const s = this.scenario;
    const cfgHtml = (s.config || []).map((c) => `
      <div class="config-card">
        <h5>${esc(c.title)}</h5>
        <ul>${c.items.map((i) => `<li>${inlineMd(i)}</li>`).join('')}</ul>
      </div>`).join('');
    this.q('[data-panel="setup"]').innerHTML = `
      <p class="dim" style="font-size:.78rem;margin-top:0">${esc(s.configNote || (s.topic === 'onegate'
        ? 'Menu paths follow the OneGate Administration Manual. Labels can differ slightly between versions.'
        : 'Configuration and command values are simulated teaching examples. Validate them against your exact version before using them on a real system.'))}</p>
      ${cfgHtml || '<p class="muted">No configuration notes for this scenario.</p>'}
      ${(s.notes || []).length ? `<h4 style="font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);margin:1.2rem 0 .5rem">Design notes</h4>
        <ul class="prose" style="font-size:.82rem;padding-left:1.1rem">${s.notes.map((n) => `<li>${inlineMd(n)}</li>`).join('')}</ul>` : ''}
    `;

  }

  renderRisks(step) {
    const s = this.scenario;
    const ch = step.channel || 'front';
    const checks = s.id === 'openid-federation' && ch === 'back'
      ? ['Fetch only from an allow-listed entity host over HTTPS; set timeouts and response-size limits.', 'Validate `typ`, `alg`/`kid`, signature, `iss`/`sub` linkage, key binding and `iat`/`exp`.', 'Do not follow arbitrary `authority_hints` from an untrusted request.']
      : s.id === 'openid-federation' && ch === 'internal'
        ? ['Validate the complete chain to the pinned Trust Anchor, not just the leaf signature.', 'Apply metadata policy, then check the resolved `redirect_uris` and client authentication method.', 'Cache only until the earliest `exp`; re-resolve after key rollover.']
        : channelChecks(step, s.topic);
    const onegateProduction = (s.topic || 'onegate') === 'onegate'
      ? [
        'Every redirect URI is registered exactly, or inside a deliberately narrow prefix whitelist.',
        'Issuer, audience and token type are checked by every consumer.',
        'Secrets and refresh tokens stay server-side; nothing sensitive is logged.',
        'Where sessions exist, logout ends the local session, the OP/partner session and downstream sessions.',
        'Failure paths are tested: timeout, bad signature, unknown user, expired token.',
      ]
      : [];
    const production = [
      ...onegateProduction,
      ...(s.productionChecks || []),
    ];
    this.q('[data-panel="risks"]').innerHTML = `
      <div class="callout"><strong>Read this after the animation.</strong> Start with the current hop, then check the traps and the production list.</div>
      <div class="watch-block">
        <h5>Troubleshooting this hop</h5>
        <p class="watch-hop">${esc(this.actorName(step.from))} → ${esc(this.actorName(step.to))} <span class="pill">${esc(CHANNELS[ch] || ch)}</span></p>
        <ul class="checklist">${checks.map((c) => `<li>${inlineMd(c)}</li>`).join('')}</ul>
      </div>
      <div class="watch-block">
        <h5>Common traps in this flow</h5>
        ${(s.pitfalls || []).map((p) => `<div class="callout danger">${inlineMd(p)}</div>`).join('') || '<p class="muted">Nothing specific.</p>'}
      </div>
      <div class="watch-block">
        <h5>Before production</h5>
        <ul class="checklist">${production.map((c) => `<li>${inlineMd(c)}</li>`).join('')}</ul>
      </div>
    `;
  }

  /* --------------------------------------------------------------- controls */

  bind() {
    this.root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'play') this.togglePlay();
        if (a === 'next') { this.playing = false; this.go(this.index + 1, true); }
        if (a === 'prev') { this.playing = false; this.go(this.index - 1, true); }
        if (a === 'reset') { this.playing = false; this.go(0, false, true); }
        if (a === 'replay') { this.playing = true; this.go(0, true); }
        if (a === 'watch') { this.setTab('risks'); }
        return;
      }
      const step = e.target.closest('[data-step]');
      if (step) { this.playing = false; this.go(Number(step.dataset.step), true); return; }

      const tab = e.target.closest('[data-tab]');
      if (tab) { this.setTab(tab.dataset.tab); return; }

      const chip = e.target.closest('[data-token-store]');
      if (chip) { this.selectToken(chip.dataset.tokenStore, chip.dataset.tokenId); return; }

      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn && modeBtn.dataset.mode !== this.mode) {
        this.mode = modeBtn.dataset.mode;
        this.steps = this.pickSteps();
        this.usedActors = this.computeUsedActors();
        this.journey = this.computeJourney();
        this.vault = new Map();
        this.selectedToken = null;
        this.playing = false;
        // Root listeners stay attached; build() only replaces the inner markup.
        this.build();
        this.go(0, false, true);
        return;
      }

      const tokBtn = e.target.closest('[data-inspect]');
      if (tokBtn) {
        this.selectedToken = { store: tokBtn.dataset.inspect, id: tokBtn.dataset.id };
        this.setTab('tokens');
        this.renderTokenPanel();
      }
    });

    this.root.addEventListener('change', (e) => {
      if (e.target.matches('[data-speed]')) this.speed = Number(e.target.value);
    });

    // Standard roving-tabindex keyboard behaviour for the tab strip.
    this.root.addEventListener('keydown', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (!tab) return;
      const tabs = this.qa('[data-tab]');
      const index = tabs.indexOf(tab);
      if (index < 0) return;
      let next = null;
      if (e.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      next.focus();
      this.setTab(next.dataset.tab);
    });

    this.onKey = (e) => {
      if (!document.body.contains(this.root)) return;
      const t = e.target;
      const closest = (sel) => (t && typeof t.closest === 'function' ? t.closest(sel) : null);
      // Never take over text editing or native form controls.
      if (closest('input, select, textarea, [contenteditable="true"]')) return;
      if (e.key === ' ') {
        // Let a focused button, link, summary or details handle Space itself.
        if (closest('button, a, summary, details')) return;
        e.preventDefault();
        this.togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.playing = false;
        this.go(this.index + 1, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.playing = false;
        this.go(this.index - 1, true);
      } else if (e.key.toLowerCase() === 'r') {
        this.playing = false;
        this.go(0, false, true);
      }
    };
    document.addEventListener('keydown', this.onKey);
  }

  togglePlay() {
    if (this.playing) {
      this.playing = false;
      this.clearTimers();
      this.updatePlayButton();
      return;
    }
    const atStart = this.index <= 0;
    this.playing = true;
    this.updatePlayButton();
    if (this.index >= this.steps.length - 1) this.index = -1;
    this.go(atStart ? 0 : this.index + 1, true);
  }

  updatePlayButton() {
    if (!this.$playBtn) return;
    this.$playBtn.innerHTML = this.playing ? `${icon('pause', 14)}<span data-play-label>Pause</span>` : `${icon('play', 14)}<span data-play-label>Play</span>`;
    this.$playBtn.setAttribute('aria-label', this.playing ? 'Pause simulation' : 'Play simulation');
    this.$playLabel = this.q('[data-play-label]');
  }

  clearTimers() {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.timer) clearTimeout(this.timer);
    this.raf = null;
    this.timer = null;
    this.animating = false;
    // A packet animation that is interrupted would otherwise leave its DOM
    // element frozen on the stage forever.
    this.$packets?.querySelectorAll('.packet').forEach((el) => el.remove());
  }

  destroy() {
    this.clearTimers();
    document.removeEventListener('keydown', this.onKey);
  }

  /* ------------------------------------------------------------- rendering */

  go(target, animate = true, reset = false) {
    const i = Math.max(0, Math.min(this.steps.length - 1, target));
    this.clearTimers();
    if (reset) this.index = 0;
    else this.index = i;
    this.updatePlayButton();
    const step = this.steps[this.index];

    this.updateVault(this.index);
    this.updateNodes(step);
    this.updateStepList();
    this.updateProgress();
    this.renderPanels(step);
    this.renderWire(step, animate);

    if (this.playing) {
      const dwell = (this.animating ? 1500 / this.speed : 0) + 900 / this.speed;
      this.timer = setTimeout(() => {
        if (!this.playing) return;
        if (this.index >= this.steps.length - 1) {
          this.playing = false;
          this.updatePlayButton();
          return;
        }
        this.go(this.index + 1, true);
      }, dwell);
    }
  }

  updateProgress() {
    const p = ((this.index + 1) / this.steps.length) * 100;
    this.$progress.style.width = `${p}%`;
    this.$counter.textContent = `${this.index + 1} / ${this.steps.length}`;
    this.qa('[data-act="prev"]').forEach((b) => (b.disabled = this.index === 0));
    this.qa('[data-act="next"]').forEach((b) => (b.disabled = this.index === this.steps.length - 1));
  }

  updateStepList() {
    this.qa('[data-step]').forEach((el) => {
      const i = Number(el.dataset.step);
      const active = i === this.index;
      el.classList.toggle('active', active);
      el.classList.toggle('done', i < this.index);
      if (active) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
    });
    const active = this.$steplist.querySelector('.step-item.active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  updateNodes(step) {
    const active = new Set([step.from, step.to]);
    if (step.channel === 'internal' && step.from === step.to) active.add(step.from);
    const groupIds = (this.layout.groups || []).map((g) => g.id);
    const groupActive = (id) => [...active].some((a) => a === id || a.startsWith(`${id}.`));
    this.qa('[data-node]').forEach((el) => {
      const id = el.dataset.node;
      const isActive = active.has(id) || groupIds.some((gid) => id === gid && groupActive(gid));
      const isTarget = step.to === id;
      el.classList.toggle('is-active', isActive);
      el.classList.toggle('is-target', isTarget && isActive);
      if (!el.classList.contains('og-box')) {
        el.classList.toggle('is-idle', !this.usedActors.has(id));
      }
    });
  }

  updateVault(upto) {
    const prev = this.vault;
    this.vault = this.recomputeVault(upto);
    const newKeys = new Set();
    for (const [store, items] of this.vault) {
      const old = prev.get(store);
      for (const id of items.keys()) if (!old || !old.has(id)) newKeys.add(`${store}:${id}`);
    }
    this.renderVault(newKeys);
  }

  renderVault(newKeys) {
    const focus = this.steps[this.index]?.vault?.map((o) => o.store) || [];
    const always = this.scenario.stores
      || ((this.scenario.topic || 'onegate') === 'onegate' ? ['browser', 'onegate'] : []);
    const stores = STORE_ORDER.filter((st) => {
      return always.includes(st)
        || this.vault.get(st)?.size > 0
        || (this.scenario.nodes || []).includes(st);
    });
    this.$vault.innerHTML = stores.map((st) => {
      const items = this.vault.get(st) || new Map();
      const list = [...items.values()];
      const chips = list.length
        ? list.map((it) => {
            const k = KINDS[it.kind] || KINDS.opaque;
            const isNew = newKeys.has(`${st}:${it.id}`);
            return `<button class="vchip ${k.cls}" data-token-store="${st}" data-token-id="${it.id}"
              aria-label="${esc(this.storeLabel(st))}: ${esc(it.name)}"
              title="${esc(it.name)} — ${esc(it.meta || '')}" style="${isNew ? '' : 'animation:none'}">
              <span class="vc-dot"></span>${esc(k.chip)}${it.secret ? ' 🔒' : ''}</button>`;
          }).join('')
        : '<span class="vault-empty">empty</span>';
      return `<div class="vault-store ${focus.includes(st) ? 'is-focus' : ''} ${list.length ? '' : 'is-empty'}" data-store="${st}">
        <div class="vs-head">${icon(STORE_ICONS[st] || 'server', 13)}<span>${esc(this.storeLabel(st))}</span><span class="vs-count">${list.length}</span></div>
        <div class="vault-items">${chips}</div>
      </div>`;
    }).join('');
  }

  renderWire(step, animate) {
    const channelClasses = ['front', 'back', 'cookie', 'attr', 'internal', 'saml', 'cli', 'engine', 'network', 'registry', 'git', 'ci', 'deploy', 'host', 'storage', 'guest', 'report', 'dns', 'dnssec', 'xfer', 'update'].map((c) => `ch-${c}`);
    // fade everything, then bring the current hop to the front
    for (const p of this.wireEls.values()) {
      p.classList.remove('is-active', ...channelClasses);
      p.classList.add('is-done');
    }
    const key = `${step.from}->${step.to}`;
    let path = this.wireEls.get(key);
    if (!path) {
      const ns = 'http://www.w3.org/2000/svg';
      path = document.createElementNS(ns, 'path');
      path.setAttribute('d', pathFor(step.from, step.to, this.layout).d);
      path.setAttribute('class', 'wire');
      path.setAttribute('vector-effect', 'non-scaling-stroke');
      this.$wires.appendChild(path);
      this.wireEls.set(key, path);
    }
    path.classList.remove('is-done');
    path.classList.add('is-active', `ch-${step.channel || 'front'}`);
    // move to top of the SVG paint order
    this.$wires.appendChild(path);

    this.animating = false;
    const isSelf = step.from === step.to;
    if (!animate || isSelf) {
      if (isSelf && step.from) this.pulseSelf(step.from, step.badge);
      return;
    }
    this.animating = true;
    this.animatePacket(path, step);
  }

  animatePacket(path, step) {
    const reduced = prefersReducedMotion();
    const dur = reduced ? 0 : 1550 / this.speed;
    const total = path.getTotalLength();
    const packet = document.createElement('div');
    packet.className = `packet ch-${step.channel || 'front'}`;
    packet.innerHTML = `<span class="pk-dot"></span>${esc(step.badge || '')}`;
    this.$packets.appendChild(packet);

    if (!dur) {
      const pt = path.getPointAtLength(total);
      packet.style.left = `${pctX(pt.x)}%`;
      packet.style.top = `${pctY(pt.y)}%`;
      this.ripple(pt.x, pt.y, step.channel);
      setTimeout(() => packet.remove(), 400);
      this.animating = false;
      return;
    }

    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const pt = path.getPointAtLength(total * easeInOut(p));
      packet.style.left = `${pctX(pt.x)}%`;
      packet.style.top = `${pctY(pt.y)}%`;
      if (p < 1) {
        this.raf = requestAnimationFrame(tick);
      } else {
        this.ripple(pt.x, pt.y, step.channel);
        setTimeout(() => packet.remove(), 320);
        this.animating = false;
      }
    };
    this.raf = requestAnimationFrame(tick);
  }

  pulseSelf(nodeId, label) {
    const el = this.root.querySelector(`[data-node="${nodeId}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const stage = this.$stage.getBoundingClientRect();
    const chip = document.createElement('div');
    chip.className = 'packet ch-internal';
    chip.style.left = `${((r.left - stage.left + r.width / 2) / stage.width) * 100}%`;
    chip.style.top = `${((r.top - stage.top + r.height / 2) / stage.height) * 100}%`;
    chip.innerHTML = `<span class="pk-dot"></span>${esc(label || 'processing')}`;
    this.$packets.appendChild(chip);
    setTimeout(() => chip.remove(), 1200);
  }

  ripple(x, y, channel) {
    const el = document.createElement('div');
    el.className = `ripple ch-${channel || 'front'}`;
    el.style.left = `${pctX(x)}%`;
    el.style.top = `${pctY(y)}%`;
    this.$packets.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  /* ---------------------------------------------------------------- panels */

  setTab(name) {
    this.tab = name;
    this.qa('[data-tab]').forEach((t) => {
      const active = t.dataset.tab === name;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      t.tabIndex = active ? 0 : -1;
    });
    this.qa('[data-panel]').forEach((p) => p.classList.toggle('active', p.dataset.panel === name));
    if (name === 'tokens') this.renderTokenPanel();
  }

  /** Jump straight to a credential from the live vault. */
  selectToken(store, id) {
    this.selectedToken = { store, id };
    this.setTab('tokens');
  }

  renderPanels(step) {
    this.renderExplain(step);
    this.renderWirePanel(step);
    this.renderTokenPanel();
    this.renderRisks(step);
    this.qa('[data-panel]').forEach((p) => p.classList.toggle('active', p.dataset.panel === this.tab));
    this.qa('[data-tab]').forEach((t) => {
      const active = t.dataset.tab === this.tab;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      t.tabIndex = active ? 0 : -1;
    });
  }

  renderExplain(step) {
    const from = this.actorName(step.from), to = this.actorName(step.to);
    const ch = CHANNELS[step.channel || 'front'];
    const done = this.index === this.steps.length - 1;
    const tags = (step.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('');
    const journey = this.journeyTable();

    this.q('[data-panel="explain"]').innerHTML = `
      <div class="explain-step">
        <div class="explain-badge">
          <span class="eb-num">${String(this.index + 1).padStart(2, '0')}</span>
          <span class="eb-line"></span>
        </div>
        <div class="explain-body">
          <h4>${esc(step.badge || 'Step')}</h4>
          <div class="hop">
            <span>${esc(from)}</span><span class="arrow">→</span><span>${esc(to)}</span>
            <span class="pill">${esc(ch)}</span>
          </div>
          <div class="detail">${md(step.detail || '')}</div>
          <div class="channel-rule"><span class="cr-label">What to notice</span>${inlineMd(channelRule(step, this.scenario.topic))}</div>
          ${tags ? `<div class="tag-row">${tags}</div>` : ''}
        </div>
      </div>
      ${done ? `<div class="complete-banner">${icon('check', 18)}<span><strong>Flow complete.</strong> Replay it from the top, or open the Tokens tab to inspect what was left behind.</span>
        <button class="btn btn-sm" data-act="replay">Replay</button></div>` : ''}
      <details style="margin-top:1rem">
        <summary style="cursor:pointer;font-size:.78rem;color:var(--muted)">${this.scenario.topic === 'onegate' ? 'Token journey' : 'Artifact journey'} in this scenario (issued → stored → gone)</summary>
        <div style="margin-top:.6rem">${journey}</div>
      </details>
    `;
  }

  journeyTable() {
    if (!this.journey.length) return '<p class="dim" style="font-size:.78rem">This scenario has no stateful tokens.</p>';
    const rows = this.journey.map((g) => {
      const k = KINDS[g.kind] || KINDS.opaque;
      const first = g.first ? (g.first.step < 0 ? 'at start' : `step ${g.first.step + 1} · ${this.storeLabel(g.first.store)}`) : '—';
      const stores = g.stores.map((s) => this.storeLabel(s)).join(' → ') || '—';
      const last = g.last
        ? g.last.removed ? `removed at step ${g.last.step + 1}` : 'still present at the end'
        : '—';
      return `<tr>
        <td><span class="vchip ${k.cls}" style="animation:none;cursor:default"><span class="vc-dot"></span>${esc(k.chip)}</span><br><span style="font-size:.72rem">${esc(g.name || '')}</span></td>
        <td>${esc(first)}</td>
        <td class="mono">${esc(stores)}</td>
        <td>${esc(last)}</td>
      </tr>`;
    }).join('');
    return `<table class="journey-table">
      <thead><tr><th>${this.scenario.topic === 'onegate' ? 'Token / credential' : 'Artifact / state'}</th><th>Appears</th><th>Lives in</th><th>Ends</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  }

  renderWirePanel(step) {
    const http = step.http;
    let html = '';
    if (http?.req) html += `<p class="code-label">Request</p><pre class="code-block">${highlightHttp(esc(http.req))}</pre>`;
    if (http?.res) html += `<p class="code-label">Response</p><pre class="code-block">${highlightHttp(esc(http.res))}</pre>`;
    if (!html) {
      html = `<div class="callout"><strong>No HTTP on this hop.</strong> ${
        step.channel === 'internal'
          ? 'This is processing inside OneGate — a policy check, a lookup, a decision.'
          : 'This transfer is shown conceptually; not every hop has a request/response pair worth showing.'
      }</div>`;
    }
    html += `<p class="dim" style="font-size:.72rem;margin:.2rem 0 0">Values and paths are illustrative. Tokens are truncated; inspect them in the Tokens tab.</p>`;
    this.q('[data-panel="wire"]').innerHTML = html;
  }

  renderTokenPanel() {
    const all = [];
    for (const [store, items] of this.vault) for (const it of items.values()) all.push({ store, it });
    if (!all.length) {
      this.q('[data-panel="tokens"]').innerHTML = '<p class="muted">No credentials or artifacts exist at this point in the flow — which is often exactly the point.</p>';
      return;
    }
    if (!this.selectedToken || !all.some((x) => x.store === this.selectedToken.store && x.it.id === this.selectedToken.id)) {
      this.selectedToken = { store: all[0].store, id: all[0].it.id };
    }
    const sel = all.find((x) => x.store === this.selectedToken.store && x.it.id === this.selectedToken.id);
    const list = all.map(({ store, it }) => {
      const k = KINDS[it.kind] || KINDS.opaque;
      const active = store === this.selectedToken.store && it.id === this.selectedToken.id;
      return `<button data-inspect="${store}" data-id="${it.id}" class="${active ? 'active' : ''}">
        <span class="ts-store">${esc(this.storeLabel(store))}</span>${esc(it.name)}
      </button>`;
    }).join('');

    this.q('[data-panel="tokens"]').innerHTML = `
      <div class="token-layout">
        <div>
          ${this.inspect(sel.it)}
        </div>
        <div class="token-select">${list}</div>
      </div>
    `;
  }

  inspect(item) {
    const k = KINDS[item.kind] || KINDS.opaque;
    const head = `<div style="display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.5rem">
        <span class="vchip ${k.cls}" style="animation:none;cursor:default"><span class="vc-dot"></span>${esc(k.chip)}</span>
        <strong style="font-size:.85rem">${esc(item.name)}</strong>
        <span class="dim" style="font-size:.72rem">${esc(item.meta || '')}</span>
      </div>`;

    if (item.kind === 'jwt' || item.kind === 'id' || item.kind === 'statement') {
      const d = decodeJwt(item.value);
      const [h, p, s] = item.value.split('.');
      const raw = `<div class="jwt-raw"><b>${esc(h)}</b>.<i>${esc(p)}</i>.<u>${esc(s)}</u></div>`;
      const claimRows = Object.entries(d?.payload || {}).map(([key, val]) => {
        const isTime = key === 'exp' || key === 'iat' || key === 'nbf' || key === 'auth_time';
        const rendered = typeof val === 'object' ? esc(JSON.stringify(val)) : esc(String(val));
        return `<dt>${esc(key)}</dt><dd>${rendered}${isTime ? ` <span class="dim" style="font-size:.7rem">(${esc(relTime(val))})</span>` : ''}</dd>`;
      }).join('');
      return `${head}${raw}
        <div class="jwt-part"><div class="jp-label"><span>Header</span><span>base64url → JSON</span></div>
          <pre class="code-block" style="margin:.2rem 0 0">${esc(JSON.stringify(d?.header || {}, null, 2))}</pre></div>
        <div class="jwt-part"><div class="jp-label"><span>Payload</span><span>${Object.keys(d?.payload || {}).length} claims</span></div>
          <pre class="code-block" style="margin:.2rem 0 0">${esc(JSON.stringify(d?.payload || {}, null, 2))}</pre></div>
        <dl class="kv" style="margin-top:.4rem">${claimRows}</dl>
        <div class="callout" style="margin-top:.7rem"><strong>Signature is not verified here.</strong> ${item.kind === 'statement' ? 'A federation statement is trusted only after the complete trust chain, key binding and metadata policy validate.' : 'In a real system the API verifies it with the issuer\'s public key (JWKS).'} These values are simulated for teaching, not valid credentials.</div>`;
    }

    if (item.kind === 'saml') {
      return `${head}<pre class="code-block" style="max-height:340px">${esc(item.value)}</pre>
        <div class="callout"><strong>Signed XML.</strong> The signature covers the assertion (and/or the response). Validation also checks Audience, Destination, NotBefore/NotOnOrAfter and replay.</div>`;
    }

    if (item.kind === 'jwk' || item.kind === 'claims') {
      return `${head}<pre class="code-block">${esc(item.value)}</pre>`;
    }

    if (item.kind === 'opaque') {
      return `${head}
        <div class="jwt-raw" style="color:var(--text-soft)">${esc(item.value)}</div>
        <div class="callout"><strong>Opaque means unreadable.</strong> There are no claims to decode. If the deployment provides introspection, the API must call that endpoint to learn <code>active</code>, <code>scope</code>, <code>sub</code> and <code>aud</code>. That is why revocation can be instant and why every uncached check costs a round trip.</div>`;
    }

    if (item.kind === 'cookie') {
      const [name, ...rest] = String(item.value).split('=');
      const flags = String(item.meta || 'HttpOnly · Secure · SameSite=Lax').replace(/ · /g, '; ');
      const path = item.cookiePath || '/';
      return `${head}
        <p class="code-label">Set-Cookie</p>
        <pre class="code-block">${esc(name)}=${esc(preview(rest.join('='), 42))}
${esc(flags)}; Path=${esc(path)}</pre>
        <div class="callout"><strong>A cookie is not a token.</strong> It is an opaque pointer to a server-side session. Nothing can be learned from its value, and JavaScript cannot read it. Cookie names, flags and paths here are illustrative.</div>`;
    }

    return `${head}
      <div class="jwt-raw" style="color:var(--text-soft)">${esc(preview(item.value, 120))}</div>
      <div class="callout">${esc(explainKind(item.kind))}</div>`;
  }
}

function explainKind(kind) {
  const map = {
    rt: 'A refresh token is a long-lived credential. It is never sent to APIs and should be rotated on every use where rotation is enabled. It lives only on a server.',
    code: 'An authorization code is one-time and short-lived. In a code flow the browser carries it for exactly one hop, then the server exchanges it.',
    session: 'A server-side session has no readable value. The client only holds a pointer (a cookie) to it.',
    csrf: 'A CSRF token is not an authentication credential. It proves the request came from your own page, not from another site.',
    secret: 'A client secret authenticates an application to the token endpoint. It must never reach a browser, a log or a repository.',
    image: 'An image is an immutable, content-addressed filesystem plus metadata. A tag points at a digest; the digest is what you should record when verifying a deployment.',
    container: 'A container is an isolated process (or group of processes) created from an image, with its own filesystem, network namespace and resource limits.',
    volume: 'A volume is persistent storage managed by Docker. It survives container replacement and is the right home for state that must not disappear.',
    compose: 'Compose describes multiple services, networks and volumes in one file. It creates the same resources the CLI would, with the relationships declared once.',
    dockerfile: 'A Dockerfile is a build recipe. Each instruction creates a layer or metadata; order matters because the build cache reuses unchanged layers.',
    layer: 'A layer is a content-addressed filesystem diff. Layers are shared between images and cached locally; changing one instruction invalidates that layer and everything after it.',
    commit: 'A commit is a snapshot of the index plus metadata and parent links. In Git, the commit is the history; the working tree is only your current editable copy.',
    branch: 'A branch is a movable ref to a commit. Creating a branch is cheap; deleting a branch only removes the name, not the commits still reachable elsewhere.',
    tag: 'A tag names a commit without moving like a branch. Release tags should be pushed deliberately and protected from casual deletion.',
    workflow: 'A GitHub Actions workflow runs on GitHub infrastructure against a committed ref. It has its own permissions, secrets, runner and logs.',
    file: 'A project file can be tracked, ignored or excluded from a build context. The important question is not just “does it exist?” but “where will it be copied, cached or logged?”',
    request: 'An HTTP request is matched against the frontend bind, TLS/SNI state, http-request rules and ACLs before HAProxy chooses a backend.',
    response: 'The response comes from the selected backend or from HAProxy itself (for example 503 with no healthy server, or a local redirect/deny).',
    certificate: 'A certificate proves a hostname to the client; the private key must stay protected. SNI passthrough does not terminate TLS, so HAProxy never sees the HTTP request.',
    acl: 'An ACL is a named condition. `use_backend` rules are evaluated in order and the first match wins; the default backend is only a fallback.',
    backend: 'A backend groups servers, a balancing algorithm, health checks and options. The frontend decides which backend; the backend decides which server.',
    server: 'A backend server is an address/port with health state, weight and optional backup role. A server marked down is skipped until checks recover.',
    metric: 'HAProxy metrics expose request rate, errors, queues, response times and server health. They are aggregated at the proxy, not a substitute for application tracing.',
    log: 'A request log records client, frontend, backend/server, status and timers. Use it to distinguish a routing miss, a timeout and an upstream error.',
    capture: 'A PDH-CSV capture is a wide table: one timestamp column and one column per counter path. The path encodes host, group/instance and counter. Keep the raw file; the analysis is reproducible from it.',
    rc: 'An esxtop rc file is a version-specific positional layout: panel lines contain field letters, uppercase means selected and lowercase hidden, and the last line holds options. Create it with W; do not hand-edit it.',
    stat: 'A counter series is one metric over the capture window. P95 and P05 describe sustained behaviour; max is useful for hard errors but noisy for latency and CPU.',
    finding: 'A finding is a rule result, not a root cause. It records the entity, metric, observed percentile, guardrail and recommendation; confirm it against the raw series and the workload.',
    report: 'The report is a triage document: executive summary, prioritized actions, findings, technical reference and capture details. HTML is standalone; PDF is produced by the browser print dialog.',
    vm: 'A VM is a group of worlds. Its vCPUs, vmx, mks and device worlds share the guest memory and virtual devices; group totals can hide a single starved vCPU.',
    lun: 'A datastore is a logical filesystem layer; the LUN/device is the backing storage. A datastore can span extents, so map it to its devices before reading DAVG, KAVG or GAVG.',
    host: 'The ESXi host runs the VMkernel, CPU scheduler, memory scheduler, vSCSI/NMP stack and virtual switch. esxtop reads the same VMkernel counters that vCenter surfaces differently.',
    fingerprint: 'A fingerprint is a short hash of a public key. It is a comparison value, not a secret. Verify it through a trusted channel, not from the same untrusted connection you are trying to secure.',
    sshkey: 'An SSH key pair has a private half that signs and a public half that verifies. The private key never travels; the server only needs the public key or a CA signature, plus the user’s authorization to log in.',
    sshconfig: 'ssh_config is client-side policy. Values are resolved in order and the first obtained value wins, with command-line options and more specific Host/Match blocks taking precedence.',
    sshdconfig: 'sshd_config is server-side policy. A change is not real until the effective value is checked with `sshd -T` and the service has reloaded or restarted safely.',
    knownhosts: 'known_hosts stores the host keys you trust. It authenticates the server to the client, not the user. Disabling verification removes the main defence against a man-in-the-middle.',
    authorizedkeys: 'authorized_keys lists public keys allowed to log in as an account. Options before the key can restrict commands, source addresses, forwarding and PTY allocation.',
    sshsession: 'An SSH session is a channel inside the encrypted transport. Shells, exec requests and TCP forwards are different channel types with different policy controls.',
    sshcerta: 'An SSH certificate is a public key plus CA signature, principals and constraints. It replaces per-host authorized_keys entries and can be short-lived and centrally revoked.',
    forward: 'A forward is a channel that carries another TCP connection. Local (`-L`) and dynamic (`-D`) forwards originate at the client; remote (`-R`) forwards originate at the server.',
    payload: 'A payload is a command or program that creates the remote-access channel. It is constrained by the target’s OS, shell, available binaries, user context and security policy.',
    listener: 'A listener is the endpoint that accepts the callback. It must be running, bound to a reachable address and matched to the payload transport before the payload starts.',
    shell: 'A shell is a process that reads commands and executes them. Its privilege comes from the account that started it, not from the shell binary.',
    pty: 'A PTY is a pseudo-terminal: the kernel object that gives a shell line editing, job control, signals and a terminal size. A raw socket is not a PTY.',
    fd: 'File descriptors 0, 1 and 2 are stdin, stdout and stderr. Duplicating a socket onto them attaches the shell’s input and output to the network connection.',
    process: 'A process is the running instance of a program. Its parent, user, environment and command line are the first evidence a defender reads.',
    netconn: 'A connection is identified by protocol, source address/port, destination address/port and state. A reverse shell appears as an outbound connection from the target.',
    firewall: 'A firewall or NAT rule controls direction and reachability. A reverse shell depends on target-initiated egress; a bind shell depends on inbound reachability.',
    evidence: 'Evidence is only useful if it is timestamped, sourced and preserved. Correlate host, process and network telemetry before changing the system.',
    scope: 'Scope is the permission to test, not a suggestion. It names the assets, accounts, windows, exclusions and stop conditions. A wildcard does not automatically include a third party.',
    checklist: 'A checklist item is a record of what was actually attempted. Not checked is not clean; it means the test did not happen.',
    attackpath: 'An attack path is a chain of relationships, not a single vulnerability. Each edge needs evidence, a precondition and a cleanup step.',
    credential: 'Credential material is highly sensitive. Store the minimum proof, scope it to the engagement and never reuse a customer password.',
    hash: 'A hash or ticket is credential material. It can authenticate without the cleartext password, so it needs the same protection and cleanup as a password.',
    cvss: 'CVSS is a severity language, not the business impact. Report the vector, the preconditions and what an attacker actually gains.',
    tenant: 'A tenant is the identity boundary for Microsoft cloud. One tenant can own many subscriptions and workloads; testing one does not automatically cover the others.',
    role: 'A cloud role is a permission set. Check the assignment scope, whether it is permanent or eligible, and what the role can change or read.',
    api: 'An API endpoint is a contract: method, path, parameters, auth and response. Test the authorization on the object and function, not only the route.',
    graphql: 'A GraphQL operation is a query, mutation or subscription against a schema. Authorization is enforced per resolver and field, not only at the endpoint.',
    pentestreport: 'A report is a reproducible technical record and an executive decision aid. It needs scope, method, evidence, impact, remediation and retest criteria.',
    privatekey: 'A private key is the secret used to sign or decrypt. It must never be exported unnecessarily, logged or shared. Hardware-backed keys can make it non-exportable.',
    publickey: 'A public key is shareable. Its fingerprint is a comparison value, not a secret. A certificate binds a public key to names and constraints through a CA signature.',
    csr: 'A CSR contains the public key, subject/SAN and a self-signature proving possession of the private key. A CA validates it and issues a certificate; the private key never goes to the CA.',
    x509: 'An X.509 certificate is a signed statement about a public key: names, usages, validity and issuer. Validation is a chain, name, usage, time and policy decision.',
    chain: 'A chain is leaf → intermediate(s) → trusted root. The server should send the intermediates, not the root. Clients validate signatures, names, usages and validity.',
    tlshello: 'A ClientHello advertises protocol versions, cipher suites, key shares, SNI and ALPN. The server chooses and the handshake authenticates the server certificate.',
    tlssession: 'A TLS session has separate handshake and record keys. The certificate authenticates the server; the key exchange protects the session; AEAD protects the records.',
    kem: 'A KEM establishes a shared secret. Hybrid KEMs combine a classical group with ML-KEM so traffic remains protected if either component holds.',
    pqsig: 'A post-quantum signature authenticates data with ML-DSA, SLH-DSA or Falcon. It is a separate migration from post-quantum key exchange.',
    hsm: 'An HSM keeps private keys non-exportable and performs signing inside the boundary. The API and audit trail are part of the key lifecycle.',
    cryptopolicy: 'A crypto policy is an allow-list of protocol versions, KEX, ciphers, MACs, keys and certificate profiles. It is only effective when deployed and verified.',
    ctlog: 'Certificate Transparency logs make certificate issuance publicly auditable. Monitor for unexpected names, CAs and issuance patterns.',
    ocsp: 'OCSP, CRLs and KRLs communicate revocation. A status is only useful if the verifier checks it and the response is fresh.',
    dnsquery: 'A DNS query is a name, type and flags (RD, DO) sent to a resolver or server. The response is an answer, referral or negative result — read the RCODE and sections before acting.',
    dnsanswer: 'A DNS answer has ANSWER, AUTHORITY and ADDITIONAL sections. AA means authoritative, RA means recursion available, AD means validated by the resolver. TTL governs caching, not freshness of truth.',
    bindconf: 'named.conf is the configuration contract: options, zones, keys, ACLs and logging. It is only effective after `named-checkconf` passes and BIND is reloaded.',
    zone: 'A zone is the authoritative dataset for a name space. Check the SOA serial, the master file, the journal and the replication state before editing.',
    record: 'A DNS record maps a name to data of one type (A, AAAA, CNAME, MX, TXT…). CNAME cannot share a name with other data, and delegation lives in the parent zone.',
    rrset: 'An RRset is all records with the same name, type and class. DNSSEC signs RRSets as a unit — any single change changes the signature set.',
    dnskey: 'A DNSKEY publishes the public keys of a zone. KSK flags (257) mark key-signing keys; ZSK flags (256) sign the zone data.',
    ds: 'A DS record in the parent zone binds a child KSK by key tag, algorithm and digest. It is the link in the chain of trust.',
    rrsig: 'An RRSIG proves an RRset with a zone key. Check the signer, key tag, algorithm, inception/expiry and the original TTL.',
    nsec: 'NSEC/NSEC3 prove that a name or type does not exist. They also enable zone walking unless NSEC3 opt-out and random salt are used.',
    tsig: 'TSIG authenticates a transaction (transfer, update, notify) with a shared key. Check the key name, algorithm, secret and the clock on both sides.',
    journal: 'The journal holds unmerged IXFR/dynamic-update state. It is part of the zone data and must be backed up and kept writable.',
    cache: 'The resolver cache is a TTL-limited copy of earlier answers. It can serve stale, negative or lame data — clear it deliberately and confirm the source before trusting it.',
    dnsacl: 'A BIND ACL names address prefixes for allow-query, allow-recursion, allow-transfer and friends. Recursion open to the internet is an abuse magnet.',
    bindpolicy: 'BIND policy is the effective allow/deny state for query, recursion, transfer, update and RPZ. Check `named-checkconf` and the running view, not just the intended one.',
    dnserror: 'A DNS error is an RCODE (SERVFAIL, REFUSED, NXDOMAIN…) plus context. Separate resolver-side failure from authoritative NODATA and from DNSSEC bogus.',
    ipv4addr: 'An IPv4 address and prefix identify a network and a host range. Network and broadcast are derived from the mask; a wrong mask changes the on-link decision.',
    ipv6addr: 'An IPv6 address is 128 bits. The prefix defines the subnet; the interface identifier identifies the host. Scope (link-local, ULA, global) changes how the address can be used.',
    packet: 'A packet is headers plus payload. At each routed hop the IP addresses usually stay the same, TTL/hop limit decrements, and the link-layer frame is replaced.',
    route: 'A route maps a destination prefix to a next hop and interface. The most specific matching prefix wins before metric is considered.',
    arp: 'ARP maps an IPv4 next hop to a MAC address. IPv6 uses Neighbor Discovery instead. A stale or failed entry looks like an IP failure but is a layer-2 problem.',
    natrule: 'A NAT rule matches a flow and rewrites source or destination. DNAT normally runs before routing; SNAT after routing. The firewall must allow the translated tuple.',
    conntrack: 'Conntrack stores the translation and state for a flow. The first packet creates it; replies are translated only if the same device sees them.',
    subnet: 'A subnet is a contiguous prefix. Its network and broadcast addresses are reserved in normal IPv4 subnets; IPv6 has no broadcast.',
    nd: 'Neighbor Discovery resolves IPv6 next hops and performs DAD. Blocking NS/NA breaks addressing, not just diagnostics.',
    ra: 'A router advertisement provides prefixes, default-router lifetime, flags and often DNS. SLAAC depends on it; a rogue RA can become a default gateway.',
    dnsrecord: 'A and AAAA records steer clients to IPv4 or IPv6. Publishing AAAA without a working IPv6 path causes fallback delays or failures.',
  };
  return map[kind] || 'Simulated credential.';
}

function channelRule(step, topic = 'onegate') {
  const ch = step.channel || 'front';
  const internal = {
    onegate: 'This happens inside the entity shown as the source — no network request leaves it. For OneGate, check configuration, the selected virtual host and logs; for an RP/OP, check local trust-chain, policy and cache state.',
    docker: 'This happens inside the local Docker Engine or the container namespace. Check the active context, daemon logs, container logs and the exact image digest.',
    git: 'This happens inside the repository, index or local refs. Check the current branch, staged diff, reflog and repository-local config before changing anything.',
    haproxy: 'This happens inside HAProxy: ACL evaluation, backend selection, health-state decisions or TLS handling. Check the exact matching rule, order and state, not only the final status code.',
  }[topic] || 'This happens inside the selected component. Check its own state, logs and configuration rather than only the final error.';
  if (topic === 'esxtop') {
    const rules = {
      cli: 'You are on the ESXi Shell. Confirm the host, the esxtop version, the exact command and whether `-a` or `-c` changes the field set. The capture is only as good as the command that produced it.',
      internal: 'This happens inside the ESXi host or the esxtop process: counter collection, parser state or rule evaluation. Check the actual sample window and the raw counter, not only the final status.',
      host: 'This is host-level VMkernel behaviour. CPU scheduling, memory reclaim, queueing and vSCSI/NMP decisions happen here; one host can look healthy on average while one world or device is starved.',
      storage: 'This is the storage path. Split GAVG into DAVG (device/array) and KAVG (VMkernel/vSCSI), then check the queue (QUED, ACTV, %USD) and path state.',
      guest: 'This is guest-visible behaviour. The VM sees the vCPU, memory and virtual devices configured for it; group aggregates can hide a single starved vCPU or virtual disk.',
      network: 'This is the virtual or physical network path. Drops and throughput must be read with link speed, packet size, teaming and the physical switch counters.',
      report: 'This is analysis, not a live sample. Confirm that the finding was produced from the correct capture, the right percentile and the real VM scope; system worlds are excluded from VM-scoped findings.',
    };
    return rules[ch] || rules.host;
  }
  if (topic === 'bind') {
    const rules = {
      front: 'The client sends a DNS query with RD=1 and receives the resolver response. Check qname, qtype, flags, RCODE and whether the answer came from cache.',
      back: 'This is a DNS response on its way back. Check AA, RA, AD, TTL, the answer and authority sections, and whether a negative answer was cached.',
      network: 'This is a hop between hosts on the wire: a client-to-server query, a DHCP lease, a router forward or a firewall decision. Check addresses, ports and whether the packet is actually allowed through.',
      dns: 'This is an iterative DNS query on port 53. Check the referral path, glue, whether the target is authoritative or recursive, and the actual RCODE.',
      dnssec: 'This is a DNSSEC validation step. Check DS↔DNSKEY match, RRSIG validity, signer, key tag, algorithm and the trust anchor.',
      xfer: 'This is zone replication over TCP/53. Check SOA serial, NOTIFY, AXFR/IXFR, TSIG and the journal.',
      update: 'This is a dynamic update. Check the TSIG key, update-policy name/type scope, journal state and replication to secondaries.',
      internal: 'This happens inside BIND: zone load, cache, policy, signing or journal state. Check named-checkconf, rndc zonestatus and the relevant log category.',
      cli: 'You are operating the server. Confirm the host, BIND version, exact command and rollback; validate with named-checkconf and named-checkzone before reload.',
      report: 'This is monitoring or analysis. Confirm the exact query, timestamp, resolver and evidence; a cached answer is not authoritative truth.',
    };
    return rules[ch] || rules.internal;
  }
  if (topic === 'ssh') {
    const rules = {
      cli: 'You are on the workstation. The client reads ssh_config, selects a key from the agent, verifies the host key and builds the request before any packet leaves the machine.',
      network: 'This is the SSH transport: TCP 22, version exchange, algorithm negotiation, key exchange and the encrypted binary packet stream. Capture metadata, not decrypted content.',
      back: 'This is server-to-client data inside the encrypted channel. Check the server policy, the authenticated principal and the channel type (shell, exec, direct-tcpip or forwarded-tcpip).',
      internal: 'This happens inside sshd or the client: config resolution, signature verification, authorization, channel setup or policy enforcement. Read the effective config and the matching log line.',
      report: 'This is audit and operational evidence. Correlate the client address, user, key fingerprint or certificate serial, session channel and command. A successful login is not proof of correct authorization.',
    };
    return rules[ch] || rules.internal;
  }
  if (topic === 'revshell') {
    const rules = {
      cli: 'This is the operator side. The listener must be running before the payload, bound to the intended interface and reachable through every firewall between target and operator.',
      network: 'This is the callback path. A reverse shell succeeds only when the target can initiate an outbound connection to the listener address and port; inbound rules on the target are irrelevant to that direction.',
      guest: 'This happens on the target host. The payload runs with the service account’s privileges, inherits its environment and is constrained by the process, filesystem and security policy around it.',
      internal: 'This happens inside the target process: descriptor duplication, PTY allocation, terminal mode or shell startup. A shell that connects and exits immediately usually failed here.',
      back: 'Data returns over the same established socket. The operator’s keystrokes go to the shell’s stdin; stdout and stderr come back over the socket. There is no new inbound connection.',
      report: 'This is detection and analysis. Correlate process ancestry, command line, user, parent service, outbound flow, DNS/TLS metadata and host audit logs before drawing a conclusion.',
      host: 'This is host-level enforcement: the service account, AppArmor/SELinux profile, seccomp filter, read-only filesystem and available binaries determine what the shell can actually do.',
    };
    return rules[ch] || rules.network;
  }
  if (topic === 'pentest') {
    const rules = {
      cli: 'You are on the tester workstation. Confirm the target, the exact command, the current scope and the rate before sending traffic. A tool error is not a finding, and a successful command is not automatically authorised.',
      network: 'This is network traffic: discovery, scanning, enumeration or a request path. Check direction, source/destination, IPv4/IPv6, NAT, proxy, WAF and whether the packet stayed inside the agreed scope.',
      front: 'This is the client-facing request. Check the method, path, host, headers, cookies, tokens, content type and the role/account that sent it. Do not assume the UI exposes every allowed action.',
      back: 'This is a response or server-side effect. Read the status, headers, body, timing and evidence; a 200 is not proof of authorization and an error may still leak data.',
      internal: 'This happens inside the target: query execution, template rendering, deserialization, resolver logic, token validation or policy enforcement. Read the component’s own behavior and logs.',
      report: 'This is evidence and analysis. Record the request, response, account, timestamp, scope and reproducible steps. A finding without a precondition and a cleanup note is not ready for a report.',
      host: 'This is host, directory or cloud control-plane behavior. Check the identity, role, object ACL, tenant boundary, logging and the difference between read, write and admin actions.',
      guest: 'This is the user or process context on the target. Check the account, token, privileges, parent process and what the action actually changed.',
    };
    return rules[ch] || rules.front;
  }
  if (topic === 'net') {
    const rules = {
      cli: 'You are on a host or router. Record the exact command, interface, address/prefix and route. A command that succeeds is not proof that the live path uses the intended policy.',
      network: 'This is an on-wire hop. Check the tuple, TTL/hop limit, frame rewrite, MTU and whether the return path exists. Compare captures at both ends, not only on one host.',
      front: 'This is the client-initiated side: source address selection, on-link decision, ARP/NDP and the first packet. The destination may be translated later; do not infer the final tuple from the client alone.',
      back: 'This is the return path or a server-initiated flow. Check that state exists on every stateful device, that the source is what the client expects, and that routing is symmetric.',
      internal: 'This happens inside a host or router: route lookup, conntrack, NAT translation, neighbor resolution or firewall evaluation. Read the table/state and the rule counters, not just the config.',
      host: 'This is endpoint or first-hop policy. Confirm the mask/prefix, gateway, RA/NDP state and whether the host considers the destination on-link.',
      report: 'This is capture or monitoring evidence. Record the capture point, timestamp, tuple, translated tuple and exact limitation. One capture cannot prove the return path.',
    };
    return rules[ch] || rules.network;
  }
  if (topic === 'keys') {
    const rules = {
      cli: 'You are on the administration host. Record the exact OpenSSL/OpenSSH version, command, input file and output. A successful command is not proof that the endpoint serves the intended key.',
      network: 'This is a handshake or key-exchange path. Check the protocol version, SNI/ALPN, offered and negotiated groups, certificate/host-key exchange, and whether the client trusts the result.',
      front: 'This is the client-facing handshake input: ClientHello, SSH version/KEXINIT or an authentication request. Advertised algorithms are not necessarily accepted algorithms.',
      back: 'This is the server’s proof: certificate chain, host-key signature, CertificateVerify or Finished. Verify the signature and the identity, not just the presence of a certificate.',
      internal: 'This happens inside the CA, HSM, agent or crypto library: key generation, signing, path validation or record protection. The private key should not leave its boundary.',
      report: 'This is inventory, scanning or monitoring evidence. Record the endpoint, observed algorithms, certificate/key identity, timestamp and the exact limitation of the scan.',
      host: 'This is endpoint or trust-store policy. Check the effective configuration, trust anchors, expiry, revocation and whether the running service was reloaded.',
    };
    return rules[ch] || rules.front;
  }
  const front = topic === 'haproxy'
    ? 'The client-facing side. TLS, SNI, Host and request headers are visible here; do not assume the backend sees the same values unless HAProxy forwards them.'
    : 'Front-channel data is visible to the browser. Codes, `state`, `nonce` and cookies belong here; access tokens, refresh tokens and secrets do not.';
  const back = topic === 'haproxy'
    ? 'HAProxy-to-server traffic. The backend sees the forwarded request and any configured headers; health checks and retries happen on this side.'
    : 'Back-channel traffic is server-to-server. Client secrets and tokens may travel here, but never through the browser.';
  const rules = {
    front,
    back,
    cookie: 'The browser sends this automatically. Treat it as a credential: `HttpOnly`, `Secure`, `SameSite`, and the narrowest possible `Path`.',
    attr: 'This is an attribute lookup, not a login. The response is cached and becomes claims, headers or an authorisation decision.',
    internal,
    saml: 'SAML is signed XML carried through the browser. Validate the signature, `Audience`, `Destination`, time conditions and replay.',
    cli: 'The local CLI turns your intent into an API call. It runs with your user permissions, so shell history, environment variables and local credentials matter.',
    engine: 'The Docker Engine performs the work: pulling, building, creating and starting. The CLI is only the client; check the active context and the daemon state.',
    network: 'Containers on the same user-defined network resolve each other by service name. Published ports are the only intended path from the host or LAN.',
    registry: 'A registry stores image layers under digests and tags. Tags are mutable pointers; a digest is the immutable identity of the content you tested.',
    git: 'Git moves commits and refs. Fetch is read-only; push updates a remote branch. Never force-push shared history without an explicit recovery plan.',
    ci: 'CI builds the committed ref, not your local working tree. Verify the SHA, workflow permissions, secrets and the job log — not just the green badge.',
    deploy: 'The deployment host pulls and runs an image. Verify the digest, version stamp, healthcheck and logs — “running” is not the same as “the intended build”.',
  };
  return rules[ch] || rules.front;
}

function channelChecks(step, topic = 'onegate') {
  const ch = step.channel || 'front';
  if (topic === 'esxtop') {
    const rules = {
      cli: [
        'Confirm the ESXi host, esxtop version and exact command line.',
        'For batch, verify `-b`, `-d`, `-n` and the output path; `-a` overrides an rc file.',
        'For a focused capture, validate the rc header with `-n 2` before the long run.',
      ],
      internal: [
        'Confirm the capture window and sample count before comparing percentiles.',
        'Check whether the counter exists in this ESXi release and whether it is numeric or categorical.',
        'Treat the finding as a prompt: inspect the raw series and the workload context.',
      ],
      host: [
        'Separate CPU ready from CPU limit: `%MLMTD` is part of `%RDY`, not an additional signal.',
        'Check host PCPU utilisation, load average and the worst pCPU, not only the host average.',
        'For memory, separate ballooning (`MCTLSZ`) from VMkernel swap (`SWCUR`) and swap-in (`SWR/s`).',
      ],
      storage: [
        'Split `GAVG = DAVG + KAVG` before blaming the array or the host.',
        'Check `QUED`, `ACTV`, `%USD`, `DQLEN`/`AQLEN` and path state for queue saturation.',
        'Any sustained `ABRTS/s`, `RESETS/s` or `CONS/s` is an incident signal; check vmkernel.log and array health.',
      ],
      guest: [
        'Read `%RDY` per vCPU, not only at VM-group level.',
        'Compare configured memory (`MEMSZ`) with `GRANT`, `MCTLSZ`, `SWCUR` and `%ACTV`.',
        'For storage, compare virtual-disk `LAT/rd`/`LAT/wr` with `GAVG`, `DAVG` and `KAVG`.',
      ],
      network: [
        'Check `%DRPTX`/`%DRPRX` with packet rate, throughput and link speed.',
        'Confirm whether the drop is on the VM port, the uplink or the physical switch.',
        'Correlate with host CPU readiness; packet processing can be CPU-bound.',
      ],
      report: [
        'Confirm the finding is based on the intended capture and percentile.',
        'Check that the entity is a real VM, not an ESXi system world.',
        'Use the action plan; change one thing, then re-capture and compare the same percentile.',
      ],
    };
    return rules[ch] || rules.host;
  }
  if (topic === 'bind') {
    const rules = {
      front: [
        'Write down the exact qname, qtype, resolver and flags (RD, DO).',
        'Read the RCODE and the ANSWER/AUTHORITY sections before changing anything.',
        'Check whether the answer came from cache or from an authoritative server.',
      ],
      network: [
        'Confirm the addresses, ports and interfaces on both ends of the hop.',
        'Check DHCP leases, router forwarding and firewall rules that can block the packet.',
        'A client problem can look like a server problem when the path is broken.',
      ],
      back: [
        'Confirm AA, RA and AD; each means something different.',
        'Check the TTL and whether the answer is positive, NXDOMAIN or NODATA.',
        'Verify negative caching and SOA minimum for a missing name or type.',
      ],
      dns: [
        'Distinguish a referral from an answer; the root and TLD usually refer.',
        'Check glue for in-bailiwick name servers and the actual parent/child NS sets.',
        'Confirm UDP and TCP 53 reachability, including IPv6.',
      ],
      dnssec: [
        'Match the parent DS to the child DNSKEY by key tag, algorithm and digest.',
        'Check RRSIG inception/expiry, signer and key tag; use `delv +rtrace`.',
        'A missing DS is insecure; a wrong DS is bogus. `+cd` is diagnosis only.',
      ],
      xfer: [
        'Compare SOA serials on primary and secondary.',
        'Check TCP/53, allow-transfer, TSIG name/algorithm/secret and clock skew.',
        'Verify journal health, disk space, NOTIFY delivery and EXPIRE.',
      ],
      update: [
        'Confirm the TSIG key and the exact `update-policy` name/type scope.',
        'Remember that the journal is part of the zone state; back it up.',
        'Verify forward and reverse records and replication to secondaries.',
      ],
      internal: [
        'Run `named-checkconf -z` and read the actual zone serial.',
        'Check `rndc status` and `rndc zonestatus` rather than assuming a reload worked.',
        'Check `security`, `dnssec`, `xfer` and `update` log categories.',
      ],
      cli: [
        'Validate with the production BIND binary and the production paths.',
        'Keep the previous configuration, zone, journal and key state for rollback.',
        'Reload, then verify authoritative, recursive and DNSSEC paths.',
      ],
      report: [
        'Record the exact command, resolver, timestamp and output.',
        'Separate authoritative truth from a resolver cache sample.',
        'Add a monitor or alert so the same failure is detected earlier next time.',
      ],
    };
    return rules[ch] || rules.internal;
  }
  if (topic === 'ssh') {
    const rules = {
      cli: [
        'Confirm the host you think you are connecting to, the exact `ssh` command and any `-F`, `-i`, `-o` or `-J` overrides.',
        'Run `ssh -G <host>` to see the resolved config; `~/.ssh/config` is not the only source.',
        'Check key permissions, agent contents and whether `IdentitiesOnly` or a certificate is required.',
      ],
      network: [
        'Prove TCP reachability first: DNS, route, firewall and port 22. A timeout is not an authentication failure.',
        'Read the KEX and host-key phase separately from user authentication in `ssh -vvv`.',
        'Check algorithm mismatch, MTU, proxy interference, fail2ban and clock skew.',
      ],
      back: [
        'Check sshd policy: AllowUsers/Groups, Match blocks, authorized_keys options and certificate principals.',
        'Confirm the host key or host certificate the client validated, not just that the prompt appeared.',
        'For a tunnel, verify the channel type, bind address and whether `AllowTcpForwarding`/`PermitOpen` permit it.',
      ],
      internal: [
        'Run `sshd -T` for effective server policy and `sshd -t` for syntax validation.',
        'Read `journalctl -u ssh`/`auth.log` for the exact user, key fingerprint or certificate serial and rejection reason.',
        'Check SELinux/AppArmor, home directory permissions, PAM and account expiry before changing crypto settings.',
      ],
      report: [
        'Record the timestamp, source address, user, key fingerprint or certificate serial and session outcome.',
        'Distinguish a failed login from a successful login that was later restricted.',
        'Alert on impossible travel, new source networks, changed key fingerprints and sudden forwarding use.',
      ],
    };
    return rules[ch] || rules.internal;
  }
  if (topic === 'revshell') {
    const rules = {
      cli: [
        'Start the listener before the payload and verify it is bound: `ss -ltnp` should show the address and port you expect.',
        'Match the listener to the payload transport (TCP/UDP, TLS/plain, IPv4/IPv6) and to the target’s available runtime.',
        'Keep the lab isolated; every address here is documentation-only and no command is executed by this site.',
      ],
      network: [
        'Trace the outbound direction from target to listener; inbound firewall rules on the target do not block it.',
        'Check NAT, routing, egress policy, proxy requirements and the listener’s bind address.',
        'Use `tcpdump` or a flow log to prove whether a SYN, handshake or payload actually arrived.',
      ],
      guest: [
        'Check the user context, working directory, environment and available binaries before blaming the payload.',
        'A command that works in an interactive shell may fail under a service account with a different PATH or shell.',
        'Confirm whether the process is still alive and whether its parent service restarts or kills children.',
      ],
      internal: [
        'Inspect the process tree, file descriptors and terminal mode: `/proc/<pid>/fd`, `ps -o pid,ppid,user,args`.',
        'A shell that exits immediately often has no PTY, no stdin, or a parent that closes the socket.',
        'Check SELinux/AppArmor denials, seccomp filters and read-only filesystems before changing the payload.',
      ],
      back: [
        'stdin, stdout and stderr share the socket; a missing output or hung command usually means descriptor or PTY state, not a network problem.',
        'Check terminal size (`stty size`), `TERM`, job control and whether a full-screen program needs a PTY.',
        'Confirm the operator is not accidentally typing into a local shell instead of the forwarded session.',
      ],
      report: [
        'Correlate the listener process, the outbound connection and the target process tree on the same timeline.',
        'Preserve volatile state first: process list, sockets, `/proc` descriptors, memory if authorized, and logs.',
        'Remove the execution path and persistence, not only the shell process; then verify egress policy.',
      ],
      host: [
        'Check service-account privileges, container capabilities, read-only mounts and available shells.',
        'A defensive baseline removes shells from service images where possible and restricts egress.',
        'Verify that auditd, EDR or eBPF telemetry is actually collecting process and network events.',
      ],
    };
    return rules[ch] || rules.network;
  }
  if (topic === 'pentest') {
    const rules = {
      cli: [
        'Confirm scope, target, account, time window and rate before running anything.',
        'Prefer read-only proof first; stop at the minimum evidence needed to demonstrate impact.',
        'Record the exact command, output, timestamp and tool version.',
      ],
      network: [
        'Test reachability and direction before changing the scanner rate or payload.',
        'Include IPv6, alternate ports and proxy paths; compare them with the documented scope.',
        'Correlate edge/WAF behaviour with the origin response and the application log.',
      ],
      front: [
        'Capture the request with the role/account, not only the URL and body.',
        'Check object-level and function-level authorization separately.',
        'Try the negative path: missing token, wrong role, other tenant, expired session.',
      ],
      back: [
        'Read headers, body, status, timing and error shape; compare with the baseline.',
        'A response difference is a lead; reproduce it with the minimum data and confirm the impact.',
        'Preserve the raw request/response and the account used.',
      ],
      internal: [
        'Identify the component and the parser: SQL, template, deserializer, resolver or policy engine.',
        'Check whether the behavior is intended, misconfigured or a vulnerability with a security boundary crossed.',
        'Use logs, errors and timing carefully; do not cause a denial of service to prove a point.',
      ],
      report: [
        'Tie every finding to scope, evidence, reproduction, impact and remediation.',
        'Separate CVSS severity from business impact and state the preconditions.',
        'Define a retest that can prove the fix and record what was not tested.',
      ],
      host: [
        'Confirm the identity and role before reading or changing control-plane objects.',
        'Check tenant, subscription, resource group and object-level scope.',
        'Review audit logs and cleanup every test app, role, consent, rule or persistence.',
      ],
      guest: [
        'Confirm the user context and privileges inherited from the parent process.',
        'Prefer non-destructive proof; preserve volatile evidence before cleanup.',
        'Report the exact host, process, account and credential source.',
      ],
    };
    return rules[ch] || rules.front;
  }
  if (topic === 'net') {
    const rules = {
      cli: [
        'Record the interface, address/prefix, route and exact command before changing anything.',
        'Validate with the live tools: `ip route get`, `ip neigh`, `ss`, `conntrack`, `nft`.',
        'Keep a rollback path; a config change that was not loaded is not a fix.',
      ],
      network: [
        'Write the expected forward and return five-tuple before capturing.',
        'Check TTL/hop limit, DF/PTB, MTU and the L2 rewrite at every hop.',
        'A packet on one side but not the other localizes the drop; do not guess.',
      ],
      front: [
        'Check source address selection, mask/prefix and the on-link decision.',
        'Resolve the gateway or destination with ARP/NDP and confirm the MAC.',
        'A proposed route is not proof the kernel selected it; use `ip route get`.',
      ],
      back: [
        'Confirm the return route is symmetric and stateful devices see the flow.',
        'Hairpin/DNAT replies may need SNAT or a return route through the translator.',
        'A valid packet with the wrong source is still rejected by the client.',
      ],
      internal: [
        'Read conntrack state, NAT rule counters and the FIB, not only the config.',
        'Check hook order: DNAT before routing, SNAT after routing.',
        'A route or NAT change without clearing stale state can leave half-broken flows.',
      ],
      host: [
        'Check prefix/mask, gateway reachability, RA/NDP and source address selection.',
        'Allow essential ICMP/ICMPv6; PMTUD and NDP depend on it.',
        'Verify with a second tool and from the actual application context.',
      ],
      report: [
        'Record capture point, timestamp, original tuple, translated tuple and state.',
        'Separate observed facts from inferred path; one capture is not the whole path.',
        'Track changes and retest the specific flow, not just a ping.',
      ],
    };
    return rules[ch] || rules.network;
  }
  if (topic === 'keys') {
    const rules = {
      cli: [
        'Check the exact OpenSSL/OpenSSH version and command; flags and defaults change between releases.',
        'Never paste a private key or PKCS#12 into a website, chat or ticket. Use a local command or HSM.',
        'Verify the output with a fingerprint, chain validation or a live handshake, not only the exit code.',
      ],
      network: [
        'Confirm the endpoint and SNI/host key you intend to test; a shared IP can serve different certificates.',
        'Compare offered versus negotiated algorithms; the server may ignore the client’s preference.',
        'Capture the handshake with `openssl s_client`/`ssh -vvv` and read the first failure.',
      ],
      front: [
        'Read ClientHello/KEXINIT: versions, groups, ciphers, SNI/ALPN or SSH banner.',
        'For SSH, separate banner/KEX from user authentication and host-key verification.',
        'Do not treat a proposed algorithm as accepted until the handshake proves it.',
      ],
      back: [
        'Validate the certificate chain, hostname/SAN, usage, validity and revocation.',
        'For SSH, verify the host-key fingerprint or host certificate against a trusted source.',
        'A valid signature for the wrong identity or audience is still a failure.',
      ],
      internal: [
        'Confirm where the private key lives and whether it is exportable.',
        'Check the CA/template/policy and the audit trail for every signature.',
        'A crypto operation without a recorded key identity is not reproducible evidence.',
      ],
      report: [
        'Record endpoint, timestamp, protocol, negotiated algorithms, certificate/host-key identity and scan limits.',
        'A grade is a heuristic, not an audit certification; verify each finding manually.',
        'Track expiry and algorithm drift over time, not just a one-off scan.',
      ],
      host: [
        'Validate the effective configuration: `haproxy -c`, `sshd -T`, `nginx -t`, `openssl` verification.',
        'Check the trust store and the chain the server actually sends.',
        'Reload and retest; a config change that was not loaded is not a fix.',
      ],
    };
    return rules[ch] || rules.front;
  }
  if (topic === 'haproxy' && ch === 'front') return [
    'Confirm the frontend bind, port, TLS/certificate and SNI/Host matching rules.',
    'ACL order matters: an earlier rule wins. Check `http-request` returns before `use_backend`.',
    'Inspect the response status/headers and HAProxy logs; a 503 can mean no backend, no healthy server or an ACL miss.',
  ];
  if (topic === 'haproxy' && ch === 'back') return [
    'Verify the selected backend, server addresses/ports and health state.',
    'Check connect/read timeouts and retry/redispatch behavior before blaming the application.',
    'Confirm which Host/SNI/forwarded headers the backend receives; HAProxy does not invent trust.',
  ];
  if (ch === 'back') return [
    'Client authentication: `client_secret_basic`, `private_key_jwt`, certificate — match what the server expects.',
    'Issuer, audience, signature and `exp`/`nbf` on the returned token.',
    'Clock skew, rotated keys and stale JWKS caches.',
  ];
  if (ch === 'cookie') return [
    '`Set-Cookie` flags: `HttpOnly`, `Secure`, `SameSite`, `Domain`, `Path`.',
    'Was the cookie set on the host the SPA actually calls?',
    'Is the session still alive server-side, or only the browser cookie?',
  ];
  if (ch === 'attr') return [
    'API URL, request method, timeout, TLS trust and `Skip SSL Check`.',
    '`realm`, `subject`, `actor`, `requested_attributes` and `ext` match the source contract.',
    '`Valid time`, cache key, and whether a failed lookup fails open or closed.',
  ];
  if (ch === 'internal') {
    if (topic === 'docker') return [
      'Check `docker context ls` and `docker info`; the CLI may be talking to a different engine.',
      'Find the first failing build step or container exit; not the last line of the output.',
      'Check disk space, registry authentication, image architecture and volume permissions.',
    ];
    if (topic === 'git') return [
      'Check `git status -sb`, the current branch and the staged diff.',
      'Inspect the reflog and safety refs before any reset or history-changing command.',
      'Repository-local config overrides global settings; validate identity and signing here.',
    ];
    if (topic === 'haproxy') return [
      'Check the frontend/backend section and the exact ACL/rule order.',
      'Run `haproxy -c -f <file>` with the same version before reloading.',
      'Use logs/stats/runtime socket for live state; do not guess from the config alone.',
    ];
    return [
      'Which component is doing the work? Check its own logs and configuration, not only the final error page.',
      'OneGate: confirm the **Virtual Host Selector**, then **Activate Changes → Reload configuration** (and **Reindex files** for file changes).',
      'RP/OP: check the local session, trust-chain cache, policy result and clock.',
    ];
  }
  if (ch === 'saml') return [
    'Signature: assertion, response, or both — whichever the SP validates.',
    '`Audience`, `Destination`, `NotBefore`/`NotOnOrAfter`, `InResponseTo` and clock skew.',
    'Certificate rollover and replay cache.',
  ];
  if (ch === 'cli') return [
    'Run `docker context ls` / `git remote -v` and confirm you are targeting the machine and repository you think you are.',
    'Check the exact command, current directory, environment variables and exit code.',
    'Do not paste tokens into a command line; use a credential helper, SSH agent or secret store.',
  ];
  if (ch === 'engine') return [
    'The daemon can only use images it can pull or build locally; check registry auth, network and disk space.',
    '`docker info`, `docker ps -a`, `docker images` and `docker events` describe the real engine state.',
    'A failed build is usually the first failing layer, not the last line of output.',
  ];
  if (ch === 'network') return [
    'Use the service name and container port inside the network; use the published host port from outside.',
    'Check `docker network inspect`, `docker port` and the Compose `networks`/`ports` sections.',
    'Host firewalls, bind addresses and IPv4/IPv6 differences can make a listening service unreachable.',
  ];
  if (ch === 'registry') return [
    '`docker login ghcr.io` with a token that has `read:packages` or `write:packages` as appropriate.',
    'A tag can move; record the image digest or version label you actually deployed.',
    'Package visibility and repository linking also control whether anonymous pulls and Actions pushes work.',
  ];
  if (ch === 'git') return [
    '`git remote -v`, `git status -sb` and `git log --oneline --graph --all` show the real relationship.',
    'Fetch before comparing; a push rejected for non-fast-forward means local and remote diverged.',
    'Check SSH keys, `gh auth status`, branch protection and upstream names before retrying.',
  ];
  if (ch === 'ci') return [
    'Confirm the workflow ran for the commit you think it did, not an older push.',
    'Check `permissions`, trigger filters, runner labels and secret availability.',
    'Read the first failing step; a later “push denied” error often means login or package permissions.',
  ];
  if (ch === 'deploy') return [
    'Confirm the host pulled the intended tag or digest and recreated the container.',
    'Check `/version.json`, container health, logs and the published port.',
    'If the version stamp did not change, the old container is still running or the image was not updated.',
  ];
  return [
    'Is the browser hitting the expected host and path? Check DNS, reverse proxy and the selected virtual host.',
    'For a login redirect: `redirect_uri` whitelist, `state`, `nonce` and the stored transaction.',
    'Browser cookies and the `SameSite`/`Secure` rules on the callback.',
  ];
}

function highlightHttp(html) {
  // Colour the first line (status/request line), header names and JSON keys.
  // The input is already HTML-escaped, so quotes arrive as &quot;.
  return html
    .replace(/^([^\n]+)/, '<span class="hl">$1</span>')
    .replace(/^([A-Za-z0-9-]+):/gm, '<span class="hl2">$1</span>:')
    .replace(/&quot;([^&\n]+)&quot;:/g, '<span class="hl3">&quot;$1&quot;</span>:');
}
