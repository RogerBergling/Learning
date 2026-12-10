# IPv4 versus IPv6: side-by-side differences

IPv6 is not “IPv4 with longer addresses.” It changes discovery, fragmentation, checksums, broadcast, address configuration, NAT assumptions and the security model. Use this chapter as a decision table, not a slogan.

> Every row is a design difference you must test in your own environment.

## Core comparison

| Property | IPv4 | IPv6 |
|---|---|---|
| Address size | 32 bits | 128 bits |
| Notation | Dotted decimal | Hex groups, `::` compression |
| Header | 20–60 bytes, variable | 40 bytes fixed + extension headers |
| Header checksum | Yes | No |
| Fragmentation | Routers and source | Source only; destination reassembles |
| Minimum MTU | 68 bytes (practically 576+) | 1280 bytes |
| Broadcast | Yes | No; multicast |
| L2 resolution | ARP | Neighbor Discovery (ICMPv6) |
| Address configuration | Static, DHCPv4, APIPA | Static, SLAAC, DHCPv6 |
| Default router | DHCP/static | Router Advertisement |
| NAT | Common | Not default; NPTv6/NAT64 exist |
| Private space | RFC 1918 | ULA (fc00::/7) |
| Multicast | Optional | Fundamental |
| Anycast | Routing trick | Explicit in architecture |
| Security | IPsec optional | IPsec optional (not mandatory in practice) |

## Header differences

| Field | IPv4 | IPv6 |
|---|---|---|
| Version | 4 | 6 |
| Header length | IHL | Fixed 40 |
| TOS | DSCP/ECN | Traffic Class |
| Total length | 16-bit | Payload Length (16-bit) |
| Identification | 16-bit | Fragment header (when used) |
| Flags/fragment offset | In base header | Fragment extension header |
| TTL | TTL | Hop Limit |
| Protocol | Protocol | Next Header |
| Checksum | Header checksum | None |
| Options | In base header | Extension headers |
| Source/destination | 32-bit | 128-bit |

The absence of a header checksum and router fragmentation reduces per-hop work. Extension headers move complexity to the endpoints and to firewalls that must parse them.

## Discovery differences

| Function | IPv4 | IPv6 |
|---|---|---|
| MAC resolution | ARP request/reply | NS/NA over ICMPv6 |
| Address conflict | ARP probe / gratuitous ARP | DAD via NS |
| Router discovery | DHCP/static/ICMP redirect | RS/RA |
| Prefix information | DHCP/static | RA prefix information |
| DNS | DHCP option | RDNSS/DHSSL or DHCPv6 |
| Neighbor cache | ARP cache | Neighbor cache |

IPv6 has no broadcast, so discovery uses multicast groups. Blocking ICMPv6 breaks discovery.

## Address configuration

| Method | IPv4 | IPv6 |
|---|---|---|
| Static | Yes | Yes |
| DHCP | DHCPv4 | DHCPv6 (stateful) |
| Stateless | APIPA fallback | SLAAC |
| Privacy addresses | Rare | Temporary addresses (RFC 8981) |
| Renumbering | DHCP lease/static change | RA lifetimes/deprecation |
| Prefix delegation | N/A | DHCPv6-PD |

SLAAC requires a /64. DHCPv6 does not provide a default route; RA does.

## NAT and firewalling

| Topic | IPv4 | IPv6 |
|---|---|---|
| Address exhaustion | NAT/PAT common | Not a reason for NAT |
| Inbound service | Port forwarding | Explicit firewall rule |
| Stateful NAT | Common | NAT64/NPTv6 where needed |
| Security boundary | Firewall + NAT | Firewall (explicit) |
| Source transparency | Lost through NAT | Preserved end-to-end |
| Logging | NAT logs needed | Original source visible |

NAT is not a security control in either protocol. IPv6 makes the firewall policy more visible because there is no address-hiding side effect.

## Subnetting and planning

| Topic | IPv4 | IPv6 |
|---|---|---|
| Typical LAN | /24 | /64 |
| Point-to-point | /30 or /31 | /127 |
| Host route | /32 | /128 |
| Site block | /16 or /24 | /48 or /56 |
| Address scarcity | Real | Not for hosts; subnet IDs matter |
| Summarisation | CIDR | CIDR |
| Broadcast | Per subnet | None |

IPv6 planning is about subnet IDs, not host counts. Do not subnet below /64 on LANs.

## Routing

| Topic | IPv4 | IPv6 |
|---|---|---|
| Longest prefix match | Yes | Yes |
| Default route | 0.0.0.0/0 | ::/0 |
| Next hop | Usually global | Usually link-local |
| IGP | OSPFv2, IS-IS | OSPFv3, IS-IS |
| BGP | IPv4 unicast AFI | IPv6 unicast AFI |
| First hop | ARP/DHCP | RA/NDP |

A link-local next hop is resolved per interface; include the zone when testing manually.

## Troubleshooting differences

| Symptom | IPv4 habit | IPv6 check |
|---|---|---|
| No address | DHCP lease | RA received? DAD? |
| No gateway | DHCP router | RA lifetime/preference |
| Neighbor resolution | `arp -a` | `ip -6 neigh` |
| MTU | ping with DF | ICMPv6 Type 2, 1280 minimum |
| NAT | `iptables -t nat` | NAT64/NPTv6 state |
| Firewall | Block ICMP | Allow essential ICMPv6 |
| DNS | A record | AAAA and A together |

## What stays the same

- Longest-prefix match.
- TCP/UDP semantics and port numbers.
- DNS hierarchy (with AAAA and ip6.arpa).
- The need for a return route.
- The danger of asymmetric routing.
- Stateful firewalls and connection tracking.
- The value of documentation and monitoring.

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)
- [Dual stack](#/sim/net-dual-stack)
- [NAT64](#/sim/net-nat64)

## References

- [RFC 791 — IPv4](https://www.rfc-editor.org/rfc/rfc791)
- [RFC 8200 — IPv6](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 4291 — IPv6 addressing](https://www.rfc-editor.org/rfc/rfc4291)
- [RFC 4861 — Neighbor Discovery](https://www.rfc-editor.org/rfc/rfc4861)
- [RFC 6724 — Address selection](https://www.rfc-editor.org/rfc/rfc6724)

Next: [Using the IPv4 and IPv6 calculator](#/learn/net-20-ip-calculator).
