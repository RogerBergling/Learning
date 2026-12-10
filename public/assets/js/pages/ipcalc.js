import { esc, icon } from '../ui.js';

/* Pure IPv4/IPv6 parsing and math for the calculator. The page never sends
   the input anywhere; all calculations are local BigInt/Number arithmetic. */

const LIMIT = 16;

function v4Octets(addr) {
  const parts = String(addr).split('.');
  if (parts.length !== 4) throw new Error('IPv4 needs four octets');
  return parts.map((part) => {
    if (!/^\d{1,3}$/.test(part)) throw new Error(`Invalid IPv4 octet: ${part}`);
    const value = Number(part);
    if (value > 255) throw new Error(`IPv4 octet out of range: ${part}`);
    return value;
  });
}

function v4ToInt(addr) {
  const [a, b, c, d] = v4Octets(addr);
  return a * 16777216 + b * 65536 + c * 256 + d;
}

function intToV4(value) {
  const n = Number(value) >>> 0;
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function maskToPrefix(mask) {
  let prefix = 0;
  let sawZero = false;
  for (let bit = 31; bit >= 0; bit -= 1) {
    const one = (mask >>> bit) & 1;
    if (one) {
      if (sawZero) throw new Error('Mask is not contiguous');
      prefix += 1;
    } else {
      sawZero = true;
    }
  }
  return prefix;
}

function prefixToMask(prefix) {
  if (prefix === 0) return 0;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

function parsePrefixV4(value) {
  const text = String(value);
  if (text.includes('.')) {
    return { prefix: maskToPrefix(v4ToInt(text)), mask: text };
  }
  if (!/^\d{1,2}$/.test(text)) throw new Error(`Invalid IPv4 prefix: ${text}`);
  const prefix = Number(text);
  if (prefix > 32) throw new Error(`IPv4 prefix out of range: ${prefix}`);
  return { prefix, mask: intToV4(prefixToMask(prefix)) };
}

export function parseIPv4(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Enter an IPv4 address/prefix');
  const slash = raw.indexOf('/');
  let address;
  let prefixValue = null;
  if (slash >= 0) {
    if (raw.indexOf('/', slash + 1) >= 0) throw new Error('Only one prefix is allowed');
    address = raw.slice(0, slash).trim();
    prefixValue = raw.slice(slash + 1).trim();
  } else {
    const tokens = raw.split(/\s+/);
    address = tokens[0];
    if (tokens.length > 2) throw new Error('Use address/prefix or "address mask"');
    if (tokens.length === 2) prefixValue = tokens[1];
  }
  if (!address) throw new Error('Missing IPv4 address');
  if (prefixValue === null) throw new Error('Include a prefix or dotted mask');
  const ipInt = v4ToInt(address);
  const { prefix } = parsePrefixV4(prefixValue);
  return { ipInt, prefix, address: intToV4(ipInt) };
}

function inV4(ipInt, network, prefix) {
  return ((ipInt & prefixToMask(prefix)) >>> 0) === ((v4ToInt(network) & prefixToMask(prefix)) >>> 0);
}

function ipv4Scope(ipInt, prefix) {
  if (prefix === 32 && ipInt === v4ToInt('255.255.255.255')) return { label: 'Limited broadcast', note: 'Local link only' };
  if (ipInt === 0) return { label: 'Unspecified', note: 'Source before an address is known' };
  if (inV4(ipInt, '0.0.0.0', 8)) return { label: '“This network”', note: 'Not a routable destination' };
  if (inV4(ipInt, '10.0.0.0', 8)) return { label: 'Private (RFC 1918)', note: 'Internal use' };
  if (inV4(ipInt, '100.64.0.0', 10)) return { label: 'CGNAT shared space', note: 'Carrier-grade NAT' };
  if (inV4(ipInt, '127.0.0.0', 8)) return { label: 'Loopback', note: 'Local host only' };
  if (inV4(ipInt, '169.254.0.0', 16)) return { label: 'Link-local', note: 'APIPA / no DHCP' };
  if (inV4(ipInt, '172.16.0.0', 12)) return { label: 'Private (RFC 1918)', note: 'Internal use' };
  if (inV4(ipInt, '192.0.2.0', 24)) return { label: 'Documentation TEST-NET-1', note: 'Examples only' };
  if (inV4(ipInt, '192.168.0.0', 16)) return { label: 'Private (RFC 1918)', note: 'Internal use' };
  if (inV4(ipInt, '198.18.0.0', 15)) return { label: 'Benchmarking', note: 'Test equipment' };
  if (inV4(ipInt, '198.51.100.0', 24)) return { label: 'Documentation TEST-NET-2', note: 'Examples only' };
  if (inV4(ipInt, '203.0.113.0', 24)) return { label: 'Documentation TEST-NET-3', note: 'Examples only' };
  if (inV4(ipInt, '224.0.0.0', 4)) return { label: 'Multicast', note: 'Group delivery' };
  if (inV4(ipInt, '240.0.0.0', 4)) return { label: 'Reserved', note: 'Not for normal unicast' };
  return { label: 'Public / global', note: 'Routable if policy allows' };
}

function ipv4Class(ipInt) {
  const first = ipInt >>> 24;
  if (first === 0) return 'Special (0/8)';
  if (first <= 127) return 'Class A (historical)';
  if (first <= 191) return 'Class B (historical)';
  if (first <= 223) return 'Class C (historical)';
  if (first <= 239) return 'Class D (multicast)';
  return 'Class E (reserved)';
}

const binaryGroups = (value, width) => String(value.toString(2).padStart(width, '0')).match(/.{8}/g).join(' ');

export function ipv4Summary(input) {
  const parsed = parseIPv4(input);
  const { ipInt, prefix } = parsed;
  const mask = prefixToMask(prefix);
  const network = (ipInt & mask) >>> 0;
  const broadcast = (network | ((~mask) >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, total - 2);
  const first = prefix >= 31 ? network : network + 1;
  const last = prefix >= 31 ? broadcast : broadcast - 1;
  const scope = ipv4Scope(ipInt, prefix);
  return {
    input: String(input).trim(),
    address: intToV4(ipInt),
    prefix,
    mask: intToV4(mask),
    wildcard: intToV4((~mask) >>> 0),
    network: intToV4(network),
    broadcast: intToV4(broadcast),
    first: intToV4(first),
    last: intToV4(last),
    total,
    usable,
    classLabel: ipv4Class(ipInt),
    scope: scope.label,
    scopeNote: scope.note,
    addressBinary: binaryGroups(ipInt, 32),
    maskBinary: binaryGroups(mask >>> 0, 32),
    networkBinary: binaryGroups(network, 32),
    broadcastBinary: binaryGroups(broadcast, 32),
    networkInt: network,
  };
}

export function ipv4Subnets(input, newPrefix, limit = LIMIT) {
  const summary = ipv4Summary(input);
  if (!/^\d{1,2}$/.test(String(newPrefix))) throw new Error('Enter a numeric IPv4 subnet prefix');
  const target = Number(newPrefix);
  if (target < summary.prefix) throw new Error(`New prefix must be /${summary.prefix} or longer to split`);
  if (target > 32) throw new Error('IPv4 prefix cannot exceed /32');
  const block = 2 ** (32 - target);
  const count = 2 ** (target - summary.prefix);
  const shown = Math.min(count, limit);
  const rows = [];
  for (let i = 0; i < shown; i += 1) {
    const network = summary.networkInt + i * block;
    const broadcast = network + block - 1;
    const usable = target === 32 ? 1 : target === 31 ? 2 : block - 2;
    rows.push({
      index: i + 1,
      network: `${intToV4(network)}/${target}`,
      range: target >= 31 ? `${intToV4(network)} – ${intToV4(broadcast)}` : `${intToV4(network + 1)} – ${intToV4(broadcast - 1)}`,
      broadcast: intToV4(broadcast),
      usable,
    });
  }
  return { target, count, shown, rows };
}

/* --------------------------------------------------------------------- IPv6 */

function v6ToInt(address) {
  let text = String(address ?? '').trim().toLowerCase();
  if (!text) throw new Error('Missing IPv6 address');
  if (text.startsWith('[') && text.endsWith(']')) text = text.slice(1, -1);
  text = text.split('%')[0];
  if (text.includes('.')) {
    const colon = text.lastIndexOf(':');
    if (colon < 0) throw new Error('Embedded IPv4 needs an IPv6 prefix');
    const v4 = text.slice(colon + 1);
    const value = v4ToInt(v4);
    text = `${text.slice(0, colon + 1)}${Math.floor(value / 65536).toString(16)}:${(value % 65536).toString(16)}`;
  }
  let head;
  let tail = [];
  let compressed = false;
  if (text.includes('::')) {
    const parts = text.split('::');
    if (parts.length !== 2) throw new Error('IPv6 may contain only one ::');
    compressed = true;
    head = parts[0] ? parts[0].split(':') : [];
    tail = parts[1] ? parts[1].split(':') : [];
  } else {
    head = text.split(':');
  }
  const groups = [...head, ...tail];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) throw new Error(`Invalid IPv6 group: ${group || '(empty)'}`);
  }
  const fill = 8 - groups.length;
  if (compressed ? fill < 1 : fill !== 0) throw new Error('IPv6 address does not contain 128 bits');
  const all = [...head, ...Array(fill).fill('0'), ...tail];
  let value = 0n;
  for (const group of all) value = (value << 16n) | BigInt(parseInt(group, 16));
  return value;
}

function canonicalV6(value) {
  const groups = Array.from({ length: 8 }, (_, index) => ((value >> BigInt((7 - index) * 16)) & 0xffffn).toString(16));
  let bestStart = -1;
  let bestLength = 0;
  for (let i = 0; i < groups.length;) {
    if (groups[i] !== '0') { i += 1; continue; }
    let j = i;
    while (j < groups.length && groups[j] === '0') j += 1;
    if (j - i > bestLength) { bestLength = j - i; bestStart = i; }
    i = j;
  }
  if (bestLength < 2) return groups.join(':');
  return `${groups.slice(0, bestStart).join(':')}::${groups.slice(bestStart + bestLength).join(':')}`;
}

function expandedV6(value) {
  return Array.from({ length: 8 }, (_, index) =>
    ((value >> BigInt((7 - index) * 16)) & 0xffffn).toString(16).padStart(4, '0')).join(':');
}

function prefix6ToMask(prefix) {
  if (prefix === 0) return 0n;
  return ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - prefix)) - 1n);
}

