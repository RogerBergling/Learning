/* Fixed topology library for the simulator.
   All coordinates live in a 1000 × 600 virtual canvas. The stage keeps the same
   aspect ratio, so HTML nodes (positioned with %) and SVG wires stay aligned.

   A scenario selects a layout with `layout: 'onegate' | 'docker' | 'git'`.
   Layouts may contain flat nodes and one or more groups with subnodes. */

export const STAGE = { w: 1000, h: 600 };

/* ---------------------------------------------------------------- OneGate */

export const NODES = {
  user: {
    name: 'Browser', sub: 'end user · user agent', icon: 'browser',
    rect: { x: 92, y: 300, w: 164, h: 126 },
  },
  frontend: {
    name: 'Frontend server', sub: 'web app · SPA host', icon: 'server',
    rect: { x: 878, y: 168, w: 176, h: 112 },
  },
  sp: {
    name: 'Partner SP', sub: 'external app / SP', icon: 'layers',
    rect: { x: 878, y: 302, w: 176, h: 96 },
  },
  backend: {
    name: 'Backend API', sub: 'resource server', icon: 'database',
    rect: { x: 878, y: 442, w: 176, h: 112 },
  },
  idp: {
    name: 'Partner IdP', sub: 'external OP / SAML IdP', icon: 'cloud',
    rect: { x: 500, y: 58, w: 236, h: 84 },
  },
  attr: {
    name: 'Attribute source', sub: 'LDAP · REST · Graph', icon: 'sparkle',
    rect: { x: 500, y: 552, w: 248, h: 82 },
  },
  onegate: {
    name: 'OneGate', sub: 'reverse proxy · OP · RP · BFF', icon: 'gate',
    rect: { x: 500, y: 300, w: 408, h: 334 },
    container: true,
  },
};

export const SUBNODES = {
  'og.op':    { name: 'OIDC OP', sub: 'local provider', x: 372, y: 218 },
  'og.rp':    { name: 'OIDC RP', sub: 'federation · BFF', x: 500, y: 218 },
  'og.bff':   { name: 'BFF', sub: 'cookie + proxy', x: 628, y: 218 },
  'og.proxy': { name: 'Proxy', sub: 'reverse proxy · SSO', x: 372, y: 332 },
  'og.token': { name: 'Token handler', sub: 'issue · exchange', x: 500, y: 332 },
  'og.attr':  { name: 'Attribute client', sub: 'LDAP · REST · Graph', x: 628, y: 332 },
};

export const SUBNODE_SIZE = { w: 124, h: 62 };

/* ----------------------------------------------------------------- Docker */

export const DOCKER_NODES = {
  developer: {
    name: 'Developer', sub: 'terminal · editor', icon: 'terminal',
    rect: { x: 100, y: 300, w: 176, h: 122 },
  },
  project: {
    name: 'Project files', sub: 'Dockerfile · .dockerignore', icon: 'book',
    rect: { x: 336, y: 112, w: 220, h: 112 },
  },
  daemon: {
    name: 'Docker Engine', sub: 'build · run · manage', icon: 'server',
    rect: { x: 520, y: 300, w: 220, h: 174 },
  },
  registry: {
    name: 'GHCR', sub: 'container registry', icon: 'cloud',
    rect: { x: 822, y: 112, w: 190, h: 106 },
  },
  container: {
    name: 'Container', sub: 'isolated process', icon: 'box',
    rect: { x: 810, y: 302, w: 190, h: 118 },
  },
  volume: {
    name: 'Volume', sub: 'persistent data', icon: 'database',
    rect: { x: 556, y: 520, w: 180, h: 92 },
  },
  network: {
    name: 'Bridge network', sub: 'DNS · ports', icon: 'network',
    rect: { x: 792, y: 520, w: 190, h: 92 },
  },
  deployment: {
    name: 'Deployment host', sub: 'pull · run · verify', icon: 'server',
    rect: { x: 100, y: 512, w: 170, h: 96 },
  },
};

