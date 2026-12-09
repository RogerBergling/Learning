# The cryptographic model: goals, entropy and security levels

Cryptography is not a list of algorithms. It is a set of guarantees under a threat model, built from randomness, keys, primitives and protocols. If any layer is wrong, the others do not save you.

> Every key, certificate, byte count and command output in this track is simulated. No real key is generated and no endpoint is contacted.

## The guarantees

| Goal | Question | Typical mechanism |
|---|---|---|
| Confidentiality | Can anyone else read it? | AEAD encryption |
| Integrity | Can it change without detection? | AEAD, MAC, signature |
| Authenticity | Who created it? | Signature, MAC, certificate |
| Non-repudiation | Can the signer deny it later? | Signature with protected key |
| Freshness | Is this an old replay? | Nonce, timestamp, sequence, session ID |
| Forward secrecy | Does later key compromise expose old sessions? | Ephemeral DH/ECDH |
| Post-quantum security | Does a future quantum computer break it? | ML-KEM, ML-DSA, SLH-DSA |

A protocol must state which guarantees it provides. TLS provides confidentiality, integrity and server authentication, but not non-repudiation. SSH provides session confidentiality and server/user authentication, but not a legal signature. A certificate proves a binding; it does not prove the endpoint is trustworthy.

## Threat model first

Ask:

- Who is the attacker: network, cloud provider, insider, stolen laptop, compromised CA?
- What can they observe, modify, replay or delete?
- How long must the data stay secret?
- What happens if a private key leaks?
- Is the endpoint authenticated by a CA, a pinned key, a host key or a user decision?
- What is the recovery path if the key is lost or revoked?

A threat model that ignores “record now, decrypt later” will choose classical-only key exchange. A threat model that ignores endpoint compromise will overvalue a long certificate lifetime.

## Entropy and randomness

All security depends on unpredictable random bits. Two different needs:

| Need | Example | Requirement |
|---|---|---|
| Seeds / long-term keys | RSA, ECDSA, Ed25519, CA keys | High-quality CSPRNG, sufficient entropy at generation |
| Per-message values | ECDSA nonce, TLS IV, salt | Unique/unpredictable, never reused |

The operating system CSPRNG (`getrandom`, `/dev/urandom`, `BCryptGenRandom`, `SecRandomCopyBytes`) is the normal source. A deterministic random bit generator (DRBG) expands a seed; NIST SP 800-90A defines approved constructions.

Do not use:

- timestamps, process IDs or `rand()` for keys;
- a nonce twice with the same key in AES-GCM or ChaCha20-Poly1305;
- an ECDSA nonce twice;
- a “random” string from a web page or user input.

A repeated ECDSA nonce leaks the private key. A repeated GCM nonce destroys confidentiality and integrity. The math does not forgive it.

## Security levels

Approximate classical security levels:

| Primitive | Parameter | Classical security | Notes |
|---|---|---|---|
| AES-128 | 128-bit key | ~128-bit | AEAD with GCM/CCM |
| AES-256 | 256-bit key | ~256-bit | Larger key schedule |
| ChaCha20-Poly1305 | 256-bit key | ~256-bit | AEAD, common in TLS/SSH |
| SHA-256 | 256-bit digest | ~128-bit collision | 256-bit preimage |
| SHA-384 | 384-bit digest | ~192-bit collision | |
| RSA-2048 | 2048-bit modulus | ~112-bit | Not future-proof for long-term |
| RSA-3072 | 3072-bit modulus | ~128-bit | Long-term baseline |
| RSA-4096 | 4096-bit modulus | ~140-bit+ | Slower |
| ECDSA P-256 | 256-bit curve | ~128-bit | Widely supported |
| ECDSA P-384 | 384-bit curve | ~192-bit | |
| Ed25519 | 255-bit curve | ~128-bit | Modern default |
| X25519 | 255-bit curve | ~128-bit | ECDH only |

“Bits” are not interchangeable across algorithms. RSA-2048 and AES-128 are both roughly 112–128-bit security, but they protect different things.

## Symmetric primitives

