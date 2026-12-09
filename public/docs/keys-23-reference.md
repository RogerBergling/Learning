# Key, certificate and PQC reference

A compact operator reference for the track. It is not a substitute for the exact RFC, NIST standard or your library’s manual.

> All commands are documentation shapes for an isolated lab. Verify versions and flags before use.

## File formats

| Format | Contents | Typical use |
|---|---|---|
| PEM | Base64 + headers | Certificates, keys, CSRs, chains |
| DER | Binary ASN.1 | Java, Windows, firmware |
| PKCS#1 | RSA key/signature | Legacy RSA |
| PKCS#7/CMS | Signed data, cert bundles | `.p7b` |
| PKCS#8 | Private key container | Modern keys |
| PKCS#10 | CSR | Certificate request |
| PKCS#12/PFX | Key + cert + chain | Windows/Java import |
| SEC1 | EC private key | Legacy EC |
| SPKI/PKIX | Public key | `PUBLIC KEY` PEM |
| OpenSSH | SSH private/public/cert | OpenSSH |
| RFC4716 | SSH public key | Some SSH tools |
| JWK | JSON key | JOSE/OIDC |
| JKS | Java KeyStore | Java servers |

## Algorithm sizes

| Algorithm | Public key | Signature | Security |
|---|---|---|---|
| Ed25519 | 32 B | 64 B | ~128-bit |
| ECDSA P-256 | 64 B | ~64 B | ~128-bit |
| RSA-2048 | 256 B | 256 B | ~112-bit |
| RSA-3072 | 384 B | 384 B | ~128-bit |
| ML-KEM-768 | 1184 B | — | ~NIST 3 |
| ML-DSA-65 | 1952 B | 3309 B | ~NIST 3 |
| SLH-DSA | larger | larger | hash-based |
| Falcon-512 | ~897 B | ~666 B | ~NIST 1 |

Sizes are approximate and implementation-dependent. Check FIPS/implementation tables.

## OpenSSL commands

```bash
# Key generation
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out key.pem
openssl genpkey -algorithm ED25519 -out key.pem
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out key.pem

# CSR
openssl req -new -key key.pem -out request.csr -config csr.cnf
openssl req -in request.csr -noout -verify -text

# Certificate inspection
openssl x509 -in cert.pem -noout -text
openssl x509 -in cert.pem -noout -dates
openssl x509 -in cert.pem -noout -pubkey

# Chain
openssl verify -CAfile root.pem -untrusted chain.pem leaf.pem

# Live endpoint
openssl s_client -connect example.com:443 -servername example.com -showcerts
openssl s_client -connect example.com:443 -servername example.com -tls1_3
openssl s_client -connect example.com:443 -servername example.com -groups X25519MLKEM768
```

## OpenSSH commands

```bash
ssh-keygen -t ed25519 -a 100 -C "device" -f ~/.ssh/id_ed25519
ssh-keygen -lf ~/.ssh/id_ed25519.pub
ssh-keygen -L -f cert.pub
ssh-keygen -s ca_key -I id -n principal -V 20261209080000:20261209090000 key.pub
ssh-keyscan -t ed25519,ecdsa,rsa host
ssh -Q kex
ssh -Q key
ssh -Q key-sig
sshd -t
sshd -T
ssh -vvv user@host
```

## TLS/SSH policy

| Control | Preferred |
|---|---|
| TLS versions | 1.3; 1.2 if required |
| KEX | X25519MLKEM768 / sntrup761x25519 / mlkem768x25519, X25519 |
| Ciphers | AES-GCM, ChaCha20-Poly1305 |
| MACs | hmac-sha2-*-etm |
| SSH keys | Ed25519, ECDSA P-256, RSA 3072+ |
| TLS signatures | ECDSA P-256, Ed25519, RSA-PSS |
| Certificates | short-lived, SAN, KU/EKU, full chain |
| Revocation | OCSP/CRL/KRL/short-lived |

## RFCs and standards

- [RFC 5280 — X.509 PKI](https://www.rfc-editor.org/rfc/rfc5280)
- [RFC 2986 — PKCS#10 CSR](https://www.rfc-editor.org/rfc/rfc2986)
- [RFC 5958 — PKCS#8](https://www.rfc-editor.org/rfc/rfc5958)
- [RFC 8017 — PKCS#1 RSA](https://www.rfc-editor.org/rfc/rfc8017)
- [RFC 8032 — EdDSA](https://www.rfc-editor.org/rfc/rfc8032)
- [RFC 7748 — X25519/X448](https://www.rfc-editor.org/rfc/rfc7748)
- [RFC 8446 — TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446)
- [RFC 5246 — TLS 1.2](https://www.rfc-editor.org/rfc/rfc5246)
- [RFC 8996 — Deprecating TLS 1.0/1.1](https://www.rfc-editor.org/rfc/rfc8996)
- [RFC 8555 — ACME](https://www.rfc-editor.org/rfc/rfc8555)
- [RFC 6960 — OCSP](https://www.rfc-editor.org/rfc/rfc6960)
- [RFC 6962 — Certificate Transparency](https://www.rfc-editor.org/rfc/rfc6962)
- [RFC 4251–4254 — SSH](https://www.rfc-editor.org/rfc/rfc4253)
- [FIPS 203 — ML-KEM](https://csrc.nist.gov/pubs/fips/203/final)
- [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final)
- [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)
- [NIST IR 8547 — PQC transition](https://csrc.nist.gov/pubs/ir/8547/ipd)

## Further reading

- [OpenSSL documentation](https://docs.openssl.org/)
- [OpenSSH manual](https://man.openbsd.org/ssh)
- [OpenSSH post-quantum](https://www.openssh.com/pq.html)
- [key-scanner](https://github.com/RogerBergling/key-scanner)
- [key-scanner remediation](https://github.com/RogerBergling/key-scanner/blob/main/docs/remediation.md)
- [Mozilla SSL Configuration Generator](https://ssl-config.mozilla.org/)
- [CA/Browser Forum](https://cabforum.org/)

## Simulate it

- [Entropy and key generation](#/sim/keys-entropy-keygen)
- [SSH authentication](#/sim/keys-ssh-auth)
- [X.509 chain](#/sim/keys-x509-chain)
- [TLS handshake](#/sim/keys-tls-handshake)
- [Hybrid TLS](#/sim/keys-tls-pq)
- [Hybrid SSH](#/sim/keys-ssh-pq)
- [Post-quantum certificates](#/sim/keys-pq-certificates)

Next: [Keys, certificates and post-quantum glossary](#/learn/keys-glossary).
