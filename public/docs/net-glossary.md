# IPv4 and IPv6 glossary

Every term used in the track, with a short operational definition.

## Addressing

**IPv4** — 32-bit Internet Protocol version 4.

**IPv6** — 128-bit Internet Protocol version 6.

**Octet** — One 8-bit byte; an IPv4 address has four.

**Prefix** — The number of leading bits that identify the network.

**CIDR** — Classless Inter-Domain Routing; prefix-based addressing and aggregation.

**Netmask** — A bit mask with network bits set to 1 and host bits to 0.

**Wildcard mask** — The inverse of a netmask, used by ACLs and some routing platforms.

**Network address** — The address with all host bits zero.

**Broadcast address** — The address with all host bits one (IPv4 only).

**Usable range** — Addresses between network and broadcast, excluding both.

**/31** — Two-address point-to-point subnet (RFC 3021).

**/32** — Single host route.

**/64** — IPv6 LAN prefix; required by SLAAC.

**/48** — Common IPv6 site prefix; 65,536 /64s.

**/56** — Smaller IPv6 site prefix; 256 /64s.

**/127** — IPv6 point-to-point prefix (RFC 6164).

**/128** — IPv6 host route.

**VLSM** — Variable-length subnet masks; different prefix lengths in one plan.

**Supernet** — A less-specific prefix that covers several more-specific prefixes.

**Summarisation** — Advertising one aggregate prefix instead of many specifics.

**Longest-prefix match** — The forwarding rule that selects the most specific matching route.

**On-link** — A destination the host considers directly reachable on its segment.

**Gateway** — The next-hop router for off-link destinations.

**Anycast** — One address assigned to multiple nodes; routing picks the nearest.

**Unicast** — One-to-one delivery.

**Multicast** — One-to-many delivery to a group.

**Broadcast** — One-to-all on a segment (IPv4 only).

## IPv4 and IPv6 headers

**TTL** — IPv4 hop limit.

**Hop Limit** — IPv6 hop counter.

**DSCP** — Differentiated Services Code Point for QoS.

**ECN** — Explicit Congestion Notification.

**IHL** — Internet Header Length in 32-bit words.

**Total Length** — IPv4 header plus payload.

**Payload Length** — IPv6 payload length after the 40-byte header.

**Identification** — IPv4 fragment group ID.

**DF** — Don’t Fragment flag.

**MF** — More Fragments flag.

**Fragment Offset** — Position of a fragment in 8-byte units.

**Next Header** — IPv6 field pointing to the next header in the chain.

**Extension Header** — Optional IPv6 header (Hop-by-Hop, Routing, Fragment, etc.).

**Flow Label** — 20-bit IPv6 flow identifier.

**Jumbogram** — IPv6 payload larger than 65,535 bytes using a Hop-by-Hop option.

**PMTUD** — Path MTU Discovery.

**MSS** — TCP Maximum Segment Size.

**MTU** — Maximum Transmission Unit of a link.

## Discovery and configuration

**ARP** — Address Resolution Protocol; maps IPv4 to MAC.

**NDP** — Neighbor Discovery Protocol for IPv6.

**NS/NA** — Neighbor Solicitation/Advertisement.

**RS/RA** — Router Solicitation/Advertisement.

**DAD** — Duplicate Address Detection.

**SLAAC** — Stateless Address Autoconfiguration.

**DHCPv4** — Dynamic Host Configuration Protocol for IPv4.

**DHCPv6** — DHCP for IPv6.

**DHCPv6-PD** — DHCPv6 Prefix Delegation.

**RA Guard** — Switch control that blocks rogue router advertisements.

**ND Inspection** — Validation of neighbor discovery messages.

**EUI-64** — Interface identifier derived from a MAC address.

**Stable-privacy address** — RFC 7217 address stable per prefix, not MAC-derived.

**Temporary address** — Rotating privacy address (RFC 8981).

**Link-local** — Address valid only on a link (169.254/16, fe80::/10).