| Primitive | Use | Do not use |
|---|---|---|
| AES-GCM | AEAD encryption | Reused nonce, truncated tags without analysis |
| ChaCha20-Poly1305 | AEAD encryption | Reused nonce |
| AES-CBC + HMAC | Encrypt-then-MAC | MAC-then-encrypt, CBC without MAC |
| HMAC-SHA-256/512 | Message authentication | Raw hash as MAC |
| HKDF | Key derivation from a shared secret | Using the raw DH output directly |
| SHA-256/384/512 | Hashing, fingerprints | Password hashing |

Password hashing is different: Argon2id, scrypt, bcrypt or PBKDF2 with a tuned cost. A fast hash is the wrong tool for passwords.

## Public-key primitives

| Operation | Example | Key pair |
|---|---|---|
| Encryption | RSA-OAEP, ECIES | Public encrypts, private decrypts |
| Signature | RSA-PSS, ECDSA, Ed25519 | Private signs, public verifies |
| Key agreement | ECDH, X25519, DH | Both sides derive a shared secret |

A signature is not encryption. A key agreement does not authenticate the peer by itself; the protocol must bind the shared secret to identities (TLS CertificateVerify, SSH host-key signature).

## AEAD and nonces

AEAD combines encryption and integrity. The nonce must be unique for every encryption under the same key. TLS derives fresh keys per connection and uses sequence numbers; SSH uses separate keys per direction and packet sequence numbers.

```text
ciphertext, tag = AEAD_Encrypt(key, nonce, plaintext, associated_data)
plaintext       = AEAD_Decrypt(key, nonce, ciphertext, tag, associated_data)
```

Associated data is authenticated but not encrypted — useful for headers, sequence numbers or context.

## KDFs and key separation

Never use one key for two purposes. Derive separate keys with a KDF:

```text
PRK = HKDF-Extract(salt, input_key_material)
OKM = HKDF-Expand(PRK, info="tls13 traffic secret", length)
```

TLS 1.3 derives handshake and application traffic secrets; SSH derives separate keys per direction. A protocol that reuses a key for encryption and signing violates domain separation.

## Side channels

Cryptography can be mathematically sound and still leak through:

- timing;
- cache behaviour;
- power/EM;
- error messages;
- memory access patterns;
- non-constant-time comparisons.

Use vetted libraries, constant-time comparison for secrets, and hardware where the threat model requires it. Do not implement RSA/ECDSA from scratch for production.

## What “quantum-safe” means

A future cryptographically relevant quantum computer running Shor’s algorithm would break RSA, finite-field DH, ECDH, ECDSA and EdDSA. Grover’s algorithm reduces symmetric security by roughly half, so AES-256 and SHA-384 remain strong.

“Quantum-safe” is not one checkbox. It depends on:

- key exchange (protect recorded sessions);
- certificate/host-key signatures (authenticate endpoints);
- trust anchors (roots and CAs);
- client and server support;
- protocol version and configuration.

The [post-quantum chapters](#/learn/keys-14-quantum-threat) cover the migration separately.

## Simulate it

- [Entropy and key generation](#/sim/keys-entropy-keygen)
- [Key lifecycle](#/sim/keys-rotation-revocation)

## References and further reading

- [NIST SP 800-57 Part 1 Rev. 5 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)
- [NIST SP 800-90A — Random bit generators](https://csrc.nist.gov/pubs/sp/800/90/a/r1/final)
- [FIPS 180-4 — Secure Hash Standard](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)
- [FIPS 197 — AES](https://csrc.nist.gov/pubs/fips/197/final)
- [FIPS 202 — SHA-3 and SHAKE](https://csrc.nist.gov/pubs/fips/202/final)
- [RFC 5869 — HKDF](https://www.rfc-editor.org/rfc/rfc5869)
- [RFC 5116 — AEAD interface](https://www.rfc-editor.org/rfc/rfc5116)
- [RFC 8439 — ChaCha20-Poly1305](https://www.rfc-editor.org/rfc/rfc8439)

Next: [Asymmetric cryptography: RSA, finite fields, ECDSA, EdDSA and ECDH](#/learn/keys-02-asymmetric-math).
