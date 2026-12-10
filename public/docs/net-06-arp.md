# ARP, neighbour discovery and layer-2 resolution

IP forwarding needs a link-layer destination. IPv4 uses ARP; IPv6 uses Neighbor Discovery. Both answer the same question — “which MAC owns this next-hop IP on this link?” — with very different mechanics.

> All ARP/NDP exchanges here are simulated. No host is probed.

## ARP in one exchange

```text
Host A (192.168.1.10) wants to reach 192.168.1.20 on the same subnet.

ARP request  (broadcast): who has 192.168.1.20? tell 192.168.1.10
ARP reply    (unicast):   192.168.1.20 is at aa:bb:cc:dd:ee:20
```

Host A caches the mapping. The frame is then sent to that MAC with the destination IP unchanged.

If the destination is off-subnet, Host A resolves the **gateway** instead:

```text
who has 192.168.1.1? tell 192.168.1.10
```

The gateway MAC becomes the frame destination; the IP destination remains the remote host.

## The ARP cache

```bash
ip neigh
ip -s neigh
ip neigh flush dev eth0
```

Typical states:

| State | Meaning |
|---|---|
| REACHABLE | Confirmed recently |
| STALE | Entry exists but needs revalidation |
| DELAY | Waiting before probing |
| PROBE | Sending unicast probes |
| FAILED | Resolution failed |
| INCOMPLETE | Request sent, no reply |

Entries age out. A stale entry is not necessarily wrong; the kernel probes before reuse. A **FAILED** or **INCOMPLETE** entry usually means L2 reachability, VLAN, or firewall filtering.

## Gratuitous ARP

A gratuitous ARP is an ARP request/reply for the sender’s own address. Uses:

- announce a new MAC after failover;
- detect duplicate addresses (some stacks);
- update switches and neighbours after a move;
- refresh caches after a VIP migration.

It is also an attack primitive: an attacker can claim a gateway IP and intercept traffic. Dynamic ARP Inspection (DAI) and port security exist because ARP has no authentication.

## Proxy ARP

A router answers ARP for a destination it can reach, making itself the L2 destination. This lets hosts treat a remote subnet as on-link.

Problems:

- hides topology and breaks troubleshooting;
- can create black holes if the proxy loses the route;
- interacts badly with firewalls and NAT;
- makes duplicate-address detection harder.

Use it deliberately, usually only for legacy migration.

## ARP and NAT

NAT changes IP addresses, not MAC addresses. On the wire:

- the source IP may change at the NAT device;
- the source MAC changes at every routed hop anyway;
- ARP resolves the NAT device’s next hop, not the original host.

A common confusion: “the server sees the firewall’s MAC.” It sees the firewall’s **IP** after SNAT, and the firewall’s MAC as the L2 next hop. Those are independent.

## IPv6 Neighbor Discovery

IPv6 replaces ARP with ICMPv6 Neighbor Discovery:

| Message | Type | Purpose |
|---|---|---|
| Router Solicitation (RS) | 133 | Host asks for routers |
| Router Advertisement (RA) | 134 | Router announces prefixes, flags, lifetimes |
| Neighbor Solicitation (NS) | 135 | “Who has this IPv6 address?” / DAD |
| Neighbor Advertisement (NA) | 136 | “I have it; here is my link-layer address” |
| Redirect | 137 | Better first hop for a destination |

NS is sent to the **solicited-node multicast** address, not broadcast. IPv6 has no broadcast at all.

```text
ff02::1:ff00:0/104 + low 24 bits of the target address
```

Example: `2001:db8::20` → `ff02::1:ff00:20`.

## Neighbor cache and states

```bash
ip -6 neigh
ip -6 neigh show dev eth0
```

States resemble IPv4 ARP states (REACHABLE, STALE, DELAY, PROBE, INCOMPLETE, FAILED), with additional details. Neighbor cache exhaustion is a real DoS concern on routers; rate-limit ND and use ND inspection at the edge.

## Duplicate Address Detection

Before using a stateless autoconfigured address, a host sends NS from `::` for its tentative address. If another host replies, the address is a duplicate and must not be used.

Implications:

- DAD requires multicast reachability on the link;
- a firewall that blocks NS/NA breaks address configuration;
- virtualization and anycast need deliberate DAD handling;
- duplicate addresses can be caused by cloned VMs or restored snapshots.

## Router advertisements

An RA can carry:

- prefix information (prefix, valid lifetime, preferred lifetime, on-link/autonomous flags);
- default router lifetime and preference;
- MTU;
- hop limit;
- RDNSS/DNSSL (recursive DNS);
- PIO and route information options.

Hosts use RAs for SLAAC and default routing. A rogue RA can become a default gateway — hence RA Guard on access switches.

## ARP/NDP troubleshooting

| Symptom | Check |
|---|---|
| Same-subnet ping fails | ARP/ND cache, VLAN, MAC learning, port security |
| Gateway unreachable | Gateway IP/MAC, proxy ARP, VRRP/HSRP state |
| Works after a move, then fails | Stale ARP/ND cache, gratuitous announcement, switch CAM |
| Duplicate address warnings | DAD, cloned VM, overlapping subnets |
| IPv6 address never becomes usable | DAD failure, RA missing, firewall blocking ICMPv6 |
| Neighbor table fills | ND/ARP exhaustion, scan, rate limits |

## Simulate it

- [ARP resolution](#/sim/net-arp)
- [IPv6 SLAAC and NDP](#/sim/net-ipv6-slaac)

## References

- [RFC 826 — ARP](https://www.rfc-editor.org/rfc/rfc826)
- [RFC 4861 — IPv6 Neighbor Discovery](https://www.rfc-editor.org/rfc/rfc4861)
- [RFC 4862 — IPv6 stateless autoconfiguration](https://www.rfc-editor.org/rfc/rfc4862)
- [RFC 5227 — IPv4 address conflict detection](https://www.rfc-editor.org/rfc/rfc5227)
- [RFC 6105 — IPv6 RA Guard](https://www.rfc-editor.org/rfc/rfc6105)

Next: [NAT foundations: SNAT, DNAT, PAT and state](#/learn/net-07-nat-foundations).
