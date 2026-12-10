# Packet-level troubleshooting for IPv4 and IPv6

Advanced network troubleshooting is evidence-driven: define the flow, capture at the right points, compare the tuples, and change one variable. Guessing at the diagram wastes time.

> Commands are documentation shapes for a lab. Do not capture or probe networks you do not own.

## Define the flow first

Write this down before touching a device:

```text
Source:      10.0.0.10:51514 / 2001:db8:1::10:51514
Destination: 198.51.100.20:443 / 2001:db8:2::20:443
Protocol:    TCP
Expected:    SYN -> SYN-ACK -> ACK -> TLS
Path:        client -> access -> firewall/NAT -> WAN -> server
Return:      server -> WAN -> firewall/NAT -> client
```

If you cannot state the expected forward and return tuple, you cannot interpret a capture.

## The evidence ladder

| Layer | IPv4 command | IPv6 command |
|---|---|---|
| Link | `ip -s link`, `ethtool` | `ip -s link`, `ethtool` |
| Address | `ip -4 addr` | `ip -6 addr` |
| Route | `ip route`, `ip route get` | `ip -6 route`, `ip -6 route get` |
| Neighbor | `ip neigh` | `ip -6 neigh` |
| Socket | `ss -tan`, `ss -uan` | `ss -tan`, `ss -uan` |
| Path | `traceroute`, `mtr`, `tracepath` | `traceroute -6`, `mtr -6`, `tracepath -6` |
| Capture | `tcpdump -ni eth0` | `tcpdump -ni eth0 ip6` |
| NAT | `conntrack -L`, `nft list ruleset` | `conntrack -L`, `nft list ruleset` |
| Firewall | `nft list ruleset`, `iptables -S` | `nft list ruleset`, `ip6tables -S` |
| DNS | `dig A`, `dig -x` | `dig AAAA`, `dig -x` |

## The first five questions

1. Is there link and address?
2. Is the route present and selected?
3. Is the neighbor resolved?
4. Is the firewall/NAT allowing the translated tuple?
5. Is the return path symmetric?

Most incidents stop at one of these.

## Capture on both sides

```bash
# client side
tcpdump -ni eth0 -vv 'host 198.51.100.20 and tcp port 443'

# NAT/firewall outside
tcpdump -ni wan0 -vv 'host 198.51.100.20 and tcp port 443'

# server side
tcpdump -ni eth0 -vv 'host 203.0.113.5 and tcp port 443'
```

Compare:

- source/destination IP and port;
- TCP flags and sequence numbers;
- TTL/hop limit;
- DF/PTB and packet size;
- checksums (beware offload);
- retransmissions and resets.

A packet that appears on the inside but not the outside was dropped by routing, NAT or firewall. A packet that appears on the outside but not the inside (reply direction) has a return-path problem.

## Common IPv4 failures

| Symptom | Likely cause |
|---|---|
| SYN sent, no SYN-ACK | route, firewall, NAT, server down |
| SYN-ACK arrives, ACK missing | return route/firewall |
| Works small, fails large | MTU/PMTUD, MSS |
| One host works, another fails | mask, ARP, VLAN, ACL |
| Works after reboot | stale ARP/conntrack/VIP |
| FTP data fails | ALG/passive ports |
| Intermittent | ECMP hashing, asymmetric path, state timeout |

## Common IPv6 failures

| Symptom | Likely cause |
|---|---|
| No global address | RA missing, A flag, DAD failure |
| Address tentative | DAD blocked/duplicate |
| No default route | RA lifetime 0, accept_ra disabled |
| Link-local works, global fails | prefix/route/firewall |
| Neighbor resolution fails | ND filtered, VLAN, cache |
| Large packets fail | ICMPv6 Type 2 blocked, MTU |
| DNS works, connect fails | AAAA path broken, firewall |
| Works IPv4, not IPv6 | incomplete dual-stack policy |

## MTU and PMTUD

```bash
ping -M do -s 1472 198.51.100.20
ping -6 -M do -s 1232 2001:db8:2::20
tracepath 198.51.100.20
tcpdump -ni eth0 'icmp or icmp6'
```

1472 + 28 (IPv4 + ICMP) = 1500. 1232 + 48 (IPv6 + ICMPv6) = 1280. Adjust for your headers and tunnel.

Blocked ICMP/ICMPv6 is a common cause of “TLS hangs after ClientHello.” Allow the relevant error messages; clamp MSS only as a deliberate workaround.

## NAT and conntrack

```bash
conntrack -L
conntrack -L -p tcp --dport 443
conntrack -S
nft list ruleset
```

Check:

- original and translated tuples;
- state (`NEW`, `ESTABLISHED`, `UNREPLIED`, `INVALID`);
- timeouts;
- rule counters;
- whether both directions hit the same device.

## DNS

```bash
dig +short A app.example.com
dig +short AAAA app.example.com
dig +trace app.example.com
dig -x 198.51.100.20
dig -x 2001:db8:2::20
```

An application that resolves both families may choose IPv6 first. Test with `curl -4` and `curl -6` separately.

## Change control

1. Capture the baseline (addresses, routes, neighbors, counters).
2. Change one variable.
3. Verify the live flow, not only the config.
4. Keep a rollback path.
5. Record evidence and update the diagram/IPAM.

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [NAT troubleshooting](#/sim/net-nat-troubleshoot)
- [Dual stack](#/sim/net-dual-stack)
- [Path MTU](#/sim/net-pmtu)

## References

- [RFC 1812 — Router requirements](https://www.rfc-editor.org/rfc/rfc1812)
- [RFC 8200 — IPv6](https://www.rfc-editor.org/rfc/rfc8200)
- [RFC 4890 — ICMPv6 filtering](https://www.rfc-editor.org/rfc/rfc4890)
- [RFC 1191 — PMTUD](https://www.rfc-editor.org/rfc/rfc1191)
- [tcpdump manual](https://www.tcpdump.org/manpages/tcpdump.1.html)

Next: [Network reference: RFCs, tables and commands](#/learn/net-22-reference).
