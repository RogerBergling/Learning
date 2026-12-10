import { add, ITEM, cfg } from './helpers.js';

/* IPv4/IPv6 simulations. Every address, route, NAT state and capture is
   documentation data. No packet is sent and no device is contacted. */

const LABELS = {
  admin: { name: 'Admin workstation', sub: 'ip · tcpdump · conntrack' },
  client: { name: 'Client host', sub: 'socket · source address' },
  internet: { name: 'Internet', sub: 'public paths · AS boundaries' },
  server: { name: 'Server', sub: 'service · VIP · backend' },
  dns: { name: 'DNS / IPAM', sub: 'A · AAAA · reverse · plan' },
  monitor: { name: 'Capture / monitor', sub: 'pcap · conntrack · logs' },
  evidence: { name: 'Evidence & plan', sub: 'routes · tuples · decisions' },
  gw: { name: 'Router / firewall', sub: 'interfaces · NAT · conntrack · routes' },
  'gw.lan': { name: 'LAN interface', sub: 'inside · 10.0.0.1/24' },
  'gw.wan': { name: 'WAN interface', sub: 'outside · 203.0.113.5' },
  'gw.nat': { name: 'NAT policy', sub: 'SNAT · DNAT · hairpin' },
  'gw.conntrack': { name: 'Conntrack table', sub: 'five-tuple · state' },
  'gw.route': { name: 'Routing table', sub: 'longest prefix · next hop' },
  'gw.nd': { name: 'ARP / NDP cache', sub: 'neighbor resolution' },
};

export const netIpv4PacketJourney = {
  id: 'net-ipv4-packet-journey',
  title: 'IPv4 packet journey — ARP, routing, TTL and frame rewrite',
  topic: 'net',
  layout: 'net',
  category: 'net-foundations',
  level: 'core',
  minutes: 10,
  tags: ['IPv4', 'ARP', 'routing', 'TTL', 'encapsulation', 'packet capture'],
  summary:
    'Follow one IPv4 packet from a client to an off-net server: on-link decision, ARP for the gateway, route lookup, TTL decrement, frame rewrite, capture points and return path.',
  nodes: ['client', 'gw', 'gw.route', 'gw.nd', 'server', 'monitor', 'evidence'],
  stores: ['lan', 'wan', 'routes', 'nd', 'conntrack', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'client', badge: 'socket + on-link decision', channel: 'host',
      detail:
        'The application connects to `198.51.100.20:443`. The client compares the destination with its own prefix `10.0.0.10/24`: the server is off-link, so the gateway `10.0.0.1` is the next hop.\n\nA wrong mask would send the packet to the wrong place even though the default route exists.',
      vault: [
        add('lan', ITEM.ipv4({ id: 'client', name: 'Client prefix', meta: 'on-link 10.0.0.0/24', value: '10.0.0.10/24\ngateway 10.0.0.1\non-link: 10.0.0.0 - 10.0.0.255' })),
        add('lan', ITEM.packet({ id: 'pkt1', name: 'Forward packet', meta: '10.0.0.10 -> 198.51.100.20', value: 'IPv4 10.0.0.10:51514 -> 198.51.100.20:443\nTCP SYN · TTL 64 · DF' })),
      ],
      tags: ['on-link', 'mask', 'next hop'],
    },
    {
      from: 'client', to: 'gw.nd', badge: 'ARP for the gateway', channel: 'network',
      detail:
        'The client needs the gateway MAC. It sends an ARP request for `10.0.0.1`; the router replies with its LAN MAC. The IP destination remains `198.51.100.20` — only the frame destination changes.',
      http: {
        req: 'who has 10.0.0.1? tell 10.0.0.10',
        res: '10.0.0.1 is at aa:bb:cc:dd:ee:01',
      },
      vault: [
        add('nd', ITEM.arp({ id: 'gw', name: 'Gateway ARP', meta: 'REACHABLE · LAN', value: '10.0.0.1 -> aa:bb:cc:dd:ee:01\ndev eth0 · state REACHABLE' })),
      ],
      tags: ['ARP', 'gateway MAC', 'L2 rewrite'],
    },
    {
      from: 'gw', to: 'gw.route', badge: 'route lookup + TTL decrement', channel: 'internal',
      detail:
        'The router strips the frame, validates the IPv4 header, decrements TTL from 64 to 63 and looks up `198.51.100.20` in the FIB. A default route or a more-specific route selects the WAN interface and next hop.',
      vault: [
        add('routes', ITEM.route({ id: 'default', name: 'Default route', meta: 'via 203.0.113.1', value: 'default via 203.0.113.1 dev wan0\nconnected: 10.0.0.0/24 dev lan0' })),
        add('lan', ITEM.packet({ id: 'pkt2', name: 'Routed packet', meta: 'TTL 63 · new frame', value: 'IPv4 10.0.0.10:51514 -> 198.51.100.20:443\nTTL 63 · DF · checksum updated' })),
      ],
      tags: ['FIB', 'TTL', 'checksum', 'next hop'],
    },
    {
      from: 'gw.route', to: 'gw.wan', badge: 'new frame, same IP packet', channel: 'network',
      detail:
        'The router builds a new L2 frame for the WAN: source MAC is the WAN interface, destination MAC is the upstream next hop. The IP source and destination are unchanged (no NAT in this flow).',
      vault: [
        add('routes', ITEM.packet({ id: 'pkt3', name: 'WAN frame', meta: 'src MAC = WAN · TTL 63', value: 'Ethernet src 00:11:22:33:44:55 dst 66:77:88:99:aa:bb\nIPv4 10.0.0.10 -> 198.51.100.20 · TTL 63' })),
      ],
      tags: ['frame rewrite', 'MAC', 'no NAT'],
    },
    {
      from: 'gw.wan', to: 'server', badge: 'internet path + reply', channel: 'network',
      detail:
        'The packet crosses the internet. The server receives source `10.0.0.10` only if the path supports private addressing; in a real internet flow this is where SNAT would change the source. The reply must have a route back to the client or translator.',
      vault: [
        add('wan', ITEM.packet({ id: 'reply', name: 'Server reply', meta: '198.51.100.20 -> 10.0.0.10', value: 'TCP SYN-ACK\nIPv4 198.51.100.20:443 -> 10.0.0.10:51514\nTTL 64' })),
      ],
      tags: ['return path', 'private address', 'NAT boundary'],
    },
    {
      from: 'server', to: 'gw', badge: 'return route + state check', channel: 'back',
      detail:
        'The reply reaches the router. A stateful firewall must have seen the forward flow; if the router is doing NAT, conntrack must have the translation. Without state, the reply is dropped or misrouted.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'flow', name: 'Flow state', meta: 'client -> server · ESTABLISHED', value: 'tcp 10.0.0.10:51514 -> 198.51.100.20:443\nreply seen · ESTABLISHED' })),
      ],
      tags: ['conntrack', 'stateful firewall', 'return path'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'capture on both sides', channel: 'report',
      detail:
        'Capture inside and outside the router. Compare source/destination, TTL, flags and frame addresses. One capture shows what one interface saw; two captures show what the router changed.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'trace', name: 'Packet path record', meta: 'inside + outside captures', value: 'inside: 10.0.0.10:51514 -> 198.51.100.20:443 TTL 64\noutside: same IPs, TTL 63\nframe rewritten at router\nreturn flow ESTABLISHED' })),
      ],
      tags: ['tcpdump', 'evidence', 'TTL comparison'],
    },
  ],
  notes: [
    'The IP packet survives the router; the frame does not.',
    'TTL and the header checksum change at every hop.',
    'NAT is a separate policy; this flow has none.',
    'A return route is as important as the forward route.',
  ],
  config: [
    cfg('Packet-path checklist', [
      'Is the destination on-link or via a gateway?',
      'Is the gateway ARP/NDP entry reachable?',
      'Which route wins by longest prefix?',
      'Did NAT or a firewall change the tuple?',
      'Does the return path have state and a route?',
    ]),
  ],
  pitfalls: [
    'Assuming the server sees the client address without checking NAT.',
    'Reading only the inside capture.',
    'Ignoring a TTL drop that reveals a tunnel or policy hop.',
    'Treating ARP failure as an IP routing failure.',
  ],
  productionChecks: [
    'Forward and return tuples are documented.',
    'ARP/NDP entries are healthy on both sides.',
    'TTL/hop limit and MTU are consistent with the path.',
    'Captures exist at more than one point for incidents.',
  ],
};

