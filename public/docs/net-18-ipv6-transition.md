# IPv6 transition: NAT64, DNS64, 464XLAT and tunnels

Transition mechanisms let IPv6-only and IPv4-only endpoints communicate. They are bridges, not destinations. Each one has a different state model, failure mode and operational cost.

> Prefixes and flows are simulated. Do not point a translator at a production network without a lab.

## The landscape

| Mechanism | What it does | State | Typical use |
|---|---|---|---|
| Dual stack | Runs both protocols | None | Default |
| NAT64 + DNS64 | IPv6-only clients reach IPv4 servers | Stateful | Mobile/IoT networks |
| 464XLAT | CLAT + NAT64 for IPv4-only apps | Stateful | Mobile handsets |
| DS-Lite | IPv4-in-IPv6 tunnel to a CGNAT | Stateful | Access networks |
| 6rd | IPv6-in-IPv4 tunnel with a provider prefix | Stateless | Legacy ISP transition |
| 6to4 | Automatic 2002::/16 tunnels | Stateless | Deprecated |
| Teredo | IPv6 over UDP through NAT | Stateful | Deprecated |
| ISATAP | IPv6 over IPv4 intranet | Stateless | Deprecated |
| MAP-T/E | Address/port mapping | Stateless/stateful | Large-scale |

## NAT64

NAT64 translates between IPv6 and IPv4 at the network edge. A common model:

```text
IPv6-only client 2001:db8:1::10
  -> DNS64 returns 64:ff9b::198.51.100.20
  -> client connects to 64:ff9b::198.51.100.20
  -> NAT64 translates to 198.51.100.20:443
  -> IPv4 server sees the NAT64 address
```

Key points:

- The well-known prefix is `64:ff9b::/96`; operators can use a network-specific prefix.
- NAT64 is stateful; return traffic depends on the translation state.
- AAAA synthesis is done by DNS64, not by the client.
- DNSSEC validation can fail if DNS64 synthesizes records for signed names; plan the resolver policy.
- IPv4 literals embedded in applications do not work through DNS64 alone; 464XLAT helps.

## DNS64

DNS64 synthesizes AAAA records from A records when the name has no AAAA. It does not translate traffic; it only makes the IPv6 client connect to the NAT64 prefix.

Failure modes:

- DNSSEC-signed names cannot be synthesized without breaking validation;
- an application that uses a literal IPv4 address bypasses DNS64;
- a broken AAAA path with a working A record is not fixed by DNS64;
- DNS64 and split-horizon DNS must agree.

## 464XLAT

464XLAT combines:

- **CLAT** on the client: translates IPv4-only app traffic to IPv6 toward the NAT64;
- **PLAT** in the network: the NAT64 that translates to IPv4.

The client can run IPv4-only applications on an IPv6-only access network. The CLAT is stateful on the device; the PLAT is stateful in the network. Cellular networks use this heavily.

## DS-Lite

DS-Lite carries IPv4 over an IPv6 tunnel to a carrier-grade NAT:

```text
Home gateway (B4) -> IPv6 tunnel -> AFTR (CGNAT) -> IPv4 internet
```

The access network can be IPv6-only while subscribers keep IPv4 service. The AFTR holds the NAT state and the public IPv4 pool. Troubleshooting requires visibility into both the tunnel and the AFTR.

## 6rd

6rd maps an IPv6 prefix into an IPv4 address and tunnels IPv6 over IPv4. It is stateless and provider-controlled. It is mostly historical; do not deploy it for new designs.

## Deprecated mechanisms

| Mechanism | Status | Why avoid |
|---|---|---|
| 6to4 | Deprecated (RFC 7526) | Anycast relay abuse, poor routing |
| Teredo | Deprecated | NAT traversal complexity, security |
| ISATAP | Deprecated | Intranet-only, weak security model |

If you find them enabled, treat them as findings until proven intentional.

## Choosing a mechanism

- **Dual stack first.** It is simpler and avoids translation state.
- **NAT64/DNS64** when the access network is IPv6-only and most traffic is client-to-server.
- **464XLAT** when IPv6-only clients must run IPv4-only applications.
- **DS-Lite** when the access network is IPv6-only but subscribers need IPv4.
- **Avoid tunnels** for new designs; they add MTU, state and security surface.

## Troubleshooting

| Symptom | Check |
|---|---|
| IPv6-only client cannot reach IPv4 | DNS64 AAAA, NAT64 route/state, prefix |
| Some names fail, others work | DNSSEC, no A record, split horizon |
| IPv4 literal fails | 464XLAT/CLAT, not DNS64 |
| Large transfers fail | MTU/PMTUD through the translator |
| Return traffic missing | NAT64 state, routing symmetry |
| Works from one carrier, not another | Prefix/PLAT selection, DNS64 policy |

```bash
dig AAAA app.example.com
ip -6 route
conntrack -L
tcpdump -ni eth0 'ip6 or ip'
```

## Simulate it

- [NAT64 and DNS64](#/sim/net-nat64)
- [Dual stack](#/sim/net-dual-stack)
- [IPv6 packet journey](#/sim/net-ipv6-packet-journey)

## References

- [RFC 6146 — NAT64](https://www.rfc-editor.org/rfc/rfc6146)
- [RFC 6147 — DNS64](https://www.rfc-editor.org/rfc/rfc6147)
- [RFC 6877 — 464XLAT](https://www.rfc-editor.org/rfc/rfc6877)
- [RFC 6333 — DS-Lite](https://www.rfc-editor.org/rfc/rfc6333)
- [RFC 7526 — Deprecating 6to4](https://www.rfc-editor.org/rfc/rfc7526)
- [RFC 8925 — IPv6-only preference](https://www.rfc-editor.org/rfc/rfc8925)

Next: [IPv4 versus IPv6: side-by-side differences](#/learn/net-19-ipv4-vs-ipv6).
