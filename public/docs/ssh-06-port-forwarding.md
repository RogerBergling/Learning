# Local, remote and dynamic port forwarding

SSH can carry more than a shell. It can carry TCP connections through encrypted channels. The direction decides who listens, who connects and which side needs to be reachable. That single distinction explains most forwarding confusion.

> All examples are simulated documentation values. No listener is opened and no connection is made.

## The four forwarding modes

| Mode | Flag | Listener | Connection origin | Typical use |
|---|---|---|---|---|
| Local | `-L` | Client | Client | Reach a private service through a server |
| Remote | `-R` | Server | Server | Publish a client-side service through a relay |
| Dynamic | `-D` | Client | Client (SOCKS) | Browse through the server |
| stdio relay | `-W` | None | Client | Hand a single connection to another program |

All of them use SSH channels:

- `-L` and `-D` open `direct-tcpip` channels from client to server;
- `-R` asks the server to listen and opens `forwarded-tcpip` channels back to the client.

## Local forwarding

```bash
ssh -N -L 127.0.0.1:5433:db.internal:5432 deploy@lab.example.com
```

Read it right to left:

- the client listens on `127.0.0.1:5433`;
- each local connection becomes a channel;
- the server connects to `db.internal:5432`;
- bytes are relayed.

The target is resolved from the server’s network position. `db.internal` does not need to resolve on your laptop. A database bound to `127.0.0.1` on the server becomes reachable through the tunnel.

### Bind address matters

```bash
-L 5433:db.internal:5432          # implementation-dependent; be explicit
-L 127.0.0.1:5433:db.internal:5432  # local users only
-L 0.0.0.0:5433:db.internal:5432    # anyone who can reach your host
```

Be explicit. A forwarding listener on `0.0.0.0` can expose a private service to your LAN, a café Wi-Fi or a container network.

### Verify the listener

```bash
ss -ltnp | grep 5433
```

Check the address, port and process. If the application cannot connect, this is the first test.

### Keep the tunnel alive

```bash
ssh -N \
    -o ExitOnForwardFailure=yes \
    -o ServerAliveInterval=30 \
    -o ServerAliveCountMax=3 \
    -L 127.0.0.1:5433:db.internal:5432 \
    deploy@lab.example.com
```

`ExitOnForwardFailure` prevents a silent tunnel with no listener. Keepalives detect a dead path. A supervisor or service manager restarts the tunnel; a reconnect loop without logging can hide a permanent policy failure.

## Remote forwarding

```bash
ssh -N -R 8080:localhost:80 tunnel@relay.example.com
```

The client behind NAT connects out to the relay. The relay listens on 8080 and forwards each connection back over the SSH session to the client’s `localhost:80`.

No inbound port is needed on the client. This is the same direction advantage as a reverse shell, but the protocol is SSH and the forwarded service decides what is reachable.

### GatewayPorts

`GatewayPorts` on the relay controls the bind:

| Value | Effect |
|---|---|
| `no` | Remote forwards bind loopback only |
| `yes` | Remote forwards may bind wildcard addresses |
| `clientspecified` | The client may request a specific bind address |

With `GatewayPorts no`, only processes on the relay can reach the forwarded port. Public exposure requires a deliberate setting, a firewall rule and an authentication/TLS decision.

### PermitOpen

`PermitOpen` restricts the destination the forward may reach:

```text
# sshd_config on the relay
AllowTcpForwarding remote
GatewayPorts no
PermitOpen localhost:80
```

This limits a tunnel key to a single service. It does not authenticate the users of that service. Pair it with a dedicated key, `no-pty`, `restrict` and a short lifetime.

## Dynamic forwarding

```bash
ssh -N -D 127.0.0.1:1080 deploy@lab.example.com
```

The client exposes a SOCKS proxy. Applications that support SOCKS can send arbitrary TCP connections through the server. The destination is chosen per connection, so `PermitOpen` cannot restrict it as precisely as a fixed `-L`.

