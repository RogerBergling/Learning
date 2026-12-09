# OpenSSH key anatomy: private format, KDF, agent and FIDO2

OpenSSH has its own key and certificate formats. They are not PKCS#8 or X.509, and a “key” in `~/.ssh` is a container with metadata, encryption parameters and a private section. Understanding the container explains passphrases, permissions, agent behaviour and conversion.

> All keys, fingerprints and files are simulated. Do not paste a real private key into a browser, chat or issue tracker.

## Public key blob

An `authorized_keys` line is:

```text
[options] key_type base64_blob [comment]
```

The base64 blob is a sequence of SSH strings:

| Key type | Blob fields |
|---|---|
| `ssh-ed25519` | type, 32-byte public key |
| `ecdsa-sha2-nistp256` | type, curve name, Q point |
| `ssh-rsa` | type, e, n |
| `sk-ssh-ed25519@openssh.com` | type, public key, application |
| `sk-ecdsa-sha2-nistp256@openssh.com` | type, curve, Q, application |

The comment is not authenticated by the key. It is metadata and may leak an email address or host name.

Fingerprint:

```text
SHA256:base64(SHA-256(blob))
```

`ssh-keygen -lf` prints the SHA-256 fingerprint; `-E md5` prints the legacy MD5 form.

## Private key container

An OpenSSH private key file begins with:

```text
-----BEGIN OPENSSH PRIVATE KEY-----
```

The decoded structure is:

```text
"openssh-key-v1\0"
string  ciphername
string  kdfname
string  kdfoptions
uint32  number_of_keys
string  public_key_blob
string  encrypted_private_section
```

Typical unencrypted key:

```text
ciphername = "none"
kdfname    = "none"
kdfoptions = ""
```

Typical encrypted key:

```text
ciphername = "aes256-ctr" or "chacha20-poly1305@openssh.com"
kdfname    = "bcrypt"
kdfoptions = string salt + uint32 rounds
```

The private section is encrypted with a key derived from the passphrase. For `bcrypt`, OpenSSH uses the bcrypt KDF with a salt and rounds (the `-a` option in `ssh-keygen`). For AEAD ciphers, the tag protects the section.

The decrypted private section contains:

```text
uint32 checkint1
uint32 checkint2
private key fields (type-specific)
string comment
padding
```

The check integers must match. The padding brings the section to the cipher block size and makes truncation/tampering visible.

## Why `ssh-keygen -p` works

`ssh-keygen -p` decrypts the private section with the old passphrase, re-encrypts it with the new passphrase and writes a new container. The public key and fingerprint do not change.

This also means:

- a copied private key remains valid after a passphrase change;
- passphrase change does not revoke the key;
- file permissions and agent contents are separate controls.

## Agent protocol

`ssh-agent` listens on a Unix socket (`SSH_AUTH_SOCK`). The client sends messages such as:

| Message | Purpose |
|---|---|
| `SSH_AGENTC_REQUEST_IDENTITIES` | List loaded keys |
| `SSH_AGENTC_SIGN_REQUEST` | Sign a challenge with a key |
| `SSH_AGENTC_ADD_IDENTITY` | Load a key |
| `SSH_AGENTC_REMOVE_IDENTITY` | Remove a key |
| `SSH_AGENTC_REMOVE_ALL_IDENTITIES` | Clear the agent |

The agent returns signatures, not private keys. The socket is therefore a credential: anyone who can talk to it can use the loaded keys.

`ssh-add -t 8h` sets a lifetime; `ssh-add -c` asks for confirmation where supported; `ssh-add -D` removes all keys.

## FIDO2 / security-key keys

OpenSSH 8.2+ supports FIDO2 authenticators:

```text
sk-ssh-ed25519@openssh.com
sk-ecdsa-sha2-nistp256@openssh.com
```

The private key operation happens on the token. The file in `~/.ssh` is a key handle. `-O verify-required` requires a PIN/user gesture; `-O resident` creates a discoverable credential that can be recovered with `ssh-keygen -K`.

FIDO2 protects the user key against extraction and remote use without the token, but:

- it does not make the SSH signature post-quantum;
- it does not protect a compromised host while the token is inserted and touched;
- recovery requires a second enrolled token or offline key.

## Host keys

Host keys use the same public-key blob format but are stored on the server:

```text
/etc/ssh/ssh_host_ed25519_key
/etc/ssh/ssh_host_ed25519_key.pub
```

The client stores the public key in `known_hosts` or trusts a host CA. Host key rotation requires clients to learn the new key through a trusted channel or host certificate.

## Key generation commands

```bash
ssh-keygen -t ed25519 -a 100 -C "device-label" -f ~/.ssh/id_ed25519
ssh-keygen -t ecdsa -b 256 -a 100 -C "device-label" -f ~/.ssh/id_ecdsa
ssh-keygen -t rsa -b 4096 -a 100 -C "legacy" -f ~/.ssh/id_rsa
ssh-keygen -t ed25519-sk -O verify-required -C "yubikey" -f ~/.ssh/id_ed25519_sk
```

`-a` is the KDF rounds for the private-key passphrase, not the cryptographic key size.

## Permissions

| Path | Mode |
|---|---|
| `~/.ssh` | `0700` |
| private key | `0600` |
| public key | `0644` |
| `authorized_keys` | `0600`/`0644`, owner-only write |
| `known_hosts` | `0644`/`0600` |

OpenSSH refuses unsafe private-key permissions. Do not “fix” a key by making it world-readable.

## Simulate it

- [Entropy and key generation](#/sim/keys-entropy-keygen)
- [SSH authentication and signatures](#/sim/keys-ssh-auth)
- [HSM and agent custody](#/sim/keys-hsm-agent)

## References and further reading

- [OpenSSH PROTOCOL.key](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.key)
- [OpenSSH PROTOCOL.agent](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.agent)
- [ssh-keygen(1)](https://man.openbsd.org/ssh-keygen)
- [ssh-agent(1)](https://man.openbsd.org/ssh-agent)
- [RFC 4716 — SSH public key file format](https://www.rfc-editor.org/rfc/rfc4716)
- [OpenSSH FIDO/U2F support](https://www.openssh.com/txt/release-8.2)

Next: [SSH authentication in depth: transport, KEX, host keys and user signatures](#/learn/keys-06-ssh-auth-in-depth).