function in6(value, network, prefix) {
  return (value & prefix6ToMask(prefix)) === (v6ToInt(network) & prefix6ToMask(prefix));
}

function ipv6Scope(value) {
  if (value === 0n) return { label: 'Unspecified', note: 'No address yet (::)' };
  if (value === 1n) return { label: 'Loopback', note: '::1 · local host only' };
  if (in6(value, '::ffff:0:0', 96)) return { label: 'IPv4-mapped', note: 'Socket representation, not routable' };
  if (in6(value, '64:ff9b::', 96)) return { label: 'NAT64 well-known prefix', note: 'Translation, not a native address' };
  if (in6(value, 'fe80::', 10)) return { label: 'Link-local', note: 'Valid only on one link; zone ID selects the interface' };
  if (in6(value, 'fc00::', 7)) return { label: 'Unique local (ULA)', note: 'Site-local; not a security boundary' };
  if (in6(value, 'ff00::', 8)) return { label: 'Multicast', note: 'Scope encoded in the address' };
  if (in6(value, '2001:db8::', 32)) return { label: 'Documentation', note: 'Examples only' };
  if (in6(value, '2002::', 16)) return { label: '6to4 (deprecated)', note: 'Historic transition' };
  if (in6(value, '2001::', 32)) return { label: 'Teredo (deprecated)', note: 'Historic transition' };
  if (in6(value, '2000::', 3)) return { label: 'Global unicast', note: 'Routable if policy allows' };
  return { label: 'Other / reserved', note: 'Check the IANA registry' };
}

