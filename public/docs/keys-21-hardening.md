# Hardening TLS and SSH: policy, configuration and validation

Hardening is not a checklist copied from the internet. It is a tested policy that matches the clients and the threat model, with validation and a rollback path. The final proof is the live handshake, not the configuration file.

> All configuration is illustrative. Validate with your exact versions before reloading.

## TLS baseline

| Control | Baseline |
|---|---|
| Protocols | TLS 1.3 preferred; TLS 1.2 only if required; no 1.0/1.1 |
| Key exchange | ECDHE or hybrid PQ; no RSA key exchange |
| Ciphers | AEAD only (AES-GCM/ChaCha20-Poly1305) |
| Signatures | ECDSA P-256, Ed25519 or RSA 3072+/PSS |
| Certificates | Valid chain, SAN, KU/EKU, short lifetime |
| Revocation | OCSP/CRL/short-lived; must-staple only if reliable |
| HSTS | Long max-age once every subdomain is HTTPS |
| Headers | CSP, nosniff, frame protection, referrer policy |
| Monitoring | Expiry, CT, cipher/group drift, errors |

### HAProxy example

```haproxy
global
  ssl-default-bind-options ssl-min-ver TLSv1.2 no-tls-tickets
  ssl-default-bind-ciphers ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305
  ssl-default-bind-ciphersuites TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_128_GCM_SHA256
  ssl-default-bind-curves X25519MLKEM768:X25519:P-256

frontend fe_https
  bind *:443 ssl crt /etc/haproxy/certs/site.pem alpn h2,http/1.1
  http-response set-header Strict-Transport-Security "max-age=31536000; includeSubDomains"
  http-response set-header X-Content-Type-Options nosniff
  http-response set-header X-Frame-Options DENY
  http-response set-header Referrer-Policy strict-origin-when-cross-origin
  default_backend be_app
```

Validate:

```bash
haproxy -c -f /etc/haproxy/haproxy.cfg
systemctl reload haproxy
openssl s_client -connect app.example.com:443 -servername app.example.com -tls1_3
```

### TLS 1.2 cipher notes

Prefer ECDHE + AES-GCM or ChaCha20. Remove:

- RSA key exchange;
- CBC-only suites;
- RC4, 3DES, NULL, EXPORT;
- non-forward-secret suites.

Cipher names and availability differ between OpenSSL versions.

## SSH baseline

```text
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowGroups ssh-admins ssh-deploy
MaxAuthTries 3
LoginGraceTime 30
AllowAgentForwarding no
AllowTcpForwarding no
X11Forwarding no
```

Algorithm policy:

```text
KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256
Ciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com
MACs hmac-sha2-512-etm@openssh.com,hmac-sha2-256-etm@openssh.com
HostKeyAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256
PubkeyAcceptedAlgorithms ssh-ed25519,rsa-sha2-512,rsa-sha2-256,sk-ssh-ed25519@openssh.com
```

Validate:

```bash
sshd -t
sshd -T | grep -E 'permitrootlogin|passwordauthentication|allowgroups|kexalgorithms|ciphers|hostkeyalgorithms'
systemctl reload sshd
```

Test allowed and denied paths from a real client.

## Certificate/Key hygiene

- Use 90-day or shorter TLS certificates with automation.
- Prefer ECDSA P-256 or Ed25519; RSA 3072+ if required.
- Serve the full intermediate chain; do not send the root.
- Use SAN for every hostname; no CN-only.
- Monitor expiry and CT.
- Protect private keys with 0600 + passphrase/HSM.
- Rotate host keys/certificates with a planned overlap.
- Never disable host-key checking.

## Post-quantum readiness

- TLS: enable TLS 1.3 hybrid group; keep classical fallback.
- SSH: enable hybrid KEX; keep `curve25519-sha256`.
- Verify the negotiated group.
- Do not claim full PQ safety without PQ certificate signatures.
- Track client/CA support.

## Before production

- [ ] `haproxy -c`/`nginx -t`/`sshd -t` pass.
- [ ] Live handshake shows the intended protocol/cipher/group.
- [ ] Chain validates from a clean trust store.
- [ ] Hostname/SAN, KU/EKU and validity are correct.
- [ ] OCSP/CRL/CT status is healthy.
- [ ] Old certificate/key still available for rollback.
- [ ] Monitoring sees the new expiry/algorithm.

## Simulate it

- [Hardening and scan](#/sim/keys-hardening-scan)
- [Certificate expiry outage](#/sim/keys-expiry-outage)

## References and further reading

- [Mozilla SSL Configuration Generator](https://ssl-config.mozilla.org/)
- [HAProxy SSL/TLS documentation](https://docs.haproxy.org/2.8/configuration.html#5.1)
- [OpenSSH sshd_config](https://man.openbsd.org/sshd_config)
- [RFC 8996 — Deprecating TLS 1.0/1.1](https://www.rfc-editor.org/rfc/rfc8996)
- [OWASP Transport Layer Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html)
- [key-scanner remediation](https://github.com/RogerBergling/key-scanner/blob/main/docs/remediation.md)

Next: [Troubleshooting keys, certificates and handshakes](#/learn/keys-22-troubleshooting).