export const netSubnettingVlsm = {
  id: 'net-subnetting-vlsm',
  title: 'Subnetting and VLSM — from requirements to an allocation plan',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv4',
  level: 'core',
  minutes: 10,
  tags: ['subnetting', 'VLSM', 'CIDR', 'IPAM', 'summarisation', 'IPv4'],
  summary:
    'Turn host requirements into a VLSM plan: choose prefix sizes, allocate the largest block first, verify alignment, summarise, and record the plan in IPAM.',
  nodes: ['admin', 'dns', 'gw.route', 'client', 'server', 'evidence'],
  stores: ['netlab', 'subnets', 'routes', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'admin', badge: 'collect host requirements', channel: 'cli',
      detail:
        'Write down each segment and its host count: users 100, servers 50, management 25, point-to-point 2. Add growth headroom before choosing prefixes; a /26 that fits 50 today may not fit next year.',
      vault: [
        add('netlab', ITEM.evidence({ id: 'req', name: 'Requirements', meta: 'users · servers · mgmt · p2p', value: 'users 100\nservers 50\nmanagement 25\npoint-to-point 2' })),
      ],
      tags: ['requirements', 'growth', 'VLSM'],
    },
    {
      from: 'admin', to: 'dns', badge: 'choose prefix sizes', channel: 'internal',
      detail:
        'Pick the smallest prefix that fits each requirement: /25 for 100, /26 for 50, /27 for 25, /30 for 2. Allocations must start at a multiple of their block size.',
      vault: [
        add('subnets', ITEM.subnet({ id: 'sizes', name: 'Prefix choices', meta: '/25 · /26 · /27 · /30', value: 'users /25 (126 usable)\nservers /26 (62)\nmanagement /27 (30)\np2p /30 (2)' })),
      ],
      tags: ['prefix size', 'block size', 'usable hosts'],
    },
    {
      from: 'dns', to: 'gw.route', badge: 'allocate 10.10.0.0/24', channel: 'cli',
      detail:
        'Start at `10.10.0.0/24`. Allocate the largest block first, then continue at the next free address. Do not leave a gap that prevents the next block from aligning.',
      vault: [
        add('subnets', ITEM.subnet({ id: 'users', name: 'Users', meta: '10.10.0.0/25', value: 'network 10.10.0.0\nbroadcast 10.10.0.127\nhosts .1 - .126 · 126 usable' })),
        add('subnets', ITEM.subnet({ id: 'servers', name: 'Servers', meta: '10.10.0.128/26', value: 'network 10.10.0.128\nbroadcast 10.10.0.191\nhosts .129 - .190 · 62 usable' })),
      ],
      tags: ['largest first', 'alignment', 'allocation'],
    },
    {
      from: 'gw.route', to: 'client', badge: 'management and point-to-point', channel: 'internal',
      detail:
        'Continue: `10.10.0.192/27` for management and `10.10.0.224/30` for the point-to-point link. The remaining `.228–.255` is free reserve.',
      vault: [
        add('subnets', ITEM.subnet({ id: 'mgmt', name: 'Management', meta: '10.10.0.192/27', value: 'network 10.10.0.192\nbroadcast 10.10.0.223\nhosts .193 - .222 · 30 usable' })),
        add('subnets', ITEM.subnet({ id: 'p2p', name: 'Point-to-point', meta: '10.10.0.224/30', value: 'network 10.10.0.224\nbroadcast 10.10.0.227\nhosts .225 - .226 · 2 usable' })),
      ],
      tags: ['/27', '/30', 'reserve'],
    },
    {
      from: 'client', to: 'server', badge: 'verify alignment and overlap', channel: 'host',
      detail:
        'Check every network address is a multiple of its block size and no two prefixes overlap. A common mistake is placing a /26 at `.224` — it would overlap the /30 and the reserve.',
      http: {
        req: 'ipcalc 10.10.0.224/26\nipcalc 10.10.0.192/27',
        res: '10.10.0.224/26 -> network 10.10.0.192 (overlap!)\n10.10.0.192/27 -> network 10.10.0.192 (ok)',
      },
      tags: ['overlap check', 'alignment', 'ipcalc'],
    },
    {
      from: 'server', to: 'evidence', badge: 'summarise and record', channel: 'report',
      detail:
        'Record the plan with gateway, VLAN, DHCP scope and owner. If the four blocks are contiguous, a summary route can cover them; document which addresses are reserved so the summary does not black-hole future growth.',
      vault: [
        add('routes', ITEM.route({ id: 'summary', name: 'Summary', meta: '10.10.0.0/24', value: '10.10.0.0/24 covers the allocations\nfree: 10.10.0.228 - 10.10.0.255' })),
        add('evidence', ITEM.evidence({ id: 'plan', name: 'Allocation plan', meta: 'prefix · VLAN · owner', value: '10.10.0.0/25 users VLAN 10\n10.10.0.128/26 servers VLAN 20\n10.10.0.192/27 mgmt VLAN 30\n10.10.0.224/30 p2p\nreserve .228-.255' })),
      ],
      tags: ['IPAM', 'summary', 'documentation'],
    },
  ],
  notes: [
    'Allocate largest blocks first.',
    'Every block starts at a multiple of its size.',
    'A summary can hide unallocated space; plan the reserve.',
    'Record VLAN, gateway, DHCP and owner with the prefix.',
  ],
  config: [
    cfg('VLSM checklist', [
      'Host count + growth headroom per segment.',
      'Choose the smallest fitting prefix.',
      'Allocate largest first; keep alignment.',
      'Check overlap with the calculator/IPAM.',
      'Record the summary and the free space.',
    ]),
  ],
  pitfalls: [
    'Allocating small blocks first and fragmenting the space.',
    'Using the network or broadcast address as a host.',
    'Forgetting growth headroom.',
    'Advertising a summary that includes unowned space.',
  ],
  productionChecks: [
    'No overlapping prefixes.',
    'Every network address is aligned.',
    'IPAM matches the live gateways and DHCP scopes.',
    'Summary routes have a documented reserve.',
  ],
};

export const netArp = {
  id: 'net-arp',
  title: 'ARP resolution — cache, gateway and neighbour failure',
  topic: 'net',
  layout: 'net',
  category: 'net-foundations',
  level: 'core',
  minutes: 8,
  tags: ['ARP', 'neighbor cache', 'gateway', 'L2', 'broadcast', 'troubleshooting'],
  summary:
    'Resolve a gateway with ARP, inspect cache states, and see how a stale or failed entry looks like an IP failure even though routing is correct.',
  nodes: ['client', 'gw', 'gw.lan', 'gw.nd', 'server', 'monitor'],
  stores: ['lan', 'nd', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw.nd', badge: 'ARP request for the gateway', channel: 'network',
      detail:
        'The client needs a MAC for `10.0.0.1`. It broadcasts an ARP request on the LAN. Every host sees it; only the owner replies.',
      http: {
        req: 'who has 10.0.0.1? tell 10.0.0.10',
        res: '(broadcast)',
      },
      tags: ['ARP request', 'broadcast', 'gateway'],
    },
    {
      from: 'gw.nd', to: 'gw.lan', badge: 'ARP reply and cache update', channel: 'network',
      detail:
        'The router replies with its LAN MAC. The client installs a REACHABLE entry; the router learns the client MAC from the request.',
      vault: [
        add('nd', ITEM.arp({ id: 'client', name: 'Client ARP entry', meta: '10.0.0.1 · REACHABLE', value: '10.0.0.1 -> aa:bb:cc:dd:ee:01\nstate REACHABLE · dev eth0' })),
        add('nd', ITEM.arp({ id: 'router', name: 'Router neighbour', meta: '10.0.0.10 · REACHABLE', value: '10.0.0.10 -> 52:54:00:12:34:56\nstate REACHABLE · dev lan0' })),
      ],
      tags: ['ARP reply', 'cache', 'REACHABLE'],
    },
    {
      from: 'gw.lan', to: 'client', badge: 'frame to the gateway MAC', channel: 'back',
      detail:
        'The client sends the packet to the gateway MAC with the destination IP unchanged. The router receives it, routes it, and the return flow uses the same cache entries.',
      vault: [
        add('lan', ITEM.packet({ id: 'pkt', name: 'Frame to gateway', meta: 'dst MAC = gateway', value: 'Ethernet dst aa:bb:cc:dd:ee:01\nIPv4 10.0.0.10 -> 198.51.100.20' })),
      ],
      tags: ['MAC', 'frame', 'routing'],
    },
    {
      from: 'monitor', to: 'gw.nd', badge: 'stale entry after a move', channel: 'host',
      detail:
        'After a VM move or VIP failover, the old MAC may stay in the cache. Traffic goes to the wrong port until the entry expires or is refreshed. A gratuitous ARP/NA can speed the update.',
      vault: [
        add('nd', ITEM.arp({ id: 'stale', name: 'Stale entry', meta: 'old MAC · traffic black hole', value: '10.0.0.10 -> 52:54:00:aa:bb:cc\nstate STALE · probes failing' })),
      ],
      tags: ['stale', 'failover', 'gratuitous ARP'],
    },
    {
      from: 'gw.nd', to: 'client', badge: 'probe, fail, recover', channel: 'network',
      detail:
        'The kernel probes a stale entry. If there is no reply, the entry becomes FAILED and new traffic fails. Check VLAN, port security, MAC learning and whether the host is actually up.',
      http: {
        req: 'ip neigh show 10.0.0.10',
        res: '10.0.0.10 dev eth0 FAILED',
      },
      tags: ['PROBE', 'FAILED', 'troubleshooting'],
    },
    {
      from: 'server', to: 'monitor', badge: 'prove ARP, not routing', channel: 'report',
      detail:
        'A ping to the gateway and a ping to a same-subnet host distinguish ARP from routing. If same-subnet fails but the route exists, inspect the neighbour cache and L2 path before changing routes.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'arpcase', name: 'ARP diagnosis', meta: 'cache vs route', value: 'route to 10.0.0.0/24: present\nneighbour 10.0.0.10: FAILED\nconclusion: L2/VLAN, not routing' })),
      ],
      tags: ['diagnosis', 'L2', 'evidence'],
    },
  ],
  notes: [
    'ARP resolves the next hop, not the final destination.',
    'A stale cache can outlive a VM move or VIP failover.',
    'IPv6 uses NDP, not ARP; the same state concepts apply.',
    'Check the neighbour cache before editing routes.',
  ],
  config: [
    cfg('ARP / NDP checks', [
      'Is the next hop reachable on the correct VLAN?',
      'Is the cache entry REACHABLE, STALE, PROBE or FAILED?',
      'Do gratuitous ARP/NA and failover update the peers?',
      'Is ARP/ND inspection or port security blocking the exchange?',
    ]),
  ],
  pitfalls: [
    'Changing a route when the neighbour entry is FAILED.',
    'Ignoring VLAN or port-security misconfiguration.',
    'Assuming a MAC move updates every cache instantly.',
    'Blocking NDP/ARP on a “security” rule.',
  ],
  productionChecks: [
    'Neighbour caches are monitored on routers.',
    'Failover tests include ARP/NDP convergence.',
    'Port security and inspection allow legitimate resolution.',
    'Same-subnet and off-subnet tests are separate.',
  ],
};

