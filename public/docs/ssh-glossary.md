# SSH glossary

Every term used in the SSH track, in one place. Each entry is a short operational definition, not a full manual.

## Protocol and transport

**SSH** — Secure Shell. A protocol family for encrypted remote login, command execution, file transfer and TCP forwarding.

**Transport layer** — The SSH layer that performs version exchange, algorithm negotiation, key exchange, encryption and host authentication (RFC 4253).

**User authentication layer** — The SSH layer that proves the user’s identity to the server (RFC 4252).

**Connection layer** — The SSH layer that multiplexes channels such as shells, commands, subsystems and forwards (RFC 4254).

**Version exchange** — The initial clear-text identification strings, for example `SSH-2.0-OpenSSH_9.8`.

**KEX** — Key exchange. The process that derives shared session keys and produces the exchange hash.

**KEXINIT** — The message carrying each side’s ordered algorithm lists.

**Exchange hash** — A hash of the handshake transcript, signed by the server host key.

**Session ID** — The identifier derived from the first key exchange; used for key derivation and rekeying.

**Rekey** — Replacing the transport keys after a volume, time or packet limit.

**AEAD** — Authenticated Encryption with Associated Data. A cipher mode that provides confidentiality and integrity in one construction, such as AES-GCM or ChaCha20-Poly1305.

**MAC** — Message Authentication Code. Integrity protection for non-AEAD cipher suites.

**Sequence number** — An implicit per-packet counter in the SSH binary packet; reordering or loss breaks the MAC.

**Channel** — A logical stream inside the connection layer, such as a session or a forwarded TCP connection.

**Window** — Per-channel flow control that limits unacknowledged data.

## Keys and authentication

**Public key authentication** — Proving possession of a private key by signing a challenge; the server verifies with the public key.

**Private key** — The secret half of a key pair. It signs and must never be copied to a server or repository.

**Public key** — The shareable half used to verify signatures.

**Fingerprint** — A short hash of a public key, used for comparison and inventory.

**Passphrase** — A secret that encrypts a private key at rest.

**ssh-agent** — A local process that holds decrypted keys and performs signatures over `SSH_AUTH_SOCK`.

**Agent forwarding** — Exposing the local agent socket to a remote host. Convenient and risky.

**`authorized_keys`** — Per-account file listing public keys or certificates allowed to authenticate, optionally with restrictions.

**`known_hosts`** — Client trust store for host keys and host certificate authorities.

**Host key** — The server’s key pair, used to authenticate the server to the client.

**Host certificate** — A host public key signed by a host CA, with names and validity.

**User certificate** — A user public key signed by a user CA, with principals, validity and options.

**Principal** — A name a certificate may claim, usually an account or host name.

**CA** — Certificate Authority. The key pair that signs user or host certificates.

**Critical option** — A certificate constraint the server must enforce, such as `force-command` or `source-address`.

**Extension** — A certificate capability that may be optional, such as `permit-pty`.

**KRL** — Key Revocation List. A signed list of revoked keys or certificates.

**FIDO/U2F key** — A hardware-backed SSH key that requires a user gesture and optionally a PIN.

**`IdentitiesOnly`** — Client option that offers only configured keys instead of every agent key.

## Configuration and files

**`ssh_config`** — Client configuration file. System and user files are merged with pattern and first-value rules.

**`sshd_config`** — Server configuration file. Includes, Match blocks and defaults determine the effective policy.

**`Match`** — Conditional configuration block based on user, host, address, group or local command.

**`Host`** — Client pattern block selector.

**`ProxyJump`** — Client option that relays an SSH connection through one or more jump hosts.

**`ProxyCommand`** — Custom local command that provides a stdio transport for SSH.

**`sshd -t`** — Syntax and key-file validation for the server configuration.

**`sshd -T`** — Print the effective server configuration after includes and Match evaluation.

**`ssh -G`** — Print the effective client configuration without connecting.

**StrictModes** — Server check that home directories and key files have safe ownership and permissions.

## Access and forwarding

**Bastion / jump host** — A controlled entry point into a private network.

**Local forward (`-L`)** — The client listens; connections are forwarded through the server to a destination.

**Remote forward (`-R`)** — The server listens; connections are forwarded back to the client.

**Dynamic forward (`-D`)** — The client exposes a SOCKS proxy; destinations are chosen per connection.

**`-W`** — Relay a single stdio connection to a TCP destination through SSH.

**GatewayPorts** — Server policy controlling whether remote forwards may bind non-loopback addresses.

**PermitOpen** — Server allow-list of destinations for forwarding.

**PermitListen** — Server allow-list of remote-forward listeners.

**AllowTcpForwarding** — Server policy enabling or disabling TCP forwarding.

**ExitOnForwardFailure** — Client option that makes a failed forward fatal instead of silent.

**ControlMaster / ControlPath / ControlPersist** — OpenSSH connection multiplexing.

**Keepalive** — A periodic probe (`ServerAliveInterval`, `ClientAliveInterval`) used to detect a dead peer.

## Operations and security

**Trust on first use (TOFU)** — Accepting a host key on first connection and pinning it afterward.

**MITM** — Man-in-the-middle. An attacker intercepting or altering a connection.

**Least privilege** — Granting only the access needed for the task; in SSH, via accounts, keys, certificates and server policy.

**Break-glass access** — A documented, controlled emergency access path.

**Attribution** — Knowing which person or workload performed an action, usually through unique accounts, keys or certificate serials.

**Audit trail** — Timestamped records of authentication, authorization and session activity.

**Key rotation** — Replacing a key or certificate before or after compromise, with a verified transition.

**Revocation** — Invalidating a key or certificate before its natural expiry.

**Hardening** — Reducing attack surface and enforcing policy: no root login, no passwords, narrow forwarding, strong algorithms, monitored logs.

**Algorithm policy** — The allow-list of KEX, host-key, cipher and MAC algorithms.

**Post-quantum KEX** — A hybrid key exchange such as `sntrup761x25519-sha512@openssh.com` that combines classical and post-quantum secrecy.

**SSH over TLS** — Carrying SSH inside a TLS connection, often through `sslh`, `stunnel`, HAProxy or `openssl s_client`. It does not replace SSH authentication or authorization.

## Simulate it

- [First connection](#/sim/ssh-first-connection)
- [Jump host](#/sim/ssh-jump-host)
- [Local forwarding](#/sim/ssh-local-forward)
- [Reverse tunnel](#/sim/ssh-reverse-tunnel)
- [SSH certificates](#/sim/ssh-certificates)
- [Troubleshooting](#/sim/ssh-troubleshoot)

## References and further reading

- [RFC 4251 — SSH Protocol Architecture](https://www.rfc-editor.org/rfc/rfc4251)
- [RFC 4252 — SSH Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)
- [RFC 4253 — SSH Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [OpenSSH manual pages](https://man.openbsd.org/ssh)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
