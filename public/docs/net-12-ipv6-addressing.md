# IPv6 addressing, scopes and interface identifiers

IPv6 is 128 bits, written as eight groups of four hexadecimal digits. The extra space changes address planning, but the operational rules — prefix, scope, on-link determination, source selection — are just as strict as IPv4.

> Use the [IP calculator](#/ipcalc) to expand, compress and split IPv6 prefixes.

## Notation

```text
Full:      2001:0db8:0000:0001:0000:0000:0000:0042
Compressed:2001:db8:0:1::42
```

Rules:

- Leading zeros in a group may be omitted.
- One run of zero groups may be replaced by `::`.
- `::` may appear only once.
- Hex digits are case-insensitive; canonical form is lowercase.
- A zone ID (`%eth0`, `%en0`) identifies an interface for link-local addresses; it is not part of the 128-bit address.

The calculator accepts compressed, expanded and IPv4-embedded forms.

## The 128-bit structure

```text
| 48 bits global routing prefix | 16 bits subnet ID | 64 bits interface ID |
```

This is the common /48 → /64 site plan, not a protocol requirement. A prefix can be any length; SLAAC requires /64.

## Address types and scopes

| Prefix | Type | Scope | Notes |
|---|---|---|---|
| `::/128` | Unspecified | — | Source before an address exists |
| `::1/128` | Loopback | Host | Local only |
| `2000::/3` | Global unicast | Global | Publicly routable (with policy) |
| `fc00::/7` | Unique local (ULA) | Site | `fd00::/8` locally assigned |
| `fe80::/10` | Link-local | Link | Always present on an IPv6 interface |
| `ff00::/8` | Multicast | Varies | Replaces broadcast |
| `2001:db8::/32` | Documentation | — | Examples only |
| `::ffff:0:0/96` | IPv4-mapped | — | Socket representation, not routable |
| `64:ff9b::/96` | NAT64 well-known | — | Translation prefix |
| `2002::/16` | 6to4 | Deprecated | Historic transition |
| `2001::/32` | Teredo | Deprecated | Historic transition |

Scope is not only the prefix. Link-local addresses are meaningful only on a link, and applications must specify the interface (zone ID) when connecting.

## Interface identifiers

The low 64 bits of a /64 identify the interface. Common methods:

- **EUI-64**: MAC address with `ff:fe` inserted and the universal/local bit flipped. Example: `00:1a:2b:3c:4d:5e` → `021a:2bff:fe3c:4d5e`.
- **Stable privacy (RFC 7217)**: a hash of prefix, interface, network and a secret; stable per prefix but not derived from the MAC.
- **Temporary privacy addresses (RFC 8981)**: rotating addresses for outbound connections.
- **Manual**: static addresses for routers, servers and anycast.

Modern operating systems usually generate stable-privacy addresses by default and may also use temporary addresses. Do not assume the IID is the MAC.

## SLAAC versus DHCPv6

| Feature | SLAAC | DHCPv6 |
|---|---|---|
| Address assignment | RA prefix + IID | Server lease |
| Default route | RA | RA (DHCPv6 does not provide it) |
| DNS | RDNSS/DNSSL in RA | DHCPv6 options |
| State | Stateless | Stateful |
| Typical use | Client networks | Managed enterprises, prefix delegation |

RA flags:

- **M** (managed): use DHCPv6 for addresses.
- **O** (other): use DHCPv6 for other configuration (DNS, etc.).
- **A** (autonomous): prefix can be used for SLAAC.
- **L** (on-link): prefix is on-link.

A network can use SLAAC for addresses and DHCPv6 for DNS, or DHCPv6 for everything. Design it explicitly.

## On-link determination

A host considers a destination on-link if:

- the destination matches a prefix with the L flag, or
- a route exists (including a default route via RA).

If the prefix is not on-link, the host uses the router. A wrong prefix length or a missing L flag causes the same class of one-way failure as an IPv4 mask error.

## Multicast

IPv6 has no broadcast. Key groups:

| Address | Meaning |
|---|---|
| `ff02::1` | All nodes on the link |
| `ff02::2` | All routers on the link |
| `ff02::1:2` | All DHCPv6 servers/relays on the link |
| `ff02::1:ff00:0/104` | Solicited-node multicast (plus low 24 bits) |
| `ff05::2` | All routers in a site |
| `ff0e::1` | All nodes in the global scope (rare) |

Multicast scope is encoded in the address: `ff0X` where X is 1 interface-local, 2 link-local, 5 site-local, 8 organization, E global.

## Anycast

An anycast address is assigned to multiple devices; routing delivers to the nearest one. IPv6 makes anycast explicit for routers (subnet-router anycast is the all-zero IID). Operational caveats:

- stateful flows can break if routing changes mid-flow;
- health checking must be per-instance;
- anycast and DAD need care;
- monitoring sees different instances for the same address.

## Address planning

- Allocate a /48 or /56 per site; use /64 per segment.
- Keep infrastructure (loopback, point-to-point) in a separate block.
- Reserve /64s for growth; do not subnet below /64 for LANs unless you have a specific reason.
- Use ULA for internal-only prefixes and GUA for internet-facing ones; dual addressing is common.
- Document prefix → VLAN → zone → DNS → firewall policy.
- Plan renumbering and prefix delegation (DHCPv6-PD) from the start.

## IPv4-mapped and IPv4-compatible

`::ffff:192.0.2.1` is an IPv4-mapped address used by sockets and APIs. It is not a routable IPv6 address. Do not configure it on an interface or advertise it.

`::192.0.2.1` (IPv4-compatible) is deprecated. Ignore it in new designs.

## Simulate it

- [IPv6 SLAAC and NDP](#/sim/net-ipv6-slaac)
- [IPv6 subnetting](#/sim/net-ipv6-subnetting)
- [IP calculator](#/ipcalc)

## References

- [RFC 4291 — IPv6 addressing architecture](https://www.rfc-editor.org/rfc/rfc4291)
- [RFC 4193 — Unique local addresses](https://www.rfc-editor.org/rfc/rfc4193)
- [RFC 4291 — solicited-node multicast](https://www.rfc-editor.org/rfc/rfc4291#section-2.7.1)
- [RFC 8981 — Temporary addresses](https://www.rfc-editor.org/rfc/rfc8981)
- [RFC 7217 — Stable privacy addresses](https://www.rfc-editor.org/rfc/rfc7217)
- [RFC 4862 — SLAAC](https://www.rfc-editor.org/rfc/rfc4862)

Next: [IPv6 subnetting and addressing plans](#/learn/net-13-ipv6-subnetting).