/* -------------------------------------------------------------------- Git */

export const GIT_NODES = {
  developer: {
    name: 'Developer shell', sub: 'git CLI · editor', icon: 'terminal',
    rect: { x: 100, y: 108, w: 184, h: 100 },
  },
  working: {
    name: 'Working tree', sub: 'files you edit', icon: 'book',
    rect: { x: 100, y: 300, w: 184, h: 122 },
  },
  index: {
    name: 'Staging area', sub: 'git index', icon: 'layers',
    rect: { x: 330, y: 300, w: 184, h: 112 },
  },
  local: {
    name: 'Local repository', sub: '.git · commits · refs', icon: 'database',
    rect: { x: 556, y: 300, w: 190, h: 122 },
  },
  remote: {
    name: 'GitHub remote', sub: 'origin · push / pull', icon: 'cloud',
    rect: { x: 814, y: 300, w: 190, h: 122 },
  },
  actions: {
    name: 'GitHub Actions', sub: 'CI · publish', icon: 'server',
    rect: { x: 814, y: 112, w: 190, h: 106 },
  },
  ghcr: {
    name: 'GHCR image', sub: 'ghcr.io/...', icon: 'box',
    rect: { x: 814, y: 516, w: 190, h: 96 },
  },
  server: {
    name: 'Deployment host', sub: 'pull · verify', icon: 'server',
    rect: { x: 556, y: 516, w: 190, h: 96 },
  },
  reflog: {
    name: 'Reflog / backups', sub: 'recover lost work', icon: 'clock',
    rect: { x: 330, y: 516, w: 184, h: 96 },
  },
};

/* ------------------------------------------------------------------- HAProxy */

export const HAPROXY_NODES = {
  client: {
    name: 'Client', sub: 'browser · TLS client', icon: 'browser',
    rect: { x: 100, y: 300, w: 184, h: 122 },
  },
  web1: {
    name: 'Web server 1', sub: 'backend · healthy', icon: 'server',
    rect: { x: 846, y: 206, w: 190, h: 112 },
  },
  web2: {
    name: 'Web server 2', sub: 'backend · backup', icon: 'server',
    rect: { x: 846, y: 352, w: 190, h: 112 },
  },
  monitor: {
    name: 'Logs & stats', sub: 'errors · metrics · audit', icon: 'eye',
    rect: { x: 846, y: 520, w: 190, h: 92 },
  },
};

export const HAPROXY_SUBNODES = {
  'haproxy.fe': { name: 'Frontend', sub: 'bind · TLS', x: 372, y: 210 },
  'haproxy.acl': { name: 'ACL router', sub: 'use_backend order', x: 500, y: 210 },
  'haproxy.be': { name: 'Backend', sub: 'servers · checks', x: 628, y: 210 },
  'haproxy.tls': { name: 'TLS terminator', sub: 'loopback / SNI', x: 372, y: 330 },
  'haproxy.health': { name: 'Health checks', sub: 'rise · fall · backup', x: 500, y: 330 },
  'haproxy.logs': { name: 'Logs & stats', sub: 'timeouts · errors', x: 628, y: 330 },
};

/* ----------------------------------------------------------------- ESXtop */

export const ESXTOP_NODES = {
  admin: {
    name: 'Support engineer', sub: 'SSH · esxtop CLI', icon: 'terminal',
    rect: { x: 100, y: 300, w: 184, h: 112 },
  },
  vm: {
    name: 'Virtual machine', sub: 'guest · vCPUs · disk · NIC', icon: 'box',
    rect: { x: 100, y: 82, w: 184, h: 104 },
  },
  storage: {
    name: 'Datastore / array', sub: 'LUN · path · DAVG', icon: 'database',
    rect: { x: 848, y: 486, w: 164, h: 92 },
  },
  network: {
    name: 'Physical network', sub: 'switch · NIC · link', icon: 'cloud',
    rect: { x: 848, y: 90, w: 164, h: 92 },
  },
  report: {
    name: 'Capture analysis', sub: 'findings · action plan · report', icon: 'eye',
    rect: { x: 100, y: 500, w: 184, h: 90 },
  },
};

