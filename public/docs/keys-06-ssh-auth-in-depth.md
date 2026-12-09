# SSH authentication in depth: transport, KEX, host keys and user signatures

SSH separates transport security, server authentication, user authentication and connection multiplexing. Each layer has its own keys and signatures. A failure in one layer produces a very different error from a failure in another.

> All host names, keys, hashes and messages are simulated. No SSH connection is made.

## Layer 1: version exchange

```text
client -> SSH-2.0-OpenSSH_9.8\r\n
server -> SSH-2.0-OpenSSH_9.8\r\n
```

The identification string is unencrypted. It selects the protocol version and often reveals the implementation. Lines before the `SSH-` line are allowed but ignored.

## Layer 2: KEXINIT and algorithm negotiation

Both sides send ordered lists:

- key exchange algorithms (`curve25519-sha256`, `sntrup761x25519-sha512@openssh.com`, `mlkem768x25519-sha256`, …);
- host key algorithms (`ssh-ed25519`, `rsa-sha2-512`, …);
- ciphers (`chacha20-poly1305@openssh.com`, `aes256-gcm@openssh.com`, …);
- MACs (for non-AEAD ciphers);
- compression.

The first mutually supported algorithm according to the negotiated preference wins. A mismatch fails before user authentication.

## Layer 3: key exchange

For a finite-field or elliptic-curve DH:

```text
client ephemeral key pair -> public value
server ephemeral key pair -> public value
shared secret = DH(client private, server public) = DH(server private, client public)
```

The exchange hash covers:

- version strings,
- KEXINIT payloads,
- host key blob,
- ephemeral public values,
- the shared secret.

The server signs the exchange hash with its **host private key**. The client verifies the signature with the host public key it trusts. This authenticates the server.

With a KEM (including hybrid PQC), the shared secret comes from the KEM instead of DH, but the transcript and host-key signature still bind the exchange.

## Layer 4: NEWKEYS

Both sides send `SSH_MSG_NEWKEYS`. After that, all packets use the negotiated keys. The session identifier is derived from the first exchange and is used for key binding and rekeying.

## Layer 5: service request

The client requests the `ssh-userauth` service. The server accepts or rejects.

## Layer 6: user authentication

The server advertises methods: `publickey`, `password`, `keyboard-interactive`, `hostbased`, `gssapi-with-mic`, etc.

Public-key authentication:

```text
1. client -> server: user, service, method=publickey, algorithm, public key blob
2. server -> client: PK_OK if the key is acceptable (or failure)
3. client -> server: same request + signature over the session/ challenge
4. server: verify signature, authorized_keys, certificate, account policy
5. server -> client: success
```

The private key never leaves the client/agent. The signature is over a session-bound value, so a captured signature cannot be replayed on another session.

The server then checks:

- `authorized_keys` entry or certificate;
- `from=`, `command=`, `restrict`, `permitopen=`, `principals=`;
- `AllowUsers`/`AllowGroups`/`Match`;
- account state, PAM, shell, home permissions;
- SELinux/AppArmor/container policy.

A valid signature is not the same as an allowed login.

## Host-key verification

The client verifies the host key against:

- `known_hosts` (plain or hashed);
- a host certificate (`@cert-authority`);
- a pinned fingerprint (tools/automation).

A mismatch is a hard stop. `StrictHostKeyChecking=no` removes the main MITM defence.

## Certificates

An SSH user certificate is a signed public key with:

- serial;
- type (user/host);
- key ID;
- principals;
- validity;
- critical options;
- extensions;
- CA signature.

The server trusts the CA via `TrustedUserCAKeys`; the principal must map to the account. A certificate is still useless without the private key.

## Rekeying

SSH rekeys after a volume/time limit. Rekeying derives new keys but keeps the session identifier. A rekey failure can look like a network reset; read `ssh -vvv` for `SSH2_MSG_KEXINIT`.

## Algorithm policy

Modern OpenSSH defaults are strong. A hardened policy:

```text
KexAlgorithms curve25519-sha256,mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com
Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com
MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com
HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256
PubkeyAcceptedAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256,sk-ssh-ed25519@openssh.com
```

Do not copy a list without testing your clients. A legacy client may require `ssh-rsa` (SHA-1), which is a risk decision, not a default.

## Agent signing

The client sends the challenge to the agent via `SSH_AUTH_SOCK`. The agent signs with the loaded private key. The agent does not expose the private key, but the socket is a credential. Use agent lifetimes, confirmation and no forwarding to untrusted hosts.

## Simulate it

- [SSH authentication and signatures](#/sim/keys-ssh-auth)
- [SSH certificates](#/sim/keys-ssh-certificates)

## References and further reading

- [RFC 4251 — SSH architecture](https://www.rfc-editor.org/rfc/rfc4251)
- [RFC 4252 — SSH authentication](https://www.rfc-editor.org/rfc/rfc4252)
- [RFC 4253 — SSH transport](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 4254 — SSH connection](https://www.rfc-editor.org/rfc/rfc4254)
- [RFC 8332 — RSA SHA-2](https://www.rfc-editor.org/rfc/rfc8332)
- [RFC 8709 — Ed25519 in SSH](https://www.rfc-editor.org/rfc/rfc8709)
- [OpenSSH PROTOCOL.certkeys](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.certkeys)

Next: [SSH certificates at scale: CA, principals, options and revocation](#/learn/keys-07-ssh-ca).
