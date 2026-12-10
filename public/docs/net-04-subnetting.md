# IPv4 subnetting, VLSM and route summarisation

Subnetting is arithmetic plus allocation policy. The arithmetic is easy; the policy — how large each block must be, how much growth to reserve, how to summarise — is what separates a working plan from a future outage.

> Check every calculation with the [IP calculator](#/ipcalc). It shows network, broadcast, usable range and a subnet split table.

## The only arithmetic you need

Given an address and prefix:

```text
block size   = 2^(32 - prefix)
network      = floor(address / block size) * block size
broadcast    = network + block size - 1
first host   = network + 1
last host    = broadcast - 1
usable hosts = block size - 2   (except /31 and /32)
```

Another way: the interesting octet is the one where the mask stops being 255. Subtract that mask octet from 256 to get the block size.

```text
192.168.1.130/26
mask: 255.255.255.192
interesting octet: 192 -> block size 256 - 192 = 64
blocks: 0, 64, 128, 192
130 falls in 128-191
network 192.168.1.128, broadcast 192.168.1.191
hosts 192.168.1.129 - 192.168.1.190, 62 usable
```

## Worked example: /22

```text
10.20.4.77/22
mask: 255.255.252.0
block size: 4 in the third octet (256 - 252)
network: 10.20.4.0
broadcast: 10.20.7.255
hosts: 10.20.4.1 - 10.20.7.254
usable: 1022
```

The prefix does not have to align to an octet. Always convert to binary or use the block-size rule; do not assume the address ends in `.0`.

## Splitting a /24 into /26s

A `/24` has 256 addresses. A `/26` has 64. Four `/26` subnets:

| Subnet | Network | Broadcast | Usable range | Hosts |
|---|---|---|---|---|
| 1 | 192.168.10.0/26 | 192.168.10.63 | .1 – .62 | 62 |
| 2 | 192.168.10.64/26 | 192.168.10.127 | .65 – .126 | 62 |
| 3 | 192.168.10.128/26 | 192.168.10.191 | .129 – .190 | 62 |
| 4 | 192.168.10.192/26 | 192.168.10.255 | .193 – .254 | 62 |

Notice that the network and broadcast of each subnet are not usable, so 4 × 64 = 256 addresses yield 4 × 62 = 248 usable hosts.

## VLSM: variable-length subnet masks

VLSM allocates different prefix lengths to different segments. Allocate the largest requirement first, then continue from the next free address.

Example: `10.10.0.0/24` must serve:

| Segment | Hosts needed | Smallest prefix | Block size | Allocation |
|---|---|---|---|---|
| Users | 100 | /25 | 128 | 10.10.0.0/25 |
| Servers | 50 | /26 | 64 | 10.10.0.128/26 |
| Management | 25 | /27 | 32 | 10.10.0.192/27 |
| Point-to-point | 2 | /30 | 4 | 10.10.0.224/30 |

Check the arithmetic:

```text
/25: 10.10.0.0   - 10.10.0.127   (126 usable)
/26: 10.10.0.128 - 10.10.0.191   (62 usable)
/27: 10.10.0.192 - 10.10.0.223   (30 usable)
/30: 10.10.0.224 - 10.10.0.227   (2 usable)
free: 10.10.0.228 - 10.10.0.255  (28 addresses)
```

A common mistake is allocating a `/27` at `.192` and then trying to place a `/26` at `.224`; it no longer aligns. Blocks must start at a multiple of their size.

## Route summarisation

Summarisation (aggregation) replaces many specific routes with one less-specific route.

Four `/24`s:

```text
10.1.0.0/24
10.1.1.0/24
10.1.2.0/24
10.1.3.0/24
```

The common prefix is the first 22 bits: `10.1.0.0/22`. The summary covers exactly those four /24s.

Two `/24`s:

```text
192.168.0.0/24
192.168.1.0/24
-> 192.168.0.0/23
```

Summaries can include addresses you do not own or have not allocated. That is fine for routing only if you control the whole summary and have a plan for the extra space. Otherwise you may black-hole traffic for a future allocation.

## Longest-prefix match beats “best” route

If the routing table contains:

```text
10.0.0.0/8      via 192.0.2.1
10.1.0.0/16     via 192.0.2.2
10.1.2.0/24     via 192.0.2.3
```

a packet to `10.1.2.55` uses the `/24` route. A packet to `10.1.9.1` uses the `/16`. A packet to `10.9.9.9` uses the `/8`. Prefix length is compared before metric; a more specific route wins even if its metric is worse.

## Allocation policy

- Reserve a contiguous block per site, region or environment.
- Keep infrastructure (loopback, point-to-point, management) in separate summary blocks.
- Allocate by growth tier, not by current host count alone.
- Document VLAN ID ↔ subnet ↔ gateway ↔ DHCP scope ↔ firewall zone.
- Leave gaps for future summarisation; avoid allocating the first and last subnet of a summary if you may need to expand.
- Use /31 for point-to-point links where the platform supports it; use /30 when it does not.
- Avoid /32 addresses except loopbacks, anycast or host routes.

## Common subnetting mistakes

| Mistake | Consequence |
|---|---|
| Using the network or broadcast address as a host | Unreachable or ambiguous |
| Wrong mask on one host | Asymmetric on-link decision |
| Overlapping subnets | Routing ambiguity, ARP conflicts |
| Non-aligned block | Overlap with the next allocation |
| Summary includes unallocated space | Black hole for future use |
| Same subnet on two VLANs | Broadcast/ARP leakage and duplicate addresses |
| Assuming `.0` always means network | Only true when the prefix aligns at that octet |

## Simulate it

- [Subnetting and VLSM](#/sim/net-subnetting-vlsm)
- [IP calculator](#/ipcalc)

## References

- [RFC 1519 — CIDR](https://www.rfc-editor.org/rfc/rfc1519)
- [RFC 3021 — /31](https://www.rfc-editor.org/rfc/rfc3021)
- [RFC 4632 — CIDR practice](https://www.rfc-editor.org/rfc/rfc4632)
- [RFC 1918 — Private addresses](https://www.rfc-editor.org/rfc/rfc1918)

Next: [Routing tables, longest-prefix match and forwarding decisions](#/learn/net-05-routing).
