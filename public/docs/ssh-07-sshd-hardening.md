# sshd_config: hardening an SSH server

Hardening SSH is not one magic line. It is a set of decisions about who may authenticate, how, from where, with which algorithms and what they may do after login. The file is only the input; the effective policy is what matters.

> Every host, key, user and command output in this track is simulated. No server is modified.

## Validate the effective policy first

`sshd -t` checks syntax and key files. `sshd -T` prints the merged effective configuration after includes, Match blocks and defaults.

```bash
sshd -t
sshd -T | egrep 'permitrootlogin|passwordauthentication|kbdinteractiveauthentication|pubkeyauthentication|allowusers|allowgroups|permitopen|allowtcpforwarding'
```

For a specific connection:

```bash
sshd -T -C user=deploy,host=lab.example.com,addr=198.51.100.23
```

This is how you test a Match block without logging in. Do not infer the result from the file alone.

## Authentication baseline

```text
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
```

| Directive | Why |
|---|---|
| `PermitRootLogin no` | Forces attribution to a named account and removes a direct root target |
| `PasswordAuthentication no` | Removes password guessing and reuse from SSH |
| `KbdInteractiveAuthentication no` | Disables PAM conversation methods unless MFA is deliberate |
| `PubkeyAuthentication yes` | Enables keys |
| `AuthenticationMethods publickey` | Requires a key; can be combined with `keyboard-interactive` for MFA |

If you need password plus TOTP, `AuthenticationMethods keyboard-interactive` or `publickey,keyboard-interactive` can be deliberate. Document it. A partial change that leaves keyboard-interactive enabled while disabling passwords is a common mistake.

## Account and group policy

```text
AllowGroups ssh-admins ssh-deploy
DenyUsers root guest
```

- `AllowUsers`/`AllowGroups` restrict who may log in after authentication.
- `DenyUsers`/`DenyGroups` take precedence over allow lists in many configurations.
- Group membership is easier to maintain than per-user lists.
- Account expiry, shell validity, home directory permissions and PAM still apply.

These directives do not replace per-key restrictions or certificate principals.

## Match blocks

`Match` applies settings only when all criteria match:

```text
Match Group ssh-deploy
    PermitTTY no
    AllowTcpForwarding no
    X11Forwarding no
    ForceCommand /usr/local/bin/deploy
```

Use `Match` for service accounts, break-glass accounts, source networks and restricted roles. Test with `sshd -T -C` for each role.

Remember:

- `Match` blocks cannot use every directive; some are global only.
- `Match all` ends a conditional block.
- Order and nesting matter.

## Bounds and timeouts

| Directive | Effect |
|---|---|
| `LoginGraceTime 30` | Time allowed before authentication |
| `MaxAuthTries 3` | Failed authentication attempts per connection |
| `MaxSessions 5` | Concurrent sessions per connection |
| `MaxStartups 10:30:60` | Unauthenticated connection throttling |
| `ClientAliveInterval 300` | Idle probe interval |
| `ClientAliveCountMax 3` | Missed probes before disconnect |
| `TCPKeepAlive yes` | TCP-level keepalive; not a substitute for SSH keepalive |

Timeouts reduce resource exhaustion and abandoned sessions. They do not stop a determined attacker; rate limiting and network controls do.

## Algorithm policy

Current OpenSSH defaults are strong. If you set explicit lists, prefer:

```text
KexAlgorithms sntrup761x25519-sha512@openssh.com,curve25519-sha256
Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com
MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com
HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256
```

Guidance:

- prefer Ed25519 host keys;
- use RSA 3072+ with SHA-2 signatures if RSA is required;
- remove `ssh-rsa` (SHA-1) unless a legacy client forces it;
- remove CBC ciphers and SHA-1 MACs;
- keep hybrid post-quantum KEX where both sides support it;
- test with the real client fleet before removing algorithms.

A copied “hardened” list from the internet may break older clients or re-enable something you meant to remove. Validate with `ssh -vvv` and a test matrix.

## What happens after login

| Directive | Default posture |
|---|---|
| `AllowTcpForwarding no` | Disable forwarding unless required |
| `AllowAgentForwarding no` | Avoid exposing the agent |
| `X11Forwarding no` | Disable X11 unless needed |
| `PermitTTY no` | For service accounts |
| `PermitTunnel no` | Disable tun/tap forwarding |
| `PermitOpen` | Allow-list forwarding destinations |
| `ForceCommand` | Constrain a role to one action |
| `ChrootDirectory` | Restrict filesystem view (complex; test carefully) |

A login that lands in a general shell is a much larger grant than a login that runs one forced command.

## Host keys

```bash
ls -l /etc/ssh/ssh_host_*
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

- Keep at least one modern host key.
- Remove unused host key types.
- Rotate deliberately and publish fingerprints.
- Use host certificates for fleets.

Do not regenerate host keys casually. Every client that pinned the old key will warn.

## Logging and detection

Relevant logs:

```bash
journalctl -u ssh -n 100
tail -f /var/log/auth.log       # Debian/Ubuntu
tail -f /var/log/secure         # RHEL family
```

Log and alert on:

- failed public-key and password attempts;
- accepted logins from new networks;
- root login attempts;
- changes to `sshd_config` or `authorized_keys`;
- certificate serials and CA identities;
- new forwarding channels and destinations;
- sessions that outlive the expected window.

`LogLevel VERBOSE` adds key fingerprints to accepted logins. It does not log passwords or session contents.

## fail2ban and rate limiting

`fail2ban` or `sshguard` can reduce repeated failures:

```ini
[sshd]
enabled = true
maxretry = 5
bantime = 1h
findtime = 10m
```

Treat bans as noise reduction, not authentication. Do not ban your own monitoring or break-glass path. Test the ban and the unban.

## Firewall and exposure

- Expose SSH only where it is needed.
- On a bastion, restrict source addresses.
- On private hosts, allow only the bastion.
- Do not rely on a non-default port as a security control.
- Rate-limit at the network or proxy layer where possible.
- Keep a management path separate from the application path.

## Safe change procedure

1. Record the baseline: `sshd -T`.
2. Change one policy area.
3. Run `sshd -t`.
4. Test the effective policy with `sshd -T -C`.
5. Keep the current session open.
6. Open a second session and verify the allowed path.
7. Verify the denied paths: password, root, forwarding, wrong group.
8. Reload, not restart, when the listener does not change.
9. Read the logs.
10. Keep the previous config for rollback.

A change is not complete until a negative test proves the control works.

## Break-glass access

Every hardening change needs a way back in:

- a documented console or out-of-band management path;
- a break-glass account with a key stored offline;
- a tested rollback procedure;
- an approval and audit trail.

A break-glass account is not a shared root password. It is a controlled, monitored exception with a short lifetime.

## Simulate it

- [Hardening sshd — effective policy, crypto and verification](#/sim/ssh-hardening)
- [Troubleshooting SSH — separate policy from network](#/sim/ssh-troubleshoot)

## References and further reading

- [sshd_config(5) — OpenBSD manual](https://man.openbsd.org/sshd_config)
- [sshd(8) — OpenBSD manual](https://man.openbsd.org/sshd)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [NIST SP 800-53 — Access control and audit](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)
- [CIS Benchmark for Linux](https://www.cisecurity.org/cis-benchmarks)
- [Mozilla OpenSSH guidelines (reference, not a mandate)](https://infosec.mozilla.org/guidelines/openssh)

Next: [SSH certificates and short-lived access](#/learn/ssh-08-certificates).
