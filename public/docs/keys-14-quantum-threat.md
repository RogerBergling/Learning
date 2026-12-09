# The quantum threat: Shor, Grover and harvest-now-decrypt-later

Quantum computers do not break all cryptography equally. Shor’s algorithm threatens the public-key systems used for key exchange and signatures; Grover’s algorithm weakens symmetric search but does not make AES-256 useless. The urgent risk is not a laptop being decrypted today — it is recorded traffic being decrypted later.

> These are educational models, not predictions of a specific date. No quantum hardware is used.

## Shor’s algorithm

Shor solves integer factorisation and discrete logarithms in polynomial time on a sufficiently large, fault-tolerant quantum computer. That would break:

- RSA (factor `n`);
- finite-field Diffie-Hellman (discrete log);
- ECDH/ECDSA (elliptic-curve discrete log);
- EdDSA/Ed25519 (discrete log);
- DSA.

It would not break AES or SHA-2 directly. A TLS or SSH session that used RSA/ECDHE for key exchange could be decrypted if the recorded handshake and a future quantum computer are available.

## Grover’s algorithm

Grover gives a quadratic speed-up for unstructured search. It effectively halves the security level of a symmetric cipher/hash:

| Primitive | Classical | Grover estimate |
|---|---|---|
| AES-128 | 128-bit | ~64-bit |
| AES-256 | 256-bit | ~128-bit |
| SHA-256 | 256-bit | ~128-bit preimage |
| SHA-384 | 384-bit | ~192-bit preimage |

Grover does not break AES-256 or SHA-384. Symmetric cryptography needs larger margins, not a replacement algorithm.

## Harvest-now-decrypt-later (HNDL)

An adversary can record encrypted traffic today and decrypt it after a quantum computer exists. This matters when:

- the data must remain confidential for years;
- the session uses classical key exchange;
- the adversary can store the ciphertext/handshake;
- the protocol does not provide post-quantum confidentiality.

HNDL is the reason hybrid key exchange is being deployed before quantum computers are practical. It protects the **session key**, not the certificate signature.

## Mosca’s inequality

A useful migration model:

```text
If (data lifetime + migration time) > time to quantum threat,
then start migrating now.
```

Where:

- data lifetime: how long the data must stay secret;
- migration time: how long it takes to inventory, test, deploy and retire;
- time to threat: estimate until a cryptographically relevant quantum computer.

The exact dates are uncertain. The inequality helps prioritize long-lived secrets and slow migration paths.

## Two migrations, not one

| Layer | What it protects | PQC mechanism | Current state |
|---|---|---|---|
| Key exchange | Session confidentiality | ML-KEM + classical hybrid | Deployed in TLS/SSH |
| Signatures | Authentication/identity | ML-DSA, SLH-DSA, Falcon | Early CA/library support |
| Symmetric | Data confidentiality/integrity | AES-256/SHA-384 | Already adequate |

A hybrid TLS group or SSH KEX protects the session. The certificate/host-key signature remains classical until CAs and clients support post-quantum certificates. Do not call an endpoint “fully quantum-safe” from key exchange alone.

## What is already “safe enough”?

- AES-256 and SHA-384 have large symmetric margins.
- TLS 1.3 with a hybrid group protects session keys.
- ML-KEM is standardized (FIPS 203).
- Hybrid deployment preserves classical security if the new KEM has a flaw.

What is not solved:

- CA/trust-anchor migration to ML-DSA;
- client support for PQ certificates;
- long-lived code-signing roots;
- embedded devices with limited CPU/memory;
- protocol implementations and side channels;
- inventory and crypto agility.

## Migration strategy

1. Inventory keys, certificates, protocols and data lifetimes.
2. Identify long-lived confidentiality and authentication dependencies.
3. Enable hybrid key exchange where supported (TLS 1.3, SSH).
4. Test client compatibility and performance.
5. Monitor negotiated groups and certificate signature algorithms.
6. Pilot ML-DSA certificates in a lab.
7. Plan trust-anchor and CA migration.
8. Keep classical fallback during the transition.
9. Revisit annually; standards and support change.

## Simulate it

- [Post-quantum migration](#/sim/keys-pq-migration)
- [Hybrid TLS](#/sim/keys-tls-pq)
- [Hybrid SSH](#/sim/keys-ssh-pq)

## References and further reading

- [NIST IR 8547 — Transition to post-quantum cryptography](https://csrc.nist.gov/pubs/ir/8547/ipd)
- [NIST SP 800-227 — Recommendations for key-encapsulation mechanisms](https://csrc.nist.gov/pubs/sp/800/227/ipd)
- [FIPS 203 — ML-KEM](https://csrc.nist.gov/pubs/fips/203/final)
- [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final)
- [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)
- [OpenSSH post-quantum](https://www.openssh.com/pq.html)
- [Cloudflare — post-quantum cryptography](https://blog.cloudflare.com/tag/post-quantum/)

Next: [Post-quantum algorithms: ML-KEM, ML-DSA, SLH-DSA and Falcon](#/learn/keys-15-pqc-algorithms).
