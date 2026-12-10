# Using the IPv4 and IPv6 calculator

The lab includes a client-side [IP calculator](#/ipcalc). It parses addresses and prefixes, shows the network and range, and splits a prefix into subnets. It never sends the address anywhere.

> The calculator is a teaching and verification tool. For production changes, validate with your network team, IPAM and the device’s own tooling.

## IPv4 inputs

Accepted forms:

```text
192.168.10.37/24
192.168.10.37 255.255.255.0
10.0.0.0/8
203.0.113.5/32
```

The calculator shows:

- normalized address and prefix;
- dotted mask and wildcard mask;
- network and broadcast;
- first and last usable host;
- usable host count and total addresses;
- binary address/mask/network;
- class and special-range classification;
- a subnet split table when you enter a longer prefix.

## IPv4 examples

### 192.168.10.37/24

```text
network:   192.168.10.0
broadcast: 192.168.10.255
hosts:     192.168.10.1 – 192.168.10.254
usable:    254
```

### 192.168.1.130/26

```text
network:   192.168.1.128
broadcast: 192.168.1.191
hosts:     192.168.1.129 – 192.168.1.190
usable:    62
```

### 10.20.4.77/22

```text
network:   10.20.4.0
broadcast: 10.20.7.255
hosts:     10.20.4.1 – 10.20.7.254
usable:    1022
```

Enter a new prefix of 26 to see the /26 blocks inside 10.20.4.0/22. The first blocks are 10.20.4.0/26, 10.20.4.64/26, and so on.

## IPv6 inputs

Accepted forms:

```text
2001:db8:1::10/64
2001:0db8:0001:0000:0000:0000:0000:0010/64
::1/128
fe80::1%eth0/64
::ffff:192.0.2.1/120
```

The calculator shows:

- compressed canonical address and fully expanded address;
- network and last address;
- total address count (BigInt, not floating point);
- type/scope classification;
- interface ID for /64;
- a subnet split table for a longer prefix.

## IPv6 examples

### 2001:db8:1::10/64

```text
network: 2001:db8:1::
last:    2001:db8:1:0:ffff:ffff:ffff:ffff
count:   18,446,744,073,709,551,616
type:    documentation (2001:db8::/32)
```

### 2001:db8:1234::/48 split into /64s

```text
2001:db8:1234:0000::/64
2001:db8:1234:0001::/64
2001:db8:1234:0002::/64
...
```

### fd00:1::/64

```text
type: ULA (fc00::/7)
count: 2^64
```

### fe80::1/64

```text
type: link-local (fe80::/10)
note: zone ID (%eth0) selects the interface
```

## Special-range classification

The calculator labels the examples from this track:

- private, CGNAT, loopback, link-local, documentation, multicast, reserved (IPv4);
- unspecified, loopback, link-local, ULA, multicast, documentation, IPv4-mapped, NAT64, 6to4, Teredo, global unicast (IPv6).

A label is a hint, not a policy decision. A “private” address still needs a firewall.

## Verifying with other tools

```bash
# Linux ipcalc (if installed)
ipcalc 192.168.1.130/26

# sipcalc
sipcalc 2001:db8:1::10/64

# Python standard library
python3 - <<'PY'
import ipaddress
n = ipaddress.ip_network('192.168.1.130/26', strict=False)
print(n.network_address, n.broadcast_address, n.num_addresses)
v6 = ipaddress.ip_network('2001:db8:1::10/64', strict=False)
print(v6.network_address, v6.num_addresses)
PY
```

Always check the network address and prefix alignment, not only the host address.

## Calculator limitations

- No routing, NAT or firewall simulation.
- No DNS or reverse-zone generation yet.
- No VLSM auto-allocator; it splits a prefix uniformly.
- No wildcard/ACL generation.
- IPv4 arithmetic uses 32-bit numbers; IPv6 uses BigInt.

Use it to verify arithmetic and to teach the bit boundaries. Use an IPAM for production allocation.

## Simulate it

- [Subnetting and VLSM](#/sim/net-subnetting-vlsm)
- [IPv6 subnetting](#/sim/net-ipv6-subnetting)
- [IP calculator](#/ipcalc)

## References

- [Python `ipaddress`](https://docs.python.org/3/library/ipaddress.html)
- [RFC 4632 — CIDR](https://www.rfc-editor.org/rfc/rfc4632)
- [RFC 4291 — IPv6 addressing](https://www.rfc-editor.org/rfc/rfc4291)

Next: [Packet-level troubleshooting for IPv4 and IPv6](#/learn/net-21-troubleshooting).
