# IPv6 neighbour discovery, SLAAC and router advertisements

IPv6 hosts configure themselves from router advertisements, resolve neighbours with ICMPv6, and detect duplicate addresses before use. If NDP is filtered, IPv6 does not “partially work” — it fails at the first hop.

> All messages and timers are simulated. No host is contacted.

## The five NDP messages

| Message | Type | Destination | Purpose |
|---|---|---|---|
| Router Solicitation (RS) | 133 | `ff02::2` (all routers) | Host asks for an RA now |
| Router Advertisement (RA) | 134 | `ff02::1` or unicast | Prefixes, flags, default router, MTU, DNS |
| Neighbor Solicitation (NS) | 135 | Solicited-node multicast | Resolve a neighbour; DAD |
| Neighbor Advertisement (NA) | 136 | Unicast or all-nodes | Answer NS; announce a change |
| Redirect | 137 | Unicast | Better first hop for a destination |

All are ICMPv6. There is no ARP and no broadcast.

## The SLAAC sequence

```text
1. Host generates a link-local address (fe80::/64).
2. DAD: NS from :: for the tentative address.
3. Host sends RS to ff02::2.
4. Router replies with RA: prefix 2001:db8:1::/64, A=1, L=1, lifetime, MTU, RDNSS.
5. Host forms 2001:db8:1::IID/64 and runs DAD.
6. Host installs a default route via the router's link-local address.
7. Host uses the address after DAD succeeds.
```

The interface ID can be EUI-64, stable-privacy, temporary privacy, or manually configured. The prefix comes from the RA; the IID comes from the host.

## RA flags and options

| Flag/Option | Meaning |
|---|---|
| M (managed) | Use DHCPv6 for addresses |
| O (other) | Use DHCPv6 for other configuration |
| A (autonomous) | Prefix may be used for SLAAC |
| L (on-link) | Prefix is on-link |
| Router lifetime | How long the router is a default gateway (0 = not a default) |
| Preference | low / medium / high among routers |
| MTU | Link MTU for the hosts |
| RDNSS | Recursive DNS servers |
| DNSSL | DNS search domains |
| Prefix Information | Prefix, valid lifetime, preferred lifetime, flags |

A router with lifetime 0 advertises a prefix but is not a default gateway. That is useful for isolated segments.

## Timers

RFC 4861 defaults:

- MaxRtrAdvInterval: 600 s
- MinRtrAdvInterval: 200 s
- AdvDefaultLifetime: 1800 s (3 × MaxRtrAdvInterval)
- ReachableTime: 30,000 ms
- RetransTimer: 1000 ms

Hosts may send RS at startup and after link changes. Do not set intervals so short that you create ND storms; do not set them so long that failover is slow.

## Duplicate Address Detection

DAD sends an NS from the unspecified address (`::`) to the solicited-node multicast of the tentative address. If an NA arrives, the address is a duplicate.

Operational rules:

- allow ICMPv6 NS/NA on the link;
- do not disable DAD on production LANs without a reason;
- expect a short tentative period;
- cloned VMs/snapshots commonly create duplicates;
- anycast and shared addresses need explicit DAD design;
- ND inspection/RA Guard may need tuning for legitimate DAD.

## Neighbor cache states

| State | Meaning |
|---|---|
| INCOMPLETE | NS sent, no NA yet |
| REACHABLE | Confirmed recently |
| STALE | Usable but needs revalidation |
| DELAY | Waiting before probing |
| PROBE | Unicast probes in progress |
| FAILED | No response |

```bash
ip -6 neigh
ip -6 neigh show dev eth0
ip -6 neigh flush dev eth0
```

Large neighbor caches on routers are a DoS target. Rate-limit NS/NA and monitor cache occupancy.

## First-hop router selection

A host can learn multiple routers from RAs. It chooses according to:

- router preference (high/medium/low);
- reachability and lifetime;
- source address selection rules (RFC 6724);
- per-destination policy.

A host may keep a default route even if one router fails, until the lifetime expires. That is why RA lifetimes and monitoring matter.

## Redirects

A router can send an ICMPv6 Redirect to point a host at a better first hop. Redirects are often disabled on routers and ignored by hosts for security. If you rely on them, test the policy explicitly.

## DHCPv6 and prefix delegation

DHCPv6 provides:

- stateful addresses (M flag);
- DNS and other options (O flag);
- prefix delegation (PD) to downstream routers;
- lease lifetimes and server identity.

RA still provides the default route. DHCPv6 alone does not give a host a default gateway.

## Security controls

| Control | What it does |
|---|---|
| RA Guard | Blocks rogue RAs on access ports |
| DHCPv6 Guard | Blocks rogue DHCPv6 servers |
| ND Inspection | Validates NS/NA against bindings |
| Source Guard | Blocks spoofed source addresses |
| IPv6 First-Hop Security | Umbrella term for the above |

SEND (Secure Neighbor Discovery) exists but is rarely deployed. Most networks rely on Layer 2 admission, RA Guard and monitoring.

## Troubleshooting matrix

| Symptom | Check |
|---|---|
| No global address | RA received? A flag? DAD failure? |
| Address is tentative | DAD blocked or duplicate detected |
| Default route missing | RA router lifetime 0, RA filtered, preference |
| DNS missing | RDNSS absent, DHCPv6 O flag |
| Ping to link-local works, global fails | Prefix/route/firewall |
| Duplicate address warnings | Clone, snapshot, overlapping prefix |
| Neighbor resolution fails | VLAN, ND filtering, cache state |
| Works then stops after minutes | RA lifetime, router failure, deprecation |

```bash
ip -6 addr
ip -6 route
ip -6 neigh
rdisc6 eth0        # if available
tcpdump -ni eth0 'icmp6 and (ip6[40] == 133 or ip6[40] == 134 or ip6[40] == 135 or ip6[40] == 136)'
```

## Simulate it

- [IPv6 SLAAC and NDP](#/sim/net-ipv6-slaac)
- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)
- [IPv6 firewalling](#/sim/net-ipv6-firewall)

## References

- [RFC 4861 — Neighbor Discovery](https://www.rfc-editor.org/rfc/rfc4861)
- [RFC 4862 — SLAAC](https://www.rfc-editor.org/rfc/rfc4862)
- [RFC 8106 — RDNSS/DNSSL](https://www.rfc-editor.org/rfc/rfc8106)
- [RFC 8415 — DHCPv6](https://www.rfc-editor.org/rfc/rfc8415)
- [RFC 6105 — RA Guard](https://www.rfc-editor.org/rfc/rfc6105)
- [RFC 7610 — DHCPv6-Shield](https://www.rfc-editor.org/rfc/rfc7610)

Next: [IPv6 routing and first-hop behaviour](#/learn/net-15-ipv6-routing).
