# Keys, certificates and post-quantum glossary

Every term used in this track, in one place. Definitions are short and operational.

## Cryptographic primitives

**Symmetric cryptography** — Encryption/authentication with one shared key.

**Asymmetric cryptography** — Public/private key pairs: signatures, encryption or key agreement.

**AEAD** — Authenticated Encryption with Associated Data; confidentiality and integrity in one construction.

**Nonce** — A number used once with a key; reuse breaks AEAD/ECDSA.

**Hash** — A fixed-size digest; collision/preimage resistance.

**MAC** — Message Authentication Code; integrity/authenticity with a shared key.

**HMAC** — Hash-based MAC.

**KDF** — Key Derivation Function; derives keys from a secret.

**HKDF** — HMAC-based KDF used in TLS 1.3.

**CSPRNG** — Cryptographically secure pseudorandom number generator.

**Entropy** — Unpredictable randomness used to seed a CSPRNG.

**Security level** — Approximate strength in bits; not directly comparable across algorithms.

**Forward secrecy** — Compromise of a long-term key does not decrypt past sessions.

**HNDL** — Harvest now, decrypt later.

## RSA and ECC

**RSA** — Public-key system based on integer factorisation.

**Modulus** — `n = p × q` in RSA.

**RSA-OAEP** — Modern RSA encryption padding.

**RSA-PSS** — Modern RSA signature padding.

**PKCS#1 v1.5** — Legacy RSA padding.

**ECDSA** — Elliptic Curve Digital Signature Algorithm.

**ECDH** — Elliptic Curve Diffie-Hellman key agreement.

**Ed25519** — EdDSA signature on Curve25519.

**X25519** — ECDH on Curve25519.

**P-256 / P-384 / P-521** — NIST elliptic curves.

**Ed448 / X448** — Higher-security Edwards/Montgomery curves.

**Nonce reuse** — Reusing an ECDSA/AEAD nonce; can leak keys or plaintext.

**Side channel** — Timing/cache/power/error leakage.

## Key formats and lifecycle

**PEM** — Base64 text with BEGIN/END headers.

**DER** — Binary ASN.1 encoding.

**ASN.1** — Schema/encoding language for X.509/PKCS.

**OID** — Object identifier for algorithms/extensions.

**PKCS#1** — RSA structures.

**PKCS#7/CMS** — Signed data/cert bundles.

**PKCS#8** — Generic private key container.

**PKCS#10** — CSR.

**PKCS#12/PFX** — Key + certificate bundle; never upload.

**SEC1** — EC private key format.

**SPKI/PKIX** — Public key + algorithm.

**JWK** — JSON key representation.

**JKS** — Java KeyStore.

**RFC4716** — SSH public key format.

**OpenSSH private key** — OpenSSH’s own container with bcrypt/AEAD.

**Fingerprint** — Hash of a public key/certificate for comparison.

**Key ceremony** — Controlled generation/activation of high-value keys.

**Dual control** — Two authorized people required for a sensitive operation.

**HSM** — Hardware Security Module.

**TPM** — Trusted Platform Module.

**KMS** — Key Management Service.

**PKCS#11** — Standard API for HSMs/tokens.

**Attestation** — Proof that a key lives in a genuine boundary.

**Rotation** — Replacing a key/certificate.

**Revocation** — Invalidating before expiry.

**KRL** — Key Revocation List for SSH.

## SSH

**Transport layer** — SSH encryption/KEX/host authentication.

**Userauth layer** — User authentication.

**Connection layer** — Channels: shell, exec, forwarding.

**KEXINIT** — Algorithm negotiation message.

**Exchange hash** — Transcript hash signed by the host key.

**Host key** — Server identity key.

**Publickey auth** — Client proves possession of a private key.

**ssh-agent** — Holds keys and signs over a socket.

**authorized_keys** — Per-account allowed public keys/options.

**known_hosts** — Client trust store for host keys.

**SSH certificate** — CA-signed public key with principals/options.

