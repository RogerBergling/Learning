# Creating keys, CSRs and certificates: OpenSSL end to end

This chapter creates a complete lab chain: a private key, a CSR with SAN and usages, a lab CA, a signed leaf, a full chain and a live verification. The commands are real OpenSSL shapes, but the names and outputs are documentation values.

> Use only an isolated lab. Never copy a production private key into a shell history, chat or web form.

## 1. Choose the key

| Use | Recommended | Why |
|---|---|---|
| Modern TLS | ECDSA P-256 or Ed25519 | Small, fast, strong |
| Broad compatibility | RSA 3072/4096 | Older clients/servers |
| Signing/identity | Ed25519 | Deterministic, compact |
| Post-quantum (future) | ML-DSA / hybrid | Separate migration; check support |

Ed25519 certificate support varies by CA and load balancer. ECDSA P-256 is the safest modern default for public TLS today.

## 2. Generate an ECDSA P-256 key

```bash
openssl genpkey -algorithm EC \
  -pkeyopt ec_paramgen_curve:P-256 \
  -out app.key
chmod 600 app.key
```

Inspect:

```bash
openssl pkey -in app.key -text -noout
```

## 3. Create the CSR config

`csr.cnf`:

```ini
[req]
prompt = no
distinguished_name = dn
req_extensions = ext

[dn]
CN = app.example.com
O = Example AB
C = SE

[ext]
subjectAltName = @alt
keyUsage = critical, digitalSignature
extendedKeyUsage = serverAuth

[alt]
DNS.1 = app.example.com
DNS.2 = www.example.com
```

`CN` is a label. Put every hostname in `subjectAltName`. For an IP, add `IP.1 = 203.0.113.10`.

## 4. Create and verify the CSR

```bash
openssl req -new -key app.key -out app.csr -config csr.cnf
openssl req -in app.csr -noout -verify
openssl req -in app.csr -noout -text
```

The CSR contains the public key and a self-signature. The private key stays local. Check the SAN, KU/EKU and signature before sending it.

## 5. Create a lab root CA

```bash
openssl genpkey -algorithm EC \
  -pkeyopt ec_paramgen_curve:P-256 \
  -out lab-root.key
chmod 600 lab-root.key

openssl req -x509 -new -key lab-root.key -sha256 -days 3650 \
  -out lab-root.crt \
  -subj "/CN=Lab Root CA/O=Example Lab/C=SE" \
  -addext "basicConstraints=critical,CA:TRUE,pathlen:1" \
  -addext "keyUsage=critical,keyCertSign,cRLSign"
```

A root is self-signed by design. Protect the private key offline. For a lab only, a file is acceptable; for production, use an HSM and ceremony.

## 6. Create an intermediate

```bash
openssl genpkey -algorithm EC \
  -pkeyopt ec_paramgen_curve:P-256 \
  -out lab-intermediate.key
chmod 600 lab-intermediate.key

openssl req -new -key lab-intermediate.key -out lab-intermediate.csr \
  -subj "/CN=Lab Intermediate CA/O=Example Lab/C=SE"

cat > intermediate.ext <<'EOF'
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid,issuer
EOF

openssl x509 -req -in lab-intermediate.csr \
  -CA lab-root.crt -CAkey lab-root.key -CAcreateserial \
  -out lab-intermediate.crt -days 1825 -sha256 \
  -extfile intermediate.ext
```

## 7. Sign the leaf

`leaf.ext`:

```ini
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature
extendedKeyUsage = serverAuth
subjectAltName = @alt
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid,issuer
```

```bash
openssl x509 -req -in app.csr \
  -CA lab-intermediate.crt -CAkey lab-intermediate.key -CAcreateserial \
  -out app.crt -days 90 -sha256 -extfile leaf.ext
```

## 8. Build the chain

```bash
cat app.crt lab-intermediate.crt > app-chain.pem
```

Do not include the root unless your platform requires it. Verify:

```bash
openssl verify -CAfile lab-root.crt -untrusted lab-intermediate.crt app.crt
```

## 9. Match key and certificate

ECDSA/Ed25519:

```bash
openssl x509 -in app.crt -noout -pubkey | openssl pkey -pubin -outform DER | openssl sha256
openssl pkey -in app.key -pubout -outform DER | openssl sha256
```

RSA:

```bash
openssl x509 -in app.crt -noout -modulus | openssl sha256
openssl rsa -in app.key -noout -modulus | openssl sha256
```

The hashes must match.

## 10. Deploy to HAProxy

HAProxy `crt` file: leaf + intermediates + private key.

```bash
cat app.crt lab-intermediate.crt app.key > /etc/haproxy/certs/app.pem
chmod 600 /etc/haproxy/certs/app.pem
```

```haproxy
frontend fe_https
  bind *:443 ssl crt /etc/haproxy/certs/app.pem alpn h2,http/1.1
  http-response set-header Strict-Transport-Security "max-age=31536000; includeSubDomains"
  default_backend be_app
```

Validate and reload:

```bash
haproxy -c -f /etc/haproxy/haproxy.cfg
systemctl reload haproxy
```

## 11. Deploy to nginx

```nginx
server {
    listen 443 ssl;
    server_name app.example.com;
    ssl_certificate /etc/nginx/tls/app-chain.pem;
    ssl_certificate_key /etc/nginx/tls/app.key;
    ssl_protocols TLSv1.2 TLSv1.3;
}
```

```bash
nginx -t && systemctl reload nginx
```

## 12. Verify the live endpoint

```bash
openssl s_client -connect app.example.com:443 -servername app.example.com -showcerts
openssl s_client -connect app.example.com:443 -servername app.example.com -verify_return_error
```

Check:

- certificate is the one you issued;
- chain is complete and in order;
- SAN matches;
- validity and EKU;
- negotiated TLS version/cipher/group;
- OCSP/CT where applicable.

## 13. Never do this

- send `app.key` to the CA;
- paste a private key into a web converter;
- use a self-signed leaf for public production;
- deploy a certificate without reloading;
- assume a 200 means the new certificate is live.

## Simulate it

- [CSR and certificate issuance](#/sim/keys-csr-issuance)
- [X.509 chain validation](#/sim/keys-x509-chain)
- [ACME automation](#/sim/keys-acme)

## References and further reading

- [OpenSSL req](https://docs.openssl.org/master/man1/openssl-req/)
- [OpenSSL x509](https://docs.openssl.org/master/man1/openssl-x509/)
- [OpenSSL verify](https://docs.openssl.org/master/man1/openssl-verify/)
- [RFC 2986 — PKCS#10](https://www.rfc-editor.org/rfc/rfc2986)
- [RFC 5280 — X.509](https://www.rfc-editor.org/rfc/rfc5280)
- [HAProxy SSL/TLS documentation](https://docs.haproxy.org/2.8/configuration.html#5.1)

Next: [Algorithm selection: RSA, ECDSA, EdDSA, X25519 and what to use](#/learn/keys-12-key-algorithms).
