# Post-quantum TLS: hybrid key exchange and certificate signatures

TLS can adopt post-quantum key exchange without replacing the certificate. That is the practical near-term migration: keep the classical certificate chain, add a hybrid group, and verify what the handshake actually negotiated. It protects recorded sessions; it does not make the certificate signature quantum-safe.

> All groups, versions and commands are simulated. Do not test endpoints you do not own.

## Why hybrid TLS first

A hybrid group combines a classical ECDH (usually X25519) with ML-KEM. The session key remains secure if either component holds. This protects against harvest-now-decrypt-later while preserving classical security if the new KEM has a flaw.

TLS 1.3 is required for the deployed PQ groups. TLS 1.2 has no standard ML-KEM integration in the same way.

## Group names

| Group | Composition | Notes |
|---|---|---|
| `X25519MLKEM768` | X25519 + ML-KEM-768 | Common hybrid name; OpenSSL/Go |
| `SecP256r1MLKEM768` | P-256 + ML-KEM-768 | Alternative hybrid |
| `SecP384r1MLKEM1024` | P-384 + ML-KEM-1024 | Higher security/size |
| `MLKEM1024` | Pure ML-KEM-1024 | No classical fallback |
| `X25519` | Classical | No PQ protection |

Names and availability depend on the library and protocol version. A client offering a group does not mean the server supports it; verify the negotiated group.

## OpenSSL

OpenSSL 3.5+ provides ML-KEM and hybrid groups. Check:

```bash
openssl list -kem-algorithms
openssl s_client -groups X25519MLKEM768 -connect app.example.com:443 -tls1_3
```

Look for:

```text
Negotiated TLS1.3 group: X25519MLKEM768
```

If the server does not support the group, the handshake fails or negotiates a fallback, depending on the client configuration.

## HAProxy

HAProxy passes the group list to its TLS library:

```haproxy
global
  ssl-default-bind-curves X25519MLKEM768:X25519:P-256
```

Or per bind:

```haproxy
bind :443 ssl crt /etc/haproxy/certs/site.pem curves X25519MLKEM768:X25519:P-256
```

Validate before reload:

```bash
haproxy -c -f /etc/haproxy/haproxy.cfg
systemctl reload haproxy
```

Older OpenSSL builds reject unknown group names and may refuse to start. Test on a staging listener first.

## nginx and other terminators

nginx uses OpenSSL; support depends on the linked library and version. Check the negotiated group, not only the config. A terminator may support hybrid groups while the upstream does not; that is fine for the client-facing hop but not end-to-end.

## Certificate signatures are separate

A TLS 1.3 handshake uses:

1. hybrid KEX for the session secret;
2. a certificate with a classical signature (ECDSA/RSA/Ed25519);
3. `CertificateVerify` signing the transcript with the certificate key.

A hybrid group protects only step 1. The certificate still authenticates the server with a classical signature. Full PQ authentication requires a PQ certificate or a hybrid certificate chain, plus client trust.

## Client support

Support varies by browser, library, OS and middlebox. Test:

- modern Chrome/Firefox/Safari;
- curl/OpenSSL;
- mobile clients;
- load balancers/WAFs;
- legacy clients that may fail on larger handshakes.

A server that only offers hybrid groups may break old clients. Keep a classical fallback during migration; measure the negotiated group.

## Verification checklist

- TLS 1.3 enabled;
- hybrid group offered and negotiated;
- certificate chain valid;
- certificate signature algorithm known;
- fallback group available for old clients;
- performance and handshake size acceptable;
- monitoring records the negotiated group;
- no false claim of “fully quantum-safe”.

## Simulate it

- [Hybrid TLS negotiation](#/sim/keys-tls-pq)
- [Post-quantum migration](#/sim/keys-pq-migration)

## References and further reading

- [RFC 8446 — TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446)
- [OpenSSL 3.5 — ML-KEM](https://docs.openssl.org/master/man7/OSSL_PROVIDER-default/)
- [HAProxy SSL/TLS configuration](https://docs.haproxy.org/2.8/configuration.html#5.1)
- [Cloudflare — X25519MLKEM768](https://blog.cloudflare.com/cloudflare-goes-post-quantum/)
- [key-scanner — PQC readiness](https://github.com/RogerBergling/key-scanner#post-quantum-readiness-tls-and-ssh)
- [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/ipd)

Next: [Post-quantum SSH: sntrup761x25519 and mlkem768x25519](#/learn/keys-17-pq-ssh).
