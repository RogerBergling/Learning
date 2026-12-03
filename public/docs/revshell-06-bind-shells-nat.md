# Bind shells, NAT and the direction of trust

A bind shell reverses the direction of a reverse shell: the target listens, and the operator connects in. That sounds simpler, but it moves the hard problem to inbound reachability and turns the target into an exposed service.

> All examples are simulated lab values. No listener is opened and no host is contacted.

## Direction comparison

| Property | Reverse shell | Bind shell |
|---|---|---|
| Initiator | Target | Operator |
| Listener | Operator | Target |
| Required path | Target egress | Target ingress |
| NAT | Usually easier | Usually requires port forwarding |
| Exposure | Listener is exposed (operator side) | Target port is exposed |
| Common in | Restricted egress networks | Flat labs, same network, CTF |
| Detection | Outbound flow from target | New listening socket on target |

Neither direction is inherently stealthier. Each creates a different observable.

## How a bind shell works

1. The payload starts a listener on the target.
2. It attaches a shell to accepted connections, or runs a shell per connection.
3. The operator connects to the target’s address and port.
4. The shell’s descriptors are attached to the accepted socket.
5. Commands and output flow over that connection.

Conceptual netcat example:

```text
nc -lvnp 4444 -e /bin/bash
```

The target now has a listening socket owned by the service account. Anyone who can reach it may get a shell unless the payload adds authentication.

## NAT and port forwarding

A home or cloud network usually has no inbound path to the target. For a bind shell to work, one of these must be true:

- the operator is on the same network and can reach the target directly;
- the target has a public address and an inbound allow rule;
- a NAT device forwards the port to the target;
- a tunnel or jump path exposes the port deliberately.

Without that path, the operator sees a timeout. The target may still be listening locally; `ss -ltnp` proves the listener exists, but not that it is reachable.

## Firewall policy

A bind shell needs:

| Control | Requirement |
|---|---|
| Host firewall | Allow inbound TCP to the chosen port |
| Network firewall | Allow the operator source to the target |
| NAT | Forward the port to the target |
| Routing | A path from operator to target |
| Service policy | The process is allowed to listen |

Each of these is a separate failure point. A bind shell fails more often for network reasons than for payload syntax reasons.

## Authentication and exposure

A raw bind shell has no authentication. The port is the only secret, and port numbers are not secrets. Anyone who can reach it can connect.

Risks:

- unintended users get a shell;
- the listener outlives the exercise;
- the port is found by scanning;
- the shell is reachable from a broader network than intended;
- the listener competes with a legitimate service on the same port.

A bind shell in a lab should be bound to a private lab interface and removed immediately after use.

## Windows bind shell

A Windows netcat or PowerShell listener may look like:

```text
nc.exe -lvp 4444 -e cmd.exe
```

or a PowerShell `TcpListener` that accepts a connection and runs commands. The same constraints apply: inbound reachability, user context, firewall and antivirus.

Windows Defender Firewall may prompt or block the listener. A service account may not have permission to bind a port. EDR may flag the listening process.

## Detecting a bind shell

| Signal | Why |
|---|---|
| New listening socket | Unusual for a service account |
| Process with a shell and a listener | `nc -l`, `socat`, PowerShell `TcpListener` |
| Inbound connection from an unexpected source | Operator address |
| Parent is a web worker or scheduled task | Execution primitive |
| Port is uncommon | Weak signal on its own |
| Shell child process | `bash`, `cmd.exe`, `powershell.exe` |

Compare with a reverse shell, which shows an outbound connection from the target. A bind shell may show no outbound flow at all, but the listening socket is visible locally and at the network edge.

## When a bind shell makes sense

Legitimate uses:

- a lab where both hosts are on the same isolated network;
- a temporary troubleshooting listener with authentication and a short lifetime;
- a controlled test of inbound firewall policy.

Illegitimate or high-risk uses:

- exposing a shell on a public interface;
- leaving an unauthenticated listener running;
- using a bind shell because “it is easier” without an exposure review;
- assuming a non-standard port is protection.

## Hardening against bind shells

- Default-deny inbound at host and network layers.
- Inventory and alert on new listening sockets.
- Restrict service accounts from binding ports.
- Remove shells and netcat from minimal images.
- Monitor process ancestry and inbound connections.
- Use host firewalls that log denied and allowed inbound flows.

## Simulate it

- [Bind shell — listening on the target](#/sim/revshell-bind-shell)
- [Reverse callback — the opposite direction](#/sim/revshell-reverse-callback)

## References and further reading

- [RFC 9293 — TCP](https://www.rfc-editor.org/rfc/rfc9293)
- [OpenBSD nc manual](https://man.openbsd.org/nc)
- [Ncat — Nmap reference guide](https://nmap.org/book/ncat-man.html)
- [socat manual](https://www.dest-unreach.org/socat/doc/socat.html)
- [MITRE ATT&CK — T1071 Application Layer Protocol](https://attack.mitre.org/techniques/T1071/)
- [MITRE ATT&CK — T1571 Non-Standard Port](https://attack.mitre.org/techniques/T1571/)
- [NIST SP 800-41 — Firewall and firewall policy](https://csrc.nist.gov/pubs/sp/800/41/r1/final)

Next: [Reverse SSH tunnels versus reverse shells](#/learn/revshell-07-ssh-reverse-tunnel).
