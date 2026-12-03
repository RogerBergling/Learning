# Troubleshooting SSH: from TCP to authentication

SSH fails in layers, and each layer has different evidence. The fastest path is to identify the first failing layer, not to change random options. This chapter is a triage order you can use on a support call.

> All commands and output in this track are simulated examples. Run them against your own authorized systems.

## The phase order

```text
DNS -> TCP -> version exchange -> KEX -> host key -> user auth -> session -> channel
```

| Phase | Typical symptom | First evidence |
|---|---|---|
| DNS | `Could not resolve hostname` | `getent hosts`, `dig` |
| TCP | timeout or `Connection refused` | `nc -vz`, `ss -ltn`, firewall |
| Version | banner, reset, immediate close | `ssh -vvv`, `nc host 22` |
| KEX | `no matching key exchange method` | `ssh -vvv`, `sshd -T` |
| Host key | `Host key verification failed` | `ssh-keygen -F`, console fingerprint |
| User auth | `Permission denied (publickey)` | `ssh-add -l`, `sshd` log |
| Session | shell exits, no PTY, command fails | channel type, shell, PAM |
| Forward | `channel open failed` | `AllowTcpForwarding`, `PermitOpen` |

The client error is intentionally generic in the authentication phase. The server log has the specific reason.

## Step 1: prove DNS and TCP

```bash
getent hosts lab.example.com
nc -vz -w 3 lab.example.com 22
```

- Timeout: routing, firewall, security group, wrong address, host down.
- Refused: reachable host, no listener on port 22.
- Succeeded: the network path exists; move up.

Do not change sshd because `nc` timed out.

## Step 2: read `ssh -vvv` from the top

```bash
ssh -vvv lab.example.com 2>&1 | head -60
```

Landmarks:

| Line | Meaning |
|---|---|
| `Connecting to ... port 22` | DNS done, TCP starting |
| `Remote protocol version` | Version exchange done |
| `kex: algorithm` | KEX negotiated |
| `Server host key` | Host key received |
| `Authentications that can continue` | User auth starting |
| `Offering public key` | Key selection |
| `Server accepts key` | Server will accept this key |
| `Authenticated to` | User auth done |
| `Entering interactive session` | Session channel opened |

The first abnormal line is the clue. The last line is often a consequence.

## Step 3: separate KEX from host key

A KEX failure looks like:

```text
Unable to negotiate with 203.0.113.10 port 22:
no matching key exchange method found.
```

A host-key failure looks like:

```text
@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!
Host key verification failed.
```

KEX is about algorithms; host key is about identity. Do not “fix” a host-key warning by adding a KEX algorithm.

## Step 4: debug user authentication

Client side:

```bash
ssh -G lab.example.com | egrep '^(user|hostname|identityfile|proxyjump) '
ssh-add -l
ssh -i ~/.ssh/id_ed25519_lab -o IdentitiesOnly=yes -vvv deploy@lab.example.com
```

Server side:

```bash
sshd -T -C user=deploy,host=lab.example.com,addr=198.51.100.23
journalctl -u ssh -n 50
```

Common causes:

| Cause | Evidence |
|---|---|
| Wrong user | `ssh -G` shows the user |
| Wrong key offered | `ssh -vvv` offering fingerprints |
| Key not in `authorized_keys` | Server log: key not found |
| Bad permissions | Server log: bad ownership or modes |
| Wrong principal | Certificate principal mismatch |
| AllowUsers/Groups denies | Server log: not allowed |
| Account locked/expired | PAM/account log |
| SELinux/AppArmor | AVC/denial in audit log |
| Too many keys | `Too many authentication failures` |

`IdentitiesOnly=yes` is the fastest way to reduce key noise.

## Step 5: session and channel failures

Examples:

| Symptom | Likely cause |
|---|---|
| Connects, then immediately closes | Shell invalid, forced command exits, PAM failure |
| `PTY allocation request failed` | `PermitTTY no`, `no-pty`, exhausted PTYs |
| `administratively prohibited` | `AllowTcpForwarding` or `PermitOpen` |
| `Cannot allocate memory` | Resource limits, `MaxSessions`, process limits |
| Command works locally, not over SSH | Environment, PATH, TTY, shell startup files |
| Slow login | DNS reverse lookup, PAM, GSSAPI, MOTD, home directory |

Use `ssh -t` to test a PTY, `ssh -T` to disable one, and `ssh host env` to inspect the remote environment.

## Step 6: check the logs

```bash
journalctl -u ssh -n 100
journalctl -u ssh --since '10 minutes ago'
tail -f /var/log/auth.log
tail -f /var/log/secure
```

Read for:

- the user name;
- the source address and port;
- the authentication method;
- the key fingerprint or certificate serial;
- the rejection reason;
- the session channel and command.

On the client, `-vvv` gives the other half of the same timeline.

## Step 7: change one thing

A support-grade fix is a controlled experiment:

1. state the hypothesis;
2. change one variable;
3. retest the exact command;
4. capture both client and server evidence;
5. record the result.

A “fix” that disables host-key checking or enables password auth is not a fix. It is a new security incident.

## Exit codes

| Exit code | Meaning |
|---|---|
| 0 | Success |
| 1 | Generic remote command failure |
| 2 | Remote command not found or permission denied |
| 255 | SSH itself failed (connection, auth, protocol) |

For automation, distinguish “the remote command returned non-zero” from “SSH could not connect”. A CI job that treats both as the same failure hides the real cause.

## Home user quick checks

- Can you reach the host on port 22? `nc -vz host 22`
- Is the host key the one you expect?
- Is the user correct? `ssh -G host | grep user`
- Is the key loaded? `ssh-add -l`
- Is `~/.ssh` 0700 and the key 0600?
- Did the server log say “key not found” or “bad permissions”?
- Did you change the port or the config file?

## Advanced administrator quick checks

- Is the user allowed by `AllowUsers`/`AllowGroups`/`Match`?
- Is the certificate principal mapped to the account?
- Is the CA trusted and the certificate inside its validity window?
- Is the clock correct on client, server and signer?
- Is a proxy or load balancer terminating or altering the connection?
- Is the source address the one the server sees after NAT?
- Are forwarding and PTY permissions correct for the role?
- Is SELinux/AppArmor denying access to the key, home or shell?

## Simulate it

- [Troubleshooting SSH — separate TCP, KEX, host key and auth](#/sim/ssh-troubleshoot)
- [Hardening sshd — verify allowed and denied paths](#/sim/ssh-hardening)

## References and further reading

- [ssh(1) — OpenBSD manual](https://man.openbsd.org/ssh)
- [sshd(8) — OpenBSD manual](https://man.openbsd.org/sshd)
- [ssh_config(5) — OpenBSD manual](https://man.openbsd.org/ssh_config)
- [sshd_config(5) — OpenBSD manual](https://man.openbsd.org/sshd_config)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [RFC 4253 — SSH Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 4252 — SSH Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)

Next: [SSH reference: directives, algorithms and RFCs](#/learn/ssh-11-reference).
