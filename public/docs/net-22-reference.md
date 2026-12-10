# Network reference: RFCs, tables and commands

A compact operator reference for IPv4, IPv6, subnetting and NAT. It is not a substitute for the RFC or your platform documentation.

> All commands are documentation shapes for a lab. Verify flags and versions before use.

## Address tables

### IPv4 special ranges

| Prefix | Use |
|---|---|
| 0.0.0.0/8 | This network |
| 10.0.0.0/8 | Private |
| 100.64.0.0/10 | CGNAT shared space |
| 127.0.0.0/8 | Loopback |
| 169.254.0.0/16 | Link-local |
| 172.16.0.0/12 | Private |
| 192.0.2.0/24 | Documentation TEST-NET-1 |
| 192.168.0.0/16 | Private |
| 198.18.0.0/15 | Benchmark |
| 198.51.100.0/24 | Documentation TEST-NET-2 |
| 203.0.113.0/24 | Documentation TEST-NET-3 |
| 224.0.0.0/4 | Multicast |
| 240.0.0.0/4 | Reserved |
| 255.255.255.255/32 | Limited broadcast |

### IPv6 ranges

| Prefix | Use |
|---|---|
| ::/128 | Unspecified |
| ::1/128 | Loopback |
| 2000::/3 | Global unicast |
| fc00::/7 | ULA |
| fe80::/10 | Link-local |
| ff00::/8 | Multicast |
| 2001:db8::/32 | Documentation |
| ::ffff:0:0/96 | IPv4-mapped |
| 64:ff9b::/96 | NAT64 well-known |
| 2002::/16 | 6to4 (deprecated) |
| 2001::/32 | Teredo (deprecated) |

## Prefix and host tables

| IPv4 prefix | Addresses | Usable | IPv6 prefix | Addresses |
|---|---|---|---|---|
| /30 | 4 | 2 | /126 | 4 |
| /29 | 8 | 6 | /125 | 8 |
| /28 | 16 | 14 | /124 | 16 |
| /27 | 32 | 30 | /123 | 32 |
| /26 | 64 | 62 | /122 | 64 |
| /25 | 128 | 126 | /121 | 128 |
| /24 | 256 | 254 | /120 | 256 |
| /23 | 512 | 510 | /119 | 512 |
| /22 | 1,024 | 1,022 | /118 | 1,024 |
| /16 | 65,536 | 65,534 | /112 | 65,536 |
| /8 | 16,777,216 | 16,777,214 | /104 | 16,777,216 |

## Protocol numbers and ports

| Number | Protocol |
|---|---|
| 1 | ICMP |
| 6 | TCP |
| 17 | UDP |
| 41 | IPv6 encapsulation |
| 47 | GRE |
| 50 | ESP |
| 51 | AH |
| 58 | ICMPv6 |

| Port | Service |
|---|---|
| 22 | SSH |
| 53 | DNS |
| 80 | HTTP |
| 123 | NTP |
| 443 | HTTPS |
| 546/547 | DHCPv6 client/server |
| 853 | DNS over TLS |
| 33434+ | traceroute |

## ICMP and ICMPv6

| ICMPv4 type | Meaning |
|---|---|
| 0/8 | Echo reply/request |
| 3 | Destination unreachable |
| 3/4 | Fragmentation needed (PMTUD) |
| 11 | Time exceeded |
| 12 | Parameter problem |

| ICMPv6 type | Meaning |
|---|---|
| 1 | Destination unreachable |
| 2 | Packet too big |
| 3 | Time exceeded |
| 4 | Parameter problem |
| 128/129 | Echo request/reply |
| 133/134 | RS/RA |
| 135/136 | NS/NA |
| 137 | Redirect |
| 143 | MLD |

## Command index

### Address and route

```bash
ip -4 addr
ip -6 addr
ip link
ip route
ip -6 route
ip route get 198.51.100.20
ip -6 route get 2001:db8:2::20
ip neigh
ip -6 neigh
```

### Sockets and captures

```bash
ss -tan
ss -uan
ss -s
tcpdump -ni eth0 -vv
tcpdump -ni eth0 'tcp port 443'
tcpdump -ni eth0 'icmp or icmp6'
```

### Path and DNS

```bash
ping -c 4 198.51.100.20
ping -6 -c 4 2001:db8:2::20
traceroute 198.51.100.20
traceroute -6 2001:db8:2::20
mtr -6 2001:db8:2::20
tracepath 198.51.100.20
dig A app.example.com
dig AAAA app.example.com
dig -x 198.51.100.20
dig -x 2001:db8:2::20
```

### NAT and firewall

```bash
sysctl net.ipv4.ip_forward
sysctl net.ipv6.conf.all.forwarding
conntrack -L
conntrack -S
nft list ruleset
iptables -t nat -L -n -v
ip6tables -S
```

### Calculator equivalents

```bash
ipcalc 192.168.1.130/26
sipcalc 2001:db8:1::10/64
python3 -m ipaddress 2>/dev/null || true
```

## RFC index

| RFC | Topic |
|---|---|
| 791 | IPv4 |
| 792 | ICMP |
| 826 | ARP |
| 1191 | PMTUD |
| 1519/4632 | CIDR |
| 1812 | IPv4 routers |
| 1918 | Private addresses |
| 3021 | /31 |
| 3022 | NAT |
| 4291 | IPv6 addressing |
| 4443 | ICMPv6 |
| 4861 | Neighbor Discovery |
| 4862 | SLAAC |
| 4890 | ICMPv6 filtering |
| 5340 | OSPFv3 |
| 6146/6147 | NAT64/DNS64 |
| 6164 | /127 |
| 6177 | IPv6 end-site allocation |
| 6296 | NPTv6 |
| 6598 | Shared address space |
| 6724 | Address selection |
| 6877 | 464XLAT |
| 6888 | CGNAT |
| 8200 | IPv6 |
| 8305 | Happy Eyeballs |
| 8415 | DHCPv6 |
| 8900 | Fragmentation |

## Further reading

- [IANA IPv4 special registry](https://www.iana.org/assignments/iana-ipv4-special-registry/)
- [IANA IPv6 special registry](https://www.iana.org/assignments/iana-ipv6-special-registry/)
- [IANA protocol numbers](https://www.iana.org/assignments/protocol-numbers/)
- [APNIC IPv6 addressing guide](https://www.apnic.net/community/ipv6/)
- [NIST SP 800-119 — IPv6 security](https://csrc.nist.gov/pubs/sp/800/119/final)

## Simulate it

- [IPv4 packet journey](#/sim/net-ipv4-packet-journey)
- [Subnetting and VLSM](#/sim/net-subnetting-vlsm)
- [Source NAT](#/sim/net-source-nat)
- [Destination NAT](#/sim/net-destination-nat)
- [IPv6 SLAAC](#/sim/net-ipv6-slaac)
- [NAT64](#/sim/net-nat64)
- [IP calculator](#/ipcalc)

Next: [IPv4 and IPv6 glossary](#/learn/net-glossary).
