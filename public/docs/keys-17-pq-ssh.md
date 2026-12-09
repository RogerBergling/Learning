# Post-quantum SSH: sntrup761x25519 and mlkem768x25519

SSH has shipped hybrid key exchange for years: first with sntrup761, then with ML-KEM. It protects the session key from harvest-now-decrypt-later. Host-key signatures remain classical, and OpenSSH has not shipped ML-DSA host keys; the two migrations are separate.

> All versions, algorithms and outputs are simulated. Do not change production sshd without a tested rollback.

## Hybrid KEX names

| Algorithm | OpenSSH | Notes |
|---|---|---|
| `sntrup761x25519-sha512@openssh.com` | 9.0+ | NTRU Prime + X25519 hybrid |
| `mlkem768x25519-sha256` | 9.9+ | ML-KEM-768 + X25519 hybrid |
| `curve25519-sha256` | Modern | Classical-only fallback |
| `ecdh-sha2-nistp256` | Modern | Classical |

On OpenSSH 9.0–9.8, `mlkem768x25519-sha256` does not exist; including it in `KexAlgorithms` makes `sshd -t` fail. Use sntrup on those versions, or upgrade.

## Enable hybrid KEX

```text
# /etc/ssh/sshd_config
KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256
```

Validate and reload:

```bash
sshd -t
systemctl reload sshd
ssh -Q kex | grep -E 'mlkem|sntrup'
```

Client side:

```bash
ssh -Q kex
ssh -vvv user@host 2>&1 | grep -i 'kex: algorithm'
```

A modern client will negotiate the first mutually supported algorithm in the negotiated order. Keep a classical fallback for older clients.

## What it protects

Hybrid KEX protects the **session key**:

- recorded SSH traffic is not decryptable by a future quantum computer that breaks only the classical component;
- the hybrid remains secure if either component holds;
- it does not change user authentication or host-key signatures.

## What it does not protect

- Host-key signatures (`ssh-ed25519`, ECDSA, RSA) remain classical.
- User signatures (keys/certificates) remain classical.
- The SSH CA signature remains classical.
- The server’s identity proof is still a classical signature.

OpenSSH has not shipped ML-DSA host keys or user keys. FIDO2 keys are classical too.

## Verification

```bash
ssh -Q kex | grep -E 'mlkem|sntrup'
sshd -T | grep -i kexalgorithms
ssh -vvv user@host 2>&1 | grep -E 'kex: algorithm|host key algorithm'
```

On the server:

```bash
sshd -T | grep -E 'kexalgorithms|hostkeyalgorithms|pubkeyacceptedalgorithms'
```

Check the actual negotiated algorithm, not just the config.

## Compatibility

- Older clients may not support hybrid KEX; keep `curve25519-sha256`.
- Some appliances/firmware regenerate `sshd_config`; use vendor-supported settings.
- A middlebox may inspect or limit handshake size; test the path.
- Performance impact is usually small; measure on constrained devices.

## Policy example

```text
KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256
Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com
MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com
HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256
```

Do not remove all classical KEX until every required client supports hybrid and you have a tested fallback/rollback.

## Simulate it

- [Hybrid SSH negotiation](#/sim/keys-ssh-pq)
- [Post-quantum migration](#/sim/keys-pq-migration)

## References and further reading

- [OpenSSH post-quantum](https://www.openssh.com/pq.html)
- [OpenSSH 9.9 release notes](https://www.openssh.com/txt/release-9.9)
- [OpenSSH 9.0 release notes](https://www.openssh.com/txt/release-9.0)
- [RFC 4253 — SSH transport](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 9142 — SSH KEX algorithms](https://www.rfc-editor.org/rfc/rfc9142)
- [key-scanner — SSH PQC](https://github.com/RogerBergling/key-scanner#post-quantum-readiness-tls-and-ssh)

Next: [Post-quantum certificates: ML-DSA, composites and trust-anchor migration](#/learn/keys-18-pq-certificates).
