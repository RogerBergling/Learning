import { DOCS, TOPICS, TOPIC_ORDER, docBySlug, CATEGORIES } from '../content.js';
import { scenarioById } from '../scenarios/index.js';
import { docCard } from './cards.js';
import { loadDoc } from '../app.js';
import { render } from '../markdown.js';
import { esc, icon, readingTime, debounce } from '../ui.js';
import { completedChapters, progressSummary, chapterIsComplete, toggleChapterComplete } from '../progress.js';
import { searchChapters } from '../search.js';

const RELATED = {
  '01-architecture': ['bff-login', 'legacy-proxy-sso', 'fed-oidc-inbound'],
  '02-oidc-basics': ['bff-login', 'spa-pkce', 'webapp-confidential'],
  '03-onegate-local-provider': ['bff-login', 'client-credentials', 'multi-audience'],
  '04-federation-rp-saml': ['fed-oidc-inbound', 'fed-saml-idp', 'fed-saml-sp', 'openid-federation'],
  '05-bff': ['bff-login', 'bff-thirdparty', 'bff-exchange', 'logout'],
  '06-attribute-providers': ['attr-rest', 'attr-delegation'],
  '07-tokens-and-lifecycle': ['token-formats', 'refresh-rotation', 'logout'],
  '08-server-to-server': ['client-credentials', 'bff-exchange'],
  '09-scenario-catalog': ['bff-login', 'token-formats', 'attr-rest'],
  '10-troubleshooting': ['refresh-rotation', 'logout', 'bff-exchange'],
  '11-control-center': ['control-center-setup', 'legacy-proxy-sso', 'bff-login', 'attr-rest'],
  '12-openid-federation': ['openid-federation', 'fed-oidc-inbound'],
  glossary: [],
  'docker-01-mental-model': ['docker-run', 'docker-compose'],
  'docker-02-images-and-builds': ['docker-build', 'docker-ghcr'],
  'docker-03-containers-lifecycle': ['docker-run', 'docker-ops'],
  'docker-04-storage-networking': ['docker-run', 'docker-compose'],
  'docker-05-compose': ['docker-compose', 'docker-ghcr'],
  'docker-06-operations-security': ['docker-ops', 'docker-security'],
  'docker-07-ghcr-and-updates': ['docker-ghcr', 'git-release-ghcr'],
  'docker-glossary': ['docker-run'],
  'git-01-mental-model': ['git-first-push', 'git-branch-merge'],
  'git-02-first-repository': ['git-first-push', 'git-remotes-auth'],
  'git-03-everyday-workflow': ['git-first-push', 'git-branch-merge'],
  'git-04-branches-merge-rebase': ['git-branch-merge', 'git-rebase'],
  'git-05-undo-recovery': ['git-undo', 'git-secrets'],
  'git-06-remotes-github': ['git-remotes-auth', 'git-first-push'],
  'git-07-settings-files-secrets': ['git-secrets', 'git-remotes-auth'],
  'git-08-tags-releases-ghcr': ['git-release-ghcr', 'docker-ghcr'],
  'git-glossary': ['git-first-push'],
  'esxtop-01-mental-model': ['esxtop-batch-capture', 'esxtop-focused-rc'],
  'esxtop-02-capture-modes': ['esxtop-batch-capture', 'esxtop-focused-rc'],
  'esxtop-03-cpu-scheduling': ['esxtop-cpu-ready', 'esxtop-triage-report'],
  'esxtop-04-memory-numa': ['esxtop-memory-reclaim', 'esxtop-triage-report'],
  'esxtop-05-storage-latency': ['esxtop-storage-latency', 'esxtop-storage-queue'],
  'esxtop-06-network-vsan': ['esxtop-network-drops', 'esxtop-triage-report'],
  'esxtop-07-focused-capture': ['esxtop-focused-rc', 'esxtop-batch-capture'],
  'esxtop-08-triage-reporting': ['esxtop-triage-report', 'esxtop-cpu-ready'],
  'esxtop-09-counter-reference': ['esxtop-cpu-ready', 'esxtop-storage-latency', 'esxtop-triage-report'],
  'esxtop-glossary': ['esxtop-batch-capture'],
  'bind-01-mental-model': ['bind-recursive-query', 'bind-authoritative-answer'],
  'bind-02-architecture': ['bind-named-conf', 'bind-change-workflow'],
  'bind-03-named-conf': ['bind-named-conf', 'bind-open-resolver'],
  'bind-04-zone-files': ['bind-zone-file', 'bind-authoritative-answer'],
  'bind-05-records': ['bind-zone-file', 'bind-home-lab'],
  'bind-06-soa-ns-delegation': ['bind-zone-delegation', 'bind-primary-secondary'],
  'bind-07-dnssec-chain': ['bind-dnssec-chain', 'bind-troubleshoot-servfail'],
  'bind-08-dnssec-operations': ['bind-dnssec-rollover', 'bind-dnssec-chain'],
  'bind-09-recursion-security': ['bind-open-resolver', 'bind-home-lab'],
  'bind-10-transfers-tsig': ['bind-primary-secondary', 'bind-dynamic-update'],
  'bind-11-views-rpz': ['bind-split-horizon', 'bind-dynamic-update'],
  'bind-12-operations': ['bind-troubleshoot-servfail', 'bind-change-workflow'],
  'bind-13-hardening': ['bind-open-resolver', 'bind-split-horizon'],
  'bind-14-dig-troubleshooting': ['bind-troubleshoot-servfail', 'bind-recursive-query'],
  'bind-15-reference': ['bind-recursive-query', 'bind-dnssec-chain'],
  'bind-glossary': ['bind-recursive-query'],
  'ssh-01-mental-model': ['ssh-first-connection', 'ssh-troubleshoot'],
  'ssh-02-config-precedence': ['ssh-config-precedence', 'ssh-first-connection'],
  'ssh-03-keys-and-auth': ['ssh-first-connection', 'ssh-certificates'],
  'ssh-04-host-keys-known-hosts': ['ssh-first-connection', 'ssh-troubleshoot'],
  'ssh-05-jump-hosts': ['ssh-jump-host', 'ssh-reverse-tunnel'],
  'ssh-06-port-forwarding': ['ssh-local-forward', 'ssh-reverse-tunnel'],
  'ssh-07-sshd-hardening': ['ssh-hardening', 'ssh-troubleshoot'],
  'ssh-08-certificates': ['ssh-certificates', 'ssh-hardening'],
  'ssh-09-agent-file-hygiene': ['ssh-first-connection', 'ssh-jump-host'],
  'ssh-10-troubleshooting': ['ssh-troubleshoot', 'ssh-hardening'],
  'ssh-11-reference': ['ssh-first-connection', 'ssh-local-forward', 'ssh-certificates'],
  'ssh-glossary': ['ssh-first-connection'],
  'revshell-01-mental-model': ['revshell-reverse-callback', 'revshell-bind-shell'],
  'revshell-02-payload-families': ['revshell-reverse-callback', 'revshell-listener'],
  'revshell-03-listeners': ['revshell-listener', 'revshell-troubleshoot'],
  'revshell-04-tty-upgrades': ['revshell-tty-upgrade', 'revshell-reverse-callback'],
  'revshell-05-encoding-quoting': ['revshell-encoding', 'revshell-troubleshoot'],
  'revshell-06-bind-shells-nat': ['revshell-bind-shell', 'revshell-reverse-callback'],
  'revshell-07-ssh-reverse-tunnel': ['revshell-ssh-tunnel', 'ssh-reverse-tunnel'],
  'revshell-08-frameworks-payloads': ['revshell-frameworks', 'revshell-detect-respond'],
  'revshell-09-detection-defense': ['revshell-detect-respond', 'revshell-reverse-callback'],
  'revshell-10-troubleshooting': ['revshell-troubleshoot', 'revshell-listener'],
  'revshell-11-reference': ['revshell-reverse-callback', 'revshell-listener', 'revshell-detect-respond'],
  'revshell-glossary': ['revshell-reverse-callback'],
  'pentest-01-ethics-scope': ['pentest-engagement-scope', 'pentest-report-retest'],
  'pentest-02-methodology': ['pentest-engagement-scope', 'pentest-report-retest'],
  'pentest-03-lab-toolchain': ['pentest-web-recon', 'pentest-network-enum'],
  'pentest-04-network-foundations': ['pentest-network-enum', 'pentest-ipv6-pivot'],
  'pentest-05-recon-osint': ['pentest-recon-osint', 'pentest-web-recon'],
  'pentest-06-scanning-enumeration': ['pentest-network-enum', 'pentest-ad-enum'],
  'pentest-07-ad-foundations': ['pentest-ad-enum', 'pentest-ad-lateral'],
  'pentest-08-ad-enumeration': ['pentest-ad-enum', 'pentest-ad-lateral'],
  'pentest-09-ad-exploitation': ['pentest-ad-lateral', 'pentest-windows-privesc'],
  'pentest-10-web-foundations': ['pentest-web-recon', 'pentest-auth-access'],
  'pentest-11-web-recon': ['pentest-web-recon', 'pentest-api-bola'],
  'pentest-12-auth-access-control': ['pentest-auth-access', 'pentest-api-bola'],
  'pentest-13-injection': ['pentest-injection', 'pentest-file-ssrf'],
  'pentest-14-file-upload-ssrf': ['pentest-file-ssrf', 'pentest-injection'],
  'pentest-15-api-foundations': ['pentest-api-bola', 'pentest-api-fuzz'],
  'pentest-16-api-fuzzing': ['pentest-api-fuzz', 'pentest-graphql'],
  'pentest-17-graphql': ['pentest-graphql', 'pentest-api-bola'],
  'pentest-18-oauth-oidc': ['pentest-oauth-flow', 'pentest-jwt'],
  'pentest-19-jwt': ['pentest-jwt', 'pentest-oauth-flow'],
  'pentest-20-cloud-identity': ['pentest-cloud-tenant', 'pentest-cloud-api-surface'],
  'pentest-21-cloud-api-surface': ['pentest-cloud-api-surface', 'pentest-cloud-tenant'],
  'pentest-22-linux-privesc': ['pentest-linux-privesc', 'pentest-ad-lateral'],
  'pentest-23-windows-privesc': ['pentest-windows-privesc', 'pentest-ad-lateral'],
  'pentest-24-pivoting-opsec': ['pentest-ipv6-pivot', 'pentest-ad-lateral'],
  'pentest-25-reporting-retest': ['pentest-report-retest', 'pentest-engagement-scope'],
  'pentest-26-expert-path': ['pentest-report-retest', 'pentest-engagement-scope'],
  'pentest-27-reference': ['pentest-recon-osint', 'pentest-ad-enum', 'pentest-api-bola', 'pentest-graphql', 'pentest-cloud-tenant'],
  'pentest-glossary': ['pentest-engagement-scope'],
  'keys-01-crypto-model': ['keys-entropy-keygen', 'keys-rotation-revocation'],
  'keys-02-asymmetric-math': ['keys-entropy-keygen', 'keys-ssh-auth'],
  'keys-03-key-lifecycle': ['keys-entropy-keygen', 'keys-rotation-revocation', 'keys-hsm-agent'],
  'keys-04-encodings-formats': ['keys-csr-issuance', 'keys-entropy-keygen'],
  'keys-05-openssh-key-anatomy': ['keys-ssh-auth', 'keys-hsm-agent'],
  'keys-06-ssh-auth-in-depth': ['keys-ssh-auth', 'keys-ssh-pq'],
  'keys-07-ssh-ca': ['keys-ssh-certificates', 'keys-rotation-revocation'],
  'keys-08-x509-anatomy': ['keys-x509-chain', 'keys-csr-issuance'],
  'keys-09-tls-handshake': ['keys-tls-handshake', 'keys-tls-pq'],
  'keys-10-pki-operations': ['keys-csr-issuance', 'keys-acme', 'keys-x509-chain'],
  'keys-11-certificate-creation': ['keys-csr-issuance', 'keys-x509-chain'],
  'keys-12-key-algorithms': ['keys-entropy-keygen', 'keys-pq-migration'],
  'keys-13-hardware-keys': ['keys-hsm-agent', 'keys-entropy-keygen'],
  'keys-14-quantum-threat': ['keys-pq-migration', 'keys-tls-pq', 'keys-ssh-pq'],
  'keys-15-pqc-algorithms': ['keys-tls-pq', 'keys-ssh-pq', 'keys-pq-certificates'],
  'keys-16-pq-tls': ['keys-tls-pq', 'keys-pq-migration'],
  'keys-17-pq-ssh': ['keys-ssh-pq', 'keys-pq-migration'],
  'keys-18-pq-certificates': ['keys-pq-certificates', 'keys-pq-migration'],
  'keys-19-rotation-revocation': ['keys-rotation-revocation', 'keys-expiry-outage'],
  'keys-20-monitoring-inventory': ['keys-hardening-scan', 'keys-expiry-outage'],
  'keys-21-hardening': ['keys-hardening-scan', 'keys-expiry-outage'],
  'keys-22-troubleshooting': ['keys-expiry-outage', 'keys-hardening-scan'],
  'keys-23-reference': ['keys-entropy-keygen', 'keys-ssh-auth', 'keys-x509-chain', 'keys-tls-handshake', 'keys-tls-pq', 'keys-ssh-pq', 'keys-pq-certificates'],
  'keys-glossary': ['keys-entropy-keygen', 'keys-ssh-auth', 'keys-x509-chain', 'keys-tls-pq'],
  'net-01-mental-model': ['net-ipv4-packet-journey', 'net-arp'],
  'net-02-ipv4-header': ['net-ipv4-packet-journey', 'net-pmtu'],
  'net-03-ipv4-addressing': ['net-subnetting-vlsm', 'net-ipv4-packet-journey'],
  'net-04-subnetting': ['net-subnetting-vlsm'],
  'net-05-routing': ['net-routing-lpm', 'net-ipv4-packet-journey'],
  'net-06-arp': ['net-arp', 'net-ipv6-slaac'],
  'net-07-nat-foundations': ['net-source-nat', 'net-destination-nat'],
  'net-08-source-nat': ['net-source-nat', 'net-hairpin-nat'],
  'net-09-destination-nat': ['net-destination-nat', 'net-hairpin-nat'],
  'net-10-nat-troubleshooting': ['net-nat-troubleshoot', 'net-pmtu'],
  'net-11-ipv6-header': ['net-ipv6-packet-journey', 'net-pmtu'],
  'net-12-ipv6-addressing': ['net-ipv6-slaac', 'net-ipv6-subnetting'],
  'net-13-ipv6-subnetting': ['net-ipv6-subnetting'],
  'net-14-ipv6-ndp': ['net-ipv6-slaac'],
  'net-15-ipv6-routing': ['net-ipv6-packet-journey', 'net-routing-lpm'],
  'net-16-ipv6-firewalling': ['net-ipv6-firewall', 'net-ipv6-slaac'],
  'net-17-dual-stack': ['net-dual-stack', 'net-nat64'],
  'net-18-ipv6-transition': ['net-nat64', 'net-dual-stack'],
  'net-19-ipv4-vs-ipv6': ['net-ipv4-packet-journey', 'net-ipv6-packet-journey', 'net-dual-stack'],
  'net-20-ip-calculator': ['net-subnetting-vlsm', 'net-ipv6-subnetting'],
  'net-21-troubleshooting': ['net-nat-troubleshoot', 'net-ipv4-packet-journey', 'net-pmtu'],
  'net-22-reference': ['net-ipv4-packet-journey', 'net-source-nat', 'net-destination-nat', 'net-ipv6-slaac', 'net-nat64'],
  'net-glossary': ['net-ipv4-packet-journey', 'net-source-nat', 'net-ipv6-slaac'],
};