export const netSourceNat = {
  id: 'net-source-nat',
  title: 'Source NAT — SNAT, PAT and the return path',
  topic: 'net',
  layout: 'net',
  category: 'net-nat',
  level: 'advanced',
  minutes: 10,
  tags: ['SNAT', 'PAT', 'masquerade', 'conntrack', 'return path', 'NAT'],
  summary:
    'Translate a client to a public address with PAT, create conntrack state, follow the reply back, and see why an asymmetric return path breaks the flow.',
  nodes: ['client', 'gw', 'gw.lan', 'gw.nat', 'gw.conntrack', 'gw.wan', 'internet', 'server', 'monitor'],
  stores: ['lan', 'wan', 'nat', 'conntrack', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw.lan', badge: 'outbound packet to the gateway', channel: 'network',
      detail:
        'The client sends `10.0.0.10:51514 -> 198.51.100.20:443` to the gateway. The router must forward it and apply source NAT for the private source.',
      vault: [
        add('lan', ITEM.packet({ id: 'in', name: 'Inside packet', meta: 'private source', value: 'IPv4 10.0.0.10:51514 -> 198.51.100.20:443\nTCP SYN · TTL 64' })),
      ],
      tags: ['inside', 'private source', 'forward'],
    },
    {
      from: 'gw.lan', to: 'gw.nat', badge: 'SNAT/PAT decision', channel: 'internal',
      detail:
        'The NAT policy matches the source prefix and the WAN interface. It chooses the public address `203.0.113.5` and an outside port for the flow. With PAT, many clients share the address.',
      http: {
        req: 'snat to 203.0.113.5\nmasquerade / pat',
        res: 'mapping 10.0.0.10:51514 -> 203.0.113.5:62001',
      },
      vault: [
        add('nat', ITEM.natrule({ id: 'snat', name: 'SNAT rule', meta: '10.0.0.0/24 -> 203.0.113.5', value: 'match: ip saddr 10.0.0.0/24 oifname wan0\nsnat to 203.0.113.5\nport allocation: preserve if free' })),
        add('wan', ITEM.packet({ id: 'out', name: 'Outside packet', meta: 'translated source', value: 'IPv4 203.0.113.5:62001 -> 198.51.100.20:443\nTCP SYN · TTL 63' })),
      ],
      tags: ['SNAT', 'PAT', 'port allocation'],
    },
    {
      from: 'gw.nat', to: 'gw.conntrack', badge: 'create the flow state', channel: 'internal',
      detail:
        'Conntrack stores the original and translated tuples. The reply is translated only because this state exists. If the table is full or the entry expires early, new or idle flows fail.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'flow', name: 'SNAT flow', meta: 'ESTABLISHED · PAT', value: 'orig 10.0.0.10:51514 -> 198.51.100.20:443\ntrans 203.0.113.5:62001 -> 198.51.100.20:443\nstate ESTABLISHED' })),
      ],
      tags: ['conntrack', 'five-tuple', 'state'],
    },
    {
      from: 'gw.conntrack', to: 'gw.wan', badge: 'forward with translated source', channel: 'network',
      detail:
        'The packet leaves the WAN with the public source. The header checksum and TCP checksum are updated. The server sees the public address, not the client.',
      vault: [
        add('wan', ITEM.packet({ id: 'out2', name: 'Translated packet', meta: 'server sees public source', value: '203.0.113.5:62001 -> 198.51.100.20:443\nchecksums updated' })),
      ],
      tags: ['checksum', 'public source', 'egress'],
    },
    {
      from: 'gw.wan', to: 'server', badge: 'server receives and replies', channel: 'network',
      detail:
        'The server replies to the public tuple. Its return route must point back toward the NAT device. If the reply takes another path, the client never sees a valid response.',
      vault: [
        add('wan', ITEM.packet({ id: 'reply', name: 'Server reply', meta: 'to 203.0.113.5:62001', value: 'TCP SYN-ACK\n198.51.100.20:443 -> 203.0.113.5:62001' })),
      ],
      tags: ['reply', 'return route', 'server'],
    },
    {
      from: 'server', to: 'gw.conntrack', badge: 'reverse translation', channel: 'back',
      detail:
        'The reply hits the same conntrack entry. The destination is rewritten back to `10.0.0.10:51514` and forwarded to the LAN. A reply that bypasses this device is not translated.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'reply', name: 'Reverse flow', meta: 'translated back to client', value: '203.0.113.5:62001 -> 10.0.0.10:51514\nstate ESTABLISHED · reply seen' })),
      ],
      tags: ['reverse translation', 'symmetric path', 'state'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'capture inside and outside', channel: 'report',
      detail:
        'Compare the inside and outside captures: source changed, port changed, TTL decremented. Record the mapping for logging and incident response; the server log alone cannot identify the client.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'snatlog', name: 'SNAT record', meta: 'inside vs outside', value: 'inside 10.0.0.10:51514\noutside 203.0.113.5:62001\npeer 198.51.100.20:443\nstate ESTABLISHED' })),
      ],
      tags: ['logging', 'capture', 'forensics'],
    },
  ],
  notes: [
    'SNAT changes the source; the server sees the NAT address.',
    'PAT multiplexes many flows on one address by port.',
    'The return path must reach the same stateful device.',
    'Log the inside/outside mapping for accountability.',
  ],
  config: [
    cfg('Source NAT checklist', [
      'Is forwarding enabled?',
      'Does the rule match the right source prefix and egress interface?',
      'Is the return route symmetric?',
      'Is the conntrack table sized for the flow count?',
      'Are translations logged off-box?',
    ]),
  ],
  pitfalls: [
    'Assuming the server can log the original client.',
    'Forgetting the return route after a link change.',
    'Port exhaustion or a full conntrack table.',
    'Using masquerade on an interface whose address changes unpredictably.',
  ],
  productionChecks: [
    'Inside/outside tuples are observable and logged.',
    'Conntrack limits and timeouts match the workload.',
    'Return paths are symmetric or state is shared.',
    'Failover preserves or rebuilds NAT state.',
  ],
};

export const netDestinationNat = {
  id: 'net-destination-nat',
  title: 'Destination NAT — port forwarding, VIP and reply translation',
  topic: 'net',
  layout: 'net',
  category: 'net-nat',
  level: 'advanced',
  minutes: 10,
  tags: ['DNAT', 'port forwarding', 'VIP', 'conntrack', 'firewall', 'NAT'],
  summary:
    'Publish an internal service behind a public VIP: DNAT before routing, allow the translated tuple, translate the reply, and verify both directions.',
  nodes: ['internet', 'gw', 'gw.wan', 'gw.nat', 'gw.conntrack', 'gw.lan', 'server', 'monitor'],
  stores: ['wan', 'nat', 'conntrack', 'firewall', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'internet', to: 'gw.wan', badge: 'SYN to the public VIP', channel: 'network',
      detail:
        'A remote client connects to `203.0.113.5:443`. The VIP belongs to the firewall, not the server. The packet arrives on the WAN interface.',
      vault: [
        add('wan', ITEM.packet({ id: 'in', name: 'Inbound SYN', meta: 'remote -> VIP', value: 'IPv4 198.51.100.20:51514 -> 203.0.113.5:443\nTCP SYN' })),
      ],
      tags: ['VIP', 'inbound', 'WAN'],
    },
    {
      from: 'gw.wan', to: 'gw.nat', badge: 'DNAT before routing', channel: 'internal',
      detail:
        'DNAT rewrites the destination to `10.0.0.80:8443` in PREROUTING. The routing decision now uses the translated address, so the internal route must exist.',
      http: {
        req: 'dnat to 10.0.0.80:8443\niifname wan0 tcp dport 443',
        res: '203.0.113.5:443 -> 10.0.0.80:8443',
      },
      vault: [
        add('nat', ITEM.natrule({ id: 'dnat', name: 'DNAT rule', meta: 'VIP:443 -> 10.0.0.80:8443', value: 'match: iifname wan0 tcp dport 443\nnat destination to 10.0.0.80:8443\nhook: prerouting' })),
      ],
      tags: ['DNAT', 'PREROUTING', 'routing'],
    },
    {
      from: 'gw.nat', to: 'gw.conntrack', badge: 'create translation state', channel: 'internal',
      detail:
        'Conntrack records the original and translated destination. The reply from the server will be translated back to the VIP because this state exists.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'flow', name: 'DNAT flow', meta: 'VIP -> backend', value: 'orig 198.51.100.20:51514 -> 203.0.113.5:443\ntrans 198.51.100.20:51514 -> 10.0.0.80:8443\nstate NEW' })),
      ],
      tags: ['conntrack', 'DNAT state', 'reply'],
    },
    {
      from: 'gw.conntrack', to: 'gw', badge: 'allow the translated tuple', channel: 'host',
      detail:
        'The forward chain sees `10.0.0.80:8443`, not `203.0.113.5:443`. Allow the post-NAT tuple (statefully) rather than only the public port. Log denies with both tuples if possible.',
      vault: [
        add('firewall', ITEM.firewall({ id: 'allow', name: 'Forward allow', meta: 'post-NAT tuple', value: 'allow tcp 198.51.100.20 -> 10.0.0.80:8443\nstate new,established\nlog denied with original/translated tuple' })),
      ],
      tags: ['firewall', 'post-NAT', 'logging'],
    },
    {
      from: 'gw', to: 'gw.lan', badge: 'route to the backend', channel: 'network',
      detail:
        'The packet is routed to the LAN and sent to the server. The server sees the remote source and the translated destination; it may not know the VIP at all.',
      vault: [
        add('lan', ITEM.packet({ id: 'to-server', name: 'Backend packet', meta: 'remote source -> 10.0.0.80:8443', value: '198.51.100.20:51514 -> 10.0.0.80:8443\nTCP SYN' })),
      ],
      tags: ['backend', 'route', 'translation'],
    },
    {
      from: 'server', to: 'gw.conntrack', badge: 'reply translated to the VIP', channel: 'back',
      detail:
        'The server replies to the remote source. Conntrack rewrites the source back to `203.0.113.5:443`. Without the state or with asymmetric routing, the client sees the wrong source and rejects the packet.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'reply', name: 'Reverse DNAT', meta: 'source back to VIP', value: '10.0.0.80:8443 -> 198.51.100.20:51514\nrewritten to 203.0.113.5:443\nstate ESTABLISHED' })),
      ],
      tags: ['reverse translation', 'VIP', 'symmetric'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'verify outside and inside', channel: 'report',
      detail:
        'Test from outside and from inside. A VIP that works externally can fail internally (hairpin) and vice versa. Record the VIP, backend, firewall tuple and certificate/SNI.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'vip', name: 'VIP verification', meta: 'outside + inside', value: 'outside: 203.0.113.5:443 -> 10.0.0.80:8443 OK\nbackend sees remote source\nhairpin: separate test required' })),
      ],
      tags: ['verification', 'hairpin', 'evidence'],
    },
  ],
  notes: [
    'DNAT runs before routing; the route uses the translated destination.',
    'Allow the post-NAT tuple, not only the public port.',
    'The reply depends on conntrack state and a symmetric path.',
    'A VIP can work outside and fail inside without hairpin SNAT.',
  ],
  config: [
    cfg('DNAT checklist', [
      'Rule matches the intended interface/address only.',
      'Route to the translated address exists.',
      'Firewall allows the post-NAT tuple statefully.',
      'Reply path returns through the translator.',
      'Hairpin and external tests are separate.',
    ]),
  ],
  pitfalls: [
    'Allowing only the public port in the firewall.',
    'DNAT to an address with no route.',
    'Asymmetric return path bypassing the firewall.',
    'Assuming the backend sees the VIP.',
  ],
  productionChecks: [
    'VIP and backend are both monitored.',
    'Firewall counters show the translated flow.',
    'Internal and external clients are tested.',
    'Certificate/SNI matches the published name.',
  ],
};

