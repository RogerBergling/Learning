# Algorithm selection: RSA, ECDSA, EdDSA, X25519 and what to use

Algorithm choice is a trade-off between security, compatibility, performance, key size and operational complexity. “Strongest” is not a useful answer without the protocol and the client population.

> All key sizes and benchmarks are illustrative. Verify support in your exact clients and servers.

## Comparison

| Algorithm | Type | Typical size | Classical security | Strengths | Weaknesses |
|---|---|---|---|---|---|
| RSA-2048 | Signature/encryption | 2048-bit modulus | ~112-bit | Universal compatibility | Large/slow; not long-term |
| RSA-3072/4096 | Signature/encryption | 3072/4096-bit | ~128-bit+ | Compatibility, long roots | Slow, large |
| ECDSA P-256 | Signature | 256-bit | ~128-bit | Small, fast, widely supported | Nonce/implementation pitfalls |
| ECDSA P-384 | Signature | 384-bit | ~192-bit | Higher security | Less universal than P-256 |
| Ed25519 | Signature | 256-bit | ~128-bit | Fast, deterministic, compact | CA/load-balancer support varies |
| X25519 | Key agreement | 256-bit | ~128-bit | Fast, constant-time-friendly | Key agreement only |
| Ed448/X448 | Signature/agreement | 448-bit | ~224-bit | High security | Sparse support |
| DSA | Signature | 1024-bit | Broken/obsolete | Historical | Remove |

## RSA

RSA is a big-integer system. It is widely supported and accepted for certificate signatures, but key exchange with RSA lacks forward secrecy and was removed from TLS 1.3. Use RSA-PSS signatures for new designs; PKCS#1 v1.5 remains for compatibility.

RSA key sizes:

- 2048: accepted, not future-proof.
- 3072: long-term baseline.
- 4096: slower, useful for long-lived roots.

RSA is not quantum-safe. A future quantum computer running Shor can derive the private key.

## ECDSA

ECDSA is small and fast, but the nonce must be unique and unpredictable. A bad RNG or repeated nonce leaks the private key. Use vetted libraries and safe curves.

P-256 is the compatibility default. P-384/P-521 are larger and slower; use them when policy requires a higher classical security level.

ECDSA is not quantum-safe.

## EdDSA / Ed25519

Ed25519 is a deterministic signature scheme with a compact public key (32 bytes) and signature (64 bytes). It avoids ECDSA nonce generation and is fast.

Use Ed25519 when:

- your CA/load balancer supports it;
- clients support it;
- you want a simple, modern default.

Do not use Ed25519 for key exchange; use X25519.

EdDSA is not quantum-safe.

## X25519 / X448

X25519 is an ECDH function for ephemeral key agreement. It is used in TLS 1.3 and SSH. It provides forward secrecy when the private scalar is ephemeral.

X25519 is not quantum-safe. The post-quantum replacement is a KEM such as ML-KEM, usually combined with X25519 in a hybrid group.

## Signature schemes

A certificate or TLS handshake names a signature algorithm, not just a key type:

| Scheme | Key | Notes |
|---|---|---|
| `rsa_pkcs1_sha256` | RSA | Legacy padding |
| `rsa_pss_rsae_sha256` | RSA | Modern PSS |
| `ecdsa_secp256r1_sha256` | ECDSA P-256 | Common |
| `ed25519` | Ed25519 | Modern |
| `ml-dsa-65` | ML-DSA | Post-quantum; check support |

The key type and signature scheme must be compatible. An RSA key can sign with PKCS#1 v1.5 or PSS; an Ed25519 key has only Ed25519 signatures.

## Performance

Approximate relative costs (not benchmarks):

| Operation | RSA-2048 | ECDSA P-256 | Ed25519 |
|---|---|---|---|
| Key generation | Slow | Fast | Fast |
| Sign | Slow | Fast | Very fast |
| Verify | Fast | Fast | Fast |
| Public key size | 256+ bytes | 64 bytes | 32 bytes |
| Signature size | 256 bytes | ~64 bytes | 64 bytes |

RSA verification is fast, which is why it remains common for certificate signatures. RSA signing is expensive, especially in HSMs.

## Side channels

- RSA implementations can leak through timing/padding (Bleichenbacher, Manger).
- ECDSA nonce bias leaks the key.
- Ed25519/X25519 were designed for safer implementations, but libraries still matter.
- Constant-time comparison is required for MACs/tokens.
- HSM APIs protect keys but not necessarily all metadata or error paths.

Use vetted libraries, current versions and hardware where the threat model requires it.

## Crypto agility

Build the ability to change algorithms without re-architecting:

- inventory algorithms and key sizes;
- separate key exchange from signature policy;
- test client matrices;
- support dual certificates/chains during migration;
- monitor deprecation notices;
- keep rollback paths.

A hard-coded algorithm list is a future outage. A configurable policy with tested defaults is maintainable.

## Recommendation matrix

| Scenario | Recommended | Fallback |
|---|---|---|
| Public TLS, modern clients | ECDSA P-256 + TLS 1.3 | RSA 3072 |
| Public TLS, broad compatibility | RSA 3072 or ECDSA P-256 | RSA 4096 |
| SSH user keys | Ed25519 | ECDSA P-256 / RSA 3072+ |
| SSH host keys | Ed25519 | ECDSA/RSA 3072+ |
| Code signing | Ed25519/ECDSA or RSA-PSS | RSA PKCS#1 v1.5 |
| Post-quantum KEX | X25519MLKEM768 | X25519 |
| Post-quantum signatures | ML-DSA-65 (when supported) | Classical + hybrid plan |

## Simulate it

- [Entropy and key generation](#/sim/keys-entropy-keygen)
- [Post-quantum migration](#/sim/keys-pq-migration)

## References and further reading

- [FIPS 186-5 — Digital Signature Standard](https://csrc.nist.gov/pubs/fips/186-5/final)
- [RFC 8017 — RSA](https://www.rfc-editor.org/rfc/rfc8017)
- [RFC 8032 — EdDSA](https://www.rfc-editor.org/rfc/rfc8032)
- [RFC 7748 — X25519/X448](https://www.rfc-editor.org/rfc/rfc7748)
- [NIST SP 800-131A Rev. 2 — Transitioning cryptographic algorithms](https://csrc.nist.gov/pubs/sp/800/131/a/r2/final)
- [OpenSSL provider documentation](https://docs.openssl.org/master/man7/provider/)

Next: [HSMs, TPMs, FIDO2 and ssh-agent: keeping private keys private](#/learn/keys-13-hardware-keys).
