# IPv6 firewalling, ICMPv6 and neighbour security

IPv6 has no NAT by default, so the firewall is the security boundary. It must allow the ICMPv6 that makes IPv6 work while blocking the ICMPv6 that enables reconnaissance and abuse. “Block all ICMPv6” is the fastest way to break IPv6.

> Rules and addresses are simulated. Validate on your own lab.

## ICMPv6 you must allow

| Type | Name | Why |
|---|---|---|
| 1 | Destination Unreachable | Path/port unreachable; essential for failure handling |
| 2 | Packet Too Big | Path MTU discovery; blocking it causes black holes |
| 3 | Time Exceeded | Traceroute and loop detection |
| 4 | Parameter Problem | Malformed header/option signalling |
| 128/129 | Echo Request/Reply | Ping/diagnostics (policy-dependent) |
| 133/134 | RS/RA | SLAAC and default router discovery |
| 135/136 | NS/NA | Neighbor resolution and DAD |
| 137 | Redirect | First-hop optimisation (often blocked) |
| 143 | MLD | Multicast listener discovery |

At minimum, allow Type 2 and the NDP types on links where hosts use SLAAC/NDP. Rate-limit rather than block.

## ICMPv6 you may filter

| Type/Code | Risk | Guidance |
|---|---|---|
| 130–132 | MLD queries/reports/done | Link-local; usually allow on the link |
| 133–137 | NDP | Allow on-link; apply RA Guard at access |
| 143 | MLDv2 | Allow if multicast is used |
| Echo request from internet | Reconnaissance/ping flood | Policy decision; rate-limit |
| Redirect | Rogue redirect | Block on hosts unless needed |
| Router Renumbering (Type 138) | Rare, dangerous | Block unless explicitly used |
| Node Information Query (139) | Information leak | Block |

Do not apply IPv4 ICMP policy blindly. IPv6 depends on ICMPv6 for basic operation.

## Stateful firewall rules

A typical edge policy:

1. Allow established/related.
2. Allow NDP and essential ICMPv6 on-link.
3. Allow inbound services explicitly (HTTPS, DNS, etc.).
4. Allow outbound from internal prefixes.
5. Drop/deny and log the rest.

IPv6 addresses are not scarce, so do not assume a host is “hidden.” A global address is reachable unless the firewall blocks it.

## Extension headers

Extension headers complicate filtering:

- filtering all extension headers breaks legitimate traffic (fragmentation, destination options);
- allowing all makes parsing and policy ambiguous;
- some firewalls drop packets they cannot parse;
- hop-by-hop options are processed by every router.

Policy options:

- allow a known set (Hop-by-Hop for MLD, Fragment, Destination Options, ESP/AH);
- drop routing headers unless segment routing is deployed;
- rate-limit or drop unusual chains;
- log the header chain for incident response.

RFC 7045 discusses middlebox handling; RFC 8200 defines the chain.

## Fragmentation

IPv6 routers do not fragment. The source may send fragments. Firewall considerations:

- dropping all fragments breaks large packets and some protocols;
- reassembling at the firewall costs memory and can be evaded;
- atomic fragments are a known evasion/hardening topic;
- RFC 8900 recommends cautious fragmentation policy.

Allow fragments for legitimate flows, rate-limit reassembly, and rely on PMTUD/MTU hygiene. Do not block all ICMPv6 Type 2.

## Neighbor discovery security

| Attack | Control |
|---|---|
| Rogue RA (default router takeover) | RA Guard on access ports |
| Rogue DHCPv6 | DHCPv6 Guard / port ACL |
| NS/NA spoofing | ND Inspection, DAI-like bindings |
| ND cache exhaustion | Rate limits, cache monitoring, port ACLs |
| Address spoofing | Source Guard, uRPF |
| Prefix hijack (internal) | Route authentication, prefix filters |

RA Guard should block RAs from host ports and allow them only from router ports. DHCPv6 Guard does the same for server messages. Test with a lab host before enabling on production; a wrong policy silently breaks address configuration.

## First-hop security checklist

- RA Guard on access ports.
- DHCPv6 Guard where DHCPv6 is used.
- ND Inspection / binding table where supported.
- IPv6 Source Guard.
- Port security / 802.1X.
- Rate-limit ICMPv6 and ND.
- Monitor RA/ND/DHCPv6 anomalies.
- Disable unused IPv6 on segments that do not need it? Prefer planned enablement over accidental exposure.

## Host firewalls

A host firewall still matters:

```bash
nft add table inet filter
nft add chain inet filter input '{ type filter hook input priority 0; policy drop; }'
nft add rule inet filter input ct state established,related accept
nft add rule inet filter input iif lo accept
nft add rule inet filter input ip6 nexthdr ipv6-icmp accept
nft add rule inet filter input tcp dport 22 accept
```

This is a minimal example, not a complete policy. Allow the ICMPv6 types you need, not all of them blindly.

## NAT is not the firewall

NPTv6/NAT66 may be used for prefix translation or renumbering, but it does not create security. A global IPv6 address behind a translator is still reachable if policy allows it. Write explicit firewall rules.

## Monitoring

Log and alert on:

- RA/ DHCPv6 messages from unexpected ports;
- ND cache growth;
- ICMPv6 Type 2 rate;
- denied inbound connections;
- extension-header anomalies;
- new global prefixes;
- firewall rule changes.

## Simulate it

- [IPv6 firewalling](#/sim/net-ipv6-firewall)
- [SLAAC and NDP](#/sim/net-ipv6-slaac)
- [NAT64](#/sim/net-nat64)

## References

- [RFC 4890 — ICMPv6 filtering recommendations](https://www.rfc-editor.org/rfc/rfc4890)
- [RFC 6105 — RA Guard](https://www.rfc-editor.org/rfc/rfc6105)
- [RFC 7610 — DHCPv6-Shield](https://www.rfc-editor.org/rfc/rfc7610)
- [RFC 7045 — Extension headers](https://www.rfc-editor.org/rfc/rfc7045)
- [RFC 8900 — Fragmentation](https://www.rfc-editor.org/rfc/rfc8900)
- [NIST SP 800-119 — IPv6 security](https://csrc.nist.gov/pubs/sp/800/119/final)

Next: [Dual stack, address selection and Happy Eyeballs](#/learn/net-17-dual-stack).