export const netHairpinNat = {
  id: 'net-hairpin-nat',
  title: 'Hairpin NAT — internal client, public VIP, same backend',
  topic: 'net',
  layout: 'net',
  category: 'net-nat',
  level: 'advanced',
  minutes: 8,
  tags: ['hairpin', 'DNAT', 'SNAT', 'VIP', 'NAT', 'return path'],
  summary:
    'An internal client reaches an internal service through its public VIP. DNAT alone breaks the reply; add SNAT so both halves return through the firewall.',
  nodes: ['client', 'gw', 'gw.lan', 'gw.nat', 'gw.conntrack', 'server', 'monitor'],
  stores: ['lan', 'nat', 'conntrack', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw.lan', badge: 'internal client -> public VIP', channel: 'network',
      detail:
        'The client connects to `203.0.113.5:443` from `10.0.0.10`. The packet is routed to the firewall because the VIP is not on the client subnet.',
      vault: [
        add('lan', ITEM.packet({ id: 'in', name: 'Hairpin SYN', meta: '10.0.0.10 -> VIP', value: 'IPv4 10.0.0.10:51514 -> 203.0.113.5:443\nTCP SYN' })),
      ],
      tags: ['internal client', 'VIP', 'hairpin'],
    },
    {
      from: 'gw.lan', to: 'gw.nat', badge: 'DNAT to the internal backend', channel: 'internal',
      detail:
        'DNAT rewrites the destination to `10.0.0.80:443`. The packet is now destined back into the same LAN it came from.',
      vault: [
        add('nat', ITEM.natrule({ id: 'dnat', name: 'Hairpin DNAT', meta: 'VIP -> 10.0.0.80', value: 'match: iifname lan0 tcp dport 443 destination 203.0.113.5\ndnat to 10.0.0.80:443' })),
      ],
      tags: ['DNAT', 'internal backend', 'loop'],
    },
    {
      from: 'gw.nat', to: 'gw.conntrack', badge: 'why DNAT alone fails', channel: 'internal',
      detail:
        'Without SNAT, the server replies directly to `10.0.0.10` with source `10.0.0.80`. The client expected `203.0.113.5` and rejects the packet. The reply never returns through the firewall.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'broken', name: 'Broken reply', meta: 'source mismatch', value: 'client expects 203.0.113.5:443\nserver sends 10.0.0.80:443\nclient rejects: wrong source' })),
      ],
      tags: ['source mismatch', 'return path', 'failure'],
    },
    {
      from: 'gw.conntrack', to: 'gw.nat', badge: 'add hairpin SNAT', channel: 'internal',
      detail:
        'SNAT the hairpin flow to the firewall LAN address (`10.0.0.1`). The server now replies to the firewall, which translates the source back to the VIP for the client.',
      http: {
        req: 'snat to 10.0.0.1 for hairpin flow',
        res: '10.0.0.10:51514 -> 203.0.113.5:443\nDNAT 10.0.0.80:443 + SNAT 10.0.0.1',
      },
      tags: ['SNAT', 'hairpin fix', 'both halves'],
    },
    {
      from: 'gw.lan', to: 'server', badge: 'server replies to the firewall', channel: 'network',
      detail:
        'The server sees `10.0.0.1` as the source and replies there. The firewall reverses both translations and sends the reply to the client with source `203.0.113.5:443`.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'fixed', name: 'Hairpin flow', meta: 'DNAT + SNAT', value: 'orig 10.0.0.10:51514 -> 203.0.113.5:443\ntrans 10.0.0.1:62001 -> 10.0.0.80:443\nstate ESTABLISHED' })),
      ],
      tags: ['reverse translation', 'symmetric', 'state'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'record the design choice', channel: 'report',
      detail:
        'Hairpin is a design choice. Alternatives are split-horizon DNS or direct internal names. Whichever you use, test from inside and outside and document the expected source address.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'hairpin', name: 'Hairpin evidence', meta: 'inside + outside', value: 'inside: VIP works via DNAT+SNAT\nserver sees 10.0.0.1\noutside: VIP works via DNAT\nalternative: split-horizon DNS' })),
      ],
      tags: ['design', 'split horizon', 'verification'],
    },
  ],
  notes: [
    'DNAT alone breaks when client and server are on the same side.',
    'Hairpin SNAT makes the reply return through the firewall.',
    'Split-horizon DNS or internal names may be simpler.',
    'Test inside and outside separately.',
  ],
  config: [
    cfg('Hairpin checklist', [
      'DNAT matches the VIP on the internal interface.',
      'SNAT is applied only to hairpin flows.',
      'The server route back points to the firewall.',
      'Conntrack has both translations.',
      'Internal and external tests pass.',
    ]),
  ],
  pitfalls: [
    'Assuming the VIP works internally because it works externally.',
    'SNATing all internal traffic unnecessarily.',
    'A server route that bypasses the firewall.',
    'Forgetting DNS split horizon.',
  ],
  productionChecks: [
    'Hairpin rules are explicit and scoped.',
    'Server source addresses are understood.',
    'Internal/external checks are automated.',
    'The design is documented.',
  ],
};

export const netNatTroubleshoot = {
  id: 'net-nat-troubleshoot',
  title: 'NAT troubleshooting — conntrack, return path and MTU',
  topic: 'net',
  layout: 'net',
  category: 'net-nat',
  level: 'advanced',
  minutes: 10,
  tags: ['conntrack', 'NAT', 'asymmetric', 'MTU', 'troubleshooting', 'capture'],
  summary:
    'A translated service works for small requests but hangs on large ones and loses replies after a route change. Diagnose state, path and MTU with captures and conntrack.',
  nodes: ['admin', 'client', 'gw', 'gw.conntrack', 'gw.route', 'gw.wan', 'monitor', 'evidence'],
  stores: ['nat', 'conntrack', 'routes', 'firewall', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'monitor', to: 'admin', badge: 'alert: intermittent failures', channel: 'report',
      detail:
        'Users report that the service sometimes works and sometimes hangs. Small requests succeed; large responses stall. Reproduce with one flow and write the expected tuple before changing anything.',
      tags: ['alert', 'reproduce', 'tuple'],
    },
    {
      from: 'admin', to: 'gw.conntrack', badge: 'inspect conntrack state', channel: 'host',
      detail:
        'Check for `UNREPLIED` entries, `INVALID` packets and table pressure. A forward flow with no reply points to the return path or a firewall drop, not necessarily to the application.',
      http: {
        req: 'conntrack -L -p tcp --dport 443\nconntrack -S',
        res: 'tcp ... 10.0.0.10:51514 -> 203.0.113.5:62001 [UNREPLIED]\npeer 198.51.100.20:443',
      },
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'unreplied', name: 'Unreplied flow', meta: 'return path missing', value: 'orig 10.0.0.10:51514 -> 198.51.100.20:443\ntrans 203.0.113.5:62001\nstate UNREPLIED' })),
      ],
      tags: ['conntrack', 'UNREPLIED', 'INVALID'],
    },
    {
      from: 'gw.conntrack', to: 'gw.route', badge: 'check the return route', channel: 'internal',
      detail:
        'The reply must return to the same NAT device. After a link change, the return route may point elsewhere; the state exists but never sees the reply.',
      http: {
        req: 'ip route get 198.51.100.20\nip route',
        res: '198.51.100.20 via 203.0.113.2 dev wan1\n(default now points to wan1; NAT state is on wan0)',
      },
      tags: ['return route', 'asymmetry', 'link change'],
    },
    {
      from: 'admin', to: 'gw.wan', badge: 'capture both sides', channel: 'network',
      detail:
        'Capture on the LAN and WAN. If the SYN leaves the WAN but the SYN-ACK never returns, the problem is upstream. If the SYN-ACK returns but the client never sees it, the reverse translation or route is wrong.',
      http: {
        req: 'tcpdump -ni lan0 host 198.51.100.20 and tcp port 443\ntcpdump -ni wan0 host 198.51.100.20 and tcp port 443',
        res: 'lan0: SYN, then retransmissions\nwan0: SYN, no SYN-ACK seen',
      },
      tags: ['capture', 'both sides', 'SYN-ACK'],
    },
    {
      from: 'gw.wan', to: 'gw.route', badge: 'large packets fail: check MTU', channel: 'host',
      detail:
        'The handshake succeeds but large responses hang. Test with DF and inspect ICMP/ICMPv6 Packet Too Big. A tunnel reduced the MTU and the ICMP message is filtered, so PMTUD is black-holed.',
      http: {
        req: 'ping -M do -s 1472 198.51.100.20\ntcpdump -ni wan0 "icmp or icmp6"',
        res: 'packet too big: mtu 1400\nICMP filtered by firewall',
      },
      tags: ['MTU', 'PMTUD', 'ICMP', 'black hole'],
    },
    {
      from: 'admin', to: 'gw', badge: 'allow the necessary errors and clamp MSS', channel: 'internal',
      detail:
        'Allow ICMP/ICMPv6 errors for the flow, fix the tunnel MTU, and clamp MSS at the tunnel as a deliberate workaround. Do not disable PMTUD or block all ICMP.',
      vault: [
        add('firewall', ITEM.firewall({ id: 'icmp', name: 'ICMP policy', meta: 'allow errors · rate limit', value: 'allow icmp type 3 code 4 (IPv4)\nallow icmpv6 type 2 (PTB)\nclamp MSS to PMTU on tunnel\ndo not block all ICMP' })),
      ],
      tags: ['ICMP', 'MSS clamp', 'firewall'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'retest and record', channel: 'report',
      detail:
        'Retest the original flow, not just a ping. Record the conntrack state, return route, capture points, MTU and the change. A fix without retest is a hypothesis.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'case', name: 'NAT incident record', meta: 'state · route · MTU', value: 'cause: return route moved to wan1\nfix: policy route to wan0\nMTU: tunnel 1400, ICMP allowed\nretest: large response OK' })),
      ],
      tags: ['retest', 'evidence', 'change control'],
    },
  ],
  notes: [
    'NAT failures are usually state or return-path failures.',
    'Check conntrack before changing rules.',
    'Capture on both sides and compare tuples.',
    'Large-packet failures are usually MTU/PMTUD, not NAT.',
  ],
  config: [
    cfg('NAT incident checklist', [
      'Reproduce one flow and write the tuple.',
      'Check rule counters and conntrack state.',
      'Verify the return route and symmetry.',
      'Test MTU with DF and inspect ICMP.',
      'Retest the original flow and record evidence.',
    ]),
  ],
  pitfalls: [
    'Adding an allow-all rule to “fix” NAT.',
    'Ignoring `UNREPLIED` entries.',
    'Blocking ICMP and breaking PMTUD.',
    'Testing only with ping or small requests.',
  ],
  productionChecks: [
    'Conntrack and rule counters are monitored.',
    'Return paths are documented and tested after changes.',
    'ICMP/ICMPv6 error policy is explicit.',
    'MTU and MSS are part of the design.',
  ],
};