**Principal** — Account/host name a certificate may claim.

**Critical option** — Enforced certificate constraint.

**Extension** — Optional certificate capability.

**SSH CA** — Certificate authority for SSH user/host certs.

**OpenSSH FIDO2 key** — Hardware-backed `sk-ssh-ed25519` key.

**KRL** — SSH revocation list.

## X.509 and TLS

**X.509** — Certificate format for public keys/identities.

**TBSCertificate** — The signed portion of a certificate.

**Serial number** — Unique certificate identifier.

**Issuer / subject** — Signer / subject identity.

**SAN** — Subject Alternative Name; validated hostnames/IPs.

**CN** — Common Name; legacy, not sufficient for hostname validation.

**KeyUsage** — Low-level key permissions.

**EKU** — Extended Key Usage; serverAuth, clientAuth, etc.

**BasicConstraints** — CA flag/path length.

**Path validation** — Chain, signature, name, usage, time, policy checks.

**Root CA** — Self-signed trust anchor.

**Intermediate CA** — CA signed by a root/another CA.

**Chain** — Leaf → intermediate(s) → root.

**CSR** — Certificate Signing Request.

**ACME** — Automated certificate issuance protocol.

**CT** — Certificate Transparency.

**SCT** — Signed Certificate Timestamp.

**OCSP** — Online Certificate Status Protocol.

**CRL** — Certificate Revocation List.

**Must-staple** — Certificate requires OCSP stapling.

**SNI** — TLS server name indication.

**ALPN** — Application protocol negotiation.

**TLS 1.3** — Modern TLS with AEAD-only suites and encrypted handshake.

**CertificateVerify** — TLS signature proving possession of the certificate key.

**Finished** — Handshake MAC proving key agreement/transcript.

**PSK** — Pre-shared key / resumption secret.

**0-RTT** — Early data; replay risk.

## Post-quantum

**PQC** — Post-quantum cryptography.

**CRQC** — Cryptographically relevant quantum computer.

**Shor’s algorithm** — Breaks RSA/DH/ECC.

**Grover’s algorithm** — Quadratic search speed-up; halves symmetric security.

**ML-KEM** — Module-lattice KEM (FIPS 203).

**ML-DSA** — Module-lattice signature (FIPS 204).

**SLH-DSA** — Stateless hash-based signature (FIPS 205).

**Falcon / FN-DSA** — Compact lattice signature.

**HQC** — Code-based KEM selected as a backup.

**KEM** — Key-encapsulation mechanism.

**Hybrid** — Classical + PQ combined.

**X25519MLKEM768** — Hybrid TLS group.

**sntrup761x25519** — Hybrid SSH KEX (OpenSSH 9.0+).

**mlkem768x25519** — Hybrid SSH KEX (OpenSSH 9.9+).

**Composite certificate** — Certificate with classical + PQ signatures/keys.

**Crypto agility** — Ability to change algorithms without redesign.

**Mosca inequality** — Data lifetime + migration time vs time to threat.

## Simulate it

- [Entropy and key generation](#/sim/keys-entropy-keygen)
- [SSH authentication](#/sim/keys-ssh-auth)
- [SSH certificates](#/sim/keys-ssh-certificates)
- [X.509 chain](#/sim/keys-x509-chain)
- [TLS handshake](#/sim/keys-tls-handshake)
- [Hybrid TLS](#/sim/keys-tls-pq)
- [Hybrid SSH](#/sim/keys-ssh-pq)
- [Post-quantum certificates](#/sim/keys-pq-certificates)

## References and further reading

- [RFC 4949 — Internet Security Glossary](https://www.rfc-editor.org/rfc/rfc4949)
- [RFC 5280 — X.509](https://www.rfc-editor.org/rfc/rfc5280)
- [RFC 8446 — TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446)
- [NIST PQC](https://csrc.nist.gov/projects/post-quantum-cryptography)
- [OpenSSH manual](https://man.openbsd.org/ssh)
- [OpenSSL documentation](https://docs.openssl.org/)
