# SSH reference: directives, algorithms and RFCs

A compact operator reference for the SSH track. It is not a substitute for the OpenSSH manual pages, which are authoritative for your exact version.

> Values and paths are examples. The lab simulates every connection.

## Key files and locations

| Path | Purpose |
|---|---|
| `/etc/ssh/ssh_config` | System-wide client configuration |
| `~/.ssh/config` | Per-user client configuration |
| `~/.ssh/id_*` | User private keys |
| `~/.ssh/id_*.pub` | User public keys |
| `~/.ssh/id_*-cert.pub` | User certificates |
| `~/.ssh/authorized_keys` | Public keys allowed for an account |
| `~/.ssh/known_hosts` | Trusted host keys and host CAs |
| `/etc/ssh/sshd_config` | Server configuration |
| `/etc/ssh/ssh_host_*_key` | Server host private keys |
| `/etc/ssh/ssh_host_*_key.pub` | Server host public keys |
| `/etc/ssh/ssh_host_*-cert.pub` | Server host certificates |
| `/etc/ssh/ca/` | Example CA directory (not a default) |
| `/etc/ssh/auth_principals/` | Example principal mapping directory |
| `SSH_AUTH_SOCK` | Agent socket path |
| `~/.ssh/control/` | Example multiplexing control sockets |

## Client directives

| Directive | Purpose |
|---|---|
| `Host` | Pattern block selector |
| `Match` | Conditional block selector |
| `HostName` | Real target name |
| `User` | Remote user |
| `Port` | Remote port |
| `IdentityFile` | Private key path |
| `CertificateFile` | Certificate path |
| `IdentitiesOnly` | Only offer configured keys |
| `ProxyJump` | Relay through SSH hosts |
| `ProxyCommand` | Custom stdio transport |
| `LocalForward` | Local TCP forward |
| `RemoteForward` | Remote TCP forward |
| `DynamicForward` | SOCKS proxy |
| `ExitOnForwardFailure` | Fail when a forward cannot be established |
| `ServerAliveInterval` | Keepalive interval |
| `ServerAliveCountMax` | Missed keepalives before disconnect |
| `StrictHostKeyChecking` | Host-key policy |
| `UserKnownHostsFile` | Alternate known_hosts path |
| `HashKnownHosts` | Hash host names in known_hosts |
| `UpdateHostKeys` | Learn additional host keys |
| `AddKeysToAgent` | Add keys to the agent on first use |
| `ForwardAgent` | Expose the local agent |
| `ForwardX11` | Request X11 forwarding |
| `ControlMaster` | Connection multiplexing |
| `ControlPath` | Multiplexing socket path |
| `ControlPersist` | Keep the master alive |
| `CanonicalizeHostname` | Rewrite host names |
| `LogLevel` | Client verbosity |
| `BatchMode` | Disable prompts for automation |

## Server directives

| Directive | Purpose |
|---|---|
| `ListenAddress` | Bind address and port |
| `Port` | Listen port |
| `HostKey` | Host private key path |
| `HostCertificate` | Host certificate path |
| `PermitRootLogin` | Root login policy |
| `PubkeyAuthentication` | Public-key auth |
| `PasswordAuthentication` | Password auth |
| `KbdInteractiveAuthentication` | PAM conversation auth |
| `AuthenticationMethods` | Required method combination |
| `AuthorizedKeysFile` | Per-account key path |
| `AuthorizedKeysCommand` | Dynamic key lookup |
| `TrustedUserCAKeys` | Trusted user CA list |
| `AuthorizedPrincipalsFile` | Per-account principal list |
| `AuthorizedPrincipalsCommand` | Dynamic principal lookup |
| `RevokedKeys` | KRL path |
| `AllowUsers` / `AllowGroups` | Login allow-list |
| `DenyUsers` / `DenyGroups` | Login deny-list |
| `Match` | Conditional policy |
| `ForceCommand` | Forced command |
| `PermitTTY` | PTY allocation |
| `PermitTunnel` | tun/tap forwarding |
| `AllowTcpForwarding` | TCP forwarding policy |
| `PermitOpen` | Forward destination allow-list |
| `PermitListen` | Remote-forward listener allow-list |
| `GatewayPorts` | Remote-forward bind policy |
| `AllowAgentForwarding` | Agent forwarding |
| `X11Forwarding` | X11 forwarding |
| `MaxAuthTries` | Failed auth attempts |
| `MaxSessions` | Sessions per connection |
| `LoginGraceTime` | Pre-auth time limit |
| `ClientAliveInterval` | Idle probe interval |
| `ClientAliveCountMax` | Missed probes |
| `MaxStartups` | Unauthenticated connection throttling |
| `KexAlgorithms` | KEX allow-list |
| `Ciphers` | Cipher allow-list |
| `MACs` | MAC allow-list |
| `HostKeyAlgorithms` | Host-key signature allow-list |
| `LogLevel` | Server log detail |
| `Subsystem` | Subsystem command (SFTP) |
| `UsePAM` | PAM integration |
| `StrictModes` | File permission checks |
| `ChrootDirectory` | Filesystem root for a session |