export const netIpv6PacketJourney = {
  id: 'net-ipv6-packet-journey',
  title: 'IPv6 packet journey — RA, NDP, hop limit and no NAT',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv6',
  level: 'core',
  minutes: 10,
  tags: ['IPv6', 'NDP', 'SLAAC', 'routing', 'hop limit', 'packet'],
  summary:
    'Follow an IPv6 packet from a SLAAC host to an off-net server: RA/NDP, route lookup, hop-limit decrement, frame rewrite, and end-to-end addresses without NAT.',
  nodes: ['client', 'gw', 'gw.route', 'gw.nd', 'server', 'monitor', 'evidence'],
  stores: ['nd', 'lan', 'routes', 'conntrack', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw.nd', badge: 'RS/RA and neighbour resolution', channel: 'network',
      detail:
        'The client learns `2001:db8:1::/64` and a default router from an RA, forms `2001:db8:1::10/64`, and resolves the gateway’s link-local address with NS/NA.',
      http: {
        req: 'RS -> ff02::2\nNS: who has fe80::1?',
        res: 'RA: prefix 2001:db8:1::/64 A=1 L=1\nNA: fe80::1 is at aa:bb:cc:dd:ee:01',
      },
      vault: [
        add('nd', ITEM.ra({ id: 'ra', name: 'Router advertisement', meta: 'prefix · default route', value: 'prefix 2001:db8:1::/64\nA=1 L=1 · router lifetime 1800s\nrouter fe80::1' })),
        add('nd', ITEM.nd({ id: 'gw', name: 'Gateway neighbour', meta: 'fe80::1 · REACHABLE', value: 'fe80::1 -> aa:bb:cc:dd:ee:01\ndev eth0 · REACHABLE' })),
      ],
      tags: ['RA', 'NS/NA', 'link-local'],
    },
    {
      from: 'client', to: 'gw', badge: 'on-link decision + first packet', channel: 'host',
      detail:
        'The destination `2001:db8:2::20` is not in `2001:db8:1::/64`, so the client uses the default router. The packet keeps its global source and destination; only the frame is addressed to the gateway.',
      vault: [
        add('lan', ITEM.packet({ id: 'pkt', name: 'IPv6 SYN', meta: 'global source -> remote', value: 'IPv6 2001:db8:1::10:51514 -> 2001:db8:2::20:443\nTCP SYN · hop limit 64' })),
      ],
      tags: ['default route', 'global address', 'frame'],
    },
    {
      from: 'gw', to: 'gw.route', badge: 'route lookup + hop limit decrement', channel: 'internal',
      detail:
        'The router checks the next-header chain, decrements the hop limit to 63, and looks up `2001:db8:2::/64`. There is no header checksum to update and no NAT in this flow.',
      vault: [
        add('routes', ITEM.route({ id: 'v6', name: 'IPv6 route', meta: '2001:db8:2::/64 via wan', value: '2001:db8:2::/64 via 2001:db8:ffff::1 dev wan0\nhop limit 63 · no header checksum' })),
      ],
      tags: ['hop limit', 'FIB', 'extension headers'],
    },
    {
      from: 'gw.route', to: 'gw.wan', badge: 'new frame, same IPv6 packet', channel: 'network',
      detail:
        'The router builds a new frame for the WAN. The IPv6 source and destination remain the original global addresses. No NAT rewrites them, so the server can log the real client.',
      vault: [
        add('routes', ITEM.packet({ id: 'wan', name: 'WAN frame', meta: 'global addresses preserved', value: 'Ethernet src 00:11:22:33:44:55 dst 66:77:88:99:aa:bb\nIPv6 2001:db8:1::10 -> 2001:db8:2::20 · hop 63' })),
      ],
      tags: ['frame rewrite', 'no NAT', 'global'],
    },
    {
      from: 'gw.wan', to: 'server', badge: 'server receives the real source', channel: 'network',
      detail:
        'The server receives `2001:db8:1::10` directly. Its reply uses that address; the return route must exist. A firewall must allow the flow statefully because there is no NAT state to rely on.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'flow', name: 'Stateful flow', meta: 'no NAT · firewall state', value: 'tcp [2001:db8:1::10]:51514 -> [2001:db8:2::20]:443\nstate ESTABLISHED' })),
      ],
      tags: ['real source', 'firewall', 'return'],
    },
    {
      from: 'server', to: 'gw', badge: 'return packet', channel: 'back',
      detail:
        'The reply follows the return route to the client prefix. The router checks its stateful firewall and forwards it. An asymmetric return path without shared state fails here.',
      tags: ['return path', 'stateful', 'route'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'capture and compare', channel: 'report',
      detail:
        'Capture on both sides: addresses are unchanged, hop limit decremented, and no translation exists. Record the prefix, router, firewall state and any extension headers.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'trace', name: 'IPv6 path record', meta: 'global source · hop limit', value: 'inside: 2001:db8:1::10 -> 2001:db8:2::20 hop 64\noutside: same addresses hop 63\nno NAT · stateful firewall ESTABLISHED' })),
      ],
      tags: ['capture', 'evidence', 'no NAT'],
    },
  ],
  notes: [
    'IPv6 uses NDP, not ARP.',
    'The router does not fragment or rewrite the addresses by default.',
    'No header checksum; L4 checksums still matter.',
    'Firewall state replaces NAT state as the return-path anchor.',
  ],
  config: [
    cfg('IPv6 packet checklist', [
      'RA/NDP healthy and default route present?',
      'Prefix on-link and source address correct?',
      'Hop limit and extension headers as expected?',
      'Firewall state allows the return flow?',
      'Capture both sides and compare addresses.',
    ]),
  ],
  pitfalls: [
    'Blocking ICMPv6 and breaking NDP/PMTUD.',
    'Assuming IPv6 needs NAT.',
    'Ignoring extension headers in firewall policy.',
    'Testing only link-local connectivity.',
  ],
  productionChecks: [
    'RA/NDP and default routes are monitored.',
    'Firewall state is symmetric or shared.',
    'Hop limit and MTU are consistent.',
    'Addresses are logged end-to-end where policy allows.',
  ],
};

export const netIpv6Slaac = {
  id: 'net-ipv6-slaac',
  title: 'IPv6 SLAAC — RS/RA, DAD and first-hop selection',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv6',
  level: 'advanced',
  minutes: 10,
  tags: ['IPv6', 'SLAAC', 'RA', 'DAD', 'NDP', 'autoconfiguration'],
  summary:
    'A host builds an address from an RA prefix, performs DAD, installs a default route and selects a first hop. Break one step and see the exact symptom.',
  nodes: ['client', 'gw', 'gw.lan', 'gw.nd', 'monitor', 'evidence'],
  stores: ['nd', 'lan', 'routes', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw.nd', badge: 'link-local + RS', channel: 'network',
      detail:
        'The host generates a link-local address and sends a Router Solicitation to `ff02::2`. It does not wait for the periodic RA if it needs connectivity now.',
      vault: [
        add('nd', ITEM.nd({ id: 'll', name: 'Link-local address', meta: 'tentative', value: 'fe80::52:54ff:fe12:3456/64\ndev eth0 · tentative' })),
      ],
      tags: ['link-local', 'RS', 'ff02::2'],
    },
    {
      from: 'gw.nd', to: 'gw.lan', badge: 'RA with prefix and flags', channel: 'back',
      detail:
        'The router advertises `2001:db8:1::/64` with A=1 and L=1, a router lifetime and optional RDNSS. The host can use the prefix for SLAAC and the router as a default gateway.',
      http: {
        req: 'RA from fe80::1 to ff02::1',
        res: 'prefix 2001:db8:1::/64 A=1 L=1\nrouter lifetime 1800s\nRDNSS 2001:db8:1::53',
      },
      vault: [
        add('nd', ITEM.ra({ id: 'ra', name: 'Router advertisement', meta: 'prefix · DNS · lifetime', value: 'prefix 2001:db8:1::/64 A=1 L=1\nrouter fe80::1 lifetime 1800s\nRDNSS 2001:db8:1::53' })),
      ],
      tags: ['RA', 'A flag', 'RDNSS'],
    },
    {
      from: 'client', to: 'client', badge: 'form the global address', channel: 'host',
      detail:
        'The host combines the RA prefix with an interface identifier. Modern systems use stable-privacy or temporary addresses rather than deriving the IID from the MAC.',
      vault: [
        add('lan', ITEM.ipv6({ id: 'gua', name: 'Global address', meta: 'SLAAC from RA', value: '2001:db8:1::10/64\nIID: stable-privacy (not EUI-64)' })),
      ],
      tags: ['SLAAC', 'IID', 'stable privacy'],
    },
    {
      from: 'client', to: 'gw.nd', badge: 'DAD for the tentative address', channel: 'network',
      detail:
        'The host sends an NS from `::` for its tentative address. If an NA arrives, the address is a duplicate; if not, it becomes usable. Firewalls must allow NS/NA on the link.',
      http: {
        req: 'NS from :: for 2001:db8:1::10',
        res: 'no NA · DAD successful\naddress usable',
      },
      tags: ['DAD', 'NS', 'duplicate'],
    },
    {
      from: 'gw.nd', to: 'client', badge: 'default route and first hop', channel: 'back',
      detail:
        'The host installs a default route via `fe80::1` with the RA lifetime. It selects the router by preference and reachability; a lifetime of 0 means “prefix only, not a default gateway.”',
      vault: [
        add('routes', ITEM.route({ id: 'default', name: 'IPv6 default', meta: 'via fe80::1 · RA', value: 'default via fe80::1 dev eth0 proto ra\nexpires 1795sec pref medium' })),
      ],
      tags: ['default route', 'lifetime', 'preference'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'verify address, route and DNS', channel: 'report',
      detail:
        'Check `ip -6 addr`, `ip -6 route`, `ip -6 neigh` and DNS. If the address is tentative, DAD failed. If there is no default route, the RA lifetime/flags or filtering is wrong.',
      http: {
        req: 'ip -6 addr\nip -6 route\nip -6 neigh',
        res: '2001:db8:1::10/64 scope global dynamic\n default via fe80::1 proto ra\nfe80::1 REACHABLE',
      },
      vault: [
        add('evidence', ITEM.evidence({ id: 'slaac', name: 'SLAAC verification', meta: 'address · route · DNS', value: 'address 2001:db8:1::10/64 dynamic\n default via fe80::1 proto ra\nDNS 2001:db8:1::53\nDAD successful' })),
      ],
      tags: ['verification', 'ip -6', 'evidence'],
    },
  ],
  notes: [
    'SLAAC needs a /64 and a working RA.',
    'DAD requires NS/NA on the link.',
    'RA lifetime 0 advertises a prefix but not a default router.',
    'Do not assume the IID is derived from the MAC.',
  ],
  config: [
    cfg('SLAAC checklist', [
      'Router sends RAs with A=1 and the correct prefix.',
      'Router lifetime and preference are intentional.',
      'RDNSS/DHCPv6 supplies DNS.',
      'DAD/NDP is allowed on the link.',
      'Host installs a default route via the router link-local address.',
    ]),
  ],
  pitfalls: [
    'Filtering ICMPv6 and breaking SLAAC/DAD.',
    'Using a prefix longer than /64 for a LAN.',
    'Forgetting DNS (RDNSS or DHCPv6).',
    'Rogue RAs without RA Guard.',
  ],
  productionChecks: [
    'RA Guard on access ports.',
    'Prefix/lifetime monitors and alerts.',
    'DAD duplicate detection tested.',
    'DNS path verified for IPv6-only hosts.',
  ],
};

