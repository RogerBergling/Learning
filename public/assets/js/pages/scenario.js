import { SCENARIOS, scenarioById } from '../scenarios/index.js';
import { CATEGORIES, TOPICS } from '../content.js';
import { SimPlayer } from '../sim/player.js';
import { esc, icon } from '../ui.js';

const DOCS_FOR = {
  foundation: ['02-oidc-basics', '08-server-to-server'],
  browser: ['02-oidc-basics', '07-tokens-and-lifecycle'],
  bff: ['05-bff', '07-tokens-and-lifecycle'],
  server: ['02-oidc-basics', '07-tokens-and-lifecycle'],
  tokens: ['07-tokens-and-lifecycle', '08-server-to-server'],
  federation: ['12-openid-federation', '04-federation-rp-saml'],
  saml: ['04-federation-rp-saml'],
  attributes: ['06-attribute-providers'],
  proxy: ['01-architecture', '05-bff'],
  setup: ['11-control-center', '01-architecture'],
  'docker-build': ['docker-02-images-and-builds', 'docker-07-ghcr-and-updates'],
  'docker-run': ['docker-03-containers-lifecycle', 'docker-04-storage-networking', 'docker-06-operations-security'],
  compose: ['docker-05-compose', 'docker-07-ghcr-and-updates'],
  git: ['git-01-mental-model', 'git-02-first-repository'],
  'git-workflow': ['git-03-everyday-workflow', 'git-04-branches-merge-rebase', 'git-05-undo-recovery'],
  'git-security': ['git-07-settings-files-secrets'],
  'git-delivery': ['git-08-tags-releases-ghcr'],
  'esxtop-capture': ['esxtop-02-capture-modes', 'esxtop-01-mental-model'],
  'esxtop-cpu': ['esxtop-03-cpu-scheduling'],
  'esxtop-memory': ['esxtop-04-memory-numa'],
  'esxtop-storage': ['esxtop-05-storage-latency'],
  'esxtop-network': ['esxtop-06-network-vsan'],
  'esxtop-ops': ['esxtop-07-focused-capture', 'esxtop-08-triage-reporting', 'esxtop-09-counter-reference'],
  'bind-foundations': ['bind-03-named-conf', 'bind-04-zone-files', 'bind-05-records'],
  'bind-query': ['bind-01-mental-model', 'bind-06-soa-ns-delegation', 'bind-14-dig-troubleshooting'],
  'bind-dnssec': ['bind-07-dnssec-chain', 'bind-08-dnssec-operations'],
  'bind-replication': ['bind-10-transfers-tsig', 'bind-11-views-rpz'],
  'bind-security': ['bind-09-recursion-security', 'bind-11-views-rpz', 'bind-13-hardening'],
  'bind-ops': ['bind-12-operations', 'bind-14-dig-troubleshooting'],
  'ssh-foundations': ['ssh-01-mental-model', 'ssh-02-config-precedence', 'ssh-03-keys-and-auth', 'ssh-04-host-keys-known-hosts'],
  'ssh-keys': ['ssh-03-keys-and-auth', 'ssh-08-certificates', 'ssh-09-agent-file-hygiene'],
  'ssh-tunnels': ['ssh-05-jump-hosts', 'ssh-06-port-forwarding'],
  'ssh-ops': ['ssh-07-sshd-hardening', 'ssh-10-troubleshooting', 'ssh-11-reference'],
  'revshell-foundations': ['revshell-01-mental-model', 'revshell-02-payload-families', 'revshell-03-listeners'],
  'revshell-listeners': ['revshell-03-listeners', 'revshell-04-tty-upgrades', 'revshell-05-encoding-quoting'],
  'revshell-tunnels': ['revshell-06-bind-shells-nat', 'revshell-07-ssh-reverse-tunnel', 'revshell-08-frameworks-payloads'],
  'revshell-defense': ['revshell-09-detection-defense', 'revshell-10-troubleshooting'],
  'pentest-foundations': ['pentest-01-ethics-scope', 'pentest-02-methodology', 'pentest-03-lab-toolchain'],
  'pentest-recon': ['pentest-04-network-foundations', 'pentest-05-recon-osint', 'pentest-06-scanning-enumeration'],
  'pentest-enterprise': ['pentest-07-ad-foundations', 'pentest-08-ad-enumeration', 'pentest-09-ad-exploitation'],
  'pentest-web': ['pentest-10-web-foundations', 'pentest-11-web-recon', 'pentest-12-auth-access-control', 'pentest-13-injection', 'pentest-14-file-upload-ssrf', 'pentest-15-api-foundations', 'pentest-16-api-fuzzing', 'pentest-17-graphql'],
  'pentest-identity': ['pentest-18-oauth-oidc', 'pentest-19-jwt', 'pentest-20-cloud-identity', 'pentest-21-cloud-api-surface'],
  'pentest-ops': ['pentest-22-linux-privesc', 'pentest-23-windows-privesc', 'pentest-24-pivoting-opsec', 'pentest-25-reporting-retest'],
  'haproxy': ['haproxy-01-mental-model', 'haproxy-02-frontends-backends'],
  'haproxy-tls': ['haproxy-03-tls-termination', 'haproxy-02-frontends-backends'],
  'haproxy-ops': ['haproxy-04-health-timeouts', 'haproxy-05-security', 'haproxy-06-operations-upgrades'],
  'keys-foundations': ['keys-01-crypto-model', 'keys-02-asymmetric-math', 'keys-03-key-lifecycle'],
  'keys-ssh': ['keys-04-encodings-formats', 'keys-05-openssh-key-anatomy', 'keys-06-ssh-auth-in-depth', 'keys-07-ssh-ca'],
  'keys-tls': ['keys-08-x509-anatomy', 'keys-09-tls-handshake', 'keys-10-pki-operations', 'keys-11-certificate-creation', 'keys-12-key-algorithms'],
  'keys-pq': ['keys-14-quantum-threat', 'keys-15-pqc-algorithms', 'keys-16-pq-tls', 'keys-17-pq-ssh', 'keys-18-pq-certificates'],
  'keys-ops': ['keys-13-hardware-keys', 'keys-19-rotation-revocation', 'keys-20-monitoring-inventory', 'keys-21-hardening', 'keys-22-troubleshooting'],
  'net-foundations': ['net-01-mental-model', 'net-02-ipv4-header', 'net-06-arp'],
  'net-ipv4': ['net-03-ipv4-addressing', 'net-04-subnetting', 'net-05-routing'],
  'net-nat': ['net-07-nat-foundations', 'net-08-source-nat', 'net-09-destination-nat', 'net-10-nat-troubleshooting'],
  'net-ipv6': ['net-11-ipv6-header', 'net-12-ipv6-addressing', 'net-13-ipv6-subnetting', 'net-14-ipv6-ndp', 'net-15-ipv6-routing', 'net-16-ipv6-firewalling', 'net-17-dual-stack', 'net-18-ipv6-transition', 'net-19-ipv4-vs-ipv6'],
  'net-ops': ['net-20-ip-calculator', 'net-21-troubleshooting', 'net-22-reference'],
};