export const ESXTOP_SUBNODES = {
  'esxi.esxtop': { name: 'esxtop', sub: 'interactive · batch · replay', x: 410, y: 220 },
  'esxi.vmkernel': { name: 'VMkernel', sub: 'CPU + memory scheduler', x: 550, y: 220 },
  'esxi.vscsi': { name: 'vSCSI / NMP', sub: 'queues · paths · latency', x: 690, y: 220 },
  'esxi.vswitch': { name: 'vSwitch / DVS', sub: 'ports · uplinks · drops', x: 550, y: 340 },
  'esxi.metrics': { name: 'PDH counters', sub: 'per-world samples', x: 690, y: 340 },
};

/* -------------------------------------------------------------------- BIND */

export const BIND_NODES = {
  client: {
    name: 'Client / dig', sub: 'stub resolver · UDP/TCP 53', icon: 'terminal',
    rect: { x: 90, y: 300, w: 174, h: 112 },
  },
  home: {
    name: 'Home devices', sub: 'laptop · phone · IoT', icon: 'browser',
    rect: { x: 90, y: 90, w: 174, h: 108 },
  },
  router: {
    name: 'Home router', sub: 'DHCP · DNS forwarder', icon: 'network',
    rect: { x: 90, y: 510, w: 174, h: 96 },
  },
  resolver: {
    name: 'Recursive resolver', sub: 'BIND · cache · DNSSEC', icon: 'server',
    rect: { x: 330, y: 300, w: 200, h: 132 },
  },
  root: {
    name: 'Root servers', sub: 'root hints · trust anchor', icon: 'cloud',
    rect: { x: 602, y: 62, w: 174, h: 94 },
  },
  tld: {
    name: 'TLD servers', sub: 'com · net · org', icon: 'cloud',
    rect: { x: 812, y: 62, w: 174, h: 94 },
  },
  parent: {
    name: 'Parent zone', sub: 'registry · NS · DS', icon: 'layers',
    rect: { x: 812, y: 190, w: 174, h: 94 },
  },
  primary: {
    name: 'Authoritative primary', sub: 'named · zone files', icon: 'database',
    rect: { x: 812, y: 330, w: 174, h: 116 },
  },
  secondary: {
    name: 'Secondary', sub: 'AXFR/IXFR · journal', icon: 'database',
    rect: { x: 812, y: 482, w: 174, h: 100 },
  },
  admin: {
    name: 'DNS operator', sub: 'shell · change control', icon: 'terminal',
    rect: { x: 330, y: 505, w: 200, h: 96 },
  },
  monitor: {
    name: 'Logs & monitoring', sub: 'queries · transfers · DNSSEC', icon: 'eye',
    rect: { x: 590, y: 505, w: 184, h: 96 },
  },
};

/* -------------------------------------------------------------------- SSH */

export const SSH_NODES = {
  client: {
    name: 'Workstation', sub: 'ssh · ~/.ssh/config · agent', icon: 'terminal',
    rect: { x: 100, y: 300, w: 184, h: 112 },
  },
  agent: {
    name: 'ssh-agent', sub: 'private keys · signatures', icon: 'key',
    rect: { x: 100, y: 90, w: 184, h: 100 },
  },
  network: {
    name: 'Network path', sub: 'TCP 22 · KEX · encrypted channel', icon: 'network',
    rect: { x: 350, y: 300, w: 190, h: 112 },
  },
  bastion: {
    name: 'Jump host', sub: 'bastion · sshd · audit', icon: 'server',
    rect: { x: 520, y: 90, w: 190, h: 104 },
  },
  service: {
    name: 'Local service', sub: 'database · socket · app port', icon: 'database',
    rect: { x: 320, y: 505, w: 190, h: 92 },
  },
  ca: {
    name: 'Access CA', sub: 'user and host certificates', icon: 'key',
    rect: { x: 520, y: 505, w: 190, h: 92 },
  },
  remoteuser: {
    name: 'Remote user', sub: 'internet · relay client', icon: 'browser',
    rect: { x: 100, y: 505, w: 184, h: 92 },
  },
  monitor: {
    name: 'Logs & audit', sub: 'auth.log · journald · fail2ban', icon: 'eye',
    rect: { x: 790, y: 520, w: 184, h: 92 },
  },
};

