# Keys, agents and public-key authentication

Public-key authentication is a proof of possession, not a transfer of a secret. The private key stays on the client; the server stores only the public key or a CA signature. Understanding the signature exchange explains why copying private keys is both unnecessary and dangerous.

> All keys and fingerprints in this track are simulated documentation values. Never use a teaching key on a real system.

## The key pair

A key pair has two mathematical halves:

- the **private key** signs data and must remain secret;
- the **public key** verifies signatures and can be published.

During authentication the server sends a challenge bound to the session. The client signs it with the private key. The server verifies the signature with the public key it authorized. The private key never crosses the network.

A passphrase encrypts the private key at rest. It protects a stolen key file; it does not replace file permissions or endpoint security.

## Key types

| Type | Typical use | Notes |
|---|---|---|
| Ed25519 | Modern default | Small, fast, strong; supported by current OpenSSH |
| ECDSA | Compatibility | NIST curves; acceptable but less preferred than Ed25519 |
| RSA | Legacy compatibility | Use at least 3072 bits and `rsa-sha2-256/512` signatures |
| DSA | Legacy | Deprecated; do not create new DSA keys |
| FIDO/U2F (`sk-ssh-ed25519@openssh.com`) | Hardware-backed user keys | Requires touch; phishing-resistant |
| SSH certificate | Short-lived, CA-issued | The public key plus CA signature and constraints |

OpenSSH negotiates the signature algorithm separately from the key type. An RSA key can use `rsa-sha2-512`, which is stronger than the old `ssh-rsa` SHA-1 signature. Disable `ssh-rsa` where possible; it refers to the SHA-1 signature algorithm, not to RSA keys in general.

## Create a key

```bash
ssh-keygen -t ed25519 -a 64 -C "lab@example.com" -f ~/.ssh/id_ed25519_lab
```

Options:

- `-t ed25519` selects the key type.
- `-a 64` sets the KDF rounds for passphrase protection.
- `-C` adds a comment, useful for inventory, not authentication.
- `-f` sets the output path.

For RSA compatibility:

```bash
ssh-keygen -t rsa -b 4096 -a 64 -C "legacy-app@example.com" -f ~/.ssh/id_rsa_legacy
```

Inspect keys without exposing private material:

```bash
ssh-keygen -lf ~/.ssh/id_ed25519_lab.pub
ssh-keygen -y -f ~/.ssh/id_ed25519_lab > /tmp/public-copy.pub   # requires the passphrase
```

`ssh-keygen -y` reads the private key and prints the public half. Do not run it in a shared shell or paste the output into a public place if the comment contains internal information.

## File permissions

OpenSSH refuses private keys that are readable by group or others. Typical modes:

| Path | Mode | Owner |
|---|---|---|
| `~/.ssh` | `0700` | the user |
| `~/.ssh/id_*` (private) | `0600` | the user |
| `~/.ssh/id_*.pub` | `0644` | the user |
| `~/.ssh/authorized_keys` | `0600` or `0644` | the account, not group/world writable |
| `~/.ssh/known_hosts` | `0644` or `0600` | the user |
| `~/.ssh/config` | `0600` or `0644` | the user |

The exact checks vary by OpenSSH version and by `StrictModes` on the server. The safe rule is: only the owner can write, and only the owner can read private keys.

## authorized_keys is more than a key list

A server-side `~/.ssh/authorized_keys` can attach options to each key:

```text
restrict,command="/usr/local/bin/backup",from="198.51.100.0/24" ssh-ed25519 AAAAC3Nza... backup@example.com
```

Common options:

| Option | Effect |
|---|---|
| `restrict` | Disable most forwarding, PTY and agent features |
| `command="..."` | Force a command; the requested command is ignored |
| `from="..."` | Restrict source addresses |
| `no-pty` | Refuse PTY allocation |
| `no-port-forwarding` | Refuse TCP forwarding |
| `no-agent-forwarding` | Refuse agent forwarding |
| `no-X11-forwarding` | Refuse X11 forwarding |
| `permitopen="host:port"` | Limit remote forwarding destinations |
| `principals="..."` | Map a certificate to principals (certificate context) |
| `expiry-time="YYYYMMDD"` | Make the entry expire |

