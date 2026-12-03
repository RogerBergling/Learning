# Troubleshooting a callback step by step

“No callback” is not a diagnosis. A reverse shell has a small number of failure layers, and each layer has a different test. Work in order and change one thing at a time.

> All commands and addresses are simulated lab examples. Test only systems you own or have written permission to assess.

## The layer order

```text
listener -> bind address -> path/NAT -> egress -> payload execution -> descriptors -> TTY
```

| Layer | Test | Typical failure |
|---|---|---|
| Listener | `ss -ltnp` | Not running, wrong port |
| Bind | `ss` address column | Loopback only, wrong interface |
| Path | `nc -vz` from target | Route, NAT, firewall |
| Egress | Firewall/flow log | Outbound denied |
| Execution | Process list, service log | Quoting, missing binary, permissions |
| Descriptors | `/proc/<pid>/fd` | Socket not on 0/1/2 |
| TTY | `tty`, `stty size` | No PTY, wrong TERM |

## 1. Is the listener actually listening?

```bash
ss -ltnp | grep 4443
ps -fp $(pgrep -f 'nc -l')
```

Check:

- the process is alive;
- the address is what you intended;
- the port is the payload port;
- no other process owns the port;
- the listener did not exit after one connection.

A listener on `127.0.0.1` is not reachable from a remote target. A listener on `0.0.0.0` is reachable on all IPv4 interfaces, subject to firewall and NAT.

## 2. Can the target reach the listener?

From the target network, with authorization:

```bash
nc -vz -w 3 198.51.100.20 4443
```

| Result | Meaning |
|---|---|
| Succeeded | Path works; move to payload |
| Timed out | Route, NAT, firewall or wrong address |
| Refused | Reachable host, no listener on that port |
| No route to host | Routing/firewall rejection |

Testing from the operator host is not enough. The target’s network view is the one that matters.

## 3. Capture the handshake

If the path test is ambiguous, capture at the listener or the target:

```bash
tcpdump -nn -i any tcp port 4443
```

Interpret:

| Capture | Meaning |
|---|---|
| SYN, no SYN-ACK | Listener missing or return path blocked |
| SYN, SYN-ACK, no ACK | Target path or firewall dropping |
| Handshake complete | Network works; payload/shell problem |
| Handshake, then RST | Listener or payload closed |
| Handshake, no data | Descriptors or shell startup |

Keep captures short and authorized. Packet capture can contain sensitive data.

## 4. Did the payload execute?

```bash
ps -eo pid,ppid,user,args --forest | grep -E 'bash|sh|nc|python|socat'
```

Check the service log, scheduler log or application error. A quoting error may mean the payload never ran. A missing binary means the runtime was not available. A permission error means the service account could not execute it.

A process that exists but has no connection may be waiting on DNS or blocked by egress.

## 5. Are the descriptors attached?

```bash
ls -l /proc/<pid>/fd
ss -tnp | grep <pid>
```

A reverse shell should show the socket on fd 0, 1 and 2. If the socket is open on fd 3 but stdio points elsewhere, the shell may run silently or exit.

```text
0 -> socket:[40211]
1 -> socket:[40211]
2 -> socket:[40211]
```

If you see:

```text
0 -> pipe:[...]
1 -> /dev/null
2 -> pipe:[...]
```

the payload created a socket but did not attach the shell.

## 6. Does the transport match the payload?

| Payload | Listener |
|---|---|
| TCP | TCP listener |
| UDP | UDP listener (`-u`) |
| TLS | TLS listener with a certificate |
| IPv6 | IPv6 bind or dual-stack |
| Framework stage | Matching handler |

A TCP listener with a UDP payload will never receive a connection. A plain listener with a TLS payload will fail the handshake. A framework handler with a plain shell payload may connect but not produce a session.

## 7. Is the shell alive?

A shell can exit because:

- stdin is EOF;
- the parent service closes the socket;
- the service restarts and kills children;
- the shell is invalid (`/bin/bash` missing, `sh` is restricted);
- the account has no shell;
- a security policy blocks execution;
- `SIGHUP` is delivered when the session leader exits.

Options such as `setsid`, `nohup` or a supervisor can keep a process alive, but they also create persistence and detection surface. Prefer fixing the execution context.

## 8. Is it a TTY problem?

```bash
tty
stty size
echo "$TERM"
```

If `tty` says “not a tty”:

- allocate a PTY (`pty.spawn`, `script`, `socat pty`);
- set `TERM`;
- set rows/columns;
- use the local raw-mode recipe correctly.

A shell that connects but cannot run `sudo`, `vim` or `top` is usually a TTY problem, not a network problem.

## 9. Check the firewall and proxy

- Outbound allow-list on the target network;
- NAT return path;
- listener host firewall;
- cloud security group;
- proxy requiring CONNECT;
- DNS resolution of the listener name;
- egress TLS inspection.

A proxy may allow HTTP/HTTPS but block arbitrary TCP. A TLS-wrapped shell on 443 may pass, but it still needs a listener and a verified certificate.

## 10. Change one layer and retest

Keep a log:

| Attempt | Change | Result | Evidence |
|---|---|---|---|
| 1 | listener bound to loopback | no callback | `ss` |
| 2 | bind 0.0.0.0 | SYN seen | `tcpdump` |
| 3 | path test succeeded | handshake | `nc -vz` |
| 4 | payload executed | shell connected | process list |
| 5 | descriptors attached | interactive | `/proc/fd` |
| 6 | PTY allocated | job control | `tty` |

A working callback after five simultaneous changes teaches nothing and is hard to reproduce.

## Home lab guidance

- Use host-only or internal VM networks.
- Use documentation addresses in notes.
- Keep a checklist and a cleanup step.
- Do not test against your employer, ISP or a public service.
- Record the detection events the lab produced.

## Advanced administrator guidance

- Reproduce the failure in a controlled lab, not production.
- Capture both target and listener evidence.
- Check the exact payload and listener versions.
- Verify the service account’s shell, PATH and limits.
- Test the same path your users or workloads use.
- Convert the root cause into a monitor or guardrail.

## Simulate it

- [Troubleshooting a callback](#/sim/revshell-troubleshoot)
- [Listeners — bind and verify](#/sim/revshell-listener)

## References and further reading

- [OpenBSD nc manual](https://man.openbsd.org/nc)
- [socat manual](https://www.dest-unreach.org/socat/doc/socat.html)
- [Linux man-pages — proc(5)](https://man7.org/linux/man-pages/man5/proc.5.html)
- [Linux man-pages — ss(8)](https://man7.org/linux/man-pages/man8/ss.8.html)
- [tcpdump manual](https://www.tcpdump.org/manpages/tcpdump.1.html)
- [RFC 9293 — TCP](https://www.rfc-editor.org/rfc/rfc9293)
- [MITRE ATT&CK — T1071 Application Layer Protocol](https://attack.mitre.org/techniques/T1071/)

Next: [Reverse shell reference: commands, listeners and sources](#/learn/revshell-11-reference).
