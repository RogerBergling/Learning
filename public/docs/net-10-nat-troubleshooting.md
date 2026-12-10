# NAT troubleshooting: conntrack, asymmetry, MTU and ALGs

NAT failures are state failures. The packet is usually fine; the translation entry, the return path, the checksum or the application payload is not. Debug in that order.

> All captures are simulated examples. Do not test on networks you do not own.

## The first five checks

1. **Does the forward packet hit the NAT rule?** Check rule counters.
2. **Was a conntrack entry created?** Check `conntrack -L`.
3. **Does the reply hit the same NAT device?** Check routing and captures on both sides.
4. **Is the translated tuple allowed by the firewall?** Check the post-NAT tuple.
5. **Is the payload/MTU consistent?** Check MSS, DF, ICMP, ALGs.

## Conntrack states

| State | Meaning |
|---|---|
| NEW | First packet of a flow |
| ESTABLISHED | Reply seen, flow confirmed |
| RELATED | Expected additional flow (FTP data, ICMP error) |
| INVALID | Not part of a known flow, malformed, or out of window |
| UNREPLIED | Forward packets seen, no reply yet |
| ASSURED | Entry confirmed and eligible for early timeout |

```bash
conntrack -L
conntrack -L -p tcp --dport 443
conntrack -S
cat /proc/sys/net/netfilter/nf_conntrack_count
cat /proc/sys/net/netfilter/nf_conntrack_max
```

A `NEW` entry with no reply often means the return path or firewall is broken. `INVALID` often means asymmetric routing, a timeout, or a stateful middlebox restart.

## Asymmetric routing

If the reply bypasses the NAT/firewall, it arrives with the wrong source or is dropped by reverse-path filtering.

Symptoms:

- `UNREPLIED` entries accumulate;
- the client retransmits SYNs;
- one direction is visible in captures, the other is not;
- connections work after a route change and fail after failback.

Fix the routing, share state across a cluster, or remove the stateful device from the asymmetric path. “Allow all” is not a diagnosis.

## NAT before and after routing

Netfilter evaluates DNAT before the routing decision and SNAT after it. A policy route that matches the original destination can behave unexpectedly after DNAT. Test with `ip rule`, `ip route get`, and captures before/after NAT.

```bash
ip route get 10.0.0.80
nft list ruleset
iptables -t nat -L -n -v
```

## MTU, MSS and ICMP

NAT itself does not reduce MTU, but tunnels, PPPoE and overlay networks do. Symptoms:

- TCP handshake succeeds;
- small responses work;
- large responses or TLS handshakes hang;
- `ping -M do -s 1472` fails at some size;
- ICMP Fragmentation Needed / Packet Too Big is filtered.

Check:

```bash
ping -M do -s 1472 198.51.100.20
tracepath 198.51.100.20
tcpdump -ni eth0 'icmp or icmp6'
```

Fix by allowing ICMP, clamping MSS at the tunnel, or lowering the interface MTU. Do not blindly disable PMTUD.

## Checksums and offload

NAT rewrites addresses/ports and must update L3/L4 checksums. A capture taken on the sending host can show an incorrect checksum because the NIC offloads checksum generation. Verify:

- on the receiving host;
- after the packet traverses the NAT device;
- with offload disabled for a controlled test.

If checksums are wrong after NAT, the translation path or a broken ALG is the suspect.

## ALGs and embedded addresses

FTP, SIP and similar protocols embed addresses in payloads. If the ALG is disabled or broken:

- control channel works, data channel fails;
- one-way audio;
- the peer tries to connect to a private address.

Options:

- enable and test the ALG;
- use passive FTP with a fixed port range;
- use TLS/SSH tunnels;
- avoid the protocol across NAT.

## Port exhaustion

PAT consumes outside ports. Exhaustion causes:

- intermittent new connection failures;
- long TIME_WAIT accumulation;
- a single client consuming the table;
- CGNAT subscriber complaints.

Check:

```bash
conntrack -C
conntrack -S
ss -s
```

Mitigations: larger port ranges, more public addresses, shorter timeouts (carefully), per-client limits, or direct IPv6.

## Captures on both sides

A minimal evidence set:

```text
inside capture:  client -> VIP / public
outside capture: NAT -> server
return capture:  server -> NAT
inside capture:  NAT -> client
```

Compare:

- source/destination IP and port;
- TCP flags and sequence numbers;
- TTL/hop limit;
- checksums;
- packet size and DF;
- timing and retransmissions.

If the inside capture shows the reply with the public source but the client rejects it, you have a routing/hairpin issue. If the outside capture never shows the forward packet, NAT or routing dropped it before egress.

## NAT troubleshooting matrix

| Observation | Next check |
|---|---|
| Rule counters zero | Hook/table/interface match |
| Counter increments, no conntrack | Conntrack disabled, bypass, or invalid packet |
| Conntrack NEW, no reply | Return route, firewall, backend |
| Reply arrives with private source | Hairpin SNAT missing |
| Only large packets fail | MTU/PMTUD/MSS |
| Only FTP/SIP data fails | ALG |
| Intermittent after failover | Asymmetric path, stale state |
| Works from outside, not inside | Hairpin/DNS/split horizon |
| Works from inside, not outside | DNAT rule, firewall, public path |

## Simulate it

- [NAT troubleshooting](#/sim/net-nat-troubleshoot)
- [Hairpin NAT](#/sim/net-hairpin-nat)
- [Path MTU](#/sim/net-pmtu)

## References

- [RFC 4787 — NAT behavioral requirements](https://www.rfc-editor.org/rfc/rfc4787)
- [RFC 4890 — ICMPv6 filtering](https://www.rfc-editor.org/rfc/rfc4890)
- [RFC 1191 — PMTUD](https://www.rfc-editor.org/rfc/rfc1191)
- [Linux conntrack-tools](https://conntrack-tools.netfilter.org/)
- [Netfilter packet flow](https://www.netfilter.org/documentation/HOWTO/packet-filtering-HOWTO-6.html)

Next: [IPv6 header and extension-header chain](#/learn/net-11-ipv6-header).