export function renderLearnIndex(view) {
  const completed = completedChapters();
  const summary = progressSummary(DOCS.length);
  const quiz = summary.quiz;

  view.innerHTML = `
    <header class="page-head">
      <p class="eyebrow">Written track</p>
      <h1>Learn the whole machine</h1>
      <p class="page-lede">
        ${DOCS.length} chapters across ${TOPIC_ORDER.length} tracks. Start with OneGate federation, Docker on Linux, Git &amp; GHCR, HAProxy, ESXi performance, BIND DNS, IPv4/IPv6 networking, SSH, reverse-shell fundamentals, the full pentest path or the advanced keys and post-quantum track — each track has its own path, but search and progress work across all of them.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#/learn/01-architecture">${icon('book', 15)} Start with the big picture</a>
        <a class="btn" href="#/scenarios">${icon('play', 15)} Skip to the simulations</a>
      </div>
    </header>

    <section class="learn-search" aria-label="Chapter search">
      <label class="search search-wide">
        <span class="sr-only">Search all chapters</span>
        <input type="search" placeholder="Search all ${DOCS.length} chapters…" data-chapter-search autocomplete="off">
      </label>
      <p class="list-count dim" data-search-count aria-live="polite"></p>
    </section>

    <section class="learn-progress">
      <div class="learn-progress-copy">
        <p class="eyebrow">Your progress</p>
        <strong>${summary.completed} of ${summary.total} chapters complete</strong>
        <span class="dim">${quiz.attempts ? `Quiz best: ${quiz.bestPercent}% across ${quiz.attempts} attempt${quiz.attempts === 1 ? '' : 's'}.` : 'No quiz attempts yet.'}</span>
      </div>
      <div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${summary.percent}" aria-label="Chapter completion">
        <span style="width:${summary.percent}%"></span>
      </div>
      <a class="btn btn-sm" href="#/quiz">${icon('check', 14)} Take the quiz</a>
    </section>

    <section class="search-results" data-search-results hidden></section>

    <section class="doc-index" data-doc-index>
      ${TOPIC_ORDER.map((topicId) => {
        const topic = TOPICS[topicId];
        const docs = DOCS.filter((d) => d.topic === topicId);
        const chapters = [...new Set(docs.map((d) => d.chapter))];
        return `<section class="topic-learn-block">
          <div class="topic-learn-head">
            <div class="chapter-head">
              <h2><span class="topic-mini-icon ${topic.accent}">${icon(topic.icon, 17)}</span>${esc(topic.title)}</h2>
              <span class="pill">${docs.length} chapters</span>
            </div>
            <p>${esc(topic.summary)}</p>
            <a class="btn btn-sm btn-ghost" href="#/topic/${esc(topicId)}">Open the ${esc(topic.shortTitle)} track ${icon('arrow', 13)}</a>
          </div>
          ${chapters.map((chapter) => {
            const items = docs.filter((d) => d.chapter === chapter);
            return `<div class="chapter-block">
              <div class="chapter-head"><h3>${esc(chapter)}</h3><span class="pill">${items.length}</span></div>
              <div class="cards">${items.map((d) => docCard(d, completed.has(d.slug))).join('')}</div>
            </div>`;
          }).join('')}
        </section>`;
      }).join('')}
    </section>

    <div class="callout">
      <strong>How to read this site.</strong> The chapters are the reference; the simulations are where the
      details become obvious. If you only have ten minutes, read chapter 1 and run
      <a href="#/sim/bff-login">BFF login</a> with the Tokens tab open.
    </div>
  `;

  const input = view.querySelector('[data-chapter-search]');
  const results = view.querySelector('[data-search-results]');
  const index = view.querySelector('[data-doc-index]');
  const count = view.querySelector('[data-search-count]');
  let sequence = 0;

  const renderResults = (query, items) => {
    results.hidden = false;
    index.hidden = true;
    if (!items.length) {
      count.textContent = `No chapters match “${query}”.`;
      results.innerHTML = `<div class="empty-state"><strong>No chapter matches that.</strong>
        <p class="muted">Try a protocol name, a claim such as <code>aud</code>, or a term such as “PKCE”.</p>
        <button class="btn btn-sm" type="button" data-clear-search>Clear search</button></div>`;
      return;
    }
    count.textContent = `${items.length} matching section${items.length === 1 ? '' : 's'}${items.length >= 30 ? ' (first 30)' : ''} — showing the best matches first.`;
    results.innerHTML = `<div class="cards">${items.map((item) => {
      const doc = docBySlug(item.slug);
      const topic = doc ? TOPICS[doc.topic] : null;
      return `<a class="card search-result" href="#/learn/${esc(item.slug)}">
        <div class="card-meta"><span class="pill">${esc(item.docTitle)}</span>${topic ? `<span class="pill">${esc(topic.shortTitle)}</span>` : ''}${item.chapter ? '' : `<span class="pill">${esc(item.heading)}</span>`}</div>
        <h3>${esc(item.chapter ? item.docTitle : item.heading)}</h3>
        <p>${item.snippetHtml}</p>
      </a>`;
    }).join('')}</div>`;
  };

  const runSearch = debounce(async () => {
    const query = input.value.trim();
    const seq = sequence;
    if (!query) {
      results.hidden = true;
      index.hidden = false;
      count.textContent = '';
      return;
    }
    if (query.length < 2) {
      results.hidden = true;
      index.hidden = false;
      count.textContent = 'Type at least two characters.';
      return;
    }

    results.hidden = false;
    index.hidden = true;
    count.textContent = 'Searching every chapter…';
    results.innerHTML = '<div class="loading" role="status"><span class="spinner"></span> Searching…</div>';
    const items = await searchChapters(query);
    if (seq !== sequence || !document.body.contains(results)) return;
    renderResults(query, items);
  }, 180);

  input.addEventListener('input', () => {
    sequence += 1;
    runSearch();
  });
  results.addEventListener('click', (event) => {
    if (!event.target.closest('[data-clear-search]')) return;
    input.value = '';
    input.focus();
    sequence += 1;
    runSearch();
  });
}

