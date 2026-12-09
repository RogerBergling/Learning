# Inventory and monitoring: know every key, certificate and endpoint

You cannot rotate, revoke or migrate what you do not know exists. Advanced key management starts with an inventory that links keys and certificates to owners, services, trust anchors, endpoints and expiration dates.

> All inventory rows and scan results are simulated. No endpoint is scanned.

## What to inventory

| Object | Fields |
|---|---|
| TLS certificate | SAN, issuer, serial, key algorithm, signature, validity, chain, OCSP/CT |
| SSH host key | host, key type, fingerprint, certificate/CA, known_hosts |
| SSH user key | owner, device, fingerprint, purpose, expiration, authorized_keys |
| CA/root | trust store, path length, key algorithm, ceremony, expiry |
| HSM/key | slot, label, algorithm, owner, non-exportable, backup |
| Endpoint | hostname, port, terminator, owner, TLS/SSH policy |
| PQC | negotiated group, certificate signature, client support |

## Discovery sources

- TLS scans of known endpoints;
- certificate transparency;
- configuration management/CMDB;
- load balancer/ingress inventories;
- SSH known_hosts/authorized_keys/CA inventory;
- cloud IAM/key stores;
- code repositories and CI secrets scanning;
- application dependency manifests.

A scan sees the public endpoint. The inventory must also capture internal endpoints, expired certificates, offline roots and keys not currently served.

## key-scanner

The companion project checks:

- TLS versions, ciphers, chains, key sizes, signatures, expiry, OCSP/CT;
- SSH host keys, public keys, fingerprints and hybrid KEX;
- hybrid PQ groups and certificate signature separation;
- remediation commands.

It is a diagnostic, not an SSL Labs certification. Use it for regular drift checks and evidence, then verify critical findings manually.

## Metrics that matter

| Metric | Why |
|---|---|
| Expiry within 30/14/7 days | Prevent outages |
| RSA < 2048 / RSA 2048 | Weak/legacy keys |
| SHA-1/MD5 signatures | Broken algorithms |
| TLS 1.0/1.1 enabled | Deprecated protocols |
| No forward secrecy | Key compromise risk |
| Missing intermediate | Client failures |
| Hostname/SAN mismatch | Trust failure |
| No PQ KEX | HNDL exposure |
| Classical certificate signature | PQ migration status |
| Unknown/unowned cert | Shadow inventory |

## Certificate Transparency monitoring

Monitor CT logs for:

- unexpected names/subdomains;
- unexpected CAs;
- new wildcard certificates;
- reissuance after revocation;
- internal names leaked to public logs.

CT is detection, not prevention. Pair it with issuance policy and CAA.

## Revocation monitoring

- Check OCSP/CRL for critical certificates.
- Track must-staple and stapling health.
- Alert on revoked/unavailable.
- For SSH, verify KRL loading and serials.

## Drift detection

Alert on:

- certificate/key changed outside change control;
- algorithm downgrade;
- trust store change;
- new listening endpoint;
- SSH host-key change;
- policy file change;
- PQ group lost after upgrade.

## Dashboard and ownership

Each dashboard row should have:

```text
service, owner, endpoint, cert/key ID, algorithm, expiry,
issuer, chain status, revocation, PQ status, last scan, next action
```

An unowned certificate is an outage/incident waiting to happen.

## Simulate it

- [Hardening and scan](#/sim/keys-hardening-scan)
- [Certificate expiry outage](#/sim/keys-expiry-outage)

## References and further reading

- [key-scanner](https://github.com/RogerBergling/key-scanner)
- [RFC 6962 — Certificate Transparency](https://www.rfc-editor.org/rfc/rfc6962)
- [RFC 6960 — OCSP](https://www.rfc-editor.org/rfc/rfc6960)
- [CA/Browser Forum](https://cabforum.org/)
- [NIST SP 800-57 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)

Next: [Hardening TLS and SSH: policy, configuration and validation](#/learn/keys-21-hardening).