const DOC_TITLES = {
  '01-architecture': 'The big picture',
  '02-oidc-basics': 'OIDC & OAuth 2.0',
  '05-bff': 'Backend for Frontend',
  '06-attribute-providers': 'Attribute sources & the User Attribute API',
  '07-tokens-and-lifecycle': 'Tokens, storage & lifetimes',
  '08-server-to-server': 'Server-to-server',
  '04-federation-rp-saml': 'Federation & SAML',
  '12-openid-federation': 'OpenID Federation',
  '11-control-center': 'The Control Center, end to end',
  'docker-01-mental-model': 'Docker mental model',
  'docker-02-images-and-builds': 'Images, layers and builds',
  'docker-03-containers-lifecycle': 'Container lifecycle',
  'docker-04-storage-networking': 'Storage, networking and ports',
  'docker-05-compose': 'Docker Compose',
  'docker-06-operations-security': 'Operations and security',
  'docker-07-ghcr-and-updates': 'GHCR and updates',
  'git-01-mental-model': 'Git mental model',
  'git-02-first-repository': 'Your first repository',
  'git-03-everyday-workflow': 'Everyday Git',
  'git-04-branches-merge-rebase': 'Branches, merge and rebase',
  'git-05-undo-recovery': 'Undo and recovery',
  'git-06-remotes-github': 'Remotes and GitHub',
  'git-07-settings-files-secrets': 'Settings, files and secrets',
  'git-08-tags-releases-ghcr': 'Tags, releases and GHCR',
  'esxtop-01-mental-model': 'ESXtop mental model',
  'esxtop-02-capture-modes': 'Capture modes',
  'esxtop-03-cpu-scheduling': 'CPU scheduling',
  'esxtop-04-memory-numa': 'Memory and NUMA',
  'esxtop-05-storage-latency': 'Storage latency',
  'esxtop-06-network-vsan': 'Network and vSAN',
  'esxtop-07-focused-capture': 'Focused captures',
  'esxtop-08-triage-reporting': 'Triage and reporting',
  'esxtop-09-counter-reference': 'Counter reference',
  'bind-03-named-conf': 'named.conf',
  'bind-04-zone-files': 'Zone files',
  'bind-05-records': 'DNS records',
  'bind-01-mental-model': 'DNS mental model',
  'bind-06-soa-ns-delegation': 'SOA, NS and delegation',
  'bind-14-dig-troubleshooting': 'dig and troubleshooting',
  'bind-07-dnssec-chain': 'DNSSEC chain',
  'bind-08-dnssec-operations': 'DNSSEC operations',
  'bind-10-transfers-tsig': 'Transfers and TSIG',
  'bind-11-views-rpz': 'Views and RPZ',
  'bind-09-recursion-security': 'Recursion security',
  'bind-13-hardening': 'Hardening',
  'bind-12-operations': 'Operating BIND',
  'ssh-01-mental-model': 'SSH mental model',
  'ssh-02-config-precedence': 'ssh_config precedence',
  'ssh-03-keys-and-auth': 'Keys and public-key auth',
  'ssh-04-host-keys-known-hosts': 'Host keys and known_hosts',
  'ssh-05-jump-hosts': 'Jump hosts',
  'ssh-06-port-forwarding': 'Port forwarding',
  'ssh-07-sshd-hardening': 'sshd hardening',
  'ssh-08-certificates': 'SSH certificates',
  'ssh-09-agent-file-hygiene': 'Agent and key hygiene',
  'ssh-10-troubleshooting': 'SSH troubleshooting',
  'ssh-11-reference': 'SSH reference',
  'revshell-01-mental-model': 'Reverse shell mental model',
  'revshell-02-payload-families': 'Payload families',
  'revshell-03-listeners': 'Listeners',
  'revshell-04-tty-upgrades': 'TTY upgrades',
  'revshell-05-encoding-quoting': 'Encoding and quoting',
  'revshell-06-bind-shells-nat': 'Bind shells and NAT',
  'revshell-07-ssh-reverse-tunnel': 'SSH reverse tunnels',
  'revshell-08-frameworks-payloads': 'Frameworks and payloads',
  'revshell-09-detection-defense': 'Detection and defense',
  'revshell-10-troubleshooting': 'Callback troubleshooting',
  'revshell-11-reference': 'Reverse shell reference',
  'pentest-01-ethics-scope': 'Ethics and scope',
  'pentest-02-methodology': 'Methodology and evidence',
  'pentest-03-lab-toolchain': 'Lab and toolchain',
  'pentest-04-network-foundations': 'Networking foundations',
  'pentest-05-recon-osint': 'Recon and OSINT',
  'pentest-06-scanning-enumeration': 'Scanning and enumeration',
  'pentest-07-ad-foundations': 'AD foundations',
  'pentest-08-ad-enumeration': 'AD enumeration',
  'pentest-09-ad-exploitation': 'AD exploitation',
  'pentest-10-web-foundations': 'Web foundations',
  'pentest-11-web-recon': 'Web recon',
  'pentest-12-auth-access-control': 'Auth and access control',
  'pentest-13-injection': 'Injection',
  'pentest-14-file-upload-ssrf': 'Files and SSRF',
  'pentest-15-api-foundations': 'API foundations',
  'pentest-16-api-fuzzing': 'API fuzzing',
  'pentest-17-graphql': 'GraphQL',
  'pentest-18-oauth-oidc': 'OAuth and OIDC',
  'pentest-19-jwt': 'JWT security',
  'pentest-20-cloud-identity': 'Cloud identity',
  'pentest-21-cloud-api-surface': 'Cloud API surface',
  'pentest-22-linux-privesc': 'Linux privesc',
  'pentest-23-windows-privesc': 'Windows privesc',
  'pentest-24-pivoting-opsec': 'Pivoting and OPSEC',
  'pentest-25-reporting-retest': 'Reporting and retest',
  'pentest-26-expert-path': 'Expert path',
  'pentest-27-reference': 'Pentest reference',
  'keys-01-crypto-model': 'Cryptographic model',
  'keys-02-asymmetric-math': 'Asymmetric cryptography',
  'keys-03-key-lifecycle': 'Key lifecycle',
  'keys-04-encodings-formats': 'Encodings and formats',
  'keys-05-openssh-key-anatomy': 'OpenSSH key anatomy',
  'keys-06-ssh-auth-in-depth': 'SSH authentication',
  'keys-07-ssh-ca': 'SSH certificates at scale',
  'keys-08-x509-anatomy': 'X.509 anatomy',
  'keys-09-tls-handshake': 'TLS handshake',
  'keys-10-pki-operations': 'PKI operations',
  'keys-11-certificate-creation': 'Creating certificates',
  'keys-12-key-algorithms': 'Algorithm selection',
  'keys-13-hardware-keys': 'HSM, TPM, FIDO2 and agents',
  'keys-14-quantum-threat': 'The quantum threat',
  'keys-15-pqc-algorithms': 'Post-quantum algorithms',
  'keys-16-pq-tls': 'Post-quantum TLS',
  'keys-17-pq-ssh': 'Post-quantum SSH',
  'keys-18-pq-certificates': 'Post-quantum certificates',
  'keys-19-rotation-revocation': 'Rotation and revocation',
  'keys-20-monitoring-inventory': 'Inventory and monitoring',
  'keys-21-hardening': 'Hardening TLS and SSH',
  'keys-22-troubleshooting': 'Troubleshooting keys and handshakes',
  'keys-23-reference': 'Key, certificate and PQC reference',
  'keys-glossary': 'Keys and PQC glossary',
  'net-01-mental-model': 'The network model',
  'net-02-ipv4-header': 'IPv4 header',
  'net-03-ipv4-addressing': 'IPv4 addressing',
  'net-04-subnetting': 'IPv4 subnetting and VLSM',
  'net-05-routing': 'Routing and longest prefix',
  'net-06-arp': 'ARP and neighbour discovery',
  'net-07-nat-foundations': 'NAT foundations',
  'net-08-source-nat': 'Source NAT',
  'net-09-destination-nat': 'Destination NAT',
  'net-10-nat-troubleshooting': 'NAT troubleshooting',
  'net-11-ipv6-header': 'IPv6 header',
  'net-12-ipv6-addressing': 'IPv6 addressing',
  'net-13-ipv6-subnetting': 'IPv6 subnetting',
  'net-14-ipv6-ndp': 'IPv6 NDP and SLAAC',
  'net-15-ipv6-routing': 'IPv6 routing',
  'net-16-ipv6-firewalling': 'IPv6 firewalling',
  'net-17-dual-stack': 'Dual stack',
  'net-18-ipv6-transition': 'IPv6 transition',
  'net-19-ipv4-vs-ipv6': 'IPv4 versus IPv6',
  'net-20-ip-calculator': 'IP calculator',
  'net-21-troubleshooting': 'Packet-level troubleshooting',
  'net-22-reference': 'Network reference',
  'net-glossary': 'IPv4 and IPv6 glossary',
};

