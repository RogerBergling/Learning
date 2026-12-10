# Post-quantum certificates: ML-DSA, composites and trust-anchor migration

Key exchange is only half of TLS/SSH. Authentication depends on signatures: the certificate chain, the `CertificateVerify` signature and the SSH host-key signature. Replacing those with post-quantum signatures is the harder, slower migration.

> ML-DSA/CA support changes quickly. Verify the current CA/Browser Forum, CA and client status before deployment.

## Why it is harder

| Layer | Change | Difficulty |
|---|---|---|
| TLS KEX | Add hybrid group | Moderate; library/terminator support |
| SSH KEX | Add hybrid KEX | Moderate; OpenSSH version |
| TLS certificate | ML-DSA/composite chain | Hard; CA/client support |
| SSH host key | ML-DSA host key | Not yet shipped by OpenSSH |
| Trust anchors | PQ root CAs | Very hard; distribution and lifetime |
| Code signing | PQ signatures | Hard; timestamp/verification |

A hybrid KEX protects the session. A post-quantum certificate protects the authentication. You need both for full PQ TLS.

## ML-DSA certificates

An ML-DSA certificate uses an ML-DSA public key and an ML-DSA signature. Sizes are much larger:

| Component | Ed25519 | ML-DSA-65 |
|---|---|---|
| Public key | 32 bytes | ~1952 bytes |
| Signature | 64 bytes | ~3309 bytes |
| Typical certificate | ~1 KB | several KB |

A chain with several ML-DSA certificates can exceed legacy TLS record/handshake limits, middlebox buffers and embedded client memory. Test the whole path.

## Composite / hybrid certificates

A composite certificate contains both a classical and a PQ public key/signature. The verifier accepts if the policy requires both or either. This is a transition mechanism, not a permanent guarantee:

- preserves classical trust if PQ is new;
- protects if one algorithm is broken;
- larger and more complex;
- not universally supported.

“Hybrid” can mean hybrid KEX, hybrid certificate, or both. State which one you mean.

## CA and trust-anchor migration

A PQ certificate is only useful if a client trusts the issuer. That requires:

- a PQ-capable CA;
- a PQ root/intermediate in the trust store;
- a client that verifies the PQ signature;
- a chain-building policy;
- a rollback/dual-chain plan.

Root trust stores move slowly. Long-lived roots may outlive the migration window, so cross-signing and dual chains are likely.

## Dual chains

```text
classical chain: leaf(classical) -> intermediate(classical) -> root(classical)
PQ chain:       leaf(PQ/hybrid) -> intermediate(PQ/hybrid) -> root(PQ)
```

The server may serve different chains based on client capability, or use a composite chain. TLS 1.3 does not negotiate “send a different certificate chain” as simply as it negotiates a group; implementation support varies.

## Client verification

Check:

- signature algorithm support;
- certificate size limits;
- trust-store path;
- OCSP/CRL for the PQ chain;
- CT logging;
- clock/validity;
- fallback behaviour.

A browser that supports hybrid KEX may still not support ML-DSA certificates.

## SSH certificates

OpenSSH host/user certificates are a separate format. OpenSSH has not shipped ML-DSA host keys or certificate signatures. A hybrid SSH KEX does not make the SSH certificate post-quantum. Plan a future CA migration; do not claim PQ SSH authentication today.

## Migration plan

1. Inventory certificate chains, CAs and clients.
2. Enable hybrid KEX first (session protection).
3. Pilot ML-DSA/composite certificates in a lab.
4. Test size, CPU, trust-store and revocation.
5. Add dual-chain/fallback support.
6. Deploy PQ roots/intermediates to clients.
7. Monitor negotiated signature algorithms.
8. Retire classical-only chains when the client matrix allows.

## Simulate it

- [Post-quantum certificates](#/sim/keys-pq-certificates)
- [Post-quantum migration](#/sim/keys-pq-migration)

## References and further reading

- [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final)
- [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)
- [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/ipd)
- [CA/Browser Forum — PQC](https://cabforum.org/)
- [OpenSSL 3.5 — ML-DSA](https://docs.openssl.org/master/man7/OSSL_PROVIDER-default/)
- [IETF LAMPS — PQ certificates](https://datatracker.ietf.org/wg/lamps/documents/)
- [key-scanner — TLS signatures](https://github.com/RogerBergling/key-scanner#post-quantum-readiness-tls-and-ssh)

Next: [Rotation and revocation: planned change and emergency response](#/learn/keys-19-rotation-revocation).
