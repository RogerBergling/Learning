# TLS 1.2 and 1.3 handshakes: from ClientHello to Finished

TLS has two jobs: authenticate the server (usually with an X.509 certificate) and establish fresh symmetric keys for the record layer. The handshake is the negotiation and proof; the record layer is the bulk encryption.

> All hellos, certificates, signatures and keys are simulated. No TLS connection is made.

## TLS 1.3 at a glance

```text
ClientHello
  + key_share (X25519 / hybrid)
  + supported_versions, cipher_suites, SNI, ALPN
ServerHello
  + selected version/cipher
  + key_share
EncryptedExtensions
Certificate
CertificateVerify
Finished
[tickets / PSK / 0-RTT optional]
```

The server can send its certificate after it has enough key material to encrypt the handshake. TLS 1.3 encrypts most of the handshake, including the certificate, which improves privacy.

## ClientHello

Important fields:

| Field | Meaning |
|---|---|
| `legacy_version` | Fixed 1.2 for compatibility in TLS 1.3 |
| `random` | 32-byte random |
| `cipher_suites` | AEAD suites |
| `supported_versions` | TLS 1.3/1.2 |
| `key_share` | Ephemeral public keys for groups |
| `signature_algorithms` | Signature schemes the client accepts |
| `server_name` (SNI) | Requested hostname |
| `alpn` | `h2`, `http/1.1` |
| `psk_key_exchange_modes` | PSK/resumption modes |

SNI is not encrypted in a normal TLS 1.3 handshake unless Encrypted Client Hello (ECH) is deployed. ALPN selects the application protocol.

## ServerHello

The server selects:

- TLS version;
- cipher suite;
- key share group;
- possibly a PSK identity.

TLS 1.3 cipher suites are AEAD-only and separate from the certificate signature algorithm:

```text
TLS_AES_256_GCM_SHA384
TLS_CHACHA20_POLY1305_SHA256
TLS_AES_128_GCM_SHA256
```

The certificate signature algorithm is chosen from the client's `signature_algorithms` and the server's key, e.g. `ecdsa_secp256r1_sha256`, `rsa_pss_rsae_sha256`, `ed25519`.

## Key schedule

TLS 1.3 derives secrets in stages:

```text
early secret (PSK)
handshake secret (ECDHE/KEM)
master secret
application traffic secrets
```

HKDF-Expand-Label produces keys/IVs for each direction. The handshake transcript is hashed and included in the Finished MAC. A change to any handshake message breaks Finished.

## Certificate and CertificateVerify

The server sends its certificate chain. `CertificateVerify` signs the handshake transcript with the private key corresponding to the leaf public key:

```text
signature = Sign(server_private_key, context_string || transcript_hash)
```

The client verifies:

- the chain to a trusted root;
- hostname/SAN;
- key usage/EKU;
- validity;
- the signature over the transcript;
- algorithm policy.

This is the step that proves the server possesses the private key for the certificate. A certificate alone is public.

## Finished

`Finished` is a MAC over the transcript with the handshake traffic secret. It proves both sides derived the same keys and saw the same handshake. After that, application data uses application traffic secrets.

## TLS 1.2

```text
ClientHello
ServerHello
Certificate
ServerKeyExchange (ECDHE parameters + signature)
ServerHelloDone
ClientKeyExchange
ChangeCipherSpec
Finished
```

In TLS 1.2, the cipher suite bundles key exchange, authentication, encryption and MAC. `ECDHE-RSA-AES128-GCM-SHA256` means ECDHE key exchange, RSA certificate authentication, AES-128-GCM record encryption, SHA-256 PRF/MAC context.

RSA key exchange (`TLS_RSA_WITH_...`) does not provide forward secrecy and is deprecated. Prefer ECDHE + AEAD.

## Session resumption and PSK

TLS 1.3 uses session tickets/PSK. Resumption can skip the certificate exchange, but the PSK is derived from a previous session and must be protected. 0-RTT data can be replayed; do not use it for non-idempotent actions.

## Record layer

Each record has:

- content type;
- legacy version;
- length;
- encrypted payload;
- AEAD tag.

TLS 1.3 encrypts the content type and uses per-record nonces derived from the traffic secret and sequence number. Reusing a sequence/nonce is catastrophic.

## SNI, ALPN and HTTP

A TLS terminator may route by SNI before it sees HTTP. A CDN/WAF may terminate TLS, inspect HTTP and re-encrypt to the origin. The origin sees a different client, TLS session and sometimes a different host.

ALPN `h2` selects HTTP/2; the request semantics remain HTTP, but header compression and multiplexing change the parser surface.

## Simulate it

- [TLS handshake](#/sim/keys-tls-handshake)
- [Hybrid post-quantum TLS](#/sim/keys-tls-pq)

## References and further reading

- [RFC 8446 — TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446)
- [RFC 5246 — TLS 1.2](https://www.rfc-editor.org/rfc/rfc5246)
- [RFC 8996 — Deprecating TLS 1.0/1.1](https://www.rfc-editor.org/rfc/rfc8996)
- [RFC 7301 — ALPN](https://www.rfc-editor.org/rfc/rfc7301)
- [RFC 6066 — SNI](https://www.rfc-editor.org/rfc/rfc6066)
- [RFC 8446 — key schedule](https://www.rfc-editor.org/rfc/rfc8446#section-7.1)

Next: [PKI operations: roots, intermediates, ACME, CT, OCSP and CRLs](#/learn/keys-10-pki-operations).
