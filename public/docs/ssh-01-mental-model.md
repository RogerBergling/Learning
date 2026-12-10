# SSH mental model: transport, authentication and channels

SSH is not one protocol. It is a family of protocols layered on top of a TCP connection, defined across RFC 4251 (architecture), RFC 4252 (user authentication), RFC 4253 (transport) and RFC 4254 (connection). If you can name the layer where a failure happens, you can diagnose most SSH problems without guessing.

> Every key, fingerprint, host, packet and session in this track is simulated. No connection is made and no real credential exists. Addresses use RFC 5737 documentation ranges and names use RFC 2606 documentation domains.

## The three layers

| Layer | Runs on | Answers | Main RFC |
|---|---|---|---|
| Transport | TCP | How are bytes encrypted? Which algorithms? Is the server who it claims to be? | 4253 |
| User authentication | Transport | Which user is this, and can they prove it? | 4252 |
| Connection | User auth | What does the authenticated user want to do — shell, exec, subsystem, forward? | 4254 |

The transport layer is established first. It performs the version exchange, algorithm negotiation and key exchange, then authenticates the server with its host key. Only after that can user authentication happen. Only after user authentication can the connection layer open channels.

This order is why a “Permission denied (publickey)” message is good news for the network: TCP, KEX and host verification already succeeded.

## Version exchange

Both sides send an identification string before encryption:

```text
SSH-2.0-OpenSSH_9.8
```

The `SSH-2.0-` prefix identifies the protocol version, not the software version. The rest is free-form and usually names the implementation. It is sent in clear text, which makes it useful for inventory and for attackers.

The server may send other lines before its identification string. Clients must ignore them until the `SSH-` line. This is why banners and welcome messages sometimes appear in captures.

A timeout before the version exchange is a network, firewall, proxy or listener problem. A reset can be a TCP wrapper, fail2ban, a load balancer or a service that is not sshd. An authentication error comes much later.

## The binary packet

After key exchange, every packet is encrypted and integrity-protected. The packet contains:

| Field | Purpose |
|---|---|
| `packet_length` | Length of the encrypted payload plus padding |
| `padding_length` | Random padding length |
| `payload` | The actual message, such as `SSH_MSG_CHANNEL_DATA` |
| `random padding` | Aligns and obscures the packet |
| `MAC` | Integrity protection, or implicit with AEAD ciphers |

Sequence numbers are implicit and increment for every packet. A missed or reordered packet fails the MAC check and terminates the connection. SSH runs over TCP because it needs a reliable, ordered byte stream.

Modern ciphers such as `chacha20-poly1305@openssh.com` and `aes256-gcm@openssh.com` are AEAD: encryption and integrity in one construction. Older configurations may use separate encrypt-then-MAC algorithms.

## Key exchange

The client and server each send `SSH_MSG_KEXINIT` with ordered lists:

- key exchange algorithms (`curve25519-sha256`, `sntrup761x25519-sha512@openssh.com`, …)
- host key algorithms (`ssh-ed25519`, `rsa-sha2-512`, …)
- encryption ciphers (`chacha20-poly1305@openssh.com`, `aes256-gcm@openssh.com`, …)
- MAC algorithms (for non-AEAD ciphers)
- compression methods

The first mutually supported algorithm in the negotiated order wins. A mismatch produces a clear client error before user authentication, for example:

```text
Unable to negotiate with 203.0.113.10 port 22: no matching key exchange method found.
```

The exchange produces a shared secret and an exchange hash. The server signs the exchange hash with its host private key. The client verifies that signature with the host public key it trusts. This is the server authentication step.

The first exchange also derives the session identifier. Rekeying later reuses the session identifier for key derivation but creates new keys.

## Host authentication is not user authentication

These are two separate trust decisions:

| Question | Answered by | Stored or checked where |
|---|---|---|
| Is this really the server? | Host key or host certificate | `known_hosts`, host CA |
| Is this really the user? | Public key, certificate, password or other method | `authorized_keys`, CA, PAM, directory |