export const netIpv6Subnetting = {
  id: 'net-ipv6-subnetting',
  title: 'IPv6 subnetting — /48 to /56 to /64 allocation',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv6',
  level: 'core',
  minutes: 8,
  tags: ['IPv6', 'subnetting', 'IPAM', 'prefix', '/64', '/48'],
  summary:
    'Plan an IPv6 site: allocate a /48, split it into /56s per building and /64s per VLAN, reserve growth space, summarise and record it in IPAM.',
  nodes: ['admin', 'dns', 'gw.route', 'client', 'server', 'evidence'],
  stores: ['netlab', 'subnets', 'routes', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'dns', badge: 'site /48 and requirements', channel: 'cli',
      detail:
        'The provider assigns `2001:db8:1234::/48`. The site needs per-building blocks and one /64 per VLAN. Decide the /56-per-building and /64-per-VLAN boundaries before allocating.',
      vault: [
        add('netlab', ITEM.ipv6({ id: 'site', name: 'Site prefix', meta: '/48 · 65,536 /64s', value: '2001:db8:1234::/48\nsite allocation · provider-assigned' })),
      ],
      tags: ['/48', 'site', 'plan'],
    },
    {
      from: 'dns', to: 'gw.route', badge: 'split into /56s', channel: 'internal',
      detail:
        'Each building gets a /56: `2001:db8:1234:0000::/56`, `:0100::/56`, `:0200::/56`, and so on. A /56 contains 256 /64s.',
      vault: [
        add('subnets', ITEM.subnet({ id: 'b1', name: 'Building 1', meta: '2001:db8:1234:0000::/56', value: '256 x /64\nVLAN space 0000-00ff' })),
        add('subnets', ITEM.subnet({ id: 'b2', name: 'Building 2', meta: '2001:db8:1234:0100::/56', value: '256 x /64\nVLAN space 0100-01ff' })),
      ],
      tags: ['/56', 'building', 'allocation'],
    },
    {
      from: 'gw.route', to: 'client', badge: 'split a /56 into /64s', channel: 'internal',
      detail:
        'Within building 1, allocate `:0000::/64` for users, `:0001::/64` for servers, `:0002::/64` for management, and so on. Reserve a contiguous range for future VLANs.',
      vault: [
        add('subnets', ITEM.subnet({ id: 'vlan10', name: 'VLAN 10 users', meta: '2001:db8:1234:0000::/64', value: 'network 2001:db8:1234:0::\n2^64 addresses\nSLAAC enabled' })),
        add('subnets', ITEM.subnet({ id: 'vlan20', name: 'VLAN 20 servers', meta: '2001:db8:1234:0001::/64', value: 'network 2001:db8:1234:1::\n2^64 addresses\nstatic/DHCPv6' })),
      ],
      tags: ['/64', 'VLAN', 'SLAAC'],
    },
    {
      from: 'client', to: 'server', badge: 'verify counts and alignment', channel: 'host',
      detail:
        'Use the calculator to check the network address and the prefix boundary. A /56 split into /64s changes only the low 8 bits of the fourth group; a /48 split into /56s changes the top 8 bits.',
      http: {
        req: 'ipcalc 2001:db8:1234:0000::/56\nipcalc 2001:db8:1234:0001::/64',
        res: '2001:db8:1234:0::/56 -> 256 x /64\n2001:db8:1234:1::/64 -> 2^64 addresses',
      },
      tags: ['calculator', 'alignment', 'counts'],
    },
    {
      from: 'server', to: 'gw.route', badge: 'summarise and reserve', channel: 'report',
      detail:
        'Summarise each building as its /56 and the site as the /48. Keep infrastructure (loopback, point-to-point) in a separate block so the LAN summary does not include it.',
      vault: [
        add('routes', ITEM.route({ id: 'summary', name: 'Site summary', meta: '2001:db8:1234::/48', value: '2001:db8:1234::/48 -> all site /56s\ninfrastructure: 2001:db8:1234:fff0::/60 reserved' })),
      ],
      tags: ['summarisation', 'reserve', 'infrastructure'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'record the IPv6 plan', channel: 'report',
      detail:
        'Record prefix, VLAN, gateway, RA/DHCPv6 mode, DNS, firewall zone and owner. Plan renumbering and DHCPv6-PD before the first client is enabled.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'plan', name: 'IPv6 addressing plan', meta: 'site · building · VLAN', value: 'site 2001:db8:1234::/48\nbuilding 1 2001:db8:1234:0000::/56\nVLAN 10 :0000::/64 SLAAC\nVLAN 20 :0001::/64 static/DHCPv6\nreserve :00f0-:00ff' })),
      ],
      tags: ['IPAM', 'renumbering', 'documentation'],
    },
  ],
  notes: [
    'Use /64 per LAN; /56 per small site; /48 per large site.',
    'Allocate on nibble boundaries for readable plans.',
    'Reserve contiguous space for growth.',
    'Do not subnet below /64 on SLAAC LANs.',
  ],
  config: [
    cfg('IPv6 plan checklist', [
      'Provider prefix and ownership.',
      'Building /56 and VLAN /64 boundaries.',
      'Infrastructure block separate from LANs.',
      'SLAAC versus DHCPv6 per segment.',
      'Reverse DNS, firewall zones and owners.',
    ]),
  ],
  pitfalls: [
    'Using /120 “to save space” and breaking SLAAC.',
    'Allocating non-contiguous /64s.',
    'Forgetting reverse DNS and firewall zones.',
    'No growth reserve.',
  ],
  productionChecks: [
    'IPAM matches live prefixes and RAs.',
    'Summaries are valid and intentional.',
    'Reverse DNS exists for infrastructure.',
    'Renumbering/PD is planned.',
  ],
};

export const netDualStack = {
  id: 'net-dual-stack',
  title: 'Dual stack — A/AAAA, Happy Eyeballs and fallback',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv6',
  level: 'advanced',
  minutes: 8,
  tags: ['dual stack', 'Happy Eyeballs', 'A/AAAA', 'address selection', 'DNS', 'IPv6'],
  summary:
    'A dual-stack client resolves A and AAAA, prefers IPv6, falls back when the IPv6 path is broken, and shows why publishing AAAA without testing IPv6 causes latency.',
  nodes: ['client', 'dns', 'gw.route', 'gw.wan', 'internet', 'server', 'monitor'],
  stores: ['dns', 'routes', 'firewall', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'dns', badge: 'resolve A and AAAA', channel: 'network',
      detail:
        'The client asks for both address families. The DNS response returns `A 192.0.2.20` and `AAAA 2001:db8:2::20`. The application receives both and applies address-selection policy.',
      vault: [
        add('dns', ITEM.dnsrecord({ id: 'app', name: 'Service records', meta: 'A + AAAA', value: 'app.example.com A 192.0.2.20\napp.example.com AAAA 2001:db8:2::20\nTTL 300' })),
      ],
      tags: ['A', 'AAAA', 'resolution'],
    },
    {
      from: 'client', to: 'gw.route', badge: 'select IPv6 first', channel: 'host',
      detail:
        'RFC 6724 prefers a suitable global IPv6 address. The client starts a connection to the AAAA. If the path is broken, a full TCP timeout would be slow, so Happy Eyeballs races IPv4 after a short delay.',
      vault: [
        add('routes', ITEM.route({ id: 'v6', name: 'IPv6 default', meta: 'fe80::1 · RA', value: 'default via fe80::1 dev eth0 proto ra\n2001:db8:2::/64 via wan' })),
      ],
      tags: ['source selection', 'RFC 6724', 'Happy Eyeballs'],
    },
    {
      from: 'gw.route', to: 'gw.wan', badge: 'IPv6 path is broken', channel: 'network',
      detail:
        'The IPv6 SYN leaves but no SYN-ACK returns; a firewall or upstream route is missing. The client does not wait forever: Happy Eyeballs starts the IPv4 connection after a short delay.',
      http: {
        req: 'connect 2001:db8:2::20:443',
        res: 'SYN sent · no reply · fallback starts',
      },
      tags: ['broken path', 'fallback', 'latency'],
    },
    {
      from: 'client', to: 'server', badge: 'IPv4 succeeds', channel: 'network',
      detail:
        'The IPv4 connection succeeds. The user may not notice, but monitoring should: the service is effectively IPv4-only for this client and may be slow on first connection.',
      vault: [
        add('firewall', ITEM.firewall({ id: 'v4', name: 'IPv4 allow', meta: 'working path', value: 'allow tcp 192.0.2.20:443\nstate established\nIPv6 path missing/blocked' })),
      ],
      tags: ['fallback', 'IPv4', 'monitoring'],
    },
    {
      from: 'monitor', to: 'gw.route', badge: 'find the IPv6 gap', channel: 'report',
      detail:
        'Check AAAA, `ip -6 route`, firewall state, ICMPv6 and the upstream route. A missing IPv6 firewall rule or a black-holed prefix is common. Fix the path, not the DNS record, unless you intend IPv4-only.',
      http: {
        req: 'dig AAAA app.example.com\nip -6 route get 2001:db8:2::20\ntcpdump -ni wan0 ip6',
        res: 'AAAA present\nroute missing\nno SYN-ACK on wan0',
      },
      tags: ['AAAA', 'route', 'capture'],
    },
    {
      from: 'server', to: 'client', badge: 'verify both families', channel: 'back',
      detail:
        'After the fix, test with `curl -4` and `curl -6`. Confirm the preferred family, latency and fallback behavior. A service is dual-stack only when both paths actually work.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'dual', name: 'Dual-stack verification', meta: 'v4 + v6', value: 'curl -4: 200 OK\ncurl -6: 200 OK\nAAAA path fixed\nHappy Eyeballs fallback no longer needed' })),
      ],
      tags: ['verification', 'curl -4', 'curl -6'],
    },
  ],
  notes: [
    'Publishing AAAA without a working IPv6 path causes fallback latency.',
    'Happy Eyeballs hides brokenness but does not fix it.',
    'Test both families explicitly.',
    'Source selection is policy, not a coin flip.',
  ],
  config: [
    cfg('Dual-stack checklist', [
      'A and AAAA published intentionally.',
      'IPv6 default route and firewall state.',
      'Happy Eyeballs behavior tested.',
      'Monitoring distinguishes v4 and v6.',
      'Fallback latency measured.',
    ]),
  ],
  pitfalls: [
    'Assuming browsers prove the IPv6 path works.',
    'Blocking ICMPv6 and breaking PMTUD/NDP.',
    'Publishing AAAA from a template without testing.',
    'Ignoring source-address selection.',
  ],
  productionChecks: [
    'Both families monitored from multiple locations.',
    'DNS changes include v4/v6 tests.',
    'Firewall parity between families.',
    'Application address-family behavior documented.',
  ],
};