export const SSH_SUBNODES = {
  'sshd.config': { name: 'sshd_config', sub: 'policy · ciphers · auth', x: 790, y: 215 },
  'sshd.auth': { name: 'authorized_keys', sub: 'keys · options · principals', x: 790, y: 300 },
  'sshd.session': { name: 'Session', sub: 'PTY · channels · forwards', x: 790, y: 385 },
};

/* --------------------------------------------------------- Reverse shell */

export const REVSHELL_NODES = {
  operator: {
    name: 'Operator workstation', sub: 'listener · notes · authorization', icon: 'terminal',
    rect: { x: 100, y: 300, w: 184, h: 112 },
  },
  egress: {
    name: 'NAT & firewall', sub: 'egress allowed · inbound blocked', icon: 'network',
    rect: { x: 330, y: 300, w: 190, h: 112 },
  },
  relay: {
    name: 'Relay / public host', sub: 'VPS · listener · SSH -R', icon: 'cloud',
    rect: { x: 520, y: 90, w: 190, h: 104 },
  },
  defender: {
    name: 'Defender / EDR', sub: 'process · network · audit', icon: 'shield',
    rect: { x: 520, y: 505, w: 190, h: 92 },
  },
  evidence: {
    name: 'Evidence & logs', sub: 'PCAP · auditd · timeline', icon: 'eye',
    rect: { x: 790, y: 520, w: 184, h: 92 },
  },
};

export const REVSHELL_SUBNODES = {
  'target.service': { name: 'Entry service', sub: 'web · SSH · scheduled task', x: 790, y: 190 },
  'target.shell': { name: 'Shell process', sub: 'bash · sh · cmd', x: 790, y: 265 },
  'target.fd': { name: 'File descriptors', sub: 'socket → 0,1,2', x: 790, y: 340 },
  'target.tty': { name: 'PTY / TTY state', sub: 'job control · signals', x: 790, y: 415 },
};

/* ----------------------------------------------------------------- Pentest */

export const PENTEST_NODES = {
  scope: {
    name: 'Scope & rules', sub: 'authorisation · data · stop rules', icon: 'book',
    rect: { x: 100, y: 90, w: 184, h: 100 },
  },
  tester: {
    name: 'Tester workstation', sub: 'Kali · proxy · notes', icon: 'terminal',
    rect: { x: 100, y: 300, w: 184, h: 112 },
  },
  recon: {
    name: 'Recon & OSINT', sub: 'DNS · CT · ASN · code', icon: 'eye',
    rect: { x: 330, y: 90, w: 190, h: 100 },
  },
  edge: {
    name: 'Edge & gateway', sub: 'WAF · CDN · API gateway', icon: 'network',
    rect: { x: 330, y: 300, w: 190, h: 112 },
  },
  evidence: {
    name: 'Evidence & report', sub: 'findings · CVSS · retest', icon: 'book',
    rect: { x: 330, y: 505, w: 190, h: 92 },
  },
  creds: {
    name: 'Credentials & tickets', sub: 'hashes · tokens · certificates', icon: 'key',
    rect: { x: 100, y: 505, w: 184, h: 92 },
  },
  soc: {
    name: 'SOC & detection', sub: 'EDR · SIEM · response', icon: 'shield',
    rect: { x: 540, y: 505, w: 170, h: 92 },
  },
};

