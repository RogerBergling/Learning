# IPv6 header and extension-header chain

IPv6 simplifies the base header and moves optional features into extension headers. The result is a fixed 40-byte header, no router fragmentation, no header checksum, and a forwarding path that depends on parsing a chain.

> All headers and values are illustrative. The calculator parses addresses, not packets.

## The fixed 40-byte header

```text
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|Version| Traffic Class |               Flow Label              |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|         Payload Length        |  Next Header  |   Hop Limit   |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                                                               |
+                                                               +
|                                                               |
+                         Source Address                        +
|                                                               |
+                                                               +
|                                                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                                                               |
+                                                               +
|                                                               |
+                      Destination Address                      +
|                                                               |
+                                                               +
|                                                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

| Field | Bits | Meaning |
|---|---|---|
| Version | 4 | `6` |
| Traffic Class | 8 | DSCP + ECN, like IPv4 TOS |
| Flow Label | 20 | Flow identification for load balancing/QoS; not a connection ID |
| Payload Length | 16 | Payload after the 40-byte header; 0 means jumbogram (with Hop-by-Hop option) |
| Next Header | 8 | First extension header or L4 protocol |
| Hop Limit | 8 | Same role as IPv4 TTL |
| Source | 128 | Sender |
| Destination | 128 | Receiver (or intermediate destination with Routing header) |

There is **no header checksum**. Mistakes are caught by L2 FCS, L4 checksums and higher layers. Routers do not recompute a checksum, which reduces per-hop cost.

## Next Header chain

The `Next Header` field points to the next header; each extension header has its own Next Header field. The chain ends at a transport protocol (TCP 6, UDP 17, ICMPv6 58) or no-next-header (59).

Common extension headers:

| Next Header | Header | Purpose |
|---|---|---|
| 0 | Hop-by-Hop Options | Must be first; processed by every router |
| 43 | Routing | Source routing / segment routing |
| 44 | Fragment | Fragmentation information |
| 50 | ESP | IPsec encryption |
| 51 | AH | IPsec authentication |
| 60 | Destination Options | Options for the final destination (or routing header destinations) |
| 135 | Mobility | Mobile IPv6 |

Recommended order (RFC 8200): IPv6, Hop-by-Hop, Destination Options (for routing header destinations), Routing, Fragment, AH, ESP, Destination Options (final), upper layer.

Not every device parses every chain. Firewalls and load balancers may reject unknown or unusually long chains. That is a policy decision, not a protocol requirement.

## Flow Label

The 20-bit Flow Label identifies a flow for routers and NICs that want to hash or classify without parsing L4. It is not authenticated, not a connection identifier, and not a substitute for the 5-tuple.

Rules of thumb:

- set to zero unless you have a reason;
- keep it stable for a flow if you use it;
- do not assume it survives every middlebox;
- ECMP hashing often uses the 5-tuple anyway.

## Fragmentation

IPv6 routers do **not** fragment. The source may fragment using a Fragment extension header; the destination reassembles.

- Minimum link MTU is 1280 bytes. Every link must carry a 1280-byte packet.
- Hosts should use PMTUD; routers send ICMPv6 Packet Too Big (Type 2) when a packet is too large.
- The Fragment header carries a 32-bit identification, fragment offset and M flag.
- Atomic fragments are a special case; filtering them incorrectly can break traffic.
- RFC 8900 recommends limiting or avoiding fragmentation; RFC 8200 requires reassembly support at the destination.

A firewall that blocks all fragments or all ICMPv6 breaks IPv6 in subtle ways.

## Jumbograms

Payload Length 0 with a Hop-by-Hop Jumbo Payload option allows payloads larger than 65,535 bytes. Jumbograms require every link to support the size and are rarely used on the public internet. Do not assume they work.

## Hop limit

Same logic as IPv4 TTL: decrement at each router, drop at zero, send ICMPv6 Time Exceeded (Type 3). Traceroute uses it.

Differences:

- IPv6 has no header checksum to update;
- ICMPv6 is the signalling protocol;
- extension headers can change how a router processes the packet.

## Header size and overhead

| Item | IPv4 | IPv6 |
|---|---|---|
| Base header | 20 bytes (up to 60 with options) | 40 bytes |
| Header checksum | Yes | No |
| Fragmentation | Routers may fragment | Source only |
| Options | In base header | Extension headers |
| Address size | 32 bits | 128 bits |
| Minimum MTU | 68 bytes (practically 576+) | 1280 bytes |
| Broadcast | Yes | No (multicast) |

The larger address fields add overhead, but the fixed header and lack of router checksum/fragmentation simplify forwarding.

## Reading an IPv6 capture

```text
$ tcpdump -ni eth0 -vv 'ip6'
IP6 (flowlabel 0x0, hlim 64, next-header TCP (6) payload length: 40)
    2001:db8:1::10.51514 > 2001:db8:2::20.443: Flags [S], seq ...
```

Ask:

- What is the next-header chain? Any extension headers?
- Is the hop limit plausible?
- Is the packet fragmented? Where?
- Is the flow label set? Does it match the 5-tuple?
- Is ICMPv6 being filtered?

## Simulate it

- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)
- [Path MTU and fragmentation](#/sim/net-pmtu)

## References

- [RFC 8200 — IPv6](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 8201 — Path MTU discovery for IPv6](https://www.rfc-editor.org/rfc/rfc8201)
- [RFC 8900 — IP fragmentation](https://www.rfc-editor.org/rfc/rfc8900)
- [RFC 7045 — Transmission and processing of IPv6 extension headers](https://www.rfc-editor.org/rfc/rfc7045)
- [IANA protocol numbers](https://www.iana.org/assignments/protocol-numbers/)

Next: [IPv6 addressing, scopes and interface identifiers](#/learn/net-12-ipv6-addressing).