export const netNat64 = {
  id: 'net-nat64',
  title: 'NAT64 and DNS64 — IPv6-only client to an IPv4 server',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv6',
  level: 'advanced',
  minutes: 10,
  tags: ['NAT64', 'DNS64', 'IPv6', 'translation', 'AAAA', 'transition'],
  summary:
    'An IPv6-only client reaches an IPv4-only server through DNS64 synthesis, NAT64 translation and stateful return traffic — with the DNSSEC and literal-address caveats.',
  nodes: ['client', 'dns', 'gw', 'gw.nat', 'gw.conntrack', 'internet', 'server', 'monitor'],
  stores: ['dns', 'nat', 'conntrack', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'dns', badge: 'AAAA query', channel: 'network',
      detail:
        'The IPv6-only client asks for AAAA. The name has only an A record. DNS64 synthesizes `64:ff9b::198.51.100.20` from the A record and returns it to the client.',
      http: {
        req: 'dig AAAA app.example.com',
        res: 'app.example.com AAAA 64:ff9b::198.51.100.20\n(synthesized from A 198.51.100.20)',
      },
      vault: [
        add('dns', ITEM.dnsrecord({ id: 'dns64', name: 'DNS64 answer', meta: 'synthesized AAAA', value: '64:ff9b::198.51.100.20\nsynthesized from 198.51.100.20\nDNSSEC validation caveat' })),
      ],
      tags: ['DNS64', 'AAAA', 'synthesis'],
    },
    {
      from: 'client', to: 'gw', badge: 'connect to the NAT64 prefix', channel: 'network',
      detail:
        'The client connects to the synthesized address. The packet is native IPv6 to the NAT64 device; no client-side translation is required.',
      vault: [
        add('nat', ITEM.packet({ id: 'v6', name: 'NAT64 packet', meta: 'IPv6 -> prefix', value: 'IPv6 2001:db8:1::10:51514 -> 64:ff9b::198.51.100.20:443\nTCP SYN' })),
      ],
      tags: ['NAT64 prefix', 'IPv6', 'client'],
    },
    {
      from: 'gw', to: 'gw.nat', badge: 'translate to IPv4', channel: 'internal',
      detail:
        'The NAT64 device extracts the IPv4 address from the well-known prefix and creates a stateful translation. The IPv4 packet uses the translator’s source address.',
      vault: [
        add('nat', ITEM.natrule({ id: 'nat64', name: 'NAT64 rule', meta: '64:ff9b::/96 -> IPv4', value: 'match: destination 64:ff9b::/96\ntranslate to 198.51.100.20\nsource: translator IPv4 pool' })),
      ],
      tags: ['NAT64', 'stateful', 'prefix'],
    },
    {
      from: 'gw.nat', to: 'gw.conntrack', badge: 'state for the return', channel: 'internal',
      detail:
        'Conntrack stores the IPv6 flow and the IPv4 translation. The server replies to the translator; the translator maps the reply back to the client’s IPv6 tuple.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'flow', name: 'NAT64 state', meta: 'IPv6 <-> IPv4', value: 'v6 [2001:db8:1::10]:51514 -> [64:ff9b::198.51.100.20]:443\nv4 203.0.113.5:62001 -> 198.51.100.20:443\nESTABLISHED' })),
      ],
      tags: ['conntrack', 'NAT64 state', 'return'],
    },
    {
      from: 'gw.conntrack', to: 'internet', badge: 'IPv4 server path', channel: 'network',
      detail:
        'The IPv4 packet reaches the server. The server sees the translator’s address, not the IPv6 client. Logging and abuse handling must correlate the translator state.',
      vault: [
        add('internet', ITEM.packet({ id: 'v4', name: 'Translated packet', meta: 'IPv4 to server', value: '203.0.113.5:62001 -> 198.51.100.20:443\nTCP SYN' })),
      ],
      tags: ['IPv4', 'server', 'logging'],
    },
    {
      from: 'server', to: 'gw.conntrack', badge: 'reply to the translator', channel: 'back',
      detail:
        'The reply returns to the translator, which finds the state and builds the IPv6 reply. If the translator is bypassed or the state expires, the client sees nothing.',
      vault: [
        add('conntrack', ITEM.conntrack({ id: 'reply', name: 'Reverse NAT64', meta: 'IPv4 -> IPv6', value: '198.51.100.20:443 -> 203.0.113.5:62001\nmapped to [2001:db8:1::10]:51514\nESTABLISHED' })),
      ],
      tags: ['reverse', 'state', 'IPv6'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'record the caveats', channel: 'report',
      detail:
        'Record the prefix, translator, DNS64 policy and DNSSEC behavior. IPv4 literals bypass DNS64; applications that embed addresses may need 464XLAT. Do not call the client “IPv4-capable” just because NAT64 works.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'nat64', name: 'NAT64 verification', meta: 'DNS64 · state · caveats', value: 'client IPv6-only\nAAAA synthesized by DNS64\nNAT64 state on translator\nIPv4 literal would bypass DNS64' })),
      ],
      tags: ['DNSSEC', '464XLAT', 'documentation'],
    },
  ],
  notes: [
    'NAT64 translates IPv6 to IPv4; DNS64 synthesizes AAAA.',
    'DNSSEC validation can fail for synthesized records.',
    'IPv4 literals bypass DNS64; 464XLAT may be needed.',
    'The translator holds the return state.',
  ],
  config: [
    cfg('NAT64 checklist', [
      'Well-known or network-specific prefix.',
      'DNS64 policy and DNSSEC behavior.',
      'Translator pool, state and logging.',
      'IPv4 literal/464XLAT plan.',
      'MTU and ICMPv6 handling.',
    ]),
  ],
  pitfalls: [
    'Assuming DNS64 fixes literal IPv4 addresses.',
    'Ignoring DNSSEC validation.',
    'No logging on the translator.',
    'MTU/PMTUD black holes across translation.',
  ],
  productionChecks: [
    'Translator state and pools monitored.',
    'DNS64 and DNSSEC policy documented.',
    'Literal-address applications tested.',
    'Both directions captured and verified.',
  ],
};

export const netPmtu = {
  id: 'net-pmtu',
  title: 'Path MTU — IPv4 DF, IPv6 Packet Too Big and MSS',
  topic: 'net',
  layout: 'net',
  category: 'net-ops',
  level: 'advanced',
  minutes: 8,
  tags: ['MTU', 'PMTUD', 'MSS', 'ICMP', 'IPv6', 'fragmentation'],
  summary:
    'A tunnel lowers the path MTU. Small packets work, large ones black-hole, and the fix is correct ICMP handling plus MSS/MTU policy — not disabling PMTUD.',
  nodes: ['client', 'gw', 'gw.wan', 'internet', 'server', 'monitor'],
  stores: ['lan', 'wan', 'firewall', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw', badge: 'large TCP segment with DF', channel: 'network',
      detail:
        'The client sends a 1500-byte IPv4 packet with DF set, or an IPv6 packet larger than the tunnel MTU. The local link accepts it; the tunnel cannot.',
      vault: [
        add('lan', ITEM.packet({ id: 'large', name: 'Large packet', meta: 'DF set · 1500 bytes', value: 'IPv4 10.0.0.10 -> 198.51.100.20\nTCP data · DF · 1500 bytes' })),
      ],
      tags: ['DF', '1500', 'tunnel'],
    },
    {
      from: 'gw', to: 'gw.wan', badge: 'tunnel MTU 1400', channel: 'internal',
      detail:
        'The tunnel adds encapsulation, reducing the usable MTU to 1400. The router cannot fragment (DF) and sends an ICMP error back to the source with the next-hop MTU.',
      http: {
        req: 'forward via tunnel mtu 1400',
        res: 'ICMP Fragmentation Needed: mtu 1400',
      },
      tags: ['encapsulation', 'MTU 1400', 'ICMP'],
    },
    {
      from: 'gw.wan', to: 'internet', badge: 'ICMP filtered on the return', channel: 'network',
      detail:
        'If the ICMP error is filtered by a firewall that did not see the original flow, the client never learns the smaller MTU. It retransmits the same large packet; the connection stalls after the handshake.',
      vault: [
        add('firewall', ITEM.firewall({ id: 'block', name: 'Broken ICMP policy', meta: 'error filtered', value: 'deny icmp type 3 code 4\ndenies all icmp\nlarge packets black-holed' })),
      ],
      tags: ['black hole', 'firewall', 'PMTUD'],
    },
    {
      from: 'internet', to: 'server', badge: 'small packets work', channel: 'back',
      detail:
        'The handshake and small requests succeed because they fit. The failure appears only with large responses or TLS records, which makes it look like an application bug.',
      http: {
        req: 'GET /small',
        res: '200 OK (fits)',
      },
      tags: ['small works', 'application illusion'],
    },
    {
      from: 'monitor', to: 'gw.wan', badge: 'prove the MTU with DF', channel: 'report',
      detail:
        'Use `ping -M do` / `ping -6 -M do` and `tracepath` to find the MTU. Capture ICMP/ICMPv6 to see whether the error is generated, filtered or ignored.',
      http: {
        req: 'ping -M do -s 1472 198.51.100.20\nping -6 -M do -s 1232 2001:db8:2::20',
        res: 'Frag needed and DF set (mtu 1400)\nor Packet Too Big (mtu 1400)',
      },
      tags: ['DF probe', 'tracepath', 'capture'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'fix ICMP and clamp MSS', channel: 'report',
      detail:
        'Allow the necessary ICMP/ICMPv6 errors, set the tunnel MTU correctly, and clamp MSS at the tunnel if needed. Do not disable PMTUD or block all ICMP.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'mtu', name: 'MTU fix', meta: 'ICMP + MSS', value: 'allow icmp type 3 code 4 / icmpv6 type 2\nset tunnel mtu 1400\nclamp MSS to PMTU\nretest large response' })),
      ],
      tags: ['fix', 'MSS', 'retest'],
    },
  ],
  notes: [
    'A successful handshake does not prove MTU health.',
    'ICMP/ICMPv6 errors are part of PMTUD, not optional noise.',
    'Tunnels and overlays reduce MTU; document the value.',
    'MSS clamping is a workaround, not a substitute for correct ICMP.',
  ],
  config: [
    cfg('MTU checklist', [
      'What is the tunnel/overlay MTU?',
      'Is ICMP Type 3 Code 4 / ICMPv6 Type 2 allowed?',
      'Does MSS clamping match the path?',
      'Are large requests tested end to end?',
      'Is the capture point after the tunnel?',
    ]),
  ],
  pitfalls: [
    'Blocking all ICMP and breaking PMTUD.',
    'Setting an MTU that the underlay cannot carry.',
    'Testing only with ping (small packets).',
    'Clamping MSS without fixing the tunnel MTU.',
  ],
  productionChecks: [
    'Path MTU is documented and monitored.',
    'ICMP error policy is explicit.',
    'Large-response tests are automated.',
    'Tunnel changes include an MTU review.',
  ],
};