A valid host key says nothing about whether the user may log in. A valid user key says nothing about whether the server is genuine. Both checks are required.

This distinction explains two common mistakes:

- disabling host-key checking because “the key is new”;
- assuming a user key that works on one account is authorized on another.

## User authentication

The server advertises methods that can continue, for example `publickey` or `password`. The client tries methods in its configured order.

With public-key authentication:

1. The client offers a public key.
2. The server says whether that key is acceptable.
3. The client signs a challenge with the private key.
4. The server verifies the signature and applies account policy.

The private key never crosses the network. `ssh-agent` can hold decrypted keys and perform the signature on request. A hardware token can require a physical touch.

Password and keyboard-interactive authentication send the secret inside the encrypted transport. They are not inherently plaintext on the wire, but they are still weaker than keys because they can be guessed, reused and phished. Prefer keys or certificates, and disable password methods unless a deliberate MFA design needs them.

## The connection layer

Once authenticated, the client can open multiple channels over one transport:

| Channel type | Used for |
|---|---|
| `session` | Shell, exec command, subsystem (SFTP, NETCONF, …) |
| `direct-tcpip` | Local forward (`-L`) and dynamic SOCKS (`-D`) |
| `forwarded-tcpip` | Remote forward (`-R`) |
| `auth-agent@openssh.com` | Agent forwarding |

Each channel has its own flow-control window. Opening a channel is a request; the server can refuse it based on policy.

A session channel can request:

- a PTY (`pty-req`);
- a shell (`shell`);
- a single command (`exec`);
- a subsystem (`subsystem`);
- environment variables (`env`);
- window changes (`window-change`).

`ssh host` asks for a shell and a PTY. `ssh host command` asks for `exec` without a PTY by default. `ssh -t host command` forces a PTY. `scp` and `sftp` use subsystems, not an interactive shell.

## What the server sees

The server does not see:

- your local config file;
- your private key;
- the contents of other channels;
- the plaintext of a forwarded TLS session unless it terminates that TLS.

The server does see:

- the source address and port;
- the negotiated algorithms;
- the host key it presented;
- the user name and authentication method;
- the key fingerprint or certificate serial;
- the channel types and destinations;
- the commands, PTY size and session duration (subject to logging).

The client does not see the server’s `sshd_config`, PAM policy or account state. That is why troubleshooting needs both sides.

## Home user versus advanced administrator

At home, the useful mental model is:

```text
my laptop --TCP 22--> my server
```

Check the address, the host key, the user and the key. If it fails, read the client verbose output and the server log.

In an organisation, the same protocol crosses bastions, load balancers, proxies and certificate authorities. The questions become:

- Which hop authenticated which host key?
- Which CA issued the user and host certificates?
- Which policy applies to this user, source address and channel type?
- Which logs prove the session and the authorization decision?
- Can a stolen key be revoked before it expires?

The protocol is the same. The trust boundaries are not.

## Simulate it

- [First connection — KEX, host key and public-key auth](#/sim/ssh-first-connection)
- [Troubleshooting SSH — separate TCP, KEX, host key and auth](#/sim/ssh-troubleshoot)

## References and further reading

- [RFC 4251 — The Secure Shell (SSH) Protocol Architecture](https://www.rfc-editor.org/rfc/rfc4251)
- [RFC 4252 — The SSH Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)
- [RFC 4253 — The SSH Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 4254 — The SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [RFC 5656 — SSH Transport Layer Encryption Modes](https://www.rfc-editor.org/rfc/rfc5656)
- [RFC 8308 — Extension Negotiation in SSH](https://www.rfc-editor.org/rfc/rfc8308)
- [OpenSSH manual pages](https://man.openbsd.org/ssh)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)

Next: [ssh_config: patterns, precedence and Match](#/learn/ssh-02-config-precedence).