export function parseIPv6(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Enter an IPv6 address/prefix');
  const slash = raw.lastIndexOf('/');
  if (slash < 0) throw new Error('Include a prefix, for example 2001:db8::1/64');
  const address = raw.slice(0, slash).trim();
  const prefixText = raw.slice(slash + 1).trim();
  if (!/^\d{1,3}$/.test(prefixText)) throw new Error(`Invalid IPv6 prefix: ${prefixText}`);
  const prefix = Number(prefixText);
  if (prefix > 128) throw new Error('IPv6 prefix cannot exceed /128');
  return { value: v6ToInt(address), prefix, address: canonicalV6(v6ToInt(address)) };
}

export function ipv6Summary(input) {
  const parsed = parseIPv6(input);
  const { value, prefix } = parsed;
  const mask = prefix6ToMask(prefix);
  const network = value & mask;
  const max = (1n << 128n) - 1n;
  const last = network | (max ^ mask);
  const count = 1n << BigInt(128 - prefix);
  const scope = ipv6Scope(value);
  const iid = value & ((1n << 64n) - 1n);
  return {
    input: String(input).trim(),
    address: canonicalV6(value),
    expanded: expandedV6(value),
    prefix,
    network: canonicalV6(network),
    last: canonicalV6(last),
    count,
    countText: count.toLocaleString('en-US'),
    scope: scope.label,
    scopeNote: scope.note,
    iid: prefix === 64 ? iid.toString(16).padStart(16, '0').match(/.{4}/g).join(':') : '',
    networkBig: network,
  };
}

