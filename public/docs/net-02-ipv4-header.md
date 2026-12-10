# IPv4 header anatomy, fragmentation and path behaviour

The IPv4 header is 20 bytes minimum and carries almost everything a router needs to forward a packet. Read it field by field and most “weird” behaviour becomes explainable.

> All values below are illustrative. The calculator page can parse addresses and prefixes, but does not generate packets.

## The 20-byte header

```text
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|Version|  IHL  |    DSCP   |ECN|          Total Length         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|         Identification        |Flags|      Fragment Offset    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|  Time to Live |    Protocol   |        Header Checksum        |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                       Source Address                          |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Destination Address                        |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Options (if IHL > 5)                       |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

| Field | Bits | Meaning | Operational note |
|---|---|---|---|
| Version | 4 | `4` | Anything else is not IPv4 |
| IHL | 4 | Header length in 32-bit words | Minimum 5 (20 bytes); max 15 (60 bytes) |
| DSCP | 6 | Differentiated services code point | QoS marking; often rewritten at boundaries |
| ECN | 2 | Explicit congestion notification | `ECT(0)`, `ECT(1)`, `CE`; end-to-end |
| Total Length | 16 | Header + payload bytes | Max 65,535; jumbograms do not exist in IPv4 |
| Identification | 16 | Fragment group ID | Also used by some tunnels/load balancers |
| Flags | 3 | Reserved, DF, MF | DF = don’t fragment; MF = more fragments |
| Fragment Offset | 13 | Offset in 8-byte units | Non-zero means not the first fragment |
| TTL | 8 | Hop limit | Decremented by each router; 0 → ICMP Time Exceeded |
| Protocol | 8 | Payload protocol | 6 TCP, 17 UDP, 1 ICMP, 47 GRE, 50 ESP, 51 AH |
| Header Checksum | 16 | Ones-complement checksum of header | Recomputed at every router; does not cover payload |
| Source | 32 | Sender address | Can be rewritten by NAT |
| Destination | 32 | Receiver address | Can be rewritten by DNAT |
| Options | variable | Loose/strict source route, record route, timestamps | Rare and often filtered |

The header checksum covers **only the IPv4 header**, not the payload. TCP/UDP have their own checksums, and NAT must fix those when it rewrites addresses or ports.

## TTL is not a timer

TTL is a hop budget. A router decrements it before forwarding. When it reaches zero the router drops the packet and sends ICMP Time Exceeded (Type 11) to the source.

- Traceroute uses increasing TTL values to discover the path.
- A routing loop shows up as TTL expiry from a small set of routers.
- The initial TTL reveals the sender’s OS or stack defaults (64, 128, 255) — useful but spoofable.
- NAT does not normally change TTL.

## Fragmentation

IPv4 routers may fragment a packet when the outgoing link MTU is smaller than the packet and DF is not set.

```text
Original: 1500-byte IP packet
Link MTU: 576
Fragment 1: offset 0,    MF=1, payload 552
Fragment 2: offset 552,  MF=1, payload 552
Fragment 3: offset 1104, MF=0, remaining bytes
```

Key facts:

- Fragments carry the same Identification value.
- The fragment offset is in **8-byte units**, so every fragment except the last has a payload length divisible by 8.
- Reassembly happens only at the final destination (or a middlebox that deliberately reassembles).
- Losing one fragment loses the whole datagram.
- Fragmentation increases CPU and memory cost; firewalls and load balancers may drop fragments or reassemble inconsistently.

### DF and PMTUD

With DF set, a router cannot fragment. If the packet is too large, it returns ICMP Fragmentation Needed (Type 3, Code 4) with the next-hop MTU. This is Path MTU Discovery (PMTUD).

PMTUD fails when:

- ICMP is blocked;
- the ICMP message is filtered by a stateful firewall that did not see the original flow;
- the source ignores the message;
- a tunnel reduces the MTU but does not report it correctly.

Symptoms: TCP handshakes work, small requests work, large responses or TLS handshakes stall. The fix is usually to allow the relevant ICMP, clamp MSS at a tunnel/boundary, or reduce the tunnel MTU.

### MSS clamping

TCP Maximum Segment Size is derived from the MTU, not from the physical link. A router can rewrite the MSS option in SYN packets so endpoints send smaller segments and avoid fragmentation:

```text
iptables -t mangle -A FORWARD -p tcp --tcp-flags SYN,RST SYN \
  -j TCPMSS --clamp-mss-to-pmtu
```

MSS clamping is a workaround, not a substitute for correct ICMP handling.

## Options and header length

Options are variable-length and padded to a 32-bit boundary. Common historical options:

| Option | Purpose | Reality |
|---|---|---|
| Loose source route | Specify intermediate hops | Usually disabled; security risk |
| Strict source route | Specify every hop | Almost never used |
| Record route | Record path | Rare, limited space |
| Timestamp | Record timestamps | Rare |
| Router alert | Signal routers to inspect | Used by RSVP/IGMP; filtered at edges |

Because options change the header length, `IHL` must be checked before parsing L4 headers. Many firewalls drop packets with unexpected options.

## Header fields that change in transit

| Field | Changes at routers? | Notes |
|---|---|---|
| TTL | Yes | Decremented |
| Header checksum | Yes | Recomputed after TTL change |
| DSCP/ECN | Sometimes | Policy remarking |
| Source/destination | With NAT | Breaks end-to-end address transparency |
| Identification/flags/offset | With fragmentation | Reassembly at destination |
| Options | Sometimes | Router alert, source route |

Everything else should survive the path — unless a middlebox is rewriting it.

## Reading a capture

```text
$ tcpdump -ni eth0 -vv 'ip'
IP (tos 0x0, ttl 64, id 4211, offset 0, flags [DF], proto TCP (6), length 60)
    192.0.2.10.51514 > 198.51.100.20.443: Flags [S], seq ...
```

Ask:

- Is DF set? If yes, PMTUD matters.
- Is the packet fragmented? Check offset/MF.
- What is the TTL? A sudden drop can indicate a tunnel or a policy hop.
- Is the checksum valid? Capture offload can make it look wrong on the sending host.
- Did NAT rewrite the addresses/ports? Compare inside and outside captures.

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [Path MTU and fragmentation](#/sim/net-pmtu)

## References

- [RFC 791 — IPv4](https://www.rfc-editor.org/rfc/rfc791)
- [RFC 792 — ICMP](https://www.rfc-editor.org/rfc/rfc792)
- [RFC 1191 — Path MTU discovery](https://www.rfc-editor.org/rfc/rfc1191)
- [RFC 6864 — IPv4 ID field](https://www.rfc-editor.org/rfc/rfc6864)
- [RFC 8899 — DPLPMTUD](https://www.rfc-editor.org/rfc/rfc8899)

Next: [IPv4 addressing, CIDR and special-purpose ranges](#/learn/net-03-ipv4-addressing).
