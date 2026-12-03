# Jump hosts, ProxyJump and SSH over TLS

A jump host (bastion) is a controlled entry point into a private network. It should reduce exposure, not become a shared account with everyone’s private keys. The modern way to use one is `ProxyJump`: the client keeps the end-to-end SSH session with the final server, while the bastion only relays TCP.

> All hosts, addresses and keys in this track are simulated.

## Why a bastion exists

A private network should not expose SSH on every server. A bastion gives you:

- one hardened, monitored entry point;
- one place for source-IP allow-lists and MFA;
- one place to log who entered and where they went;
- a smaller attack surface than dozens of internet-facing sshd instances.

A bastion is not automatically more secure. If it uses shared accounts, forwards agents everywhere and allows unrestricted forwarding, it concentrates risk instead of reducing it.

## ProxyJump

```bash
ssh -J deploy@bastion.example.com deploy@db.internal
```

The client:

1. connects to the bastion and verifies its host key;
2. authenticates to the bastion;
3. opens a `direct-tcpip` channel to the final host and port;
4. runs a complete SSH handshake with the final server through that channel;
5. verifies the final server’s host key independently.

The final server sees the connection coming from the bastion, not from your laptop. Source-based policy on the final server must account for that.

A config file version:

```text
Host bastion
    HostName bastion.example.com
    User deploy
    IdentityFile ~/.ssh/id_ed25519_bastion
    IdentitiesOnly yes

Host db.internal
    HostName db.internal
    User deploy
    ProxyJump bastion
    IdentityFile ~/.ssh/id_ed25519_db
    IdentitiesOnly yes
```

Multiple hops are allowed:

```bash
ssh -J deploy@edge.example.com,deploy@bastion.example.com deploy@db.internal
```

Each hop is a separate TCP relay and a separate trust decision.

## ProxyCommand

`ProxyJump` is implemented on top of `ProxyCommand`-style stdio relaying. A custom `ProxyCommand` lets you use a transport that is not SSH:

```text
Host legacy-app
    HostName 10.20.30.40
    ProxyCommand ssh -W %h:%p deploy@bastion.example.com
```

`-W host:port` asks the SSH connection to forward stdio to a TCP destination. This is useful when the jump host does not support `ProxyJump` or when you need a custom path.

A custom command runs locally with your privileges. Treat it as code, not as configuration data.

## Agent forwarding is not required

The old pattern was:

```bash
ssh -A bastion
ssh db.internal
```

With agent forwarding, the bastion gets access to your local agent socket. A compromised bastion account can use your keys to authenticate to other hosts while your session is open. Root on the bastion can also access the forwarded socket.

`ProxyJump` avoids this: the final-server key is used locally, and the private key never goes to the bastion. If you must forward the agent, restrict the key with `from=` and `command=`, use a short agent lifetime and avoid shared accounts.

## Bastion policy

A useful bastion policy is narrow:

```text
# /etc/ssh/sshd_config on the bastion
AllowTcpForwarding local
PermitOpen db.internal:22 git.internal:22
AllowAgentForwarding no
X11Forwarding no
PermitTTY no
```

For a relay-only account, combine a forced command with `no-pty` and `permitopen` in `authorized_keys`. The account should not have a general shell.

Log:

- the outer login (user, source address, key or certificate);
- the channel type (`direct-tcpip`);
- the destination host and port;
- the byte counts and session duration.

The final server logs the inner login. Correlate the two by timestamp, addresses and user.

## SSH over TLS

Some networks block TCP 22 or inspect protocols aggressively. Running SSH inside TLS can make it look like HTTPS to a middlebox, but it does not make the connection anonymous or authorized. It may also violate the network owner’s policy.

Common designs:

| Design | How it works | Trade-off |
|---|---|---|
| `sslh` | Multiplexes SSH and HTTPS on one port by protocol detection | One public port; needs correct routing |
| `stunnel` | TLS terminator in front of sshd | Extra service and certificate management |
| HAProxy TCP/SNI | Routes TLS by SNI to an SSH-over-TLS terminator | Proxy must not terminate the SSH payload |
| `openssl s_client` ProxyCommand | Client wraps SSH in a TLS connection | Certificate verification must be configured correctly |
| `socat` | TLS wrapper | Flexible, easy to misconfigure |

A verified client-side example:

```text
Host lab-tls
    HostName ssh.example.com
    Port 443
    ProxyCommand openssl s_client -quiet -connect %h:%p -servername %h -verify_return_error
    IdentityFile ~/.ssh/id_ed25519_lab
```

`-verify_return_error` makes certificate verification failure fatal. Without verification, TLS only protects against passive observers; an active man-in-the-middle can terminate it.

Check:

- the certificate hostname matches the name you connect to;
- the trust store is the intended one;
- the TLS version and ciphers are current;
- the proxy does not log or modify the inner traffic;
- the network owner permits the transport.

SSH-over-TLS is still SSH. Host-key verification, user authentication and server policy all apply.

## What the bastion can and cannot see

| Data | Bastion can see | Bastion cannot see |
|---|---|---|
| Outer login identity | Yes | — |
| Destination host/port | Yes | — |
| Inner user identity | Usually not, unless it terminates the inner SSH | The inner encrypted payload |
| Inner commands | No | Yes, only if it is the final server |
| Inner host key | It can attempt a MITM, but the client should verify | — |
| File contents | No, unless the final server or a proxy terminates | End-to-end encryption |

A bastion that terminates the inner SSH is no longer a relay; it is a proxy with access to the session. Treat that as a different trust model.

## Troubleshooting a jump path

| Symptom | Check |
|---|---|
| `Permission denied` on the bastion | Bastion user, key, AllowUsers and host key |
| `channel open failed` | `AllowTcpForwarding`, `PermitOpen` and the destination |
| Inner host key prompt | Verify the final server fingerprint independently |
| Final server sees wrong source | It sees the bastion address; adjust policy or use a proxy protocol |
| Slow or hanging | MTU, keepalives, proxy timeouts, nested TCP buffers |
| Agent works only on bastion | Agent forwarding is disabled; use ProxyJump instead |

## Simulate it

- [Jump host — ProxyJump, nested transports and agent risk](#/sim/ssh-jump-host)
- [Reverse tunnel — ssh -R from behind NAT](#/sim/ssh-reverse-tunnel)

## References and further reading

- [ssh_config(5) — ProxyJump and ProxyCommand](https://man.openbsd.org/ssh_config)
- [ssh(1) — -J and -W](https://man.openbsd.org/ssh)
- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [sslh — protocol multiplexer](https://github.com/yrutschle/sslh)
- [stunnel — TLS wrapper](https://www.stunnel.org/)
- [HAProxy documentation](https://docs.haproxy.org/)

Next: [Local, remote and dynamic port forwarding](#/learn/ssh-06-port-forwarding).