export function ipv6Subnets(input, newPrefix, limit = LIMIT) {
  const summary = ipv6Summary(input);
  if (!/^\d{1,3}$/.test(String(newPrefix))) throw new Error('Enter a numeric IPv6 subnet prefix');
  const target = Number(newPrefix);
  if (target < summary.prefix) throw new Error(`New prefix must be /${summary.prefix} or longer to split`);
  if (target > 128) throw new Error('IPv6 prefix cannot exceed /128');
  const count = 1n << BigInt(target - summary.prefix);
  const block = 1n << BigInt(128 - target);
  const shown = count < BigInt(limit) ? Number(count) : limit;
  const rows = [];
  for (let i = 0; i < shown; i += 1) {
    const network = summary.networkBig + BigInt(i) * block;
    const last = network + block - 1n;
    rows.push({
      index: i + 1,
      network: `${canonicalV6(network)}/${target}`,
      last: canonicalV6(last),
      count: block.toLocaleString('en-US'),
    });
  }
  return { target, count, shown: rows.length, rows };
}

/* ---------------------------------------------------------------------- UI */

const V4_EXAMPLES = ['192.168.10.37/24', '10.20.4.77/22', '192.168.1.130/26', '203.0.113.5/32'];
const V6_EXAMPLES = ['2001:db8:1::10/64', '2001:db8:1234::/48', 'fd00:1::/64', 'fe80::1/64'];

const kv = (label, value, mono = true) =>
  `<div class="ipcalc-kv"><span>${esc(label)}</span><strong class="${mono ? 'mono' : ''}">${esc(value)}</strong></div>`;