export const PENTEST_SUBNODES = {
  'target.web': { name: 'Web application', sub: 'browser · session · files', x: 715, y: 190 },
  'target.api': { name: 'API / GraphQL', sub: 'REST · GraphQL · tokens', x: 845, y: 190 },
  'target.idp': { name: 'Identity provider', sub: 'OAuth · OIDC · JWT', x: 715, y: 280 },
  'target.ad': { name: 'Active Directory', sub: 'Kerberos · NTLM · ADCS', x: 845, y: 280 },
  'target.cloud': { name: 'Cloud tenant', sub: 'Entra · Azure · M365', x: 715, y: 370 },
  'target.data': { name: 'Data store', sub: 'database · files · secrets', x: 845, y: 370 },
};

/* ------------------------------------------------------------------- Keys */

export const KEY_NODES = {
  admin: {
    name: 'Admin workstation', sub: 'OpenSSL · ssh-keygen · CLI', icon: 'terminal',
    rect: { x: 100, y: 300, w: 184, h: 112 },
  },
  entropy: {
    name: 'CSPRNG / HSM', sub: 'entropy · key custody', icon: 'key',
    rect: { x: 100, y: 90, w: 184, h: 100 },
  },
  ca: {
    name: 'CA / signer', sub: 'root · intermediate · SSH CA', icon: 'key',
    rect: { x: 330, y: 90, w: 190, h: 100 },
  },
  agent: {
    name: 'ssh-agent / PKCS#11', sub: 'sign only · key boundary', icon: 'key',
    rect: { x: 540, y: 90, w: 170, h: 100 },
  },
  client: {
    name: 'Client', sub: 'browser · SSH · trust store', icon: 'browser',
    rect: { x: 330, y: 300, w: 190, h: 112 },
  },
  scanner: {
    name: 'Scanner / inventory', sub: 'key-scanner · expiry · grade', icon: 'eye',
    rect: { x: 100, y: 505, w: 184, h: 92 },
  },
  monitor: {
    name: 'Logs & alerts', sub: 'CT · OCSP · handshake', icon: 'shield',
    rect: { x: 330, y: 505, w: 190, h: 92 },
  },
  evidence: {
    name: 'Evidence & records', sub: 'inventory · audit · postmortem', icon: 'book',
    rect: { x: 530, y: 510, w: 180, h: 90 },
  },
};

export const KEY_SUBNODES = {
  'endpoint.config': { name: 'Protocol policy', sub: 'TLS / SSH versions', x: 715, y: 190 },
  'endpoint.kex': { name: 'Key exchange', sub: 'ECDHE · hybrid KEM', x: 845, y: 190 },
  'endpoint.cert': { name: 'Certificate / host key', sub: 'X.509 · SSH key', x: 715, y: 290 },
  'endpoint.trust': { name: 'Trust store', sub: 'root CA · known_hosts', x: 845, y: 290 },
  'endpoint.data': { name: 'Encrypted session', sub: 'record layer · keys', x: 715, y: 390 },
};

/* --------------------------------------------------------------------- Net */

export const NET_NODES = {
  admin: {
    name: 'Admin workstation', sub: 'ip · tcpdump · conntrack', icon: 'terminal',
    rect: { x: 100, y: 90, w: 184, h: 100 },
  },
  client: {
    name: 'Client host', sub: 'socket · source address', icon: 'browser',
    rect: { x: 100, y: 300, w: 184, h: 112 },
  },
  internet: {
    name: 'Internet', sub: 'public paths · AS boundaries', icon: 'cloud',
    rect: { x: 800, y: 90, w: 184, h: 100 },
  },
  server: {
    name: 'Server', sub: 'service · VIP · backend', icon: 'server',
    rect: { x: 800, y: 300, w: 190, h: 112 },
  },
  dns: {
    name: 'DNS / IPAM', sub: 'A · AAAA · reverse · plan', icon: 'database',
    rect: { x: 800, y: 465, w: 170, h: 90 },
  },
  monitor: {
    name: 'Capture / monitor', sub: 'pcap · conntrack · logs', icon: 'eye',
    rect: { x: 100, y: 505, w: 184, h: 92 },
  },
  evidence: {
    name: 'Evidence & plan', sub: 'routes · tuples · decisions', icon: 'book',
    rect: { x: 330, y: 520, w: 190, h: 80 },
  },
};

