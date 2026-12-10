# SSH certificates and short-lived access

SSH certificates solve the operational problem of static `authorized_keys`: they let a CA vouch for a public key, a principal, a validity window and a set of constraints. The server trusts the CA once, and access becomes a signed, expiring statement instead of an accumulating list of keys.

> Every CA, certificate, principal and serial in this track is simulated. No certificate is issued and no login is attempted.

## The model

```text
user private key + CA-signed public certificate  ->  server
server trusts CA public key + maps principal     ->  account
```

The certificate contains:

| Field | Meaning |
|---|---|
| Key type and public key | The certified key |
| Serial | Unique identifier for audit and revocation |
| Type | User or host certificate |
| Key ID | Human-readable label chosen at signing |
| Principals | Account or host names the certificate may claim |
| Valid after / before | Validity window |
| Critical options | Constraints the server must enforce (`force-command`, `source-address`, `verify-required`, …) |
| Extensions | Optional capabilities (`permit-pty`, `permit-port-forwarding`, …) |
| Signature | CA signature over the certificate |

A certificate is public. It is useless without the matching private key, which still proves possession.

## Create a user certificate

```bash
# CA key, ideally offline or in an HSM
ssh-keygen -t ed25519 -f /etc/ssh/ca/user_ca -C "user-ca"

# user key
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_lab -C "lab@example.com"

# sign the public key for the deploy account, one hour
ssh-keygen -s /etc/ssh/ca/user_ca \
    -I deploy-2026-12-03 \
    -n deploy \
    -V 202612030800:202612030900 \
    ~/.ssh/id_ed25519_lab.pub
```

This produces `~/.ssh/id_ed25519_lab-cert.pub`. The client offers the certificate and proves possession of the private key.

Inspect the certificate:

```bash
ssh-keygen -L -f ~/.ssh/id_ed25519_lab-cert.pub
```

## Server trust

```text
# /etc/ssh/sshd_config
TrustedUserCAKeys /etc/ssh/ca/user_ca.pub
```

The certificate principal must map to the target account. Options:

- the principal equals the account name (`deploy` → `deploy`);
- `AuthorizedPrincipalsFile` lists allowed principals per account;
- `AuthorizedPrincipalsCommand` generates the list dynamically;
- a `principals=` option in `authorized_keys` maps a certificate to that entry.

A CA signature without a matching principal is not authorization.

Example `AuthorizedPrincipalsFile`:

```text
# /etc/ssh/auth_principals/deploy
deploy
deploy-prod
```

Only certificates whose principal is listed can log in as `deploy`.

## Critical options and extensions

Critical options are enforced by the server:

```bash
ssh-keygen -s user_ca \
    -I deploy-2026-12-03 \
    -n deploy \
    -V 202612030800:202612030900 \
    -O force-command=/usr/local/bin/deploy \
    -O source-address=198.51.100.0/24 \
    -O no-pty \
    ~/.ssh/id_ed25519_lab.pub
```

| Option | Effect |
|---|---|
| `force-command` | Run only this command |
| `source-address` | Restrict the source network |
| `verify-required` | Require a FIDO user-verification gesture |
| `no-pty` | Refuse PTY allocation |
| `no-port-forwarding` | Refuse forwarding |
| `no-agent-forwarding` | Refuse agent forwarding |
| `permit-pty` (extension) | Allow PTY allocation |
| `permit-port-forwarding` (extension) | Allow forwarding |

Do not put a security decision in a non-critical option. The server may ignore unknown non-critical options.

## Host certificates

The same model applies to servers:

```bash
ssh-keygen -s /etc/ssh/ca/host_ca \
    -I lab-server-01 \
    -h \
    -n lab.example.com,lab \
    -V -5m:+52w \
    /etc/ssh/ssh_host_ed25519_key.pub
```

The client trusts the host CA:

```text
# ~/.ssh/known_hosts
@cert-authority *.example.com ssh-ed25519 AAAAC3Nza... host-ca
```

Now any host certificate signed by that CA for a matching name is accepted. This scales host identity and rotation across a fleet.

Requirements:

- protect the host CA as carefully as the user CA;
- include every name clients use;
- rotate before expiry;
- monitor certificate expiry and revocation;
- do not let the host certificate become a reason to disable host-key checking.

## Short-lived access

A one-hour certificate limits the value of a stolen key. It does not eliminate the need to:

- protect the private key;
- revoke compromised certificates;
- log issuance and use;
- check clock synchronization;
- maintain a break-glass path for the CA or signer outage.

Short validity plus a signing service is the core of modern SSH access platforms. The signer decides who gets which principal, for how long and with which options.

## Revocation

When a key or certificate is compromised, use a Key Revocation List:

```bash
# Revoke a public key directly:
ssh-keygen -k -f /etc/ssh/ca/revoked.krl /path/to/stolen-key.pub
# Or revoke a certificate serial through a spec file:
echo "serial: 4211" > /etc/ssh/ca/krl-spec
ssh-keygen -k -f /etc/ssh/ca/revoked.krl -s /etc/ssh/ca/user_ca.pub /etc/ssh/ca/krl-spec
```

Server configuration:

```text
RevokedKeys /etc/ssh/ca/revoked.krl
```

Also remove the key from `authorized_keys` if it is also used there. Test that the revoked certificate is rejected. A KRL that is configured but not read creates false confidence.

## Operational workflow

A mature flow looks like:

1. authenticate the human or workload to an access service;
2. decide the principal and constraints;
3. sign a short-lived certificate with the CA;
4. return the certificate to the client;
5. the client logs in;
6. the server logs the certificate serial and CA;
7. the certificate expires;
8. revocation handles the exceptional case.

The CA private key should not be available to every engineer or every CI job. Use a signing service with policy, audit and rate limits.

## Home user guidance

For a handful of machines, plain keys with good hygiene are usually enough. Certificates add value when:

- you have many hosts and want to stop copying `authorized_keys`;
- you want automatic expiry for temporary access;
- you want host identity to scale across rebuilds.

A small home CA can be useful, but protect the CA key and keep a recovery copy offline. Losing the CA can lock you out of every host that trusts it.

## Advanced administrator checklist

- Separate user and host CAs; protect both.
- Sign only public keys; never send private keys to the CA.
- Use short validity and explicit principals.
- Enforce critical options for service accounts.
- Publish the CA trust anchor through configuration management.
- Monitor issuance, expiry, serials and failed principal checks.
- Test revocation and rotation.
- Document the break-glass path for CA outage.

## Simulate it

- [SSH certificates — CA, principals and short-lived access](#/sim/ssh-certificates)
- [Hardening sshd — effective policy and verification](#/sim/ssh-hardening)

## References and further reading

- [OpenSSH ssh-keygen — certificates](https://man.openbsd.org/ssh-keygen#CERTIFICATES)
- [OpenSSH PROTOCOL.certkeys](https://github.com/openssh/openssh-portable/blob/master/PROTOCOL.certkeys)
- [sshd_config(5) — TrustedUserCAKeys, RevokedKeys, AuthorizedPrincipalsFile](https://man.openbsd.org/sshd_config)
- [RFC 4252 — SSH Authentication Protocol](https://www.rfc-editor.org/rfc/rfc4252)
- [NIST SP 800-57 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)
- [step-ca — SSH certificate authority](https://smallstep.com/docs/step-ca/)
- [HashiCorp Vault — SSH secrets engine](https://developer.hashicorp.com/vault/docs/secrets/ssh)

Next: [Agents, file permissions and key hygiene](#/learn/ssh-09-agent-file-hygiene).
