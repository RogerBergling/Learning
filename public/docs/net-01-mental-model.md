# The network model: layers, encapsulation and packet paths

An IP network is not a cloud of addresses. It is a chain of forwarding decisions, each made by a device that only sees part of the picture. An advanced engineer debugs the decision, not the diagram.

> Every address, capture and output in this track is documentation data. No packet is sent and no target is contacted. The IP calculator is fully client-side.

## The four questions

Every packet journey answers four questions:

1. **What is the destination?** An IP address, a prefix, a service port, a name.
2. **Which interface and next hop?** A routing-table lookup chooses an egress interface and a next-hop IP.
3. **What link-layer address?** ARP (IPv4) or Neighbor Discovery (IPv6) resolves the next hop to a MAC address.
4. **What happens on the way back?** The return path must exist, and any stateful device in the path must have seen the forward flow.

Most “network problems” are a disagreement between those four answers.

## Layers are contracts, not a religion

| Layer | IPv4 example | IPv6 example | Address | Scope |
|---|---|---|---|---|
| L1 | Ethernet PHY | Ethernet PHY | none | link |
| L2 | Ethernet + ARP | Ethernet + NDP | MAC / link-local | broadcast domain |
| L3 | IPv4 | IPv6 | IP address | routed domain |
| L4 | TCP, UDP, ICMP | TCP, UDP, ICMPv6 | port / type | end-to-end |
| L7 | HTTP, DNS, TLS | HTTP, DNS, TLS | name / URI | application |

The OSI model is useful as a vocabulary. Real stacks are more compact: an application writes bytes, the transport adds ports and reliability, IP adds addressing and forwarding, and the link layer moves a frame across one hop.

## Encapsulation and the frame

A TCP segment carrying HTTP is wrapped in an IP packet, then in an Ethernet frame:

```text
+-------------------+-------------------+-------------------+-------------------+
| Ethernet header   | IPv4 header       | TCP header        | HTTP bytes        |
| dst MAC | src MAC  | ver/IHL | ...     | sport | dport     | GET / ...         |
+-------------------+-------------------+-------------------+-------------------+
```

At every routed hop, the **IP packet stays the same** (apart from TTL/hop limit and checksum/TOS fields), but the **frame is replaced**: new source and destination MAC addresses for the next link.

A switch forwards frames inside a broadcast domain. A router removes the incoming frame, makes a routing decision, and builds a new frame for the outgoing link.

## Packet, segment, datagram, frame

| Term | Typical layer | What it means |
|---|---|---|
| Frame | L2 | Link-layer payload plus MAC header/trailer |
| Packet | L3 | IP header plus payload |
| Datagram | L3/L4 | Connectionless message (IP datagram, UDP datagram) |
| Segment | L4 | TCP payload unit |
| MTU | L2/L3 boundary | Largest IP packet the link can carry without fragmentation |

The MTU is per link, not per route. A path’s effective MTU is the smallest link MTU along it. IPv4 can fragment; IPv6 normally requires the source to respect the path MTU and routers to send ICMPv6 Packet Too Big.

## Control plane and data plane

- **Control plane**: routing protocols, ARP/NDP, DHCP, router advertisements, NAT rule configuration. It builds state.
- **Data plane**: the forwarding table lookup, ACL/NAT evaluation and packet transmission. It uses state.

A correct control plane with a broken data plane still fails. A working data plane with stale control-plane state fails after the next change.

## Broadcast domain, collision domain, subnet

- **Collision domain**: legacy shared-media segment where frames can collide. Modern switched Ethernet is full-duplex; this is mostly historical.
- **Broadcast domain**: all ports that receive an L2 broadcast. A VLAN is a broadcast domain.
- **IP subnet**: a range of addresses that a host considers on-link. Hosts ARP/ND for on-link destinations and use a gateway for everything else.

The subnet mask is a host configuration, not a network-wide truth. A wrong mask creates asymmetric “on-link” beliefs: two hosts can reach each other through a router while each thinks the other is local, or fail because one sends directly and the other expects a gateway.

## The forwarding path

A simplified IPv4 forwarding path:

```text
frame in -> FCS check -> destination MAC -> strip L2 -> IP header sanity
-> TTL decrement -> routing lookup -> NAT/ACL -> new L2 header -> queue -> transmit
```

A simplified IPv6 path:

```text
frame in -> destination MAC -> strip L2 -> IPv6 header -> hop limit decrement
-> extension-header parse -> routing lookup -> firewall -> new L2 header -> transmit
```

Stateful devices add more: connection tracking, NAT translation, policy routing, load balancing, encapsulation (VXLAN, IPsec, GRE).

## Failure domains

| Symptom | Likely layer | First checks |
|---|---|---|
| No link light | L1 | cable, SFP, interface state |
| Works on LAN, fails off-LAN | L3 | mask, gateway, route |
| First packet fails, retry works | L2/NDP | ARP/ND cache, DAD |
| Small packets work, large fail | MTU | DF/PTB, MSS clamping |
| One direction works | routing/NAT/firewall | return route, conntrack |
| Name works, IP fails | DNS or vice versa | A/AAAA, split horizon |

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [ARP resolution](#/sim/net-arp)
- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)

## References

- [RFC 791 — IPv4](https://www.rfc-editor.org/rfc/rfc791)
- [RFC 8200 — IPv6](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 1122 — Host requirements](https://www.rfc-editor.org/rfc/rfc1122)
- [RFC 1812 — IPv4 routers](https://www.rfc-editor.org/rfc/rfc1812)
- [RFC 4291 — IPv6 addressing architecture](https://www.rfc-editor.org/rfc/rfc4291)

Next: [IPv4 header anatomy, fragmentation and path behaviour](#/learn/net-02-ipv4-header).
