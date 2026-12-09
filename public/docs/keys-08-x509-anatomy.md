# X.509 anatomy: fields, extensions, chains and path validation

An X.509 certificate is a signed statement: “this public key belongs to these names and may be used for these purposes until this time, subject to these constraints.” The signature is only one part of validation.

> All certificates, serials and chain results are simulated. No certificate is issued.

## The outer structure

```text
Certificate
├── tbsCertificate
│   ├── version
│   ├── serialNumber
│   ├── signatureAlgorithm
│   ├── issuer
│   ├── validity (notBefore, notAfter)
│   ├── subject
│   ├── subjectPublicKeyInfo
│   ├── issuerUniqueID (rare)
│   ├── subjectUniqueID (rare)
│   └── extensions
└── signatureAlgorithm
└── signatureValue
```

The signature covers the `tbsCertificate`. The outer `signatureAlgorithm` must match the inner one.

## Names and SAN

| Field | Meaning |
|---|---|
| Issuer | Who signed the certificate |
| Subject | Who the certificate is about |
| Common Name (CN) | Legacy display name; not sufficient for hostname validation |
| Subject Alternative Name (SAN) | DNS names, IPs, emails, URIs actually validated |
| Wildcard | `*.example.com` matches one label, not `a.b.example.com` |

Browsers and modern clients ignore CN-only hostname matching. A certificate for `example.com` does not automatically cover `www.example.com`; SAN must include it.

## Validity

`notBefore` and `notAfter` bound the certificate. Clients check the current time with clock skew. A certificate that is valid for 10 years may still be rejected by policy or CA/Browser Forum limits.

Current public TLS lifetime direction (as reflected by key-scanner and CA/Browser Forum schedule):

| From | Maximum |
|---|---|
| 15 March 2026 | 200 days |
| 15 March 2027 | 100 days |
| 15 March 2029 | 47 days |

Use 90 days or less and automate renewal. Verify the current CA/Browser Forum ballot before relying on a date.

## Subject Public Key Info

`subjectPublicKeyInfo` contains:

- algorithm OID (RSA, EC, Ed25519, …);
- parameters (curve OID for EC);
- public key bits.

Examples:

| Algorithm | OID | Key |
|---|---|---|
| RSA | 1.2.840.113549.1.1.1 | modulus + exponent |
| ECDSA P-256 | 1.2.840.10045.2.1 + 1.2.840.10045.3.1.7 | point |
| Ed25519 | 1.3.101.112 | 32-byte point |

## Key usage and EKU

| Extension | Purpose |
|---|---|
| `keyUsage` | Low-level allowed operations: digitalSignature, keyEncipherment, keyCertSign, cRLSign, … |
| `extendedKeyUsage` | Purpose: serverAuth, clientAuth, codeSigning, emailProtection, timeStamping |
| `basicConstraints` | Is this a CA? Path length constraint |
| `subjectAltName` | Names/IPs |
| `nameConstraints` | Allowed/forbidden name subtrees |
| `authorityInfoAccess` | OCSP/CA issuer URLs |
| `crlDistributionPoints` | CRL URLs |
| `certificatePolicies` | Policy OIDs |
| `signedCertificateTimestampList` | Embedded CT SCTs |
| `tlsfeature` | Must-staple (status_request) |

A server certificate should have `serverAuth` EKU and a keyUsage consistent with its key (digitalSignature for ECDSA/Ed25519; digitalSignature or keyEncipherment for RSA, depending on key exchange).

## CA and path length

A root CA is self-signed and is a trust anchor. An intermediate CA has `basicConstraints CA:TRUE` and may have a path length constraint. A leaf must have `CA:FALSE`.

Path validation checks:

1. Build a chain to a trusted root.
2. Verify each signature with the issuer key.
3. Check validity at each step.
4. Check names/SAN for the target.
5. Check key usage/EKU for the purpose.
6. Check basic constraints, path length and name constraints.
7. Check revocation (OCSP/CRL) where policy requires.
8. Check algorithm policy and certificate policies.

A chain can be cryptographically valid but still rejected for name, usage, expiry, revocation or policy.

## Chain order

The server should send:

```text
leaf certificate
intermediate certificate(s)
```

Do not send the root unless required. Clients already have the root; sending it adds bytes and can confuse chain builders. The order matters: leaf first, then issuers.

A common outage: the server sends only the leaf, and desktop browsers cache the intermediate while Android/CLI clients fail.

## Certificate Transparency

CT logs make issuance auditable. A certificate may include embedded SCTs, or the CA may submit it separately. Monitor CT for:

- unexpected names;
- unexpected CAs;
- reissuance after revocation;
- wildcard certificates;
- certificates for internal names.

CT is detection, not prevention.

## Revocation

| Mechanism | How it works | Trade-off |
|---|---|---|
| CRL | CA publishes a signed list | Size/freshness |
| OCSP | Client asks responder | Privacy/latency/availability |
| OCSP stapling | Server staples a signed response | Server must refresh |
| Short-lived certs | Expiry replaces revocation | Automation required |
| Must-staple | Certificate requires a staple | Outage if staple fails |

Let’s Encrypt ended OCSP in August 2025 and relies on CRLs; a missing OCSP URL is not automatically a misconfiguration. Check the CA’s current practice.

## Simulate it

- [X.509 chain validation](#/sim/keys-x509-chain)
- [CSR and certificate issuance](#/sim/keys-csr-issuance)

## References and further reading

- [RFC 5280 — X.509 PKI](https://www.rfc-editor.org/rfc/rfc5280)
- [RFC 6960 — OCSP](https://www.rfc-editor.org/rfc/rfc6960)
- [RFC 6962 — Certificate Transparency](https://www.rfc-editor.org/rfc/rfc6962)
- [CA/Browser Forum Baseline Requirements](https://cabforum.org/working-groups/server/baseline-requirements/)
- [RFC 7633 — Must-Staple](https://www.rfc-editor.org/rfc/rfc7633)
- [OpenSSL x509 documentation](https://docs.openssl.org/master/man1/openssl-x509/)

Next: [TLS 1.2 and 1.3 handshakes: from ClientHello to Finished](#/learn/keys-09-tls-handshake).
