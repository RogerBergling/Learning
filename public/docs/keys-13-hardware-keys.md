# HSMs, TPMs, FIDO2 and ssh-agent: keeping private keys private

A private key is only as safe as the boundary that holds it. Software files can be copied; hardware can make extraction harder, but introduces availability, recovery and vendor dependencies. Advanced administration is choosing the right boundary for each key.

> All tokens, slots, mechanisms and logs are simulated. Do not use a production key in a lab.

## Custody options

| Boundary | Key exportable? | Best for | Risks |
|---|---|---|---|
| File + passphrase | Yes | Low-risk user keys, labs | Copy, backup leak, malware |
| OS key store | Usually | User/device keys | Platform lock-in |
| ssh-agent | Yes (memory) | Interactive SSH | Socket theft, forwarding |
| TPM | Usually non-exportable | Device identity, disk encryption | Recovery, firmware |
| FIDO2 token | Non-exportable | Human SSH auth, WebAuthn | Loss, PIN/touch UX |
| HSM | Non-exportable | CA roots, TLS, code signing | Cost, latency, vendor |
| Cloud KMS | Non-exportable | Cloud workloads | Provider trust, network |

“Non-exportable” is a property of the boundary, not a magic word. Verify the key attributes and the signing API.

## HSM

An HSM provides:

- secure key generation;
- non-exportable private keys;
- signing/decryption inside the boundary;
- access control and audit;
- tamper resistance;
- clustering/backup depending on the product.

Typical integrations:

- PKCS#11 (`libpkcs11`);
- vendor APIs;
- KMIP;
- OpenSSL provider/engine;
- CA/Browser Forum-compliant CA systems.

Key ceremony:

1. Define the key purpose, algorithm and policy.
2. Prepare the HSM and firmware.
3. Authenticate administrators with split knowledge/dual control.
4. Generate the key inside the HSM.
5. Export only the public key/certificate.
6. Record the ceremony, witnesses and hashes.
7. Back up according to the HSM’s secure procedure.
8. Test signing and recovery.

Do not generate a root CA key on a laptop and import it into an HSM later unless the ceremony explicitly requires and protects that transfer.

## TPM

A TPM can:

- generate device-bound keys;
- seal secrets to PCR values;
- attest the boot state;
- protect disk encryption keys.

For TLS/SSH, the key may be non-exportable but the application must use the TPM API. Recovery after motherboard failure requires a backup or re-enrollment plan.

## FIDO2 / security keys

OpenSSH FIDO2 keys:

```bash
ssh-keygen -t ed25519-sk -O verify-required -C "yubikey" -f ~/.ssh/id_ed25519_sk
ssh-copy-id -i ~/.ssh/id_ed25519_sk.pub user@server
```

The private key lives on the token; the file is a handle. `verify-required` requires a PIN/user gesture. `-O resident` creates a discoverable credential recoverable with `ssh-keygen -K`.

Operational rules:

- enroll at least two tokens plus an offline recovery key;
- test from a second session before closing the current one;
- protect the PIN;
- understand that touch/PIN prompts can break automation;
- do not assume FIDO2 makes the signature post-quantum.

## ssh-agent

The agent holds decrypted keys and signs on request:

```bash
eval "$(ssh-agent -s)"
ssh-add -t 8h ~/.ssh/id_ed25519
ssh-add -l
ssh-add -D
```

The `SSH_AUTH_SOCK` socket is a credential. Protect it, avoid shared accounts, and do not forward the agent to untrusted hosts. `ssh-add -c` asks for confirmation where supported; `-t` bounds the loaded key lifetime.

## PKCS#11

PKCS#11 exposes tokens/HSMs to applications. You need:

- the module path (`.so`);
- the token label/slot;
- the PIN or protected PIN source;
- the key object label/ID;
- the allowed mechanisms.

Example OpenSSL:

```bash
openssl pkeyutl -engine pkcs11 -keyform engine \
  -inkey "pkcs11:token=lab-hsm;object=server-key;type=private" \
  -sign ...
```

Exact flags vary by provider. Verify the key is non-exportable and the signing operation is logged.

## Attestation

Attestation proves a key was generated in a genuine boundary and has certain properties:

- TPM quote/attestation;
- FIDO2 authenticator attestation;
- HSM key attestation;
- cloud KMS key provenance.

Attestation is only useful if the verifier checks the trust chain and policy.

## Backup and recovery

Ask:

- Can the key be backed up? Should it be?
- Is the backup encrypted and split-controlled?
- Who can restore, and with what approval?
- What happens if the token/HSM is lost?
- Is there a tested break-glass key?

A root CA key without a tested recovery path is an outage waiting to happen. A user key with no second token is a lockout waiting to happen.

## Simulate it

- [HSM and agent custody](#/sim/keys-hsm-agent)
- [Entropy and key generation](#/sim/keys-entropy-keygen)

## References and further reading

- [PKCS#11 specification](https://docs.oasis-open.org/pkcs11/pkcs11-base/v3.1/os/pkcs11-base-v3.1-os.html)
- [NIST SP 800-57 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)
- [FIPS 140-3](https://csrc.nist.gov/pubs/fips/140-3/final)
- [OpenSSH FIDO/U2F](https://www.openssh.com/txt/release-8.2)
- [TPM 2.0 specification](https://trustedcomputinggroup.org/resource/tpm-library-specification/)
- [Yubico — PIV and FIDO](https://developers.yubico.com/)

Next: [The quantum threat: Shor, Grover and harvest-now-decrypt-later](#/learn/keys-14-quantum-threat).
