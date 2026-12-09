# Troubleshooting keys, certificates and handshakes

A handshake failure is a disagreement at a specific layer: DNS/TCP, TLS version, SNI, certificate chain, key usage, signature algorithm, key match, trust store or application protocol. The first abnormal line is the clue; the last error is often a consequence.

> All outputs are simulated. Use a lab endpoint and preserve the exact command.

## The order

```text
DNS -> TCP -> TLS/SSH version -> SNI/host key -> certificate -> chain -> key usage
-> signature/KEX -> trust store -> application protocol
```

## TLS: read the handshake

```bash
openssl s_client -connect app.example.com:443 -servername app.example.com -showcerts
openssl s_client -connect app.example.com:443 -servername app.example.com -verify_return_error
openssl s_client -connect app.example.com:443 -servername app.example.com -tls1_3
```

| Symptom | Check |
|---|---|
| `no peer certificate available` | SNI/vhost, listener, TLS termination |
| `certificate verify failed` | Chain, root trust, hostname, expiry |
| `unable to get local issuer certificate` | Missing intermediate or wrong chain order |
| `hostname mismatch` | SAN (not CN), wildcard scope |
| `certificate has expired` | notAfter, clock, renewal |
| `no shared cipher` | TLS version/cipher policy |
| `unsupported protocol` | TLS 1.0/1.1 disabled; client old |
| `wrong version number` | Plain HTTP on TLS port, proxy |
| `tlsv1 alert unknown ca` | Client does not trust chain |

## Chain validation

```bash
openssl verify -CAfile root.pem -untrusted chain.pem leaf.pem
openssl x509 -in leaf.pem -noout -text
openssl crl2pkcs7 -nocrl -certfile chain.pem | openssl pkcs7 -print_certs -noout
```

Check:

- leaf first, intermediates next;
- no missing intermediate;
- correct root;
- SAN, KU, EKU, basicConstraints;
- validity;
- signature algorithm.

A chain that works on a desktop but not Android is usually a missing intermediate or a legacy algorithm.

## Key/certificate mismatch

RSA:

```bash
openssl x509 -in cert.pem -noout -modulus | openssl sha256
openssl rsa -in key.pem -noout -modulus | openssl sha256
```

ECDSA/Ed25519:

```bash
openssl x509 -in cert.pem -noout -pubkey | openssl pkey -pubin -outform DER | openssl sha256
openssl pkey -in key.pem -pubout -outform DER | openssl sha256
```

If they differ, the certificate was issued for another key or the wrong file was deployed.

## SNI and virtual hosts

A server may serve different certificates by SNI. Test with and without `-servername`, and through the proxy:

```bash
openssl s_client -connect 203.0.113.10:443 -servername app.example.com
```

If the wrong certificate appears, check the load balancer/vhost mapping, not the certificate file.

## SSH: read the phases

```bash
ssh -vvv user@host 2>&1 | head -80
ssh -G host | egrep '^(hostname|user|port|identityfile|proxyjump) '
sshd -T -C user=user,host=host,addr=203.0.113.10
```

| Symptom | Layer |
|---|---|
| `Connection timed out` | DNS/routing/firewall |
| `Connection refused` | No listener/port |
| `no matching key exchange method` | KEX policy |
| `no matching host key type` | HostKeyAlgorithms |
| `Host key verification failed` | known_hosts/host cert |
| `Permission denied (publickey)` | User key/certificate/policy |
| `Too many authentication failures` | Agent/key selection |
| `PTY allocation request failed` | PermitTTY/no-pty |
| `administratively prohibited` | Forwarding policy |

Server log:

```bash
journalctl -u ssh -n 50
tail -f /var/log/auth.log
```

Check user, source, key fingerprint/certificate serial and rejection reason.

## Revocation and expiry

- `openssl x509 -noout -dates`
- `openssl s_client -status` for stapling
- CRL/OCSP endpoints
- SSH KRL loading
- CA certificate expiry

A certificate can be valid but revoked. A chain can be valid but contain an expired intermediate.

## PQC negotiation

TLS:

```bash
openssl s_client -groups X25519MLKEM768 -connect app.example.com:443 -tls1_3
```

SSH:

```bash
ssh -Q kex | grep -E 'mlkem|sntrup'
ssh -vvv user@host 2>&1 | grep 'kex: algorithm'
```

If the group is not negotiated, check library version, config, client support and middleboxes. A larger PQ handshake may fail on a buffer-limited device.

## Change control

1. Capture the baseline (config, live handshake, cert/key IDs).
2. Change one variable.
3. Validate the config (`haproxy -c`, `sshd -t`, `nginx -t`).
4. Reload.
5. Verify the live endpoint with a real client.
6. Roll back if the change did not produce the intended handshake.

## Simulate it

- [Certificate expiry outage](#/sim/keys-expiry-outage)
- [Hardening and scan](#/sim/keys-hardening-scan)

## References and further reading

- [OpenSSL s_client](https://docs.openssl.org/master/man1/openssl-s_client/)
- [OpenSSL verify](https://docs.openssl.org/master/man1/openssl-verify/)
- [ssh(1)](https://man.openbsd.org/ssh)
- [sshd_config(5)](https://man.openbsd.org/sshd_config)
- [HAProxy configuration validation](https://docs.haproxy.org/2.8/configuration.html)
- [key-scanner troubleshooting](https://github.com/RogerBergling/key-scanner#using-the-scanner)

Next: [Key, certificate and PQC reference](#/learn/keys-23-reference).
