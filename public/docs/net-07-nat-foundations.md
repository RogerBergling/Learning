# NAT foundations: SNAT, DNAT, PAT and state

Network Address Translation rewrites addresses (and often ports) in transit. It is not one feature: source NAT, destination NAT, port overload, hairpin and twice-NAT solve different problems and create different failure modes.

> All flows and addresses are simulated. Nothing is translated on a real device.

## The four basic translations

| Name | What changes | Typical use |
|---|---|---|
| SNAT | Source IP (and optionally source port) | Hide internal clients behind a public address |
| DNAT | Destination IP (and optionally destination port) | Publish an internal service on a public VIP |
| PAT/NAPT | Source/destination port plus address | Many clients share one address |
| Masquerade | SNAT to the outgoing interface address | Dynamic ISP address (DHCP/PPPoE) |

“NAT” usually means stateful NAT with connection tracking. Stateless NAT exists (for example some prefix translation), but most troubleshooting assumes conntrack.

## The NAT state machine

For a TCP flow:

```text
Client 10.0.0.10:49152 -> Server 198.51.100.20:443
NAT    203.0.113.5:62001 -> 198.51.100.20:443
Return 198.51.100.20:443 -> 203.0.113.5:62001
NAT    198.51.100.20:443 -> 10.0.0.10:49152
```

The NAT device stores the mapping:

```text
inside 10.0.0.10:49152 <-> outside 203.0.113.5:62001
peer   198.51.100.20:443
state  ESTABLISHED
```

The first packet creates the state. The reply is translated because the state exists. There is no “port forwarding” for the return direction — the state is the return path.

## Where the translation happens

On Linux netfilter, NAT is evaluated at specific hooks:

```text
PREROUTING  -> routing decision -> FORWARD/INPUT -> POSTROUTING
   DNAT          (destination)                       SNAT
```

- **DNAT** is normally in PREROUTING, before the routing decision, so the packet is routed to the translated destination.
- **SNAT** is normally in POSTROUTING, after routing, so the source is chosen for the outgoing interface.
- A local process uses OUTPUT/POSTROUTING.
- Conntrack sees the original and reply directions and applies the inverse translation automatically.

This ordering explains why DNAT to a different next hop requires the route to exist, and why SNAT can depend on the egress interface.

## Address and port tuples

A stateful NAT entry is keyed by a five-tuple plus zone/VRF context:

```text
protocol, inside src IP, inside src port,
          outside dst IP, outside dst port,
          translated src/dst and ports
```

Two different internal clients can use the same source port; NAT must allocate distinct outside ports. When the port space or NAT table is exhausted, new connections fail.

## Static, dynamic and pooled NAT

| Mode | Mapping | Example |
|---|---|---|
| Static one-to-one | Fixed inside ↔ fixed outside | 10.0.0.10 ↔ 203.0.113.10 |
| Dynamic pool | Inside address mapped to any free pool address | 10.0.0.0/24 ↔ 203.0.113.16–31 |
| PAT / overload | Many inside addresses share one outside address with different ports | Home router, CGNAT |
| Twice NAT | Both source and destination rewritten | Hairpin, inter-org migration |

Static NAT is predictable for inbound services. PAT is cheap but hides the original source and complicates logging.

## NAT is not a security control

NAT hides addresses by accident. It is not a firewall:

- outbound-initiated traffic can reach any reachable destination unless a firewall blocks it;
- a permissive DNAT rule exposes a service regardless of NAT;
- stateful NAT does not inspect application payloads;
- IPv6 can be firewalled without NAT.

Design the firewall policy explicitly. “It’s behind NAT” is not an authorization model.

## What NAT breaks

| Breakage | Why |
|---|---|
| End-to-end address transparency | The server sees the NAT address, not the client |
| Embedded IP addresses in payloads | FTP, SIP, H.323, some games; ALGs or fixups needed |
| IPsec AH | AH authenticates the IP header; NAT rewrites it |
| Fragmentation | Reassembly and port translation can conflict |
| Checksums | Address/port rewrite requires checksum fix |
| Logging/forensics | Original source must be logged separately |
| Inbound services | Need explicit DNAT/port forwarding |
| Asymmetric routing | Reply may miss the NAT device |

## NAT and IPv6

IPv6 does not need NAT for address exhaustion. It still has:

- **NPTv6** (RFC 6296): stateless prefix translation, not port translation;
- **NAT64** (RFC 6146): stateful translation between IPv6 and IPv4;
- **NAT66**: vendor/stateful IPv6 NAT, used for renumbering or policy, not scarcity.

Do not assume “IPv6 means no NAT.” Assume “IPv6 means NAT is not the default address-conservation mechanism.”

## Reading NAT state

```bash
conntrack -L
conntrack -L -p tcp --dport 443
nft list ruleset
iptables -t nat -L -n -v
ss -tan
```

Look for:

- the original and translated tuples;
- the conntrack state (`NEW`, `ESTABLISHED`, `RELATED`, `INVALID`);
- timeouts and `[ASSURED]`/`[UNREPLIED]` markers;
- counters on the NAT rule;
- whether both directions hit the same device.

## Simulate it

- [Source NAT](#/sim/net-source-nat)
- [Destination NAT](#/sim/net-destination-nat)
- [NAT troubleshooting](#/sim/net-nat-troubleshoot)

## References

- [RFC 3022 — Traditional NAT](https://www.rfc-editor.org/rfc/rfc3022)
- [RFC 4787 — NAT behavioral requirements](https://www.rfc-editor.org/rfc/rfc4787)
- [RFC 6888 — CGNAT requirements](https://www.rfc-editor.org/rfc/rfc6888)
- [RFC 6296 — NPTv6](https://www.rfc-editor.org/rfc/rfc6296)
- [RFC 6146 — NAT64](https://www.rfc-editor.org/rfc/rfc6146)

Next: [Source NAT, masquerade, CGNAT and port allocation](#/learn/net-08-source-nat).