**ULA** — Unique Local Address (fc00::/7).

**GUA** — Global Unicast Address (2000::/3).

**Solicited-node multicast** — IPv6 multicast group used for neighbor resolution.

## Routing

**RIB** — Routing Information Base (control plane).

**FIB** — Forwarding Information Base (data plane).

**Static route** — Manually configured route.

**Default route** — 0.0.0.0/0 or ::/0.

**OSPFv2/OSPFv3** — Link-state routing protocols for IPv4/IPv6.

**IS-IS** — Link-state routing protocol with IPv6 TLVs.

**BGP** — Border Gateway Protocol.

**MP-BGP** — Multi-protocol BGP; carries IPv6 unicast.

**ECMP** — Equal-cost multipath.

**Asymmetric routing** — Forward and return paths differ.

**Policy routing** — Route selection based on more than destination.

**VRF** — Virtual Routing and Forwarding instance.

**Administrative distance** — Preference between routing sources.

**Metric** — Cost within a routing protocol.

## NAT

**NAT** — Network Address Translation.

**SNAT** — Source NAT.

**DNAT** — Destination NAT.

**PAT/NAPT** — Port address translation; many flows share one address.

**Masquerade** — SNAT to the outgoing interface address.

**Conntrack** — Connection tracking state.

**Hairpin NAT** — Internal client reaches an internal service through its public VIP.

**CGNAT** — Carrier-Grade NAT.

**NAT444** — Double NAT plus CGNAT.

**NPTv6** — IPv6 prefix translation (stateless).

**NAT64** — Stateful IPv6-to-IPv4 translation.

**DNS64** — Synthesizes AAAA records for NAT64.

**464XLAT** — CLAT plus NAT64 for IPv4-only apps.

**DS-Lite** — IPv4-in-IPv6 tunnel to a CGNAT.

**ALG** — Application Layer Gateway; rewrites embedded addresses.

**Full-cone NAT** — Endpoint-independent mapping and filtering.

**Restricted-cone NAT** — Filtering depends on the remote endpoint.

**Symmetric NAT** — Mapping depends on the remote endpoint.

## Security and operations

**Firewall** — Policy enforcement point for packets/flows.

**Stateful firewall** — Tracks connections and allows replies.

**ICMP** — Internet Control Message Protocol.

**ICMPv6** — ICMP for IPv6; carries NDP and errors.

**RA Guard** — Blocks rogue RAs.

**DHCPv6 Guard** — Blocks rogue DHCPv6 servers.

**Source Guard** — Blocks spoofed source addresses.

**uRPF** — Unicast Reverse Path Forwarding.

**PMTUD black hole** — Large packets dropped with no working ICMP feedback.

**MSS clamping** — Rewriting TCP MSS to avoid fragmentation.

**Traceroute** — Path discovery using TTL/hop limit.

**pcap** — Packet capture file.

**SPAN/mirror** — Switch port mirroring for capture.

**Capture point** — Where a packet is observed; compare multiple points.

**Flow** — A set of packets sharing a tuple.

**Five-tuple** — Protocol, source IP/port, destination IP/port.

**Bogon** — Unallocated or reserved address space.

**IPAM** — IP Address Management.

**Reverse DNS** — PTR records under in-addr.arpa or ip6.arpa.

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [Source NAT](#/sim/net-source-nat)
- [Destination NAT](#/sim/net-destination-nat)
- [IPv6 SLAAC](#/sim/net-ipv6-slaac)
- [IP calculator](#/ipcalc)

## References

- [RFC 4949 — Internet Security Glossary](https://www.rfc-editor.org/rfc/rfc4949)
- [RFC 8200 — IPv6](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 4861 — Neighbor Discovery](https://www.rfc-editor.org/rfc/rfc4861)
- [RFC 3022 — NAT](https://www.rfc-editor.org/rfc/rfc3022)
- [IANA registries](https://www.iana.org/protocols)