export const netIpv6Firewall = {
  id: 'net-ipv6-firewall',
  title: 'IPv6 firewalling — ICMPv6, RA Guard and NDP inspection',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv6',
  level: 'advanced',
  minutes: 10,
  tags: ['IPv6', 'firewall', 'ICMPv6', 'RA Guard', 'NDP', 'security'],
  summary:
    'Build an IPv6 edge policy that allows essential ICMPv6 and NDP, blocks rogue RAs, filters extension headers and still passes PMTUD and SLAAC.',
  nodes: ['client', 'gw', 'gw.lan', 'gw.nd', 'monitor', 'evidence'],
  stores: ['firewall', 'nd', 'routes', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'monitor', to: 'gw', badge: 'audit the current policy', channel: 'report',
      detail:
        'Start from the live ruleset, not the template. Check whether ICMPv6, NDP, RA and DHCPv6 are allowed on the client VLAN, and whether the IPv6 rules mirror IPv4.',
      http: {
        req: 'nft list ruleset\ntcpdump -ni lan0 icmp6',
        res: 'policy drops NDP/RA\nno IPv6 allow rules\nIPv4-only ACLs',
      },
      tags: ['audit', 'nft', 'parity'],
    },
    {
      from: 'gw', to: 'gw.lan', badge: 'allow essential ICMPv6 on-link', channel: 'host',
      detail:
        'Allow RS/RA, NS/NA and MLD on the link; allow Packet Too Big and Time Exceeded from the path. Rate-limit rather than block. These messages are required for IPv6 operation.',
      vault: [
        add('firewall', ITEM.firewall({ id: 'icmp6', name: 'ICMPv6 allow', meta: 'NDP · PTB · errors', value: 'allow icmpv6 types 1,2,3,4\nallow 133-136 on-link\nallow 143 (MLD)\nrate-limit echo/ND' })),
      ],
      tags: ['ICMPv6', 'NDP', 'PTB'],
    },
    {
      from: 'gw.lan', to: 'gw.nd', badge: 'protect neighbour discovery', channel: 'internal',
      detail:
        'Enable RA Guard on access ports and allow RAs only from router ports. Add DHCPv6 Guard where DHCPv6 is used, and ND inspection/source guard where the platform supports it.',
      vault: [
        add('nd', ITEM.nd({ id: 'raguard', name: 'RA Guard', meta: 'access ports blocked', value: 'access ports: RA blocked\nrouter ports: RA allowed\nDHCPv6 Guard enabled\nND inspection enabled' })),
      ],
      tags: ['RA Guard', 'DHCPv6 Guard', 'ND inspection'],
    },
    {
      from: 'gw.nd', to: 'client', badge: 'verify SLAAC still works', channel: 'back',
      detail:
        'After enabling first-hop security, verify that a legitimate client still receives an RA, completes DAD and gets a default route. A wrong router-port policy silently breaks address configuration.',
      http: {
        req: 'ip -6 addr\nip -6 route\nip -6 neigh',
        res: 'global address present\n default via fe80::1 proto ra\nneighbour REACHABLE',
      },
      tags: ['SLAAC', 'DAD', 'verification'],
    },
    {
      from: 'monitor', to: 'gw', badge: 'filter extension headers and fragments', channel: 'report',
      detail:
        'Allow the extension headers you use (Fragment, Destination Options, ESP/AH); drop routing headers unless segment routing is deployed. Do not drop all fragments or all ICMPv6.',
      vault: [
        add('firewall', ITEM.firewall({ id: 'ext', name: 'Extension policy', meta: 'known headers only', value: 'allow fragment, dest opts, ESP/AH\ndrop routing header unless SR\nlog unusual header chains\nrate-limit reassembly' })),
      ],
      tags: ['extension headers', 'fragmentation', 'policy'],
    },
    {
      from: 'gw', to: 'evidence', badge: 'test deny paths and PMTUD', channel: 'report',
      detail:
        'Test allowed and denied flows: rogue RA blocked, legitimate RA allowed, PTB delivered, unsolicited inbound denied, and large packets succeed. Record the exact rule and counter.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'ipv6fw', name: 'IPv6 firewall verification', meta: 'allow + deny + PMTUD', value: 'legit RA allowed\nrogue RA blocked\nPTB allowed\nunsolicited inbound denied\nlarge response OK' })),
      ],
      tags: ['negative tests', 'PMTUD', 'evidence'],
    },
  ],
  notes: [
    'IPv6 firewalling must allow essential ICMPv6 and NDP.',
    'RA Guard/DHCPv6 Guard require correct router/host port roles.',
    'Do not filter all extension headers or all fragments.',
    'NAT is not a security boundary in IPv6.',
  ],
  config: [
    cfg('IPv6 firewall checklist', [
      'Allow RS/RA/NS/NA/MLD on-link.',
      'Allow Packet Too Big and errors from the path.',
      'Enable RA Guard/DHCPv6 Guard/ND inspection.',
      'Allow known extension headers; log unusual chains.',
      'Test allowed, denied and PMTUD paths.',
    ]),
  ],
  pitfalls: [
    'Copying IPv4 “block all ICMP” policy.',
    'Blocking DAD/NDP and breaking SLAAC.',
    'Dropping all fragments.',
    'No IPv6 parity in ACLs and monitoring.',
  ],
  productionChecks: [
    'ICMPv6 policy reviewed and tested.',
    'First-hop security enabled on access.',
    'IPv6 ACLs mirror IPv4 intent.',
    'PMTUD and large packets verified.',
  ],
};

export const netRoutingLpm = {
  id: 'net-routing-lpm',
  title: 'Longest-prefix match — route selection and asymmetry',
  topic: 'net',
  layout: 'net',
  category: 'net-ipv4',
  level: 'advanced',
  minutes: 8,
  tags: ['routing', 'longest prefix', 'FIB', 'asymmetric', 'ECMP', 'policy routing'],
  summary:
    'Compare a default, summary and specific route; see which one wins, why metric does not override prefix length, and how an asymmetric return path breaks the flow.',
  nodes: ['client', 'gw', 'gw.route', 'internet', 'server', 'monitor', 'evidence'],
  stores: ['routes', 'lan', 'wan', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'gw', badge: 'packet to 10.1.2.55', channel: 'network',
      detail:
        'The client sends to `10.1.2.55`. The router has several candidate routes. The lookup must choose the most specific prefix, not the lowest metric or the first line in the file.',
      vault: [
        add('lan', ITEM.packet({ id: 'pkt', name: 'Packet', meta: '10.1.2.55', value: 'IPv4 10.0.0.10:51514 -> 10.1.2.55:443\nTCP SYN' })),
      ],
      tags: ['destination', 'candidates', 'lookup'],
    },
    {
      from: 'gw', to: 'gw.route', badge: 'compare candidate routes', channel: 'internal',
      detail:
        'Candidates: `10.0.0.0/8` via A, `10.1.0.0/16` via B, `10.1.2.0/24` via C. All match, but the /24 is the longest prefix and wins regardless of metric.',
      vault: [
        add('routes', ITEM.route({ id: 'r8', name: '10.0.0.0/8', meta: 'via A · metric 10', value: '10.0.0.0/8 via 192.0.2.1 metric 10' })),
        add('routes', ITEM.route({ id: 'r16', name: '10.1.0.0/16', meta: 'via B · metric 20', value: '10.1.0.0/16 via 192.0.2.2 metric 20' })),
        add('routes', ITEM.route({ id: 'r24', name: '10.1.2.0/24', meta: 'via C · metric 100', value: '10.1.2.0/24 via 192.0.2.3 metric 100' })),
      ],
      tags: ['/8', '/16', '/24', 'prefix length'],
    },
    {
      from: 'gw.route', to: 'internet', badge: 'selected next hop', channel: 'network',
      detail:
        'The router selects the /24 via C even though its metric is worse. Metric only breaks ties within the same prefix length and protocol preference.',
      vault: [
        add('routes', ITEM.route({ id: 'selected', name: 'Selected route', meta: '10.1.2.0/24 via C', value: '10.1.2.0/24 via 192.0.2.3 dev wan1\nlongest-prefix match wins' })),
      ],
      tags: ['selected', 'metric tie-break', 'next hop'],
    },
    {
      from: 'internet', to: 'server', badge: 'asymmetric return path', channel: 'back',
      detail:
        'The server’s return route to `10.0.0.0/24` points to a different edge. The forward flow used edge C; the reply uses edge D. A stateful firewall on C never sees the reply.',
      vault: [
        add('wan', ITEM.route({ id: 'return', name: 'Return route', meta: 'different edge', value: '10.0.0.0/24 via edge-D\nforward flow via edge-C\nstate mismatch' })),
      ],
      tags: ['asymmetric', 'return route', 'state'],
    },
    {
      from: 'monitor', to: 'gw.route', badge: 'diagnose with route get + capture', channel: 'report',
      detail:
        'Use `ip route get` on both edges, capture the forward and return flows, and compare the selected interfaces. The fix is symmetric routing or shared state, not a broader ACL.',
      http: {
        req: 'ip route get 10.1.2.55\nip route get 10.0.0.10\ntcpdump -ni wan1 host 10.1.2.55',
        res: 'forward: via wan1\nreturn: via wan2\nno SYN-ACK on wan1',
      },
      tags: ['ip route get', 'capture', 'symmetry'],
    },
    {
      from: 'gw', to: 'evidence', badge: 'document the decision', channel: 'report',
      detail:
        'Record the candidate prefixes, selected route, next hop, policy rules and return path. A route table with no documented intent is a future outage.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'lpm', name: 'Route decision record', meta: 'prefix · next hop · return', value: 'destination 10.1.2.55\nselected 10.1.2.0/24 via C\nreason longest prefix\nreturn path asymmetric -> fixed with policy route' })),
      ],
      tags: ['documentation', 'policy', 'evidence'],
    },
  ],
  notes: [
    'Longest prefix wins before metric.',
    'A more-specific route can shadow a working summary.',
    'Asymmetric routing breaks stateful NAT/firewalls.',
    'Use `ip route get` to see the kernel’s actual choice.',
  ],
  config: [
    cfg('Route-selection checklist', [
      'List all matching prefixes.',
      'Confirm the longest match and its next hop.',
      'Check the return route and stateful devices.',
      'Check policy rules/VRF before blaming the FIB.',
      'Document the intended path.',
    ]),
  ],
  pitfalls: [
    'Assuming the lowest metric wins regardless of prefix length.',
    'Forgetting a more-specific connected route.',
    'Ignoring asymmetric return paths.',
    'Changing routes without checking conntrack/NAT state.',
  ],
  productionChecks: [
    'Forward and return paths are symmetric or state is shared.',
    'Route changes include `ip route get` evidence.',
    'Policy routing/VRF context is documented.',
    'Monitoring covers both edges.',
  ],
};

export const netScenarios = [
  netIpv4PacketJourney,
  netSubnettingVlsm,
  netArp,
  netSourceNat,
  netDestinationNat,
  netHairpinNat,
  netNatTroubleshoot,
  netIpv6PacketJourney,
  netIpv6Slaac,
  netIpv6Subnetting,
  netDualStack,
  netNat64,
  netPmtu,
  netIpv6Firewall,
  netRoutingLpm,
];
