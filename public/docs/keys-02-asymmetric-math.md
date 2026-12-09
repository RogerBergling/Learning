# Asymmetric cryptography: RSA, finite fields, ECDSA, EdDSA and ECDH

Asymmetric cryptography uses a pair of related keys: one public, one private. The security rests on a mathematical problem believed hard — integer factorisation, discrete logarithms, or elliptic-curve discrete logarithms. The protocol around the math is where most real failures happen.

> All numbers and keys are simulated. This chapter explains the model, not a key-generation recipe for production.

## RSA

RSA uses a modulus `n = p × q`, where `p` and `q` are large primes. The public exponent `e` (commonly 65537) and private exponent `d` satisfy:

```text
e × d ≡ 1 mod φ(n)
```

Encryption/verification uses the public key; decryption/signing uses the private key. The security rests on the difficulty of factoring `n`.

### Padding matters

Raw RSA (“textbook RSA”) is deterministic and malleable. Real systems use padding:

| Scheme | Use | Notes |
|---|---|---|
| RSA-OAEP | Encryption | Modern; randomised |
| RSA-PSS | Signatures | Modern; randomised, recommended |
| PKCS#1 v1.5 | Legacy encryption/signatures | Still widespread; avoid for new designs |
| Raw RSA | Never | Malleable and unsafe |

RSA key sizes:

| Modulus | Approx. classical security | Guidance |
|---|---|---|
| 1024 | ~80-bit | Do not use |
| 2048 | ~112-bit | Accepted, not long-term future-proof |
| 3072 | ~128-bit | Long-term baseline |
| 4096 | >128-bit | Slower; useful for long-lived roots |

RSA is slow for key exchange and signatures. TLS 1.2 RSA key exchange lacks forward secrecy and is deprecated; TLS 1.3 removed it. RSA signatures remain common for certificates, but PSS is preferable to PKCS#1 v1.5 for new designs.

## Finite-field Diffie-Hellman

Diffie-Hellman uses a prime `p` and generator `g`:

```text
A = g^a mod p
B = g^b mod p
shared = B^a = A^b = g^(a×b) mod p
```

Security rests on the discrete logarithm problem. Classic groups (group1/group2) are weak; modern TLS uses ECDHE or TLS 1.3 groups. SSH still supports finite-field DH groups, but ECDH/curve25519 is preferred.

## Elliptic curves

An elliptic curve over a finite field defines points and an addition law. A private scalar `d` multiplied by a base point `G` gives a public point `Q = d × G`. Recovering `d` from `Q` is the elliptic-curve discrete logarithm problem (ECDLP).

Common curves:

| Curve | Size | Use |
|---|---|---|
| P-256 (secp256r1) | 256-bit | ECDSA/ECDH, widely supported |
| P-384 | 384-bit | Higher security |
| P-521 | 521-bit | Highest NIST curve |
| Curve25519 | 255-bit | X25519 ECDH, Ed25519 signatures |
| Curve448 | 448-bit | X448/Ed448 |

NIST curves use short Weierstrass form. Curve25519/Ed25519 use Montgomery/Edwards forms with simpler, faster, constant-time-friendly implementations.

## ECDSA

ECDSA signs a hash `H(m)`:

```text
k = random nonce
r = (k × G).x mod n
s = k^-1 (H(m) + r × d) mod n
signature = (r, s)
```

The nonce `k` must be unique and unpredictable. Reusing `k` for two different messages leaks the private key algebraically. A biased or predictable `k` also leaks it.

Verification checks the signature equation against the public key. ECDSA is standardised in FIPS 186 and SEC1; signature encodings vary (DER, raw `r||s`, SSH blob).

## EdDSA / Ed25519

Ed25519 is a deterministic signature scheme on Edwards25519. It derives the nonce from the private key and message, avoiding the catastrophic ECDSA nonce failure. It also uses a cofactor and point encoding designed for safe implementations.

Properties:

- 32-byte private seed, 32-byte public key, 64-byte signature;
- deterministic signatures;
- fast verification;
- no parameter choices;
- widely supported in OpenSSH, TLS certificates, JOSE and modern libraries.

Ed25519 is a signature algorithm, not a key-exchange algorithm. For key exchange, use X25519.

## X25519

X25519 is an ECDH function on Curve25519. Both sides generate a private scalar and a public point; the shared secret is the x-coordinate of the product. It is designed to be constant-time and avoids many implementation pitfalls.

```text
shared = X25519(private_scalar, peer_public_point)
```

TLS 1.3 and SSH use X25519 for ephemeral key exchange. It provides forward secrecy when keys are ephemeral.

## Signatures versus key agreement

| Operation | Purpose | Key pair use |
|---|---|---|
| Signature | Authenticate data/identity | Private signs, public verifies |
| Key agreement | Establish a shared secret | Both contribute private/public values |
| Encryption | Confidentiality for a recipient | Public encrypts, private decrypts |

A key agreement alone does not authenticate the peer. TLS binds the handshake transcript to the server certificate via `CertificateVerify`; SSH signs the exchange hash with the host key. Without that binding, an active attacker can sit in the middle.

## Security levels and migration

Approximate classical security:

| Algorithm | Parameter | Security |
|---|---|---|
| RSA | 2048 | ~112-bit |
| RSA | 3072 | ~128-bit |
| ECDSA/ECDH | P-256 | ~128-bit |
| ECDSA/ECDH | P-384 | ~192-bit |
| Ed25519/X25519 | 255-bit | ~128-bit |
| Ed448/X448 | 448-bit | ~224-bit |

Quantum impact:

- Shor breaks RSA, DH, ECDH, ECDSA and EdDSA.
- Grover halves symmetric security; AES-256 and SHA-384 remain strong.
- ML-KEM replaces key agreement; ML-DSA/SLH-DSA replace signatures.

These are separate migrations. A hybrid TLS group protects the session key, but the certificate signature is still classical until the CA issues a post-quantum certificate.

## Common mathematical failures

| Failure | Consequence |
|---|---|
| Reused ECDSA nonce | Private key recovery |
| Small RSA modulus | Factorable |
| RSA without padding | Malleable, forgeable |
| Invalid curve point | Small-subgroup/attack surface |
| Bad randomness | Predictable keys/nonces |
| Non-constant-time compare | Timing leak |
| Reusing a key for two purposes | Cross-protocol attacks |

Use vetted libraries, validated random sources, safe curves and modern padding.

## Simulate it

- [Entropy and key generation](#/sim/keys-entropy-keygen)
- [SSH authentication and signatures](#/sim/keys-ssh-auth)

## References and further reading

- [RFC 8017 — PKCS#1 RSA](https://www.rfc-editor.org/rfc/rfc8017)
- [RFC 7748 — X25519 and X448](https://www.rfc-editor.org/rfc/rfc7748)
- [RFC 8032 — Ed25519 and Ed448](https://www.rfc-editor.org/rfc/rfc8032)
- [FIPS 186-5 — Digital Signature Standard](https://csrc.nist.gov/pubs/fips/186-5/final)
- [SEC 1 — Elliptic Curve Cryptography](https://www.secg.org/sec1-v2.pdf)
- [NIST SP 800-56A — Key-establishment schemes](https://csrc.nist.gov/pubs/sp/800/56/a/r3/final)
- [SafeCurves](https://safecurves.cr.yp.to/)

Next: [Key lifecycle: generation, storage, activation, rotation and destruction](#/learn/keys-03-key-lifecycle).
