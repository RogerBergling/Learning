# Dual stack, address selection and Happy Eyeballs

Dual stack runs IPv4 and IPv6 on the same host at the same time. It is the default transition strategy because it lets applications and networks choose per destination instead of forcing a flag day.

> Addresses and timings are simulated examples.

## What dual stack looks like

```text
Host:
  192.0.2.10/24       IPv4
  2001:db8:1::10/64   IPv6
  fe80::.../64        IPv6 link-local

DNS:
  app.example.com  A     192.0.2.20
  app.example.com  AAAA  2001:db8:2::20

Application:
  getaddrinfo() -> [IPv6, IPv4] (order depends on policy)
  connect() to IPv6 first; if it fails/times out, try IPv4
```

Both protocols can be active on the same interface. There is no “IPv6 mode” switch that disables IPv4; there are per-protocol preferences, firewall rules and DNS records.

## Address selection

RFC 6724 provides a default source/destination selection algorithm. It considers:

- scope (link-local, ULA, global);
- prefix matching (prefer same prefix);
- deprecated/preferred lifetimes;
- temporary vs public addresses;
- rule priorities configured by the OS.

A host with both ULA and GUA may choose ULA for internal destinations and GUA for external ones. Applications that bind a specific source override this and can break the expectation.

Check:

```bash
ip -6 addr
ip -6 route get 2001:db8:2::20
getent ahosts app.example.com
```

## Happy Eyeballs

Happy Eyeballs (RFC 8305) reduces the delay when one address family is broken:

1. Resolve A and AAAA.
2. Start a connection to the preferred family.
3. If it does not complete quickly, start the other family in parallel.
4. Use the first connection that succeeds; cancel the other.

The exact delay is implementation-specific (often ~250 ms). The goal is to avoid waiting for a full TCP timeout on a broken IPv6 path.

Implications:

- a broken IPv6 path does not necessarily break the application, but it can add latency;
- firewalls that silently drop IPv6 SYNs cause Happy Eyeballs to fall back;
- monitoring must distinguish “IPv4 only” from “IPv6 preferred but broken.”

## DNS is the steering wheel

If an AAAA record exists but the IPv6 path is broken, clients may try IPv6 first and fall back. If you publish AAAA records, test the IPv6 path.

If you do not publish AAAA, you are IPv4-only for that name even if the network supports IPv6. That is a valid temporary choice, not a permanent architecture.

Check both directions:

```bash
dig A app.example.com
dig AAAA app.example.com
curl -4 https://app.example.com/
curl -6 https://app.example.com/
```

## Dual-stack routing and firewalls

- Each protocol has its own routing table, firewall rules and NAT policy.
- An IPv6 default route does not imply IPv4 reachability, or vice versa.
- Source address selection can choose a ULA for a destination that expects a GUA.
- ACLs often exist only for IPv4; audit both.
- Monitoring must cover both families.

A common incident: IPv4 works, IPv6 has a default route but no firewall rule for the return path. Happy Eyeballs hides it in browsers but breaks applications with a fixed address family.

## Dual-stack services

| Service | IPv4 | IPv6 |
|---|---|---|
| Web server | A record, bind 0.0.0.0 | AAAA record, bind :: |
| DNS | A, reverse zone | AAAA, ip6.arpa |
| Mail | A/MX | AAAA/MX |
| SSH | IPv4 listener | IPv6 listener |
| Monitoring | IPv4 checks | IPv6 checks |
| Load balancer | IPv4 VIP | IPv6 VIP or dual-stack VIP |

A service that listens on `0.0.0.0` is IPv4-only. A service that listens on `::` may accept IPv4-mapped connections, depending on the socket option; verify, do not assume.

## Migration sequence

1. Inventory applications, libraries and network devices.
2. Enable IPv6 on the core and get a stable prefix.
3. Dual-stack DNS and management.
4. Enable IPv6 on servers, then clients.
5. Add firewall/RA/NDP policy before exposing clients.
6. Monitor A/AAAA resolution, connection failures and latency.
7. Only then consider IPv6-only segments or translation at the edge.

## Simulate it

- [Dual stack](#/sim/net-dual-stack)
- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)
- [NAT64](#/sim/net-nat64)

## References

- [RFC 8305 — Happy Eyeballs v2](https://www.rfc-editor.org/rfc/rfc8305)
- [RFC 6724 — Default address selection](https://www.rfc-editor.org/rfc/rfc6724)
- [RFC 6555 — Happy Eyeballs v1](https://www.rfc-editor.org/rfc/rfc6555)
- [RFC 4038 — Application aspects of IPv6](https://www.rfc-editor.org/rfc/rfc4038)
- [RFC 8925 — IPv6-only preference option](https://www.rfc-editor.org/rfc/rfc8925)

Next: [IPv6 transition: NAT64, DNS64, 464XLAT and tunnels](#/learn/net-18-ipv6-transition).
