# IPv6 subnetting and addressing plans

IPv6 subnetting is easier than IPv4 arithmetic and harder than it looks operationally. The bits are generous; the discipline is in choosing consistent boundaries and documenting them.

> The [IP calculator](#/ipcalc) splits any IPv6 prefix into the first subnets and shows the address count.

## The powers of two that matter

| Prefix | Number of addresses | Common use |
|---|---|---|
| /128 | 1 | Loopback, host route |
| /127 | 2 | Point-to-point link (RFC 6164) |
| /126 | 4 | Small point-to-point or service block |
| /120 | 256 | Small segment (rare) |
| /112 | 65,536 | Legacy-style segment |
| /64 | 18,446,744,073,709,551,616 | One LAN; required by SLAAC |
| /56 | 256 × /64 | Small site / home |
| /48 | 65,536 × /64 | Enterprise site |
| /32 | 65,536 × /48 | Large organisation / ISP allocation |
| /29 | 8 × /32 | Regional ISP block |

The jump from /48 to /64 is 16 bits, so there are `2^16 = 65,536` /64s in a /48. The jump from /56 to /64 is 8 bits, so there are 256 /64s.

## Nibble boundaries

IPv6 is usually planned on 4-bit (nibble) boundaries because each hex digit is one nibble:

```text
/48  -> 12 hex digits fixed
/52  -> 13 hex digits
/56  -> 14 hex digits
/60  -> 15 hex digits
/64  -> 16 hex digits
```

Example with `2001:db8:1234::/48`:

```text
2001:db8:1234:0000::/64   VLAN 10  users
2001:db8:1234:0001::/64   VLAN 20  servers
2001:db8:1234:0002::/64   VLAN 30  management
...
2001:db8:1234:ffff::/64   last /64 in the /48
```

The fourth group is the subnet ID. A /56 uses the top 8 bits of that group; a /64 uses all 16.

## Splitting a /48 into /56s

```text
2001:db8:1234::/48
  -> 2001:db8:1234:0000::/56  site A
  -> 2001:db8:1234:0100::/56  site B
  -> 2001:db8:1234:0200::/56  site C
  ...
  -> 2001:db8:1234:ff00::/56  site 255
```

Each /56 contains 256 /64s. The third and fourth hex digits of the fourth group identify the /56.

## Splitting a /56 into /64s

```text
2001:db8:1234:0100::/56
  -> 2001:db8:1234:0100::/64  VLAN 10
  -> 2001:db8:1234:0101::/64  VLAN 20
  -> 2001:db8:1234:0102::/64  VLAN 30
  ...
  -> 2001:db8:1234:01ff::/64  VLAN 265
```

Each /64 has 2^64 addresses. You will not exhaust it with hosts; you may exhaust the subnet ID space if you allocate wastefully.

## The /64 rule

SLAAC requires a /64 prefix. If you use a longer prefix:

- SLAAC cannot form an address from the RA prefix;
- some hosts ignore the prefix;
- privacy addresses and ND behave unexpectedly;
- future renumbering becomes harder.

Use /64 for LANs. Use /127 for point-to-point links (RFC 6164) and /128 for loopbacks/host routes. Avoid /120 or /112 “to save space” — you are not saving anything meaningful and you break assumptions.

## Point-to-point and loopback

```text
Link:     2001:db8:ffff:0::/127   (two addresses)
Loopback: 2001:db8:ffff:1::1/128  (host route)
```

A /127 avoids the subnet-router anycast ambiguity of a /64 and gives exactly two addresses. Some platforms still use /64 on point-to-point links; both work, but be consistent.

## Summarisation

A /48 summarises all its /64s:

```text
2001:db8:1234:0000::/64
2001:db8:1234:0001::/64
...
-> 2001:db8:1234::/48
```

A /32 summarises 65,536 /48s. Aggregation keeps routing tables small and makes prefix filters simple. Allocate contiguous blocks per region/site so the summary is real.

## Address plan template

| Field | Example | Why |
|---|---|---|
| Site prefix | 2001:db8:1234::/48 | One per site |
| Function | 2001:db8:1234:0010::/64 | Users, servers, management, guest, IoT |
| VLAN ID | 10 | Map to L2 |
| Gateway | 2001:db8:1234:0010::1 | First address or SLAAC router |
| DHCPv6/SLAAC | SLAAC + RDNSS | State clearly |
| Firewall zone | internal-users | Policy boundary |
| DNS | app.example.com AAAA | Forward and reverse |
| Allocation owner | Network team | Accountability |
| Growth reserve | next 8 /64s | Avoid renumbering |

## Common planning mistakes

| Mistake | Consequence |
|---|---|
| Using /64 for point-to-point because “it’s IPv6” | Wasteful and exposes neighbor discovery on a link with two hosts |
| Using /120 for LANs | Breaks SLAAC assumptions |
| Overlapping ULA and GUA plans | Ambiguous source selection and policy |
| No reverse DNS | Harder troubleshooting and logging |
| Allocating non-contiguous /64s | Impossible summaries and messy filters |
| Treating ULA as private/secure | ULA is not a firewall |
| Forgetting DHCPv6-PD for downstream routers | No prefixes for LANs |
| Assuming NAT will hide addresses | IPv6 firewalling must be explicit |

## Renumbering and prefix delegation

IPv6 makes renumbering easier in theory: RA lifetimes, multiple prefixes, and address deprecation. In practice:

- DNS and firewall rules must change together;
- applications may cache addresses;
- long-lived connections survive until they close;
- DHCPv6-PD leases and downstream routers need coordination;
- monitoring must track both old and new prefixes during overlap.

Plan a overlap window with both prefixes advertised, then deprecate the old one.

## Simulate it

- [IPv6 subnetting](#/sim/net-ipv6-subnetting)
- [SLAAC and NDP](#/sim/net-ipv6-slaac)
- [IP calculator](#/ipcalc)

## References

- [RFC 4291 — Addressing architecture](https://www.rfc-editor.org/rfc/rfc4291)
- [RFC 6164 — /127 on point-to-point links](https://www.rfc-editor.org/rfc/rfc6164)
- [RFC 4862 — SLAAC](https://www.rfc-editor.org/rfc/rfc4862)
- [RFC 6177 — IPv6 address allocation to end sites](https://www.rfc-editor.org/rfc/rfc6177)
- [RFC 8415 — DHCPv6](https://www.rfc-editor.org/rfc/rfc8415)

Next: [IPv6 neighbour discovery, SLAAC and router advertisements](#/learn/net-14-ipv6-ndp).
