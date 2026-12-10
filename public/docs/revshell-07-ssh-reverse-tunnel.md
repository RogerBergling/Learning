# Reverse SSH tunnels versus reverse shells

A reverse shell and an SSH remote forward both cross NAT from the inside out, but they are not the same thing. A reverse shell attaches a shell to a socket. An SSH remote forward asks a relay to listen on a port and carry TCP connections back to a service on the initiating host.

> All examples are simulated. No tunnel is created and no host is contacted.

## Side-by-side

| Property | Reverse shell | SSH remote forward |
|---|---|---|
| Protocol | Whatever the payload implements | SSH |
| Authentication | Usually none | SSH key or certificate |
| Encryption | None unless wrapped in TLS | Yes, SSH transport |
| What listens | Operator listener | Relay sshd |
| What connects back | A shell process | A forwarded TCP service |
| Requires sshd on target | No | Yes, an SSH client; relay runs sshd |
| Requires a shell | Yes | No, unless the forwarded service is a shell |
| Credential | Payload delivery and execution | SSH key or certificate |
| Detection | Shell process + outbound flow | SSH session + relay listener |

An SSH tunnel is generally more controlled: it uses a standard protocol, authenticated credentials, server policy and audit. It is also less flexible: it carries TCP, not arbitrary commands.

## The remote forward

On the target:

```bash
ssh -N -R 8080:127.0.0.1:8080 tunnel@relay.example.com
```

Read it as:

- the target connects out to the relay;
- the relay listens on `127.0.0.1:8080`;
- each connection to the relay listener is forwarded over SSH;
- the target connects to its local `127.0.0.1:8080`;
- bytes flow back through the tunnel.

No inbound port is opened on the target. The target’s SSH client initiates the session.

## Relay policy

The relay decides whether the forward is allowed:

```text
# /etc/ssh/sshd_config
AllowTcpForwarding remote
GatewayPorts no
PermitOpen 127.0.0.1:8080
```

| Directive | Effect |
|---|---|
| `AllowTcpForwarding remote` | Permit remote forwards |
| `GatewayPorts no` | Bind the relay listener to loopback |
| `GatewayPorts clientspecified` | Let the client choose a bind address |
| `PermitOpen` | Restrict the destination |
| `PermitListen` | Restrict the relay listener |

`GatewayPorts clientspecified` plus `-R 0.0.0.0:8080:...` exposes the relay port to the network. That is an exposure decision. Put authentication, TLS and rate limiting in front if the service is public.

## Force the key to do one thing

A tunnel key should not be a general shell key. Use `authorized_keys` options or a certificate:

```text
restrict,no-pty,permitopen="127.0.0.1:8080" ssh-ed25519 AAAAC3Nza... tunnel@example.com
```

or a certificate with critical options:

```bash
ssh-keygen -s tunnel_ca \
    -I tunnel-2026-12-03 \
    -n tunnel \
    -V 202612030800:202612031000 \
    -O no-pty \
    -O force-command="/usr/local/bin/tunnel-only" \
    ~/.ssh/id_tunnel.pub
```

The goal: if the key leaks, it cannot become an interactive shell on the relay or reach arbitrary destinations.

## Keepalive and reconnect

A remote forward disappears when the SSH session ends. For an unattended service:

```bash
autossh -M 0 -N \
    -o ServerAliveInterval=30 \
    -o ServerAliveCountMax=3 \
    -o ExitOnForwardFailure=yes \
    -R 8080:127.0.0.1:8080 \
    tunnel@relay.example.com
```

- `-M 0` disables autossh’s own monitor port and relies on SSH keepalives.
- `ExitOnForwardFailure` makes a rejected forward fatal.
- A supervisor restarts the process.
- Log the exit status; a reconnect loop can hide a permanent policy failure.

## What the relay can see

| Data | Visible |
|---|---|
| Tunnel user and source address | Yes |
| Requested bind address and target | Yes |
| Connection count and byte counts | Yes |
| Forwarded service contents | No, unless it terminates TLS or the service |
| Target’s local process | No |

The relay is a network path. It should log who requested which forward and how much data crossed it.

## What the tunnel does not do

- It does not authenticate the users of the forwarded service.
- It does not add TLS to the service; SSH protects the tunnel hop, not necessarily the application end to end.
- It does not grant a shell.
- It does not make an insecure service safe.
- It does not remove the need to revoke the key or certificate.

If the forwarded service is an unauthenticated admin panel, the tunnel publishes it. If it is a shell, the tunnel carries a shell. The service defines the risk.

## Detection

SSH reverse tunnels are usually easier to detect and govern than custom payloads because they use SSH:

- login to a relay from an unexpected network;
- a tunnel account with no shell;
- `remote forward` requests in sshd logs;
- a long-lived session with little interactive activity;
- a relay listener that appears and disappears;
- byte counts to a private service;
- `PermitOpen` denials.

Alert on new tunnel users, unusual bind addresses and long sessions. Review whether the tunnel account should exist at all.

## Home user view

A reverse tunnel is a practical way to reach a home service without exposing the router:

- run a small relay on a VPS;
- connect from home with `ssh -R`;
- keep the relay listener on loopback;
- front it with a proper reverse proxy and authentication if it must be public;
- revoke the key when the service is retired.

It is safer than a raw bind shell because the transport is authenticated and encrypted, but it is still a remote-access path.

## Advanced administrator view

Treat tunnel keys as infrastructure credentials:

- dedicated account or certificate principal;
- forced command or `restrict` options;
- `PermitOpen`/`PermitListen` allow-lists;
- short validity and documented rotation;
- relay audit with source, bind, target and bytes;
- exposure review for any non-loopback bind;
- retirement includes key revocation and listener verification.

## Simulate it

- [SSH reverse tunnel — a port forward is not a shell](#/sim/revshell-ssh-tunnel)
- [Reverse tunnel — ssh -R from behind NAT](#/sim/ssh-reverse-tunnel)

## References and further reading

- [ssh_config(5) — RemoteForward](https://man.openbsd.org/ssh_config)
- [sshd_config(5) — GatewayPorts, PermitOpen, PermitListen](https://man.openbsd.org/sshd_config)
- [ssh(1) — -R](https://man.openbsd.org/ssh)
- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [autossh manual](https://www.harding.motd.ca/autossh/)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [NIST SP 800-53 — Access control](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)

Next: [Payload anatomy, staging and frameworks](#/learn/revshell-08-frameworks-payloads).
