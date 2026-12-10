# Routing tables, longest-prefix match and forwarding decisions

A router does not “know the network.” It has a table, a set of rules for choosing an entry, and a next-hop resolution step. Advanced troubleshooting means reconstructing that exact decision.

> All routes and addresses are simulated examples. No device is queried.

## RIB and FIB

- **RIB** (Routing Information Base): the control-plane table built by connected routes, static routes and routing protocols.
- **FIB** (Forwarding Information Base): the data-plane table used per packet. It is derived from the RIB and optimised for lookup.

Linux exposes both through `ip route` (the kernel FIB) and protocol-specific state (`ip ospf neighbor`, `birdc show route`, `vtysh`). A route can be “in the config” but not selected, or selected but not installed in hardware.

## The lookup

For each packet:

1. Validate the destination address.
2. Find all matching routes (destination prefix contains the address).
3. Choose the **longest prefix**.
4. Among equal prefixes, use the lowest **metric/administrative distance** according to the implementation.
5. Resolve the next hop to an interface and link-layer address.
6. Apply policy routing, NAT, ACLs or VRFs as configured.

```text
$ ip route
default via 192.0.2.1 dev eth0 proto static
10.0.0.0/8 via 192.0.2.2 dev eth0
10.1.0.0/16 via 192.0.2.3 dev eth0
10.1.2.0/24 dev eth1 proto kernel scope link src 10.1.2.1
```

`10.1.2.55` uses the connected `/24`; `10.1.9.1` uses the `/16`; `10.9.9.9` uses the `/8`; anything else uses the default route.

## Connected, static and dynamic

| Type | Source | Typical use | Failure mode |
|---|---|---|---|
| Connected | Interface address/prefix | Directly attached subnets | Wrong mask or interface down |
| Static | Administrator | Small networks, defaults, summaries | Stale after renumbering |
| OSPF/IS-IS | Link-state protocol | Enterprise internal routing | Area/MTU/authentication mismatch |
| BGP | Path-vector protocol | Internet, multi-site, policy | Prefix filters, AS paths, session state |
| ICMP redirect | Router hint | Host route optimisation | Ignored or abused; usually disable on routers |

A default route is simply `0.0.0.0/0`. It matches everything, so any more-specific route wins.

## Administrative distance and metric

When multiple protocols offer the same prefix, the operating system chooses by administrative distance (Cisco terms) or protocol preference (Linux `ip route` uses `metric` and route type). Exact values are platform-specific; do not memorise them as universal truth.

Within one protocol, the metric decides. OSPF cost is usually based on bandwidth; BGP uses path attributes; RIP uses hop count.

## Policy routing

Policy routing chooses a table based on more than the destination:

```bash
ip rule add from 10.0.0.0/24 table 100
ip route add default via 192.0.2.10 table 100
```

Use cases:

- separate ISP links by source subnet;
- route management traffic through a dedicated path;
- keep VPN traffic in a VRF;
- steer traffic to a probe or captive portal.

Failure mode: the rule sends traffic out one path but the return path uses another. Asymmetric routing breaks stateful firewalls and NAT unless the state is shared.

## VRFs and network namespaces

A VRF (or Linux network namespace) gives a device multiple independent routing tables. The same address can exist in two VRFs without conflict — until a route leak or a shared service connects them.

Check:

- which VRF/namespace the interface belongs to;
- which table the application socket uses;
- whether the return route exists in the same VRF;
- whether firewall/NAT rules are evaluated in the right namespace.

## Equal-cost multipath

ECMP installs multiple next hops for the same prefix. Per-flow hashing usually keeps a TCP connection on one path, but the hash can change after a link flap. Symptoms include:

- intermittent failures for some flows;
- asymmetric paths with different MTU or firewall state;
- packet reordering when hashing is per-packet.

Test with multiple source/destination pairs, not one ping.

## Asymmetric routing

Forward path A → B, return path B → A through a different device. This is normal in some designs, but stateful middleboxes must see both directions.

Consequences:

- firewall drops the return packet (no state);
- NAT cannot translate the reply (no conntrack entry);
- reverse-path filtering drops the packet;
- TCP looks like it works one way only.

Fixes: symmetric routing, shared state/clustering, stateless ACLs, or careful policy routing.

## Route selection checklist

- Is the prefix present in the FIB, not just the config?
- Is a more-specific route shadowing it?
- Is the next hop reachable through a connected route?
- Does the outgoing interface have the right VRF/table?
- Does the return route exist?
- Is NAT/firewall policy changing the source or destination before lookup?
- Is ECMP hashing stable for this flow?

## Simulate it

- [Longest-prefix match](#/sim/net-routing-lpm)
- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)

## References

- [RFC 1812 — IPv4 router requirements](https://www.rfc-editor.org/rfc/rfc1812)
- [RFC 4632 — CIDR](https://www.rfc-editor.org/rfc/rfc4632)
- [RFC 4271 — BGP-4](https://www.rfc-editor.org/rfc/rfc4271)
- [RFC 5340 — OSPFv3](https://www.rfc-editor.org/rfc/rfc5340)
- [Linux `ip-route(8)`](https://man7.org/linux/man-pages/man8/ip-route.8.html)

Next: [ARP, neighbour discovery and layer-2 resolution](#/learn/net-06-arp).