function renderV4(summary, subnets) {
  const rows = subnets.rows.map((row) => `<tr>
    <td>${row.index}</td>
    <td class="mono">${esc(row.network)}</td>
    <td class="mono">${esc(row.broadcast)}</td>
    <td class="mono">${esc(row.range)}</td>
    <td>${row.usable.toLocaleString('en-US')}</td>
  </tr>`).join('');
  return `
    <div class="ipcalc-summary">
      ${kv('Network', `${summary.network}/${summary.prefix}`)}
      ${kv('Broadcast', `${summary.broadcast}/${summary.prefix}`)}
      ${kv('Usable range', `${summary.first} – ${summary.last}`)}
      ${kv('Usable hosts', summary.usable.toLocaleString('en-US'))}
      ${kv('Total addresses', summary.total.toLocaleString('en-US'))}
      ${kv('Mask', summary.mask)}
      ${kv('Wildcard', summary.wildcard)}
      ${kv('Class', summary.classLabel, false)}
      ${kv('Scope', summary.scope, false)}
    </div>
    <p class="dim ipcalc-note">${esc(summary.scopeNote)}</p>
    <details class="ipcalc-details">
      <summary>Binary view</summary>
      <pre class="code-block">address  ${summary.addressBinary}
mask     ${summary.maskBinary}
network  ${summary.networkBinary}
broadcast${summary.broadcastBinary}</pre>
    </details>
    <h4 class="ipcalc-subhead">Split into /${subnets.target}</h4>
    <p class="dim ipcalc-note">${subnets.count.toLocaleString('en-US')} subnet${subnets.count === 1 ? '' : 's'} · showing ${subnets.shown}</p>
    <div class="table-wrap"><table class="ipcalc-table">
      <thead><tr><th>#</th><th>Network</th><th>Broadcast</th><th>Usable range</th><th>Hosts</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

function renderV6(summary, subnets) {
  const rows = subnets.rows.map((row) => `<tr>
    <td>${row.index}</td>
    <td class="mono">${esc(row.network)}</td>
    <td class="mono">${esc(row.last)}</td>
    <td>${esc(row.count)}</td>
  </tr>`).join('');
  return `
    <div class="ipcalc-summary">
      ${kv('Network', `${summary.network}/${summary.prefix}`)}
      ${kv('Last address', `${summary.last}/${summary.prefix}`)}
      ${kv('Addresses', summary.countText)}
      ${kv('Compressed', summary.address)}
      ${kv('Scope', summary.scope, false)}
      ${summary.iid ? kv('Interface ID', summary.iid) : ''}
    </div>
    <p class="dim ipcalc-note">${esc(summary.scopeNote)}</p>
    <details class="ipcalc-details">
      <summary>Expanded 8-group form</summary>
      <pre class="code-block">${esc(summary.expanded)}</pre>
    </details>
    <h4 class="ipcalc-subhead">Split into /${subnets.target}</h4>
    <p class="dim ipcalc-note">${subnets.count.toLocaleString('en-US')} subnet${subnets.count === 1n ? '' : 's'} · showing ${subnets.shown}</p>
    <div class="table-wrap"><table class="ipcalc-table">
      <thead><tr><th>#</th><th>Network</th><th>Last address</th><th>Addresses</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

export function renderIpcalc(view) {
  document.title = 'IP calculator · Learning Lab';
  view.innerHTML = `
    <header class="page-head">
      <p class="eyebrow">Network tools</p>
      <h1>IPv4 &amp; IPv6 calculator</h1>
      <p class="page-lede">
        Parse an address and prefix, see the network, usable range, special-range classification,
        binary/expanded form, and a subnet split table. Everything runs locally in this browser.
      </p>
    </header>

    <div class="ipcalc-grid">
      <section class="card ipcalc-panel" data-calc="v4">
        <div class="ipcalc-head"><h2>${icon('network', 20)} IPv4</h2><span class="pill">32-bit</span></div>
        <form class="ipcalc-form" data-form>
          <label class="ipcalc-label" for="ipcalc-v4">Address / prefix or mask</label>
          <div class="ipcalc-row">
            <input id="ipcalc-v4" class="ipcalc-input" data-input value="192.168.10.37/24" spellcheck="false" autocomplete="off">
            <button class="btn btn-primary btn-sm" type="submit">Calculate</button>
          </div>
          <label class="ipcalc-label" for="ipcalc-v4-split">Split into prefix</label>
          <div class="ipcalc-row">
            <input id="ipcalc-v4-split" class="ipcalc-input ipcalc-short" data-split value="26" inputmode="numeric">
            <span class="dim">new prefix (optional)</span>
          </div>
        </form>
        <div class="ipcalc-examples" data-examples>
          ${V4_EXAMPLES.map((example) => `<button type="button" class="pill" data-example="${esc(example)}">${esc(example)}</button>`).join('')}
        </div>
        <div class="ipcalc-output" data-output aria-live="polite"></div>
      </section>

      <section class="card ipcalc-panel" data-calc="v6">
        <div class="ipcalc-head"><h2>${icon('network', 20)} IPv6</h2><span class="pill">128-bit</span></div>
        <form class="ipcalc-form" data-form>
          <label class="ipcalc-label" for="ipcalc-v6">Address / prefix</label>
          <div class="ipcalc-row">
            <input id="ipcalc-v6" class="ipcalc-input" data-input value="2001:db8:1::10/64" spellcheck="false" autocomplete="off">
            <button class="btn btn-primary btn-sm" type="submit">Calculate</button>
          </div>
          <label class="ipcalc-label" for="ipcalc-v6-split">Split into prefix</label>
          <div class="ipcalc-row">
            <input id="ipcalc-v6-split" class="ipcalc-input ipcalc-short" data-split value="72" inputmode="numeric">
            <span class="dim">new prefix (optional)</span>
          </div>
        </form>
        <div class="ipcalc-examples" data-examples>
          ${V6_EXAMPLES.map((example) => `<button type="button" class="pill" data-example="${esc(example)}">${esc(example)}</button>`).join('')}
        </div>
        <div class="ipcalc-output" data-output aria-live="polite"></div>
      </section>
    </div>

    <div class="callout ipcalc-callout">
      <strong>Scope and limits.</strong> The calculator is a teaching tool. It computes prefixes, ranges and uniform subnet splits;
      it does not allocate VLSM automatically, generate reverse zones or simulate routing/NAT. Validate production changes in your IPAM
      and on the actual devices. No address you type is transmitted anywhere.
    </div>
  `;

  const wire = (selector, summaryFn, subnetFn, renderFn) => {
    const panel = view.querySelector(selector);
    const form = panel.querySelector('[data-form]');
    const input = panel.querySelector('[data-input]');
    const split = panel.querySelector('[data-split]');
    const output = panel.querySelector('[data-output]');
    const run = () => {
      try {
        const summary = summaryFn(input.value);
        const target = split.value.trim() === '' ? summary.prefix : split.value.trim();
        const subnets = subnetFn(input.value, target);
        output.innerHTML = renderFn(summary, subnets);
      } catch (error) {
        output.innerHTML = `<div class="callout err"><strong>Check the input.</strong> ${esc(String(error.message || error))}</div>`;
      }
    };
    form.addEventListener('submit', (event) => { event.preventDefault(); run(); });
    panel.querySelectorAll('[data-example]').forEach((button) => {
      button.addEventListener('click', () => {
        input.value = button.dataset.example;
        const prefix = button.dataset.example.includes('/') ? button.dataset.example.split('/').pop() : '';
        if (prefix && /^\d+$/.test(prefix)) split.value = String(Math.min(Number(prefix) + (selector === '[data-calc="v4"]' ? 2 : 8), selector === '[data-calc="v4"]' ? 32 : 128));
        run();
      });
    });
    run();
  };

  wire('[data-calc="v4"]', ipv4Summary, ipv4Subnets, renderV4);
  wire('[data-calc="v6"]', ipv6Summary, ipv6Subnets, renderV6);
}
