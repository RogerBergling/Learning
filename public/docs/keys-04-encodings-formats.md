# Key and certificate encodings: PEM, DER, ASN.1, PKCS and OpenSSH

A key can be the same mathematical object and still appear in many incompatible containers. “Convert the key” is never a cosmetic operation: you must know whether the private key, public key, certificate, chain or signature is inside, and whether the conversion preserved the trust relationship.

> All examples are simulated. Never upload a private key to an online converter.

## Base64 and PEM

PEM is base64 wrapped in `-----BEGIN ...-----` / `-----END ...-----` lines. It is not encryption; it is an encoding.

```text
-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE...
-----END PUBLIC KEY-----
```

PEM labels matter:

| Label | Content |
|---|---|
| `PUBLIC KEY` | SubjectPublicKeyInfo (SPKI) |
| `PRIVATE KEY` | PKCS#8 private key |
| `ENCRYPTED PRIVATE KEY` | PKCS#8 encrypted private key |
| `RSA PRIVATE KEY` | PKCS#1 RSA private key (legacy) |
| `EC PRIVATE KEY` | SEC1 EC private key (legacy) |
| `CERTIFICATE` | X.509 certificate |
| `CERTIFICATE REQUEST` | PKCS#10 CSR |
| `PKCS7` | PKCS#7/CMS bundle |
| `OPENSSH PRIVATE KEY` | OpenSSH private key container |

A `.pem` file can contain a key, a certificate, a chain or several blocks. Inspect it; do not guess from the extension.

## DER and ASN.1

DER is the binary ASN.1 encoding used inside PEM. ASN.1 is a schema language; DER is one deterministic serialization.

A TLV (tag-length-value) example:

```text
30 82 01 22   SEQUENCE, length 0x0122
  30 0d       SEQUENCE, length 13
    06 09 2a 86 48 86 f7 0d 01 01 01   OID rsaEncryption
    05 00     NULL
  ...
```

OIDs identify algorithms and extensions. For example:

| OID | Meaning |
|---|---|
| `1.2.840.113549.1.1.1` | rsaEncryption |
| `1.2.840.10045.2.1` | id-ecPublicKey |
| `1.3.101.112` | Ed25519 |
| `1.3.101.110` | X25519 |
| `1.3.6.1.5.5.7.3.1` | serverAuth EKU |
| `1.3.6.1.5.5.7.3.2` | clientAuth EKU |
| `2.5.29.17` | subjectAltName |
| `2.5.29.19` | basicConstraints |

Use `openssl asn1parse` to inspect structure, and `openssl x509 -text` for a decoded certificate.

## PKCS and SEC formats

| Format | Contains | Use |
|---|---|---|
| PKCS#1 | RSA key/signature structures | Legacy RSA keys, signatures |
| PKCS#7 / CMS | Signed/encrypted data, certificate bundles | `.p7b`, old trust bundles |
| PKCS#8 | Generic private key + algorithm | Modern private key container |
| PKCS#10 | CSR | Certificate request |
| PKCS#12 / PFX | Private key + certificate + chain, usually encrypted | Windows/Java import; never upload |
| SEC1 | EC private key | Legacy EC keys |
| PKIX / SPKI | Public key + algorithm | `PUBLIC KEY` PEM |
| JWK | JSON key representation | JOSE, OIDC, web APIs |
| JKS | Java KeyStore | Java servers; local conversion |
| RFC4716 | SSH public key format | Some SSH tools |

PKCS#12 is a container, not a security guarantee. It can be encrypted, but the passphrase and file must be protected.

## OpenSSH public key format

An OpenSSH `.pub` line:

```text
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... lab@example.com
```

The base64 decodes to a binary blob:

```text
string key_type      "ssh-ed25519"
string public_key    32 bytes
```

RSA public keys contain `e` and `n`; ECDSA contains the curve and point; Ed25519 contains the 32-byte point. The comment is not part of the cryptographic key.

Fingerprints are hashes of the blob:

```text
SHA256:base64(no padding, SHA-256(blob))
MD5:aa:bb:... (legacy)
```

## OpenSSH private key format

The `OPENSSH PRIVATE KEY` container is not PKCS#8. It contains:

```text
"openssh-key-v1\0"
string ciphername
string kdfname
string kdfoptions
uint32 number_of_keys
string public_key_blob
string encrypted_private_section
```

For an unencrypted key, `ciphername` is `none`. For an encrypted key, the private section is encrypted with the chosen cipher (commonly `aes256-ctr` + bcrypt or `chacha20-poly1305@openssh.com`) and the KDF is `bcrypt` with a salt and rounds. The decrypted private section contains check integers, the private key fields and padding.

This is why `ssh-keygen -p` can change a passphrase without changing the public key: it re-encrypts the private section.

## Conversions

| From → to | Command |
|---|---|
| PEM → DER | `openssl x509 -in cert.pem -outform DER -out cert.der` |
| DER → PEM | `openssl x509 -inform DER -in cert.der -out cert.pem` |
| PEM chain → PKCS#7 | `openssl crl2pkcs7 -nocrl -certfile chain.pem -out chain.p7b -outform DER` |
| PKCS#7 → PEM | `openssl pkcs7 -in chain.p7b -print_certs -out chain.pem` |
| PKCS#12 → PEM (local) | `openssl pkcs12 -in bundle.p12 -nodes -out bundle.pem` |
| PEM → PKCS#12 (local) | `openssl pkcs12 -export -out bundle.p12 -inkey key.pem -in cert.pem -certfile chain.pem` |
| PKIX public → OpenSSH | `ssh-keygen -i -m PKCS8 -f public.pem > public.pub` |
| OpenSSH public → PKIX | `ssh-keygen -e -m PKCS8 -f public.pub > public.pem` |
| Inspect certificate | `openssl x509 -in cert.pem -noout -text` |
| Inspect CSR | `openssl req -in request.csr -noout -text` |
| Verify chain | `openssl verify -CAfile root.pem -untrusted chain.pem leaf.pem` |

Never send a private key to a CA, a chat, an online converter or a ticket. The CA needs the CSR/public key only.

## Matching a key and certificate

RSA:

```bash
openssl x509 -in cert.pem -noout -modulus | openssl sha256
openssl rsa -in key.pem -noout -modulus | openssl sha256
```

ECDSA/Ed25519:

```bash
openssl x509 -in cert.pem -noout -pubkey | openssl pkey -pubin -outform DER | openssl sha256
openssl pkey -in key.pem -pubout -outform DER | openssl sha256
```

Matching hashes prove the public key is the same; they do not prove the certificate is trusted for the name.

## Simulate it

- [Key formats and conversion](#/sim/keys-entropy-keygen)
- [CSR and certificate issuance](#/sim/keys-csr-issuance)

## References and further reading

- [RFC 7468 — Textual encodings of PKIX](https://www.rfc-editor.org/rfc/rfc7468)
- [RFC 5280 — X.509 PKI](https://www.rfc-editor.org/rfc/rfc5280)
- [RFC 5958 — PKCS#8](https://www.rfc-editor.org/rfc/rfc5958)
- [RFC 8017 — PKCS#1](https://www.rfc-editor.org/rfc/rfc8017)
- [RFC 2986 — PKCS#10](https://www.rfc-editor.org/rfc/rfc2986)
- [RFC 7517 — JWK](https://www.rfc-editor.org/rfc/rfc7517)
- [OpenSSH PROTOCOL.key](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.key)

Next: [OpenSSH key anatomy: private format, KDF, agent and FIDO2](#/learn/keys-05-openssh-key-anatomy).