## Algorithm guidance

| Purpose | Preferred | Avoid |
|---|---|---|
| Host key | `ssh-ed25519` | `ssh-dss`, small RSA |
| User key | `ssh-ed25519`, `ecdsa-sha2-nistp256` | DSA |
| KEX | `curve25519-sha256`, hybrid PQ | `diffie-hellman-group1-sha1` |
| Cipher | `chacha20-poly1305@openssh.com`, `aes256-gcm@openssh.com` | CBC, 3DES, RC4 |
| MAC | `hmac-sha2-512-etm@openssh.com` | `hmac-md5`, `hmac-sha1` |
| RSA signature | `rsa-sha2-512`, `rsa-sha2-256` | `ssh-rsa` (SHA-1) |

Defaults in current OpenSSH are already strong. Override only with a reason and a test matrix.

## Diagnostic commands

```bash
ssh -vvv <host>
ssh -G <host>
ssh -T <host>
ssh -t <host> <command>
ssh-add -l
ssh-keygen -lf <key.pub>
ssh-keygen -F <host>
ssh-keygen -L -f <cert>
sshd -t
sshd -T
sshd -T -C user=<user>,host=<host>,addr=<addr>
ss -ltnp
journalctl -u ssh -n 100
```

| Command | Answers |
|---|---|
| `ssh -vvv` | Full client timeline |
| `ssh -G` | Effective client config |
| `ssh -T` | No PTY; test exec and auth |
| `ssh -t` | Force a PTY |
| `ssh-add -l` | Loaded key fingerprints |
| `ssh-keygen -F` | Is this host in known_hosts? |
| `ssh-keygen -L` | What is in this certificate? |
| `sshd -t` | Is the server config valid? |
| `sshd -T` | What is the effective server config? |
| `ss -ltnp` | What is actually listening? |

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success |
| 1 | Remote command failed |
| 2 | Remote command not found or permission denied |
| 255 | SSH connection or protocol failure |

## Common error strings

| String | Layer | Meaning |
|---|---|---|
| `Could not resolve hostname` | DNS | Name resolution failed |
| `Connection timed out` | TCP | No route, firewall, wrong address |
| `Connection refused` | TCP | Reachable host, no listener |
| `Connection reset by peer` | TCP/SSH | Middlebox, wrapper, sshd rejection |
| `no matching key exchange method` | KEX | Algorithm mismatch |
| `no matching host key type` | Host key | Host-key algorithm mismatch |
| `Host key verification failed` | Host key | Unknown or changed key |
| `Permission denied (publickey)` | User auth | No accepted key/principal |
| `Too many authentication failures` | User auth | Too many offered keys |
| `PTY allocation request failed` | Session | PTY not permitted or unavailable |
| `administratively prohibited` | Channel | Forwarding policy denied |
| `Broken pipe` | Session | Path or peer disappeared |

## RFCs and primary sources

- [RFC 4251 — SSH Protocol Architecture](https://www.rfc-editor.org/rfc/rfc4251)
- [RFC 4252 — SSH Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)
- [RFC 4253 — SSH Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [RFC 5656 — SSH Transport Layer Encryption Modes](https://www.rfc-editor.org/rfc/rfc5656)
- [RFC 8308 — Extension Negotiation in SSH](https://www.rfc-editor.org/rfc/rfc8308)
- [RFC 8332 — RSA SHA-256/SHA-512](https://www.rfc-editor.org/rfc/rfc8332)
- [RFC 8709 — Ed25519 and Ed448 for SSH](https://www.rfc-editor.org/rfc/rfc8709)
- [RFC 9142 — KEX Methods and Algorithms](https://www.rfc-editor.org/rfc/rfc9142)
- [OpenSSH manual pages](https://man.openbsd.org/ssh)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [OpenSSH source and PROTOCOL files](https://github.com/openssh/openssh-portable)
- [NIST SP 800-53](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)
- [NIST SP 800-57](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)
- [CIS Benchmarks](https://www.cisecurity.org/cis-benchmarks)

## Simulate it

- [First connection](#/sim/ssh-first-connection)
- [Local forwarding](#/sim/ssh-local-forward)
- [SSH certificates](#/sim/ssh-certificates)
- [Troubleshooting](#/sim/ssh-troubleshoot)

Next: [SSH glossary](#/learn/ssh-glossary).