export const NET_SUBNODES = {
  'gw.lan': { name: 'LAN interface', sub: 'inside · 10.0.0.1/24', x: 350, y: 210 },
  'gw.wan': { name: 'WAN interface', sub: 'outside · 203.0.113.5', x: 510, y: 210 },
  'gw.nat': { name: 'NAT policy', sub: 'SNAT · DNAT · hairpin', x: 350, y: 300 },
  'gw.conntrack': { name: 'Conntrack table', sub: 'five-tuple · state', x: 510, y: 300 },
  'gw.route': { name: 'Routing table', sub: 'longest prefix · next hop', x: 350, y: 390 },
  'gw.nd': { name: 'ARP / NDP cache', sub: 'neighbor resolution', x: 510, y: 390 },
};

/* --------------------------------------------------------------- layouts */

const onegateNodes = Object.fromEntries(
  Object.entries(NODES).filter(([id]) => id !== 'onegate'),
);

export const LAYOUTS = {
  onegate: {
    id: 'onegate',
    label: 'OneGate',
    nodes: onegateNodes,
    groups: [{
      id: 'onegate',
      ...NODES.onegate,
      footer: 'session store · signing keys · attribute cache',
      subnodes: SUBNODES,
    }],
  },
  docker: {
    id: 'docker',
    label: 'Docker on Linux',
    nodes: DOCKER_NODES,
    groups: [],
  },
  git: {
    id: 'git',
    label: 'Git & GitHub',
    nodes: GIT_NODES,
    groups: [],
  },
  haproxy: {
    id: 'haproxy',
    label: 'HAProxy',
    nodes: HAPROXY_NODES,
    groups: [{
      id: 'haproxy',
      name: 'HAProxy',
      sub: 'frontend · ACL · backend · TLS',
      icon: 'proxy',
      rect: { x: 500, y: 300, w: 400, h: 360 },
      footer: 'config · certificates · runtime state',
      subnodes: HAPROXY_SUBNODES,
    }],
  },
  esxtop: {
    id: 'esxtop',
    label: 'ESXtop',
    nodes: ESXTOP_NODES,
    groups: [{
      id: 'esxi',
      name: 'ESXi host',
      sub: 'VMkernel · esxtop · storage · network',
      icon: 'server',
      rect: { x: 550, y: 280, w: 430, h: 240 },
      footer: 'CPU scheduler · memory · vSCSI/NMP · vSwitch',
      subnodes: ESXTOP_SUBNODES,
    }],
  },
  bind: {
    id: 'bind',
    label: 'BIND & DNS',
    nodes: BIND_NODES,
    groups: [],
  },
  ssh: {
    id: 'ssh',
    label: 'SSH',
    nodes: SSH_NODES,
    groups: [{
      id: 'server',
      name: 'SSH server',
      sub: 'sshd · policy · keys',
      icon: 'server',
      rect: { x: 790, y: 300, w: 240, h: 310 },
      footer: 'config · authorized_keys · sessions',
      subnodes: SSH_SUBNODES,
    }],
  },
  revshell: {
    id: 'revshell',
    label: 'Reverse shell',
    nodes: REVSHELL_NODES,
    groups: [{
      id: 'target',
      name: 'Target host',
      sub: 'service · shell · TTY · filesystem',
      icon: 'box',
      rect: { x: 790, y: 290, w: 240, h: 330 },
      footer: 'user context · process tree · sockets',
      subnodes: REVSHELL_SUBNODES,
    }],
  },
  pentest: {
    id: 'pentest',
    label: 'Pentesting',
    nodes: PENTEST_NODES,
    groups: [{
      id: 'target',
      name: 'Target estate',
      sub: 'web · API · identity · AD · cloud',
      icon: 'layers',
      rect: { x: 780, y: 300, w: 300, h: 340 },
      footer: 'scope · evidence · attack paths · detection',
      subnodes: PENTEST_SUBNODES,
    }],
  },
  keys: {
    id: 'keys',
    label: 'Keys & PQC',
    nodes: KEY_NODES,
    groups: [{
      id: 'endpoint',
      name: 'TLS / SSH endpoint',
      sub: 'protocol · KEX · certificate · trust',
      icon: 'server',
      rect: { x: 780, y: 300, w: 300, h: 340 },
      footer: 'record layer · handshake · certificates',
      subnodes: KEY_SUBNODES,
    }],
  },
  net: {
    id: 'net',
    label: 'IPv4 & IPv6',
    nodes: NET_NODES,
    groups: [{
      id: 'gw',
      name: 'Router / firewall',
      sub: 'interfaces · NAT · conntrack · routes',
      icon: 'network',
      rect: { x: 430, y: 300, w: 380, h: 340 },
      footer: 'forwarding · translation · neighbor state',
      subnodes: NET_SUBNODES,
    }],
  },
};