Risks:

- the proxy can reach anything the server can reach;
- DNS may resolve locally or remotely depending on the client;
- an open SOCKS proxy on a non-loopback address is dangerous;
- browser traffic may leak outside the proxy through WebRTC or direct connections.

Bind dynamic forwarding to loopback unless you have a very specific reason.

## stdio relay

```bash
ssh -W db.internal:5432 deploy@lab.example.com
```

`-W` connects stdio to a TCP destination through SSH. It is useful inside a `ProxyCommand`, a wrapper script or a test harness. It does not open a listener.

## Server-side policy

Forwarding is a server privilege, not a client right. Relevant `sshd_config` directives:

| Directive | Effect |
|---|---|
| `AllowTcpForwarding yes` | Allow local and remote forwarding |
| `AllowTcpForwarding local` | Allow client-originated forwards only |
| `AllowTcpForwarding remote` | Allow server-side listeners only |
| `AllowTcpForwarding no` | Disable TCP forwarding |
| `PermitOpen host:port ...` | Restrict destinations |
| `PermitListen [host:]port ...` | Restrict remote-forward listeners |
| `GatewayPorts` | Control remote-forward bind addresses |
| `AllowStreamLocalForwarding` | Control Unix-socket forwarding |
| `PermitTunnel` | Control `tun`/`tap` device forwarding |

Test the denied path. A policy that has never rejected a destination is not proven.

## Security consequences

Forwarding turns SSH into a general-purpose network path. That is useful and risky:

- a compromised account can reach internal services the server can see;
- a tunnel can exfiltrate data through an allowed outbound path;
- a public `-R` listener can expose an internal service;
- a dynamic SOCKS proxy can bypass egress controls;
- a tunnel key is a remote-access credential even if it has no shell.

Controls:

- default-deny forwarding for accounts that do not need it;
- `PermitOpen`/`PermitListen` allow-lists;
- dedicated tunnel keys with `restrict`, `no-pty`, `command=` or certificates;
- bind to loopback unless public exposure is reviewed;
- log channel type, destination and byte counts;
- alert on new forwarding users and unusual destinations;
- short key/certificate lifetimes and revocation.

## Forwarding versus a shell

A tunnel is not a shell. It carries bytes to a service. It becomes dangerous when the service is an unauthenticated admin panel, a database, a shell or an internal API with weak authentication.

Do not assume “SSH tunnel” means “safe”. The forwarded service still needs its own authentication, authorization and TLS where appropriate.

## Home user examples

Access a home router’s admin page from outside without exposing it:

```bash
# on the home server, keep an SSH session to a relay
ssh -N -R 8080:192.168.1.1:80 home@relay.example.com
```

Access a database on a VPS from your laptop:

```bash
ssh -N -L 127.0.0.1:5433:127.0.0.1:5432 deploy@vps.example.com
```

Use a SOCKS proxy for a specific browser profile:

```bash
ssh -N -D 127.0.0.1:1080 deploy@vps.example.com
```

In each case, read the listener side and the destination side separately.

## Simulate it

- [Local forwarding — publish a private database on a local port](#/sim/ssh-local-forward)
- [Reverse tunnel — publish a service through a relay](#/sim/ssh-reverse-tunnel)
- [SSH reverse tunnel versus a reverse shell](#/sim/revshell-ssh-tunnel)

## References and further reading

- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [ssh_config(5) — LocalForward, RemoteForward, DynamicForward](https://man.openbsd.org/ssh_config)
- [sshd_config(5) — AllowTcpForwarding, PermitOpen, GatewayPorts](https://man.openbsd.org/sshd_config)
- [ssh(1) — -L, -R, -D, -W](https://man.openbsd.org/ssh)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)

Next: [sshd_config: hardening an SSH server](#/learn/ssh-07-sshd-hardening).