export async function renderLearnDoc(view, slug, isCurrent = () => true) {
  const meta = docBySlug(slug);
  if (!meta) {
    view.innerHTML = notFound(slug);
    return;
  }

  let source;
  try {
    source = await loadDoc(slug);
  } catch (err) {
    if (!isCurrent()) return;
    view.innerHTML = `<div class="page-head"><p class="eyebrow">Chapter</p><h1>${esc(meta.title)}</h1></div>
      <div class="card" style="border-color:var(--danger)">
        <h2 style="margin-top:0">The chapter file could not be loaded</h2>
        <p class="muted">${esc(String(err.message || err))}</p>
        <p>Make sure the site is served by <code>start.py</code> (or another static server) from the <code>public/</code> directory, not opened as a <code>file://</code> URL.</p>
        <p><a href="#/learn">Back to all chapters</a></p>
      </div>`;
    return;
  }
  if (!isCurrent()) return;

  const { html, toc } = render(source);
  const pos = DOCS.findIndex((d) => d.slug === slug);
  const prev = pos > 0 ? DOCS[pos - 1] : null;
  const next = pos < DOCS.length - 1 ? DOCS[pos + 1] : null;
  const related = (RELATED[slug] || []).map(scenarioById).filter(Boolean);
  const minutes = readingTime(source);
  const complete = chapterIsComplete(slug);
  const topic = TOPICS[meta.topic];

  document.title = `${meta.title} · Learning Lab`;

  view.innerHTML = `
    <div class="doc-wrap">
      <nav class="crumbs" aria-label="Breadcrumb">
        <a href="#/learn">Learn</a><span aria-hidden="true">/</span>
        <a href="#/topic/${esc(meta.topic)}">${esc(topic?.shortTitle || meta.topic)}</a><span aria-hidden="true">/</span>
        <span>${esc(meta.chapter)}</span>
      </nav>

      <header class="doc-head">
        <p class="eyebrow">${esc(meta.chapter)}</p>
        <h1>${esc(meta.title)}</h1>
        <p class="page-lede">${esc(meta.blurb)}</p>
        <div class="doc-meta">
          <span class="pill">${minutes} min read</span>
          <span class="pill">Chapter ${pos + 1} of ${DOCS.length}</span>
          <button class="btn btn-sm ${complete ? 'btn-primary' : 'btn-ghost'}" type="button" data-progress-toggle aria-pressed="${complete}">
            ${icon(complete ? 'check' : 'book', 13)} <span data-progress-label>${complete ? 'Completed' : 'Mark complete'}</span>
          </button>
          <button class="btn btn-sm btn-ghost" type="button" data-copy-link>${icon('link', 13)} Copy link</button>
        </div>
      </header>

      ${(slug === 'glossary' || slug.endsWith('-glossary')) ? `<div class="glossary-tools">
        <label class="search search-wide">
          <span class="sr-only">Filter glossary terms</span>
          <input type="search" placeholder="Filter glossary terms…" data-glossary-filter aria-controls="doc-body" autocomplete="off">
        </label>
        <span class="dim" data-glossary-count aria-live="polite"></span>
      </div>` : ''}

      <div class="doc-layout">
        <aside class="doc-toc" aria-label="On this page">
          <h4>On this page</h4>
          ${toc.length
            ? toc.map((h) => `<a class="lvl${h.level}" href="#/learn/${esc(slug)}" data-toc="${esc(h.id)}">${esc(h.text)}</a>`).join('')
            : '<p class="dim" style="font-size:.78rem">This chapter has no sections.</p>'}
          ${related.length ? `<h4 style="margin-top:1.2rem">Simulate it</h4>
            ${related.map((s) => `<a href="#/sim/${esc(s.id)}">${esc(s.title)}</a>`).join('')}` : ''}
        </aside>

        <article class="prose" id="doc-body" data-doc-body>${html}</article>
      </div>

      ${(slug === 'glossary' || slug.endsWith('-glossary')) ? '<p class="glossary-empty dim" data-glossary-empty hidden>No glossary terms match that filter.</p>' : ''}

      ${related.length ? `<section class="doc-try">
        <div class="section-head"><div><h2>Put it in motion</h2><p>The same ideas, animated with a live token vault.</p></div></div>
        <div class="cards">${related.map((s) => `<a class="card" href="#/sim/${esc(s.id)}">
          <div class="card-meta"><span class="pill accent">${esc(CATEGORIES[s.category]?.label || s.category)}</span><span class="pill">${s.stepLabel || `${s.stepCount} steps`}</span></div>
          <h3>${esc(s.title)}</h3><p>${esc(s.summary)}</p>
        </a>`).join('')}</div>
      </section>` : ''}

      <nav class="doc-nav" aria-label="Chapter navigation">
        ${prev ? `<a href="#/learn/${esc(prev.slug)}"><span class="dir">← Previous</span><span class="ttl">${esc(prev.title)}</span></a>` : '<span></span>'}
        ${next ? `<a href="#/learn/${esc(next.slug)}" style="text-align:right"><span class="dir">Next →</span><span class="ttl">${esc(next.title)}</span></a>` : '<span></span>'}
      </nav>
    </div>
  `;

  const copy = view.querySelector('[data-copy-link]');
  if (copy) {
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(location.href);
        copy.innerHTML = `${icon('check', 13)} Copied`;
        setTimeout(() => { copy.innerHTML = `${icon('link', 13)} Copy link`; }, 1800);
      } catch {
        copy.textContent = 'Copy failed — use the address bar';
      }
    });
  }

  const progressToggle = view.querySelector('[data-progress-toggle]');
  if (progressToggle) {
    progressToggle.addEventListener('click', () => {
      const next = toggleChapterComplete(slug);
      progressToggle.classList.toggle('btn-primary', next);
      progressToggle.classList.toggle('btn-ghost', !next);
      progressToggle.setAttribute('aria-pressed', String(next));
      progressToggle.innerHTML = `${icon(next ? 'check' : 'book', 13)} <span data-progress-label>${next ? 'Completed' : 'Mark complete'}</span>`;
    });
  }

  let glossaryHandler = null;
  const glossaryFilter = view.querySelector('[data-glossary-filter]');
  if (glossaryFilter) {
    const body = view.querySelector('[data-doc-body]');
    const terms = [...body.querySelectorAll('p')].filter((p) => p.querySelector('strong'));
    const termSet = new Set(terms);
    const headings = [...body.querySelectorAll('h2')];
    const countEl = view.querySelector('[data-glossary-count]');
    const emptyEl = view.querySelector('[data-glossary-empty]');

    const applyGlossaryFilter = () => {
      const query = glossaryFilter.value.trim().toLowerCase();
      let visible = 0;
      for (const p of body.querySelectorAll('p')) {
        const match = termSet.has(p) && p.textContent.toLowerCase().includes(query);
        p.hidden = Boolean(query) && !match;
        if (match) visible += 1;
      }
      for (const heading of headings) {
        if (!query) { heading.hidden = false; continue; }
        let sibling = heading.nextElementSibling;
        let group = 0;
        while (sibling && sibling.tagName !== 'H2') {
          if (sibling.tagName === 'P' && !sibling.hidden && termSet.has(sibling)) group += 1;
          sibling = sibling.nextElementSibling;
        }
        heading.hidden = group === 0;
      }
      countEl.textContent = query
        ? `${visible} matching term${visible === 1 ? '' : 's'}`
        : `${terms.length} terms`;
      emptyEl.hidden = !query || visible > 0;
    };

    glossaryHandler = debounce(applyGlossaryFilter, 100);
    glossaryFilter.addEventListener('input', glossaryHandler);
    applyGlossaryFilter();
  }

  // TOC links must not change the hash route, so scroll manually.
  const links = [...view.querySelectorAll('[data-toc]')];
  for (const a of links) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById(a.dataset.toc);
      if (target) {
        const top = target.getBoundingClientRect().top + window.scrollY - 88;
        window.scrollTo({ top, behavior: 'smooth' });
        links.forEach((l) => l.classList.remove('current'));
        a.classList.add('current');
      }
    });
  }

  // Highlight the TOC entry for the section currently on screen.
  let observer = null;
  if (links.length && 'IntersectionObserver' in window) {
    const byId = new Map(links.map((a) => [a.dataset.toc, a]));
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((a) => a.classList.remove('current'));
        byId.get(entry.target.id)?.classList.add('current');
      }
    }, { rootMargin: '-15% 0px -75% 0px' });
    for (const id of byId.keys()) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
  }

  return () => {
    observer?.disconnect();
    if (glossaryHandler) glossaryFilter?.removeEventListener('input', glossaryHandler);
  };
}

function notFound(slug) {
  return `<div class="page-head">
      <p class="eyebrow">Chapter not found</p>
      <h1>No chapter called “${esc(slug)}”</h1>
      <p class="page-lede">The address may be from an older version of the site. Here is the full table of contents.</p>
    </div>
    <div class="cards">${DOCS.map((d) => docCard(d, false)).join('')}</div>
    <p style="margin-top:1.4rem"><a href="#/learn">← All chapters</a></p>`;
}