export const getLayout = (name) => LAYOUTS[name] || LAYOUTS.onegate;

function groupFor(id, layout) {
  return (layout.groups || []).find((group) => group.id === id) || null;
}

/** Bounding box for any node, group, or subnode id in a layout. */
export function rectOf(id, layoutArg = 'onegate') {
  const layout = typeof layoutArg === 'string' ? getLayout(layoutArg) : layoutArg;
  if (layout.nodes?.[id]) return layout.nodes[id].rect;
  const group = groupFor(id, layout);
  if (group) return group.rect;
  for (const g of layout.groups || []) {
    if (g.subnodes?.[id]) {
      return { x: g.subnodes[id].x, y: g.subnodes[id].y, w: SUBNODE_SIZE.w, h: SUBNODE_SIZE.h };
    }
  }
  return { x: 500, y: 300, w: 100, h: 60 };
}

export function labelOf(id, layoutArg = 'onegate') {
  const layout = typeof layoutArg === 'string' ? getLayout(layoutArg) : layoutArg;
  if (layout.nodes?.[id]) return layout.nodes[id].name;
  const group = groupFor(id, layout);
  if (group) return group.name;
  for (const g of layout.groups || []) {
    if (g.subnodes?.[id]) return g.subnodes[id].name;
  }
  return id;
}

export function allActors() {
  const actors = new Set();
  for (const layout of Object.values(LAYOUTS)) {
    for (const id of Object.keys(layout.nodes || {})) actors.add(id);
    for (const group of layout.groups || []) {
      actors.add(group.id);
      for (const id of Object.keys(group.subnodes || {})) actors.add(id);
    }
  }
  return actors;
}

function edgePoint(rect, tx, ty) {
  const cx = rect.x, cy = rect.y, hw = rect.w / 2, hh = rect.h / 2;
  const dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const sx = dx ? hw / Math.abs(dx) : Infinity;
  const sy = dy ? hh / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s };
}

function hashPair(a, b) {
  let h = 2166136261;
  const s = a + '>' + b;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

/** Build an SVG path between two actors with a gentle, deterministic bow. */
export function pathFor(from, to, layoutArg = 'onegate') {
  const a = rectOf(from, layoutArg), b = rectOf(to, layoutArg);
  const ac = { x: a.x, y: a.y }, bc = { x: b.x, y: b.y };
  const p1 = edgePoint(a, bc.x, bc.y);
  const p2 = edgePoint(b, ac.x, ac.y);
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const bend = (hashPair(from, to) % 2 === 0 ? 1 : -1) * (26 + (hashPair(from, to) % 14));
  const c1 = { x: p1.x + dx * 0.42 + nx * bend, y: p1.y + dy * 0.14 + ny * bend };
  const c2 = { x: p2.x - dx * 0.42 + nx * bend, y: p2.y - dy * 0.14 + ny * bend };
  return {
    d: `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    p1, p2,
  };
}

/** Percentage helpers for CSS positioning. */
export const pctX = (x) => (x / STAGE.w) * 100;
export const pctY = (y) => (y / STAGE.h) * 100;
