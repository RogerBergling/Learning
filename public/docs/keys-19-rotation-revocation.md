# Rotation and revocation: planned change and emergency response

Keys and certificates expire, algorithms age and devices are lost. Rotation is a planned change; revocation is an emergency control. Both are only real when the relying party checks the new state.

> All serials, statuses and timelines are simulated. No certificate is revoked.

## Rotation versus revocation

| Action | Trigger | Goal | Verification |
|---|---|---|---|
| Rotation | Schedule, deprecation, hygiene | Replace key/cert before expiry | New key works; old retired |
| Revocation | Compromise, misuse, loss | Invalidate before expiry | CRL/OCSP/KRL/deny list |

Rotation is not revocation. A new key does not invalidate a stolen old key. A revocation does not replace a key the service still needs.

## Planned rotation

1. Generate the new key in the approved boundary.
2. Register the public key/certificate.
3. Trust the new key at all verifiers.
4. Activate the new key on the service.
5. Verify with a real client and a second path.
6. Keep the old key verify-only for the overlap.
7. Remove/revoke the old key.
8. Record evidence and update inventory.

For TLS, “trust” includes the chain, SNI/vhost, OCSP/CT and clients. For SSH, it includes `known_hosts`, CA trust, `authorized_keys` and agent/HSM availability.

## Certificate lifetime and automation

Short lifetimes reduce exposure but require automation:

- ACME order and challenge;
- CSR/key generation;
- chain build;
- deploy to every terminator;
- reload;
- live verification;
- alert on failure.

A certificate that renews but is not deployed is an outage. Test the full path in staging.

## Revocation mechanisms

| Mechanism | Covers | Checker |
|---|---|---|
| CRL | TLS certificates | Client/OS |
| OCSP | TLS certificates | Client/server staple |
| KRL | SSH keys/certificates | sshd `RevokedKeys` |
| `authorized_keys` removal | Static SSH keys | sshd |
| Session/credential disable | Cloud/API | IdP/API |
| Deny list | Application tokens | App |

A revocation file that is not loaded or checked is false confidence.

## Emergency compromise playbook

1. Confirm the scope: which key, cert, CA, host or user.
2. Preserve evidence before deleting.
3. Revoke the certificate/key/serial; disable the credential.
4. Replace the key and reissue.
5. Deploy and verify.
6. Check for persistence/other copies.
7. Rotate dependent secrets.
8. Notify per policy.
9. Document timeline and root cause.

If a CA key is compromised, assume every certificate it could issue is suspect. Revoke/rotate the CA trust and reissue the estate.

## Overlap windows

- TLS: keep the old certificate until clients have the new chain and OCSP/CT is healthy.
- SSH host keys: publish new fingerprint/host cert before removing old.
- SSH user keys: add new key before removing old.
- CA rotation: publish new CA trust before removing old.

Overlap is a risk window. Keep it as short as the client matrix allows.

## Revocation testing

- Query OCSP/CRL for a revoked test certificate.
- Add a test key to a KRL and confirm sshd rejects it.
- Remove a test key from `authorized_keys` and verify.
- Check clients that cache revocation.

## Simulate it

- [Rotation and revocation](#/sim/keys-rotation-revocation)
- [Certificate expiry outage](#/sim/keys-expiry-outage)

## References and further reading

- [RFC 5280 — CRL and path validation](https://www.rfc-editor.org/rfc/rfc5280)
- [RFC 6960 — OCSP](https://www.rfc-editor.org/rfc/rfc6960)
- [OpenSSH — RevokedKeys/KRL](https://man.openbsd.org/sshd_config#RevokedKeys)
- [NIST SP 800-57 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)
- [NIST SP 800-61 — Incident response](https://csrc.nist.gov/pubs/sp/800/61/r2/final)
- [CA/Browser Forum — revocation](https://cabforum.org/)

Next: [Inventory and monitoring: know every key, certificate and endpoint](#/learn/keys-20-monitoring-inventory).
