# Source NAT, masquerade, CGNAT and port allocation

Source NAT changes the source address so the reply comes back to the translating device. It is the NAT most networks use for outbound internet access, and the one most often blamed for logging and return-path confusion.

> Examples are simulation data. Commands are documentation shapes; validate on your platform.

## SNAT versus masquerade

```bash
# Static source NAT to a fixed address
nft add rule ip nat postrouting oifname "eth0" ip saddr 10.0.0.0/24 snat to 203.0.113.5

# Masquerade: use the current outgoing interface address
nft add rule ip nat postrouting oifname "eth0" ip saddr 10.0.0.0/24 masquerade
```

| Mode | Source address | Best for |
|---|---|---|
| SNAT to a fixed IP | Stable, predictable | Servers with a static ISP block |
| Masquerade | Whatever the interface currently has | DHCP/PPPoE/dynamic WAN |
| Pool SNAT | Any free address in a pool | Large NAT deployments |
| PAT/overload | Address + port multiplexing | Many clients per public address |

Masquerade is not “better NAT.” It is SNAT with an implicit source address. It can change when the WAN address changes, so logging and inbound policy must account for that.

## Port allocation

With PAT, the NAT device allocates an outside source port for each flow. Allocation strategies include:

- preserve the original source port if free;
- allocate sequentially or randomly from a range;
- use a deterministic hash for consistency;
- full-cone, restricted-cone or symmetric filtering (RFC 4787).

Port allocation affects:

- how many concurrent flows a client can create;
- whether two clients collide on the same outside port;
- how predictable the mapping is to an attacker;
- whether a remote peer can send unsolicited inbound packets.

Modern stacks may use random port selection (`--random-fully` in iptables) to reduce prediction and port-guessing attacks.

## Return path

The reply is translated only if the NAT device sees it and has state:

```text
Forward: client -> NAT -> server
Return:  server -> NAT -> client
```

If the return path bypasses the NAT device, the client receives a packet with the public address as source and cannot match it to its socket. Symptoms:

- SYN sent, SYN-ACK never seen by the client;
- connection works from one subnet but not another;
- asymmetric routing after a link change;
- state timeouts on long-idle flows.

Fix the routing or place the NAT function on the path both directions traverse.

## Source address selection

Before SNAT, the host or router chooses a source address. Linux rules include:

- prefer the outgoing interface’s primary address;
- respect `src` in the route;
- use policy routing rules;
- avoid deprecated/preferred-lifetime-expired IPv6 addresses.

A common bug: the route points to a secondary interface, but the application binds a source address from another interface. SNAT can hide it, but the return path may still be wrong.

## CGNAT and NAT444

Carrier-Grade NAT uses shared address space (`100.64.0.0/10`) between the subscriber and the carrier NAT, then a public address for the internet:

```text
Subscriber 192.168.1.0/24
  -> CPE NAT to 100.64.0.10
  -> carrier NAT to 198.51.100.5:port
  -> internet
```

Consequences:

- no stable inbound service without explicit port forwarding or a public block;
- logging requires carrier-side translation records;
- some protocols break without ALGs;
- port exhaustion is a real capacity limit;
- geolocation and abuse handling are harder.

RFC 6888 defines requirements for carrier NAT. Do not design a CGNAT without a logging and abuse plan.

## Hairpin NAT

An internal client reaches an internal server through the server’s public VIP:

```text
Client 10.0.0.10 -> VIP 203.0.113.5:443
DNAT -> 10.0.0.80:443
SNAT -> 10.0.0.1 (so the server replies to the firewall)
Server -> 10.0.0.1 -> client
```

Without the SNAT half, the server replies directly to `10.0.0.10` with source `10.0.0.80`, and the client rejects the packet because it expected `203.0.113.5`. This is the classic hairpin problem.

Alternatives: split-horizon DNS, direct internal DNS names, or a load balancer that handles the return path.

## Logging and privacy

SNAT destroys the original source at the server. Log:

- translation timestamp;
- inside tuple;
- outside tuple;
- subscriber/tenant identity where lawful;
- rule and interface.

Retention and access to NAT logs are privacy-sensitive. Decide who can query them and for how long.

## Configuration checklist

- Is forwarding enabled? (`net.ipv4.ip_forward=1`, `net.ipv6.conf.all.forwarding=1`)
- Is the NAT rule in the correct hook/table and only on the intended interface?
- Is the source prefix exactly the internal range?
- Does the return route point to the NAT device?
- Are ICMP errors allowed back?
- Is MSS clamping needed for tunnels/PPPoE?
- Is the NAT table size adequate?
- Are logs shipped off-box?
- Is there a plan for port exhaustion and CGNAT?

## Simulate it

- [Source NAT](#/sim/net-source-nat)
- [Hairpin NAT](#/sim/net-hairpin-nat)
- [NAT troubleshooting](#/sim/net-nat-troubleshoot)

## References

- [RFC 3022 — Traditional NAT](https://www.rfc-editor.org/rfc/rfc3022)
- [RFC 4787 — NAT behavioral requirements](https://www.rfc-editor.org/rfc/rfc4787)
- [RFC 6888 — CGNAT requirements](https://www.rfc-editor.org/rfc/rfc6888)
- [RFC 6598 — Shared address space](https://www.rfc-editor.org/rfc/rfc6598)
- [Linux nftables NAT](https://wiki.nftables.org/wiki-nftables/index.php/Performing_Network_Address_Translation_%28NAT%29)

Next: [Destination NAT, port forwarding, VIPs and hairpin](#/learn/net-09-destination-nat).