A forced command is a common pattern for backup, deployment and tunnel keys. It turns a general SSH credential into a narrow, auditable action.

## ssh-agent

The agent holds decrypted private keys and performs signatures over a local socket (`SSH_AUTH_SOCK`). The keys are not exported to the client process.

```bash
eval "$(ssh-agent -s)"
ssh-add -t 8h ~/.ssh/id_ed25519_lab
ssh-add -l
ssh-add -D
```

- `-t 8h` sets a maximum lifetime for the loaded key.
- `-c` asks for confirmation before each use (where supported).
- `-D` removes all keys from the agent.
- `-l` lists fingerprints, not private material.

The agent socket is a credential. Anyone who can access it may be able to use the loaded keys. Protect the socket, avoid shared accounts and do not forward the agent to a host you do not trust.

## Agent forwarding

`ForwardAgent yes` or `ssh -A` exposes the local agent socket on the remote host. A process with access to that socket can sign with your keys while the session is open, even if it cannot read the private key.

Risks:

- a compromised remote account can authenticate to other systems as you;
- a root user on the remote host can use the forwarded agent;
- the forwarding socket can outlive your intended session if cleanup fails.

Prefer `ProxyJump` for reaching private hosts. If agent forwarding is genuinely required, restrict the key with `from=` and `command=`, and keep the agent lifetime short.

## Key rotation

Rotate keys when:

- a device is lost or replaced;
- a staff member leaves;
- a key may have been exposed in a backup, log or repository;
- the algorithm or key size is no longer acceptable.

A safe rotation:

1. generate the new key on the client;
2. add the new public key to `authorized_keys` (or issue a certificate);
3. verify the new key works in a separate session;
4. remove the old key;
5. verify the old key no longer works;
6. update inventory and monitoring.

Do not remove the old key before the new one is proven. That is how a rotation becomes an outage.

## Certificates instead of key sprawl

At scale, copying public keys into every `authorized_keys` file does not scale and leaves stale access. An SSH certificate authority signs user public keys with:

- a principal (account name);
- a validity window;
- critical options such as `force-command` or `source-address`;
- a serial number for audit and revocation.

The server trusts the CA public key once via `TrustedUserCAKeys`. It no longer needs a per-user entry for every host. The [certificate chapter](#/learn/ssh-08-certificates) covers the workflow.

## Home user checklist

- One key per device, not one key copied everywhere.
- A passphrase on every private key, stored in an agent with a lifetime.
- `IdentitiesOnly yes` for predictable key selection.
- Back up the *public* key list and the recovery method, not the private key in cloud notes.
- Remove old keys from `authorized_keys` when a device is retired.

## Advanced administrator checklist

- Inventory keys by fingerprint, owner, device and purpose.
- Prefer short-lived certificates over static `authorized_keys`.
- Restrict keys with `from=`, `command=`, `permitopen=` and `restrict`.
- Monitor authentication by key fingerprint or certificate serial.
- Test revocation and rotation before an incident forces them.

## Simulate it

- [First connection — public-key auth and agent signing](#/sim/ssh-first-connection)
- [SSH certificates — CA, principals and short-lived access](#/sim/ssh-certificates)

## References and further reading

- [RFC 4252 — The SSH Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)
- [RFC 4253 — The SSH Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 8709 — Ed25519 and Ed448 Public Key Algorithms for SSH](https://www.rfc-editor.org/rfc/rfc8709)
- [RFC 8332 — Use of RSA Keys with SHA-256 and SHA-512](https://www.rfc-editor.org/rfc/rfc8332)
- [OpenSSH ssh-keygen manual](https://man.openbsd.org/ssh-keygen)
- [OpenSSH PROTOCOL.key](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.key)
- [NIST SP 800-57 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)

Next: [Host keys, known_hosts and man-in-the-middle defence](#/learn/ssh-04-host-keys-known-hosts).