export async function renderScenarioPage(view, id) {
  const s = scenarioById(id);
  if (!s) {
    view.innerHTML = `<div class="page-head">
        <p class="eyebrow">Simulation not found</p>
        <h1>There is no scenario called “${esc(id)}”</h1>
        <p class="page-lede">It may have been renamed. Here is the full list.</p>
        <p><a class="btn btn-primary" href="#/scenarios">${icon('arrow', 15)} All simulations</a></p>
      </div>`;
    return null;
  }

  const cat = CATEGORIES[s.category] || { label: s.category };
  const topic = TOPICS[s.topic] || { title: s.topic, shortTitle: s.topic };
  const idx = SCENARIOS.findIndex((x) => x.id === s.id);
  const prev = idx > 0 ? SCENARIOS[idx - 1] : null;
  const next = idx < SCENARIOS.length - 1 ? SCENARIOS[idx + 1] : null;
  const docs = (DOCS_FOR[s.category] || []).filter((slug) => DOC_TITLES[slug]);

  document.title = `${s.title} · Learning Lab`;

  view.innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="#/scenarios/${esc(s.topic)}">Simulations</a><span aria-hidden="true">/</span>
      <a href="#/topic/${esc(s.topic)}">${esc(topic.shortTitle)}</a><span aria-hidden="true">/</span>
      <span>${esc(cat.label)}</span>
    </nav>

    <header class="sim-head">
      <div>
        <div class="pills">
          <span class="pill ${s.level === 'advanced' ? 'violet' : 'accent'}">${s.level === 'advanced' ? 'Advanced' : 'Core'}</span>
          <span class="pill">${esc(cat.label)}</span>
          <span class="pill">${s.stepLabel || `${s.stepCount} steps`}</span>
          <span class="pill">${s.minutes} min</span>
          ${s.modes ? `<span class="pill ok">${esc(s.modeLabel || 'Two modes')}</span>` : ''}
        </div>
        <h1>${esc(s.title)}</h1>
        <p>${esc(s.summary)}</p>
      </div>
      <div class="sim-head-actions">
        <a class="btn btn-ghost btn-sm" href="#/scenarios/${esc(s.topic)}">${icon('close', 14)} ${esc(topic.shortTitle)} simulations</a>
        ${docs.map((slug) => `<a class="btn btn-ghost btn-sm" href="#/learn/${esc(slug)}">${icon('book', 14)} ${esc(DOC_TITLES[slug])}</a>`).join('')}
      </div>
    </header>

    <div class="sim-note">
      <span>${icon('play', 13)} Press <kbd>Space</kbd> to play, <kbd>←</kbd> <kbd>→</kbd> to step, <kbd>R</kbd> to restart.</span>
      <span class="dim">Click any credential or artifact chip in the vault to inspect it. The right-hand guide explains the goal and the first trap.</span>
    </div>

    <div id="sim-root"></div>

    <nav class="sim-pager" aria-label="Scenario navigation">
      ${prev ? `<a href="#/sim/${esc(prev.id)}"><span class="dir">← Previous</span><span class="ttl">${esc(prev.title)}</span></a>` : '<span></span>'}
      ${next ? `<a href="#/sim/${esc(next.id)}" style="text-align:right"><span class="dir">Next →</span><span class="ttl">${esc(next.title)}</span></a>` : '<span></span>'}
    </nav>
  `;

  return new SimPlayer(view.querySelector('#sim-root'), s);
}
