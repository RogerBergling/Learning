# PKI operations: roots, intermediates, ACME, CT, OCSP and CRLs

A public key infrastructure is a chain of trust plus the operational process that issues, renews, revokes and audits certificates. The cryptography is the easy part; the process is where outages and trust failures live.

> All CAs, certificates, logs and statuses are simulated. No certificate is issued.

## Root and intermediate CAs

| Role | Trust | Key protection | Lifetime |
|---|---|---|---|
| Root CA | Trust anchor in clients | Offline / HSM, ceremony | 10–25 years |
| Intermediate CA | Signed by root | HSM, online issuance | Months–years |
| Leaf | Signed by intermediate | Server/HSM | 47–200 days (public TLS direction) |

A root should not issue leaf certificates directly. An intermediate limits the blast radius and lets you rotate issuance without changing the root trust anchor.

The server should send the leaf and required intermediates, not the root. Clients already trust the root.

## Cross-signing

Cross-signing lets a new root be trusted by clients that only trust an old root:

```text
new root public key <- old root signature
new root public key <- new root self-signature
```

During a root migration, serve a chain that reaches both trust paths. Plan the overlap and removal date.

## Trust stores

| Store | Used by |
|---|---|
| OS trust store | curl, OpenSSL, system services |
| Browser trust store | Browser TLS |
| Java truststore (JKS/PKCS#12) | Java applications |
| Python certifi | Python HTTP clients |
| Container base image | Minimal containers |
| Application pin | Mobile/desktop/agent |

A certificate trusted on your laptop may fail in a container, an Android device or a Java service. Verify in the actual relying party.

## CSR and issuance

A CSR contains the public key, subject/SAN and a self-signature proving possession of the private key. The CA validates identity/authorization and issues a certificate.

```bash
openssl req -new -key server.key -out server.csr -config csr.cnf
openssl req -in server.csr -noout -verify -text
```

The CA must not receive the private key. A CA that asks for it is a red flag.

## ACME

ACME automates domain validation and issuance:

```text
account -> order -> authorization -> challenge -> CSR -> certificate
```

Challenges include HTTP-01, DNS-01 and TLS-ALPN-01. DNS-01 is required for wildcards. The client must handle renewal, deployment, reload and failure alerts.

A certificate that renews but is not deployed is still an outage. Test the full path: issue → install → reload → verify live.

## Certificate Transparency

CT logs record certificates. A CA may embed SCTs or submit separately. Monitor:

- unexpected domains/subdomains;
- unexpected issuing CAs;
- reissuance after revocation;
- wildcard certificates;
- internal names;
- certificates for acquired/forgotten brands.

CT is detection, not prevention. It does not block issuance.

## OCSP and CRLs

| Mechanism | Pros | Cons |
|---|---|---|
| CRL | Simple, signed list | Large, freshness |
| OCSP | Per-cert status | Privacy, latency, responder availability |
| Stapling | Server supplies OCSP | Must refresh, can break |
| Must-staple | Hard fail if no staple | Outage risk |
| Short-lived | Expiry limits misuse | Automation required |

Let’s Encrypt ended OCSP in August 2025 and uses CRLs; an empty OCSP URL is not necessarily a misconfiguration. Verify the CA’s current revocation model.

## Certificate lifetime

The public TLS direction is shortening:

| Date | Maximum |
|---|---|
| 15 March 2026 | 200 days |
| 15 March 2027 | 100 days |
| 15 March 2029 | 47 days |

90 days or less is a practical target. Short lifetimes make automation, monitoring and rollback mandatory. Verify the current CA/Browser Forum ballot.

## Chain building

```bash
openssl verify -CAfile root.pem -untrusted chain.pem leaf.pem
openssl s_client -connect app.example.com:443 -servername app.example.com -showcerts
```

Check:

- leaf first, then intermediates;
- no missing intermediate;
- no root sent unnecessarily;
- correct order;
- chain matches the served certificate;
- AIA/CRLDP reachable or intentionally offline.

## Operational runbook

1. Inventory the certificate and owner.
2. Generate/rotate the key in the approved boundary.
3. Create the CSR with SAN/KU/EKU.
4. Issue via the CA/ACME.
5. Build and verify the chain.
6. Deploy atomically.
7. Reload the terminator.
8. Verify the live endpoint.
9. Monitor expiry/CT/revocation.
10. Retire the old certificate after overlap.

## Simulate it

- [CSR and certificate issuance](#/sim/keys-csr-issuance)
- [ACME automation](#/sim/keys-acme)
- [X.509 chain validation](#/sim/keys-x509-chain)

## References and further reading

- [RFC 8555 — ACME](https://www.rfc-editor.org/rfc/rfc8555)
- [RFC 5280 — X.509 PKI](https://www.rfc-editor.org/rfc/rfc5280)
- [RFC 6960 — OCSP](https://www.rfc-editor.org/rfc/rfc6960)
- [RFC 6962 — Certificate Transparency](https://www.rfc-editor.org/rfc/rfc6962)
- [CA/Browser Forum Baseline Requirements](https://cabforum.org/working-groups/server/baseline-requirements/)
- [Let’s Encrypt — OCSP end of life](https://letsencrypt.org/2025/08/06/ocsp-service-has-reached-end-of-life)

Next: [Creating keys, CSRs and certificates: OpenSSL end to end](#/learn/keys-11-certificate-creation).
