# Host keys, known_hosts and man-in-the-middle defence

The host key answers one question: is this the server I intended to reach? It is the client’s defence against a man-in-the-middle. Everything else in SSH — strong ciphers, user keys, certificates — is built on top of that answer.

> Host keys and fingerprints in this track are simulated. No server is contacted.

## What a host key is

Every SSH server has one or more host key pairs, usually in `/etc/ssh/`:

```text
ssh_host_ed25519_key
ssh_host_ed25519_key.pub
ssh_host_rsa_key
ssh_host_rsa_key.pub
ssh_host_ecdsa_key
ssh_host_ecdsa_key.pub
```

The private half stays on the server. The public half is presented during key exchange and signed into the exchange hash. The client compares it with what it trusts.

A host key identifies a *host*, not a user and not an application. Rebuilding a server usually creates a new host key. That is a legitimate change — but it must be verified, not ignored.

## Fingerprints

A fingerprint is a hash of the public key, usually SHA-256 in base64:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
# 256 SHA256:9mQ... root@lab (ED25519)
```

The fingerprint is not secret. It is a comparison value. Its security comes from obtaining it through a trusted channel: a console, a provisioning system, a signed inventory or a host certificate.

Do not verify a fingerprint by reading it from the same SSH connection you are trying to secure. An attacker who controls that connection can show you their own key and their own fingerprint.

## known_hosts

`~/.ssh/known_hosts` stores trusted host keys. A plain entry looks like:

```text
lab.example.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI...
```

For a non-default port, the host is bracketed:

```text
[lab.example.com]:2222 ssh-ed25519 AAAAC3Nza...
```

Entries can be hashed (`HashKnownHosts yes`):

```text
|1|Fq3...|9mQ... ssh-ed25519 AAAAC3Nza...
```

Hashing hides host names from casual reading of the file. It does not make the trust decision stronger. `ssh-keygen -F lab.example.com` finds both hashed and plain entries.

## The verification flow

1. The server sends its host public key and a signature over the exchange hash.
2. The client looks up the host in `known_hosts`.
3. If the key matches, the connection proceeds.
4. If the host is unknown, the client applies `StrictHostKeyChecking`.
5. If the key differs, the client refuses and prints a warning.

The warning is not a prompt to disable verification. It means one of these is true:

- the server was rebuilt or its host key was rotated;
- DNS now points to a different host;
- a load balancer is presenting a different key;
- an attacker is intercepting the connection.

Verify the new fingerprint out of band before changing `known_hosts`.

## StrictHostKeyChecking

| Value | Behaviour |
|---|---|
| `yes` | Refuse unknown hosts and changed keys |
| `accept-new` | Accept a new host key on first use, but refuse a changed key |
| `no` | Accept new hosts and changed keys (dangerous) |
| `ask` | Prompt for unknown hosts (default in interactive use) |

`accept-new` is a reasonable automation compromise: it trusts the first connection, then pins it. It does not protect the first connection from a man-in-the-middle.

`StrictHostKeyChecking=no` plus `UserKnownHostsFile=/dev/null` is sometimes used in scripts and is almost always a mistake. It disables the only server-authentication control SSH has.

## ssh-keyscan

`ssh-keyscan` collects host keys without authenticating the server:

```bash
ssh-keyscan -t ed25519 lab.example.com
```

It is useful for inventory and for pre-seeding a lab. It is not a trust anchor. An attacker on the path can return their own key. Only use the output if you obtained the address and the expected fingerprint through a trusted channel.

## Host certificates

A host certificate replaces per-host known_hosts pinning with a CA:

```text
@cert-authority *.example.com ssh-ed25519 AAAAC3Nza... host-ca
```

The client trusts the host CA once, and any host certificate signed by that CA with a matching principal is accepted. This scales host-key management across a fleet and supports rotation.

Requirements:

- the client must trust the correct host CA;
- the certificate must include the host name in its principals;
- the host private key must still be protected;
- expiry and revocation must be monitored.

A host certificate is not a substitute for user authentication. It authenticates the server to the client.

## Host-key rotation

A planned rotation:

1. generate the new host key on the server;
2. add the new public key to clients or issue a host certificate;
3. configure the server to offer the new key;
4. verify clients accept it;
5. remove the old key after the transition window;
6. update inventory and monitoring.

OpenSSH can also learn additional host keys with `UpdateHostKeys yes` when the server offers them, but this is a convenience, not a replacement for a planned trust update.

Emergency rotation after a compromise is different: assume the old key is untrusted, distribute the new fingerprint through an independent channel, and investigate how the key was exposed.

## Man-in-the-middle scenarios

| Scenario | What the client sees | Correct response |
|---|---|---|
| Server rebuilt | Host key changed, warning | Verify new fingerprint via console/provisioning |
| DNS change to a different host | Host key changed | Confirm intended target and DNS ownership |
| Load balancer with one host key | Works, but key belongs to the balancer | Decide whether to pin the balancer or terminate differently |
| Attacker intercepts first connection | Unknown host prompt with attacker key | Do not accept without independent verification |
| Attacker intercepts later connection | Changed-key warning | Stop; verify; do not delete the entry |

The first-connection case is the weakest point of trust-on-first-use. Provisioning systems, configuration management, signed inventories and host certificates exist to remove that weakness.

## Home user guidance

- Let the client show the fingerprint on first connection and compare it with the server console if you can.
- Do not use “delete the known_hosts entry” as a routine fix.
- Keep a backup of `known_hosts`; losing it forces trust-on-first-use again.
- If your router or ISP intercepts traffic, a changed host key may be the first sign.

## Advanced administrator guidance

- Publish host-key fingerprints in an inventory with an owner and a rotation date.
- Prefer host certificates for fleets; pin the CA, not every host.
- Monitor host-key changes as security events, not just connection errors.
- Include host-key verification in automation tests; a script that disables it is a finding.
- Separate the host CA from the user CA and protect both.

## Simulate it

- [First connection — host-key verification](#/sim/ssh-first-connection)
- [Troubleshooting — host-key mismatch](#/sim/ssh-troubleshoot)

## References and further reading

- [RFC 4253 — SSH Transport Layer Protocol](https://www.rfc-editor.org/rfc/rfc4253)
- [RFC 4251 — SSH Protocol Architecture](https://www.rfc-editor.org/rfc/rfc4251)
- [ssh-keygen(1) — known_hosts and fingerprints](https://man.openbsd.org/ssh-keygen)
- [ssh_config(5) — StrictHostKeyChecking and UpdateHostKeys](https://man.openbsd.org/ssh_config)
- [OpenSSH host certificates](https://man.openbsd.org/ssh-keygen#HOST_CERTIFICATES)
- [NIST SP 800-52 — TLS and secure transport guidance (concepts)](https://csrc.nist.gov/pubs/sp/800/52/r2/final)

Next: [Jump hosts, ProxyJump and SSH over TLS](#/learn/ssh-05-jump-hosts).
