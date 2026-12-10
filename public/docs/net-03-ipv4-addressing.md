# IPv4 addressing, CIDR and special-purpose ranges

An IPv4 address is a 32-bit integer written as four decimal octets. The prefix tells you which bits identify the network and which bits identify the host. Everything else — masks, wildcards, broadcasts, subnet math — follows from that split.

> Use the [IP calculator](#/ipcalc) to check every example in this chapter. It runs entirely in your browser.

## The 32 bits

```text
192      .168      .10       .37
11000000 .10101000 .00001010 .00100101
```

With `/24`, the first 24 bits are the network and the last 8 are the host:

```text
network: 192.168.10.0/24
hosts:   192.168.10.1 – 192.168.10.254
broadcast: 192.168.10.255
```

## Prefix, mask and wildcard

| Prefix | Dotted mask | Wildcard | Addresses | Usable (/31, /32 special) |
|---|---|---|---|---|
| /8 | 255.0.0.0 | 0.255.255.255 | 16,777,216 | 16,777,214 |
| /16 | 255.255.0.0 | 0.0.255.255 | 65,536 | 65,534 |
| /24 | 255.255.255.0 | 0.0.0.255 | 256 | 254 |
| /25 | 255.255.255.128 | 0.0.0.127 | 128 | 126 |
| /26 | 255.255.255.192 | 0.0.0.63 | 64 | 62 |
| /27 | 255.255.255.224 | 0.0.0.31 | 32 | 30 |
| /28 | 255.255.255.240 | 0.0.0.15 | 16 | 14 |
| /29 | 255.255.255.248 | 0.0.0.7 | 8 | 6 |
| /30 | 255.255.255.252 | 0.0.0.3 | 4 | 2 |
| /31 | 255.255.255.254 | 0.0.0.1 | 2 | 2 (RFC 3021) |
| /32 | 255.255.255.255 | 0.0.0.0 | 1 | 1 (host route) |

Formulas:

```text
network   = address AND mask
broadcast = network OR (NOT mask)
first     = network + 1        (normal subnets)
last      = broadcast - 1      (normal subnets)
usable    = 2^(32 - prefix) - 2
```

For `/31` both addresses are usable on point-to-point links (RFC 3021). For `/32` the single address is a host route.

## CIDR and classful history

Before CIDR, IPv4 used classes:

| Class | First octet | Default prefix | Historical use |
|---|---|---|---|
| A | 1–126 (0 and 127 reserved) | /8 | Very large networks |
| B | 128–191 | /16 | Medium networks |
| C | 192–223 | /24 | Small networks |
| D | 224–239 | — | Multicast |
| E | 240–255 | — | Experimental/reserved |

Classful routing is obsolete. CIDR allows any prefix length and enables route aggregation. You still see class terminology in legacy defaults, but always configure the prefix explicitly.

## Special-purpose IPv4 ranges

| Range | Name | Routable? | Notes |
|---|---|---|---|
| 0.0.0.0/8 | “This network” | No | Source before an address is known; not a destination |
| 10.0.0.0/8 | Private (RFC 1918) | No | Internal use |
| 100.64.0.0/10 | Shared address space (CGNAT) | No | Carrier-grade NAT; not private in the RFC 1918 sense |
| 127.0.0.0/8 | Loopback | No | Local host only; 127.0.0.1 is conventional |
| 169.254.0.0/16 | Link-local | No | APIPA; no DHCP |
| 172.16.0.0/12 | Private | No | 172.16.0.0–172.31.255.255 |
| 192.0.0.0/24 | IETF protocol assignments | No | Special cases |
| 192.0.2.0/24 | TEST-NET-1 | No | Documentation |
| 192.88.99.0/24 | 6to4 relay (deprecated) | No | Historic |
| 192.168.0.0/16 | Private | No | Home/office |
| 198.18.0.0/15 | Benchmarking | No | Test equipment |
| 198.51.100.0/24 | TEST-NET-2 | No | Documentation |
| 203.0.113.0/24 | TEST-NET-3 | No | Documentation |
| 224.0.0.0/4 | Multicast | Special | 224.0.0.0/24 link-local |
| 240.0.0.0/4 | Reserved | No | Includes 255.255.255.255 |
| 255.255.255.255/32 | Limited broadcast | No | Local link only |

`0.0.0.0` as a **source** means “this host, no address yet.” As a **destination** it means “this network” in routing tables; in a socket bind it means “all local addresses.” Context matters.

## Public, private and overlapping space

Private ranges are not globally unique. Two organisations can both use `10.0.0.0/8`. Problems appear when:

- VPNs connect both sides without translation;
- acquisitions merge networks;
- cloud VPCs are peered with overlapping CIDRs;
- a partner expects your private address to mean something.

Address planning is therefore a merge and acquisition problem, not only a subnetting problem. Reserve large blocks and document allocations.

## Host, network and broadcast addresses

For a normal subnet (`/30` or shorter):

- The all-zero host part is the network address.
- The all-one host part is the broadcast address.
- Neither is assigned to a host interface.

For `/31`, RFC 3021 allows both addresses as host addresses on point-to-point links. For `/32`, there is no broadcast; it is a single host route.

Some platforms let you configure `ip unnumbered` or borrow addresses. Treat those as explicit designs, not accidents.

## Address configuration methods

| Method | IPv4 | IPv6 |
|---|---|---|
| Static | Manual address/prefix/gateway | Manual address/prefix/gateway |
| DHCP | DHCPv4 | DHCPv6 (stateful) |
| Autoconfiguration | APIPA (169.254/16) fallback | SLAAC + RA |
| Virtual | VIP, anycast, secondary | Anycast, VIP, privacy addresses |

A host can have multiple IPv4 addresses on one interface; source selection decides which one is used. The routing table usually selects the source address from the outgoing interface, but policy routing and applications can override it.

## ARP and the on-link decision

A host compares the destination with its own prefix:

- Same subnet → resolve the destination’s MAC with ARP.
- Different subnet → resolve the **gateway’s** MAC with ARP and send the packet to the gateway.

The destination IP remains the final host; only the frame’s destination MAC changes. A wrong mask changes this decision and is a common cause of “one-way” or “local only” connectivity.

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [Subnetting and VLSM](#/sim/net-subnetting-vlsm)
- [IP calculator](#/ipcalc)

## References

- [RFC 791 — IPv4](https://www.rfc-editor.org/rfc/rfc791)
- [RFC 1519 — CIDR](https://www.rfc-editor.org/rfc/rfc1519)
- [RFC 1918 — Private addresses](https://www.rfc-editor.org/rfc/rfc1918)
- [RFC 3021 — /31 on point-to-point links](https://www.rfc-editor.org/rfc/rfc3021)
- [RFC 6598 — Shared address space](https://www.rfc-editor.org/rfc/rfc6598)
- [IANA IPv4 special registry](https://www.iana.org/assignments/iana-ipv4-special-registry/)

Next: [IPv4 subnetting, VLSM and route summarisation](#/learn/net-04-subnetting).
