# Post-quantum algorithms: ML-KEM, ML-DSA, SLH-DSA and Falcon

Post-quantum cryptography replaces the public-key primitives that Shor breaks. The two families solve different problems: KEMs establish shared secrets; signatures authenticate data. Hybrid modes combine a classical and a post-quantum primitive so a break in either does not immediately break the session.

> All sizes are approximate documentation values. Verify the final FIPS/implementation for your platform.

## NIST standards

| Standard | Algorithm | Purpose |
|---|---|---|
| FIPS 203 | ML-KEM (Kyber) | Key encapsulation |
| FIPS 204 | ML-DSA (Dilithium) | Digital signatures |
| FIPS 205 | SLH-DSA (SPHINCS+) | Stateless hash-based signatures |
| Pending | Falcon / FN-DSA | Compact lattice signatures |
| Selected | HQC | Code-based KEM (backup) |

The exact status of Falcon/HQC standards changes; check NIST before deploying.

## ML-KEM

ML-KEM is a module-lattice key-encapsulation mechanism. One side generates a key pair; the other encapsulates a shared secret to the public key; the private key decapsulates it.

Security levels:

| Parameter | NIST level | Approx. public key | Ciphertext |
|---|---|---|---|
| ML-KEM-512 | 1 | 800 bytes | 768 bytes |
| ML-KEM-768 | 3 | 1184 bytes | 1088 bytes |
| ML-KEM-1024 | 5 | 1568 bytes | 1568 bytes |

ML-KEM is used in TLS/SSH hybrid groups. It is not a signature.

## ML-DSA

ML-DSA is a module-lattice signature scheme.

| Parameter | NIST level | Approx. public key | Signature |
|---|---|---|---|
| ML-DSA-44 | 2 | 1312 bytes | 2420 bytes |
| ML-DSA-65 | 3 | 1952 bytes | 3309 bytes |
| ML-DSA-87 | 5 | 2592 bytes | 4627 bytes |

ML-DSA signatures and keys are much larger than Ed25519. This affects certificates, handshakes, embedded devices and trust stores.

## SLH-DSA

SLH-DSA is hash-based and relies on conservative hash assumptions rather than lattices. It is stateless, with large signatures and slower signing/verification. It is a hedge against lattice cryptanalysis and useful where conservative assumptions matter.

Trade-offs:

- very large signatures;
- slower;
- simple security assumptions;
- suitable for long-lived roots or firmware, not every TLS handshake.

## Falcon / FN-DSA

Falcon is a lattice signature with compact signatures and public keys compared with ML-DSA, but more complex implementation and floating-point-sensitive signing. It is attractive where size matters; check standardisation and library support.

## Hybrid versus pure

| Mode | How | Pros | Cons |
|---|---|---|---|
| Pure PQC | Only ML-KEM/ML-DSA | Full PQ security if sound | Newer, less tested, client support |
| Hybrid KEX | Classical + ML-KEM | Protects if either holds; HNDL defence | Larger handshake, more CPU |
| Composite signature | Classical + ML-DSA | Transition safety | Larger certs, complex verification |

Hybrid key exchange is the common near-term TLS/SSH deployment. Hybrid certificates are still early.

## What each protects

| Threat | KEM | Signature |
|---|---|---|
| Recorded session decryption | Yes (with hybrid) | No |
| Server impersonation | No | Yes |
| Certificate forgery | No | Yes |
| Long-term identity | No | Yes |

A hybrid TLS handshake without a PQ certificate is not fully quantum-safe: the session key is protected, but the server authentication is still classical.

## Performance and size

PQC increases:

- handshake bytes;
- certificate sizes;
- CPU for key generation/signing;
- memory;
- fragmentation risk;
- embedded/HSM requirements.

Test on real clients and middleboxes. A 4 KB certificate chain can break a legacy device or a constrained network path.

## Implementation notes

- Use a vetted library/provider (OpenSSL 3.5+, BoringSSL, Go, RustCrypto, vendor HSM).
- Check constant-time behaviour and side-channel claims.
- Verify hybrid group names and protocol support.
- Avoid “roll your own” KEM/signature code.
- Plan crypto agility so algorithms can change without re-architecture.

## Simulate it

- [Hybrid TLS](#/sim/keys-tls-pq)
- [Hybrid SSH](#/sim/keys-ssh-pq)
- [Post-quantum certificates](#/sim/keys-pq-certificates)

## References and further reading

- [FIPS 203 — ML-KEM](https://csrc.nist.gov/pubs/fips/203/final)
- [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final)
- [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)
- [NIST PQC project](https://csrc.nist.gov/projects/post-quantum-cryptography)
- [OpenSSL 3.5 — ML-KEM](https://docs.openssl.org/master/man7/OSSL_PROVIDER-default/)
- [OpenSSH post-quantum](https://www.openssh.com/pq.html)
- [IETF TLS hybrid key exchange drafts](https://datatracker.ietf.org/wg/tls/documents/)

Next: [Post-quantum TLS: hybrid key exchange and certificate signatures](#/learn/keys-16-pq-tls).
