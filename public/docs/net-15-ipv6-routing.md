# IPv6 routing and first-hop behaviour

IPv6 routing uses the same longest-prefix match as IPv4, but the next hop is usually a link-local address and the first-hop relationship is built by router advertisements. The forwarding table is familiar; the plumbing around it is not.

> Routes and outputs are simulated. No router is queried.

## The IPv6 routing table

```text
$ ip -6 route
2001:db8:1::/64 dev eth0 proto kernel metric 256 pref medium
fe80::/64 dev eth0 proto kernel metric 256 pref medium
default via fe80::1 dev eth0 proto ra metric 1024 expires 1795sec pref medium
```

Observations:

- The connected /64 is installed from the interface address.
- The default route next hop is a **link-local** address (`fe80::1`), not a global address.
- `proto ra` means it came from a router advertisement.
- `expires 1795sec` means the route ages out unless refreshed.
- `pref` is router preference, not route metric.

A link-local next hop is resolved with NDP on the outgoing interface. To use a link-local address manually, include the zone:

```bash
ip -6 route add 2001:db8:2::/64 via fe80::2 dev eth1
ping -6 fe80::2%eth1
```

## On-link versus gateway

A host sends directly to a destination if:

- the destination matches an on-link prefix (L flag or connected route), or
- a more-specific route points to the interface.

Otherwise it uses the default router. A missing A/L flag, a wrong prefix length, or an RA from the wrong router breaks this decision just like a bad IPv4 mask.

## Router advertisements as routing input

RA provides:

- default router(s) and lifetime;
- prefix information;
- MTU and hop limit;
- DNS options;
- router preference.

Hosts do not run OSPF or BGP. They choose a default router from RAs. Routers exchange routes with other routers using OSPFv3, IS-IS, BGP or static routes.

A common design:

```text
Access switch -> first-hop routers (VRRP/anycast) -> core OSPFv3/IS-IS -> edge BGP
```

## OSPFv3 and IS-IS

- **OSPFv3** (RFC 5340) runs per link, uses link-local addresses for next hops, and carries IPv6 prefixes in Link-LSAs/Intra-Area-Prefix-LSAs. It does not use IPv4 addresses for adjacency.
- **IS-IS** is address-family agnostic; IPv6 reachability is carried in TLVs. It is common in service-provider and large enterprise networks.

Both need:

- consistent MTU (or proper adjacency handling);
- authentication;
- area/level design;
- prefix filtering at boundaries.

## BGP

IPv6 BGP uses:

- an IPv6 transport session (often over link-local or global addresses);
- MP-BGP with the IPv6 unicast address family;
- next-hop addresses that must be reachable;
- prefix filters and RPKI/IRR validation;
- maximum-prefix limits.

A session can be up while the address family is not negotiated. Check `show bgp ipv6 unicast summary` (or equivalent) and the negotiated capabilities.

## Anycast

Anycast delivers to the nearest instance according to routing. It is used for DNS root servers, CDNs, and service VIPs.

Caveats:

- a flow can move to another instance if routing changes;
- stateful services need shared state or affinity;
- DAD and neighbor discovery need care;
- monitoring must identify the instance, not just the address;
- prefix advertisement must be withdrawn quickly on failure.

## ECMP and hashing

IPv6 ECMP usually hashes the 5-tuple (and sometimes the flow label). Per-flow hashing keeps a TCP connection on one path. Link flaps can rehash existing flows. Test with multiple flows, not a single ping.

## Forwarding configuration

Linux:

```bash
sysctl -w net.ipv6.conf.all.forwarding=1
sysctl -w net.ipv6.conf.eth0.accept_ra=0   # routers usually do not accept RA
ip -6 route add 2001:db8:2::/64 via fe80::2 dev eth1
```

A router that accepts RAs can install default routes from another router; usually you disable that on transit routers to avoid unintended defaults.

## Source address selection

RFC 6724 defines the default source address choice:

- prefer same scope;
- prefer appropriate prefix;
- avoid deprecated addresses;
- prefer temporary addresses for privacy, depending on policy;
- prefer the outgoing interface’s address.

A host with ULA and GUA addresses may choose one based on destination. Applications that bind a specific source can override this. Mismatched source selection is a common cause of “works from the shell, fails from the app.”

## Troubleshooting IPv6 routing

| Symptom | Check |
|---|---|
| No default route | RA received? lifetime 0? accept_ra? |
| Route exists but next hop unresolved | NDP, VLAN, link-local zone |
| Global ping fails, link-local works | Prefix/route/firewall |
| BGP session up, no routes | Address-family negotiation, filters, next hop |
| OSPFv3 adjacency fails | MTU, area, authentication, link-local reachability |
| Asymmetric path | Return route, policy routing, anycast |
| Works after RA, fails later | Lifetime expiry, router failure, deprecation |

```bash
ip -6 route get 2001:db8:2::20
ip -6 neigh
traceroute -6 2001:db8:2::20
tcpdump -ni eth0 'icmp6'
```

## Simulate it

- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)
- [Dual stack](#/sim/net-dual-stack)
- [Longest-prefix match](#/sim/net-routing-lpm)

## References

- [RFC 8200 — IPv6](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 5340 — OSPFv3](https://www.rfc-editor.org/rfc/rfc5340)
- [RFC 5308 — IS-IS IPv6](https://www.rfc-editor.org/rfc/rfc5308)
- [RFC 4760 — MP-BGP](https://www.rfc-editor.org/rfc/rfc4760)
- [RFC 6724 — Default address selection](https://www.rfc-editor.org/rfc/rfc6724)

Next: [IPv6 firewalling, ICMPv6 and neighbour security](#/learn/net-16-ipv6-firewalling).
