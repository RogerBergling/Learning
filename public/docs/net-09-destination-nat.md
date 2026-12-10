# Destination NAT, port forwarding, VIPs and hairpin

Destination NAT rewrites the destination before routing so the packet reaches a service that does not own the public address. It is the mechanism behind port forwarding, virtual IPs, load balancers and many “the service is up but unreachable” incidents.

> Examples are simulated. No port is opened.

## DNAT in one flow

```text
Client 198.51.100.20:51514 -> VIP 203.0.113.5:443
DNAT -> 10.0.0.80:8443
Routing decision -> 10.0.0.80
Server replies: 10.0.0.80:8443 -> 198.51.100.20:51514
Conntrack rewrites the reply source back to 203.0.113.5:443
```

The client believes it is talking to the VIP. The server sees the translated destination, not the VIP, unless it is configured with the VIP as a secondary address or the NAT device preserves it.

## Port forwarding

```bash
# Publish TCP 443 on the public address to an internal HTTPS server
nft add rule ip nat prerouting iifname "eth0" tcp dport 443 \
  dnat to 10.0.0.80:8443
```

The rule must match the intended interface/address. A DNAT rule with no interface restriction can hijack traffic from unexpected paths, including management or overlay networks.

Checklist:

- is the rule in PREROUTING (or OUTPUT for local traffic)?
- does the internal route to the translated address exist?
- does the firewall allow the translated flow, not just the public port?
- is the reply path back through the NAT device?
- is the service listening on the translated address/port?

## Virtual IPs and load balancers

A VIP is an address shared by a service, often moved between nodes with VRRP/keepalived or anycast. DNAT can map the VIP to a backend, but a load balancer adds:

- health checks and backend selection;
- connection persistence;
- TLS termination or passthrough;
- source address preservation (or SNAT to the backend);
- return-path selection.

If the load balancer SNATs to the backend, the backend sees the load balancer and must return through it. If it preserves the client source, the backend must route the reply back through the load balancer (or use direct server return). DSR requires careful ARP/NDP suppression and loop prevention.

## DNAT and routing order

DNAT normally happens before the routing decision. That means:

- the route lookup uses the **translated** destination;
- a policy route matching the original destination may no longer match;
- an interface-based rule may see the packet differently after translation;
- a DNAT to a next hop that is not reachable fails before the firewall sees it.

When debugging, capture at multiple points: before NAT, after NAT, and on the backend.

## DNAT and the firewall

A common mistake is to allow only the public port:

```text
allow 203.0.113.5:443
```

After DNAT, the forward chain sees `10.0.0.80:8443`. The policy must allow the translated tuple, ideally with a stateful rule rather than a broad port allow.

Best practice:

- allow the new connection in the forward chain to the translated address/port;
- allow replies via conntrack;
- log denies with the original and translated tuple where possible;
- keep the DNAT rule and firewall rule in the same change.

## Hairpin NAT

Internal client to public VIP:

```text
10.0.0.10 -> 203.0.113.5:443
DNAT -> 10.0.0.80:443
```

The server’s reply to `10.0.0.10` has source `10.0.0.80`, so the client rejects it. Add SNAT for hairpin traffic:

```text
10.0.0.10 -> 203.0.113.5:443
DNAT -> 10.0.0.80:443
SNAT -> 10.0.0.1
Server replies to 10.0.0.1, which translates back
```

The NAT device must be the return path for both halves. Test from inside and outside; a VIP that works externally can fail internally and vice versa.

## Application Layer Gateways

Some protocols embed IP addresses or ports in the payload:

- FTP active/passive mode;
- SIP/SDP;
- H.323;
- some games and VOIP tools;
- IPsec with NAT-T (UDP encapsulation).

An ALG inspects and rewrites those payloads. ALGs are fragile, vendor-specific and often disabled. Alternatives:

- use passive FTP with a controlled port range;
- use TLS/SSH tunnels;
- use NAT-T for IPsec;
- avoid protocols that require address embedding.

## Fragmentation and checksums

DNAT changes the destination address and possibly the port. The transport checksum must be updated. Offload can make a capture show an incorrect checksum on the sending host; verify on the receiving side.

Fragmented packets can arrive before the NAT device has enough information to translate the port. Some devices reassemble; others drop. If a service fails only with large packets, check fragmentation and MTU before blaming DNAT.

## DNAT troubleshooting table

| Symptom | Likely cause |
|---|---|
| SYN reaches the VIP, backend sees nothing | DNAT rule not matched, wrong interface/address |
| Backend sees traffic, client gets no reply | Return route bypasses NAT, firewall drops reply |
| Works externally, fails internally | Hairpin SNAT missing |
| First connection works, later ones fail | Conntrack table/port exhaustion, stale state |
| Small requests work, large fail | MTU/PMTUD, fragmentation |
| TLS handshake resets | Backend certificate/SNI mismatch, not NAT |
| FTP control works, data fails | ALG or passive port range |
| Works after reboot, fails later | Dynamic VIP/route change, ARP/NDP stale |

## Simulate it

- [Destination NAT](#/sim/net-destination-nat)
- [Hairpin NAT](#/sim/net-hairpin-nat)
- [NAT troubleshooting](#/sim/net-nat-troubleshoot)

## References

- [RFC 3022 — Traditional NAT](https://www.rfc-editor.org/rfc/rfc3022)
- [RFC 4787 — NAT behavioral requirements](https://www.rfc-editor.org/rfc/rfc4787)
- [RFC 2663 — NAT terminology](https://www.rfc-editor.org/rfc/rfc2663)
- [Linux nftables NAT](https://wiki.nftables.org/wiki-nftables/index.php/Performing_Network_Address_Translation_%28NAT%29)

Next: [NAT troubleshooting: conntrack, asymmetry, MTU and ALGs](#/learn/net-10-nat-troubleshooting).
