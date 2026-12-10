# SSH certificates at scale: CA, principals, options and revocation

Static `authorized_keys` files do not scale. An SSH certificate authority signs a public key with a principal, a validity window and constraints, so servers trust the CA once and access becomes a short-lived statement. This is the SSH equivalent of a PKI — with different formats and policy.

> All CA keys, certificates, principals and serials are simulated. No certificate is issued.

## The certificate

An OpenSSH certificate contains:

| Field | Meaning |
|---|---|
| Key type | `ssh-ed25519-cert-v01@openssh.com` etc. |
| Nonce | Random value |
| Public key | The certified key |
| Serial | Unique identifier |
| Type | User or host |
| Key ID | Human-readable label |
| Principals | Account/host names |
| Valid after/before | Validity window |
| Critical options | Enforced constraints |
| Extensions | Optional capabilities |
| Reserved | Future use |
| Signature key | CA public key |
| Signature | CA signature |

A certificate is public. Possession of the matching private key is still required.

## CA design

- **User CA** signs user keys for interactive/automation access.
- **Host CA** signs host keys so clients trust the CA once.
- Separate CAs for production, staging and high-risk roles.
- CA private keys offline or in an HSM/signing service.
- Signing service authenticates the requester, checks policy and logs every serial.
- Short validity (minutes to hours) for human access; longer for controlled automation.

Do not put the CA private key on every server. The server only needs `TrustedUserCAKeys` (the CA public key).

## Signing a user key

```bash
ssh-keygen -s /etc/ssh/ca/user_ca \
  -I deploy-2026-12-09 \
  -n deploy \
  -V 20261209080000:20261209090000 \
  -O no-pty \
  -O source-address=203.0.113.0/24 \
  /home/deploy/.ssh/id_ed25519.pub
```

Produces `id_ed25519-cert.pub`. The private key never leaves the user.

Inspect:

```bash
ssh-keygen -L -f id_ed25519-cert.pub
```

## Principals

A principal is the name the certificate may claim. The server must map it to an account:

```text
TrustedUserCAKeys /etc/ssh/ca/user_ca.pub
AuthorizedPrincipalsFile /etc/ssh/auth_principals/%u
```

`/etc/ssh/auth_principals/deploy`:

```text
deploy
deploy-prod
```

A CA signature alone is not authorization. The principal must match the target account or an explicitly allowed mapping.

## Critical options and extensions

Critical options are enforced by the server:

| Option | Effect |
|---|---|
| `force-command` | Only this command |
| `source-address` | Restrict source CIDR |
| `verify-required` | Require FIDO user verification |
| `no-pty` | No PTY |
| `no-port-forwarding` | No forwarding |
| `no-agent-forwarding` | No agent forwarding |

Extensions include `permit-pty`, `permit-port-forwarding`, `permit-agent-forwarding`, `permit-X11-forwarding` and `permit-user-rc`. A security decision belongs in a critical option, not an optional extension.

## Host certificates

```bash
ssh-keygen -s /etc/ssh/ca/host_ca \
  -I web01-2026-12-09 \
  -h \
  -n web01.example.com,web01 \
  -V -5m:+52w \
  /etc/ssh/ssh_host_ed25519_key.pub
```

Client trust:

```text
@cert-authority *.example.com ssh-ed25519 AAAAC3Nza... host-ca
```

Host certificates scale host-key rotation: clients trust the CA, not every host key. Protect the host CA and monitor expiry.

## Revocation

- **KRL:** revoke by public key (`ssh-keygen -k -f revoked.krl key.pub`) or by serial with a spec file: `echo "serial: 4211" > krl-spec && ssh-keygen -k -f revoked.krl -s user_ca.pub krl-spec`. The server loads it with `RevokedKeys`.
- **Remove from authorized_keys** if the key is also static.
- **Short validity** reduces the window.
- **Serial tracking** lets you identify and revoke a specific certificate.

Test that the KRL is loaded and the revoked serial is rejected. A configured but unread KRL is false confidence.

## Signing service

A production CA should not be an `ssh-keygen` run on an admin laptop. A signing service:

- authenticates the human/workload (OIDC, mTLS, SSO);
- checks group/role and target principal;
- enforces critical options and validity;
- signs with an HSM-protected CA key;
- records requester, serial, principal and time;
- supports revocation and audit export.

Examples: HashiCorp Vault SSH secrets engine, step-ca, Teleport, cloud IAM-based SSH. The exact product is less important than the policy boundary.

## Rotation and incident response

- Rotate CA keys on a schedule and after compromise.
- Publish new CA public keys before removing old ones.
- Keep old CA trust for the certificate overlap window.
- On CA compromise, treat every issued certificate as suspect, revoke/rotate and re-issue.
- On user key compromise, revoke the certificate serial/key and check for persistence.

## Simulate it

- [SSH certificates](#/sim/keys-ssh-certificates)
- [Rotation and revocation](#/sim/keys-rotation-revocation)

## References and further reading

- [OpenSSH PROTOCOL.certkeys](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.certkeys)
- [ssh-keygen(1) — certificates](https://man.openbsd.org/ssh-keygen#CERTIFICATES)
- [sshd_config(5) — TrustedUserCAKeys, RevokedKeys](https://man.openbsd.org/sshd_config)
- [HashiCorp Vault — SSH secrets engine](https://developer.hashicorp.com/vault/docs/secrets/ssh)
- [step-ca — SSH certificates](https://smallstep.com/docs/step-ca/)
- [Teleport — SSH access](https://goteleport.com/docs/)

Next: [X.509 anatomy: fields, extensions, chains and path validation](#/learn/keys-08-x509-anatomy).
