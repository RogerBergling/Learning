import { add, del, ITEM, cfg } from './helpers.js';

/* Key, certificate and post-quantum simulations. Every key, certificate,
   algorithm and endpoint is documentation data. No crypto operation is real. */

const LABELS = {
  admin: { name: 'Admin workstation', sub: 'OpenSSL · ssh-keygen · CLI' },
  entropy: { name: 'CSPRNG / HSM', sub: 'entropy · key custody' },
  ca: { name: 'CA / signer', sub: 'root · intermediate · SSH CA' },
  agent: { name: 'ssh-agent / PKCS#11', sub: 'sign only · key boundary' },
  client: { name: 'Client', sub: 'browser · SSH · trust store' },
  scanner: { name: 'Scanner / inventory', sub: 'key-scanner · expiry · grade' },
  monitor: { name: 'Logs & alerts', sub: 'CT · OCSP · handshake' },
  evidence: { name: 'Evidence & records', sub: 'inventory · audit · postmortem' },
  endpoint: { name: 'TLS / SSH endpoint', sub: 'protocol · KEX · certificate · trust' },
  'endpoint.config': { name: 'Protocol policy', sub: 'TLS / SSH versions' },
  'endpoint.kex': { name: 'Key exchange', sub: 'ECDHE · hybrid KEM' },
  'endpoint.cert': { name: 'Certificate / host key', sub: 'X.509 · SSH key' },
  'endpoint.trust': { name: 'Trust store', sub: 'root CA · known_hosts' },
  'endpoint.data': { name: 'Encrypted session', sub: 'record layer · keys' },
};

export const keysEntropyKeygen = {
  id: 'keys-entropy-keygen',
  title: 'Entropy to keypair — generation, formats and fingerprints',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-foundations',
  level: 'core',
  minutes: 10,
  tags: ['entropy', 'CSPRNG', 'RSA', 'ECDSA', 'Ed25519', 'PEM', 'fingerprint', 'key lifecycle'],
  summary:
    'Follow entropy into a key pair, inspect the public/private formats, compare RSA/ECDSA/Ed25519, and register the public key with a fingerprint and lifecycle record.',
  nodes: ['admin', 'entropy', 'scanner', 'monitor', 'evidence'],
  stores: ['keylab', 'trust', 'scanner', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'entropy', badge: 'CSPRNG + key generation', channel: 'cli',
      detail:
        'The key starts with unpredictable entropy from the OS CSPRNG. RSA uses large primes, ECDSA/Ed25519 use a curve scalar, and X25519 uses a private scalar for key agreement.\n\nA weak or biased RNG can leak the private key even if the algorithm is sound.',
      http: {
        req: '$ openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out app.key\n$ ssh-keygen -t ed25519 -a 100 -C "device" -f ~/.ssh/id_ed25519',
        res: 'key generated\nprivate key protected by passphrase (SSH) / file mode 0600',
      },
      vault: [
        add('keylab', ITEM.privatekey({ id: 'priv', name: 'Private key', meta: 'never export · 0600', value: 'private material omitted\nprotection: passphrase/HSM\npurpose: TLS server key' })),
      ],
      tags: ['CSPRNG', 'entropy', 'key generation'],
    },
    {
      from: 'entropy', to: 'admin', badge: 'private key boundary', channel: 'internal',
      detail:
        'The private key is generated inside the chosen boundary. On a laptop it is a file; in an HSM it is non-exportable. The public key can leave freely.\n\nDo not generate a high-value CA key on a shared host and import it later without a controlled ceremony.',
      vault: [
        add('keylab', ITEM.publickey({ id: 'pub', name: 'Public key', meta: 'shareable · fingerprint', value: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... device\nSHA256:7Yt...' })),
      ],
      tags: ['private key', 'public key', 'boundary'],
    },
    {
      from: 'admin', to: 'admin', badge: 'formats and fingerprints', channel: 'cli',
      detail:
        'The same key can appear as PKCS#8/PEM, OpenSSH, DER or PKIX. The fingerprint is a hash of the public key, not a secret.\n\nUse `ssh-keygen -lf` for SSH and `openssl x509 -noout -fingerprint -sha256` for certificates.',
      http: {
        req: '$ ssh-keygen -lf ~/.ssh/id_ed25519.pub\n$ openssl pkey -in app.key -pubout',
        res: '256 SHA256:7Yt... device (ED25519)\n-----BEGIN PUBLIC KEY----- ...',
      },
      tags: ['PEM', 'PKCS#8', 'OpenSSH', 'fingerprint'],
    },
    {
      from: 'admin', to: 'client', badge: 'register the public key', channel: 'report',
      detail:
        'The public key/certificate is registered with an owner, purpose, expiry, fingerprint and trust location. A key without an owner is a future incident.\n\nThe inventory is the basis for rotation and revocation.',
      vault: [
        add('trust', ITEM.cryptopolicy({ id: 'inventory', name: 'Key inventory', meta: 'owner · purpose · expiry', value: 'key-id: lab-app-2026\nowner: platform\nalgorithm: ECDSA P-256\nfingerprint: SHA256:...\nexpiry: 2027-03-01' })),
      ],
      tags: ['inventory', 'owner', 'trust store'],
    },
    {
      from: 'scanner', to: 'admin', badge: 'grade key strength', channel: 'report',
      detail:
        'A scanner grades key type/size, weak algorithms and options. It cannot see the private key or prove the RNG was good. Treat the grade as a lead and verify the actual key.\n\nKey-scanner checks SSH public keys and host keys without accepting private material.',
      vault: [
        add('scanner', ITEM.finding({ id: 'grade', name: 'Key grade', meta: 'Ed25519 · pass', value: 'type: Ed25519\nbits: 256\nfingerprint: SHA256:7Yt...\nfindings: none' })),
      ],
      tags: ['scanner', 'grade', 'key size'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'record the ceremony', channel: 'report',
      detail:
        'Record who generated the key, where, with which algorithm, which public key/fingerprint, and where the private key lives. For high-value keys, include witnesses and dual control.\n\nThis record is what lets you rotate or audit later.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'ceremony', name: 'Key ceremony record', meta: 'who · where · fingerprint', value: '2026-12-09T09:00Z generated\noperator: admin-a\nalgorithm: ECDSA P-256\nfingerprint: SHA256:...\nstorage: HSM slot 1' })),
      ],
      tags: ['ceremony', 'audit', 'evidence'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'creation audit', channel: 'report',
      detail:
        'The HSM/KMS/OS audit log records the key creation. Correlate it with the ceremony record and the inventory. A key with no audit event is a gap.',
      tags: ['HSM audit', 'monitoring', 'inventory'],
    },
  ],
  notes: [
    'A fingerprint is a comparison value, not a secret.',
    'A private key is only as safe as its boundary and its backups.',
    'A generated key is not registered until it has an owner, purpose and trust location.',
    'A scanner cannot prove the RNG was strong.',
  ],
  config: [
    cfg('Generation checklist', [
      'Approved algorithm and size.',
      'CSPRNG/HSM source.',
      'Private key protection and backup decision.',
      'Public key fingerprint and owner.',
      'Rotation/revocation method.',
    ]),
  ],
  pitfalls: [
    'Generating a CA key on a laptop without a ceremony.',
    'Treating a fingerprint as secret.',
    'Using a fast hash for a password.',
    'Leaving a key unowned and unmonitored.',
  ],
  productionChecks: [
    'Key inventory includes algorithm, owner and expiry.',
    'Private keys are protected by the right boundary.',
    'Public keys are registered with fingerprints.',
    'Creation is audited.',
  ],
};

export const keysSshAuth = {
  id: 'keys-ssh-auth',
  title: 'SSH authentication — host key, publickey and agent signatures',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ssh',
  level: 'core',
  minutes: 10,
  tags: ['SSH', 'KEX', 'host key', 'publickey', 'ssh-agent', 'signature', 'known_hosts'],
  summary:
    'Follow an SSH login from version exchange through KEX, host-key verification, user publickey and agent signing. Separate server identity from user identity.',
  nodes: ['client', 'agent', 'endpoint', 'endpoint.config', 'endpoint.kex', 'endpoint.cert', 'endpoint.trust', 'monitor', 'evidence'],
  stores: ['sshkeys', 'agent', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'endpoint.config', badge: 'version + KEXINIT', channel: 'network',
      detail:
        'Both sides exchange `SSH-2.0-...` and KEXINIT algorithm lists. The first mutually supported KEX, host-key, cipher and MAC choices win.\n\nA mismatch is a negotiation failure, not a user-auth failure.',
      http: {
        req: 'SSH-2.0-OpenSSH_9.9\nKEXINIT: kex=mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256',
        res: 'KEXINIT accepted\nkex: mlkem768x25519-sha256',
      },
      vault: [
        add('endpoint', ITEM.cryptopolicy({ id: 'kex', name: 'SSH KEX policy', meta: 'hybrid first · classical fallback', value: 'KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256' })),
      ],
      tags: ['version exchange', 'KEXINIT', 'algorithm negotiation'],
    },
    {
      from: 'endpoint.kex', to: 'client', badge: 'host key + exchange signature', channel: 'back',
      detail:
        'The server sends its host public key and signs the exchange hash. The client verifies the signature with the host key it trusts in known_hosts or a host certificate.\n\nThis authenticates the server, not the user.',
      vault: [
        add('endpoint', ITEM.publickey({ id: 'hostkey', name: 'Host key', meta: 'ed25519 · SHA256:9mQ', value: 'ssh-ed25519 AAAAC3Nza...\nSHA256:9mQ...' })),
        add('trust', ITEM.knownhosts({ id: 'known', name: 'known_hosts', meta: 'verified host key', value: '|1|... ssh-ed25519 AAAAC3Nza...' })),
      ],
      tags: ['host key', 'exchange hash', 'known_hosts'],
    },
    {
      from: 'client', to: 'agent', badge: 'sign the userauth challenge', channel: 'internal',
      detail:
        'The server accepts the user’s public key and sends a challenge bound to the session. The client asks the agent to sign it with the private key.\n\nThe private key never leaves the agent/token.',
      vault: [
        add('agent', ITEM.sshkey({ id: 'userkey', name: 'User key', meta: 'ed25519 · agent lifetime 8h', value: 'id_ed25519_lab (SHA256:7Yt...)\nagent: loaded, confirm=no, lifetime=8h' })),
      ],
      tags: ['publickey', 'challenge', 'agent'],
    },
    {
      from: 'agent', to: 'client', badge: 'signature returned', channel: 'back',
      detail:
        'The agent returns a signature over the challenge. The server verifies it with the offered public key and then applies account policy, authorized_keys, certificates and PAM.\n\nA valid signature is not an authorization decision.',
      tags: ['signature', 'authorized_keys', 'policy'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'verify server identity', channel: 'host',
      detail:
        'The client must verify the host key/fingerprint before trusting the session. A changed host key is a hard stop. `StrictHostKeyChecking=no` removes this control.\n\nVerify a new fingerprint out of band.',
      tags: ['host key verification', 'MITM', 'StrictHostKeyChecking'],
    },
    {
      from: 'endpoint.cert', to: 'client', badge: 'authenticated session', channel: 'back',
      detail:
        'The server opens a session channel after authentication. The host key authenticated the server; the user key authenticated the user; the channel carries the shell/exec/forward.\n\nA PTY, forwarding or forced command is a separate authorization decision.',
      vault: [
        add('endpoint', ITEM.sshsession({ id: 'sess', name: 'SSH session', meta: 'deploy · PTY · session channel', value: 'user deploy\nchannel session\nPTY /dev/pts/0' })),
      ],
      tags: ['session', 'PTY', 'channel'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'login evidence', channel: 'report',
      detail:
        'The server logs the accepted user, source, key fingerprint/certificate serial and session. The client verbose log shows the same phases.\n\nCorrelate both sides before changing policy.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'login', name: 'SSH login record', meta: 'user · key · source', value: '2026-12-09T09:10Z deploy\npublickey ED25519 SHA256:7Yt...\nsource 198.51.100.23' })),
      ],
      tags: ['auth log', 'fingerprint', 'evidence'],
    },
  ],
  notes: [
    'Host-key verification authenticates the server; user auth authenticates the user.',
    'The private key never travels; the agent signs locally.',
    'A valid signature still passes through account and certificate policy.',
    'A changed host key is a hard stop.',
  ],
  config: [
    cfg('SSH client/server', [
      '`KexAlgorithms` includes hybrid and classical fallback.',
      '`HostKeyAlgorithms` includes Ed25519/RSA-SHA2.',
      '`PubkeyAuthentication yes`, `PasswordAuthentication no`.',
      '`known_hosts` or host CA is configured.',
      '`ssh -vvv` shows each phase.',
    ]),
  ],
  pitfalls: [
    'Disabling host-key checking to get past a warning.',
    'Assuming a valid key bypasses AllowUsers/Match/PAM.',
    'Forwarding the agent to an untrusted host.',
    'Ignoring the server-side rejection reason.',
  ],
  productionChecks: [
    'Host keys are verified and rotated deliberately.',
    'User keys are passphrase/agent/HSM protected.',
    'Authentication is logged with key identity.',
    'Policy is tested with allowed and denied users.',
  ],
};

export const keysSshCertificates = {
  id: 'keys-ssh-certificates',
  title: 'SSH certificates — CA, principals, options and revocation',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ssh',
  level: 'advanced',
  minutes: 12,
  tags: ['SSH CA', 'certificate', 'principals', 'critical options', 'KRL', 'host certificate'],
  summary:
    'Sign a user key with an SSH CA, map a principal, enforce a critical option, audit the serial and revoke with a KRL.',
  nodes: ['admin', 'ca', 'client', 'endpoint', 'endpoint.cert', 'endpoint.trust', 'monitor', 'evidence'],
  stores: ['pki', 'sshkeys', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'ca', badge: 'sign a user key with a principal', channel: 'cli',
      detail:
        'The CA signs the public key, not the private key. The certificate binds the key to a principal, a validity window and critical options.\n\nKeep the CA private key offline/HSM-protected; servers need only the CA public key.',
      http: {
        req: '$ ssh-keygen -s /etc/ssh/ca/user_ca -I deploy-2026-12-09 -n deploy -V 20261209080000:20261209090000 -O no-pty -O source-address=203.0.113.0/24 deploy.pub',
        res: 'Signed user certificate deploy.pub-cert.pub\nprincipals: deploy\nvalid 08:00-09:00',
      },
      vault: [
        add('pki', ITEM.sshcerta({ id: 'cert', name: 'deploy certificate', meta: 'CA-signed · 1 hour · no-pty', value: 'ssh-ed25519-cert-v01@openssh.com ...\nprincipals="deploy"\nvalid 2026-12-09T08:00Z..09:00Z\ncritical: no-pty, source-address=203.0.113.0/24' })),
      ],
      tags: ['SSH CA', 'principal', 'critical options'],
    },
    {
      from: 'ca', to: 'admin', badge: 'certificate + serial', channel: 'back',
      detail:
        'The certificate is public and can be copied. Its serial is the audit/revocation handle. The private key still proves possession.\n\nA certificate without the private key cannot authenticate.',
      tags: ['serial', 'certificate', 'private key'],
    },
    {
      from: 'admin', to: 'client', badge: 'deploy the certificate', channel: 'report',
      detail:
        'The user presents the certificate next to the private key (`-i key` finds `key-cert.pub`). The server trusts the CA via `TrustedUserCAKeys` and maps the principal.\n\nA principal that does not map to the account fails.',
      vault: [
        add('sshkeys', ITEM.sshkey({ id: 'user', name: 'User key + cert', meta: 'private key · cert', value: 'id_ed25519\nid_ed25519-cert.pub\nboth required for login' })),
      ],
      tags: ['TrustedUserCAKeys', 'principal mapping'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'offer certificate + proof', channel: 'network',
      detail:
        'The client offers the certificate and signs the challenge with the matching private key. The server verifies the CA signature, the certificate validity, the principal and the critical options.\n\nA trusted CA signature is not enough without principal/account authorization.',
      tags: ['certificate offer', 'signature', 'principal'],
    },
    {
      from: 'endpoint.cert', to: 'client', badge: 'certificate accepted', channel: 'back',
      detail:
        'The server logs the certificate serial, CA and principal. The session opens with the certificate constraints applied.\n\nShort validity limits the window; it does not remove the need for revocation.',
      vault: [
        add('endpoint', ITEM.sshsession({ id: 'sess', name: 'Certified session', meta: 'serial 4211 · principal deploy', value: 'Accepted certificate ID "deploy-2026-12-09" serial 4211\nprincipal deploy · CA SHA256:CA...' })),
      ],
      tags: ['certificate serial', 'session', 'audit'],
    },
    {
      from: 'ca', to: 'monitor', badge: 'serial and principal audit', channel: 'report',
      detail:
        'Record every issued certificate: serial, principal, validity, critical options and requester. Alert on long validity, wildcard principals or unexpected options.\n\nThis is the SSH equivalent of a CA issuance log.',
      tags: ['audit', 'serial', 'issuance'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'revoke with a KRL', channel: 'cli',
      detail:
        'Add the compromised serial/key to a KRL, configure `RevokedKeys`, reload and verify the certificate is rejected. A KRL that is not loaded is false confidence.',
      http: {
        req: '# echo "serial: 4211" > /etc/ssh/ca/krl-spec\n# ssh-keygen -k -f /etc/ssh/ca/revoked.krl -s /etc/ssh/ca/user_ca.pub /etc/ssh/ca/krl-spec\n# sshd -T | grep revokedkeys',
        res: 'RevokedKeys /etc/ssh/ca/revoked.krl\nserial 4211 rejected',
      },
      vault: [
        add('evidence', ITEM.ocsp({ id: 'krl', name: 'KRL status', meta: 'serial 4211 revoked', value: 'KRL updated\nRevokedKeys loaded\ncertificate rejected' })),
      ],
      tags: ['KRL', 'RevokedKeys', 'revocation'],
    },
    {
      from: 'ca', to: 'client', badge: 'host certificate path', channel: 'back',
      detail:
        'The same model scales host identity: a host CA signs host keys, clients trust the CA. A host certificate is not a user certificate; keep the CAs and trust stores separate.\n\nMonitor host certificate expiry and rotation.',
      tags: ['host certificate', 'trust', 'rotation'],
    },
  ],
  notes: [
    'The CA signs public keys; the private key never leaves the user.',
    'Principal mapping is authorization, not just signature validation.',
    'Critical options are enforced; extensions are optional capabilities.',
    'Short validity does not replace KRL/revocation.',
  ],
  config: [
    cfg('SSH CA', [
      '`TrustedUserCAKeys` on servers; CA private key offline/HSM.',
      '`AuthorizedPrincipalsFile` or `AuthorizedPrincipalsCommand`.',
      'Critical options: force-command, source-address, no-pty.',
      'Short validity + serial audit.',
      'KRL/RevokedKeys tested.',
    ]),
  ],
  pitfalls: [
    'Trusting a CA without mapping the principal to an account.',
    'Putting a security decision in a non-critical extension.',
    'Issuing long-lived certificates because rotation is hard.',
    'Assuming a KRL is loaded without testing.',
  ],
  productionChecks: [
    'CA keys are protected and signing is audited.',
    'Principals map to accounts and roles.',
    'Certificates are short-lived and serialised.',
    'Revocation is tested after every change.',
  ],
};

export const keysX509Chain = {
  id: 'keys-x509-chain',
  title: 'X.509 chain — root, intermediate, leaf and path validation',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-tls',
  level: 'advanced',
  minutes: 12,
  tags: ['X.509', 'chain', 'root CA', 'intermediate', 'SAN', 'KU', 'EKU', 'path validation'],
  summary:
    'Build a root/intermediate/leaf chain, inspect SAN/KU/EKU/constraints, validate the path, and see how a missing intermediate or wrong usage breaks clients.',
  nodes: ['admin', 'ca', 'client', 'endpoint', 'endpoint.cert', 'endpoint.trust', 'scanner', 'evidence'],
  stores: ['pki', 'trust', 'endpoint', 'scanner', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'ca', badge: 'root + intermediate + leaf', channel: 'cli',
      detail:
        'A root signs an intermediate; the intermediate signs the leaf. The root is a trust anchor; the intermediate limits the blast radius; the leaf is the server certificate.\n\nThe server sends the leaf and intermediates, not the root.',
      vault: [
        add('pki', ITEM.chain({ id: 'chain', name: 'Lab chain', meta: 'root -> intermediate -> leaf', value: 'Lab Root CA\n  -> Lab Intermediate CA\n    -> app.example.com' })),
      ],
      tags: ['root', 'intermediate', 'leaf'],
    },
    {
      from: 'ca', to: 'ca', badge: 'extensions and constraints', channel: 'internal',
      detail:
        'The leaf needs SAN, keyUsage, EKU serverAuth and basicConstraints CA:FALSE. The intermediate needs CA:TRUE, keyCertSign/cRLSign and a path length.\n\nA certificate can be signed correctly and still be unusable because of its extensions.',
      http: {
        req: '$ openssl x509 -in app.crt -noout -text',
        res: 'X509v3 Subject Alternative Name: DNS:app.example.com\nX509v3 Key Usage: Digital Signature\nX509v3 Extended Key Usage: TLS Web Server Authentication\nX509v3 Basic Constraints: CA:FALSE',
      },
      tags: ['SAN', 'keyUsage', 'EKU', 'basicConstraints'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'receive the chain', channel: 'front',
      detail:
        'The TLS server sends the leaf and intermediates. The order matters: leaf first, then issuers. A client that lacks the intermediate fails with “unable to get local issuer certificate”.\n\nDesktops may cache intermediates and hide the problem.',
      tags: ['chain order', 'intermediate', 'TLS'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'validate the path', channel: 'host',
      detail:
        'Validation checks signatures, names/SAN, validity, KU/EKU, basic constraints, path length and the root trust anchor. Revocation and policy may also apply.\n\nA self-signed leaf is not trusted just because it is self-signed; a root is a trust anchor by distribution, not magic.',
      tags: ['path validation', 'trust anchor', 'SAN'],
    },
    {
      from: 'endpoint.trust', to: 'client', badge: 'trusted / expired / mismatch', channel: 'back',
      detail:
        'The result can fail for many reasons: missing intermediate, wrong hostname, expired leaf, wrong EKU, untrusted root or a weak signature. Read the exact OpenSSL error rather than guessing.\n\n`openssl verify` isolates chain validation from the live handshake.',
      http: {
        req: '$ openssl verify -CAfile root.pem -untrusted chain.pem leaf.pem',
        res: 'leaf.pem: OK',
      },
      tags: ['verify', 'error', 'trust'],
    },
    {
      from: 'scanner', to: 'ca', badge: 'inspect key usage and lifetime', channel: 'report',
      detail:
        'The scanner checks RSA size, ECDSA curve, SHA-1/MD5, validity, SAN, CA flags, EKU, chain completeness and CT/OCSP. A grade is a diagnostic, not an audit certification.\n\nVerify critical findings manually.',
      vault: [
        add('scanner', ITEM.finding({ id: 'grade', name: 'Chain grade', meta: 'A · trusted · 90 days', value: 'chain: trusted\nkey: ECDSA P-256\nsignature: ecdsa-with-SHA256\nvalidity: 90 days\nSAN: app.example.com' })),
      ],
      tags: ['scanner', 'grade', 'lifetime'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'record the chain and validation', channel: 'report',
      detail:
        'Record the root fingerprint, intermediate serial, leaf serial, SAN, key/signature algorithms and validation result. This is the baseline for rotation and incident response.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'chain-record', name: 'Chain record', meta: 'root · intermediate · leaf', value: 'root SHA256:...\nintermediate serial 1002\nleaf serial 4211\nSAN app.example.com\nverify: OK' })),
      ],
      tags: ['evidence', 'serial', 'baseline'],
    },
  ],
  notes: [
    'A root is a trust anchor by distribution, not because it is self-signed.',
    'A missing intermediate is a common production outage.',
    'SAN, KU and EKU are part of validation.',
    'A cryptographically valid chain can still be rejected by name, usage or policy.',
  ],
  config: [
    cfg('Chain checklist', [
      'Leaf first, intermediates next, root trusted.',
      'SAN covers every name/IP.',
      'KU/EKU match the purpose.',
      'Basic constraints/path length correct.',
      'Validity, revocation and CT checked.',
    ]),
  ],
  pitfalls: [
    'Sending only the leaf and assuming browsers will find the intermediate.',
    'Using CN instead of SAN.',
    'Issuing a server certificate without serverAuth EKU.',
    'Treating a self-signed leaf as a root.',
  ],
  productionChecks: [
    'Chain validates from a clean trust store.',
    'Every hostname is in SAN.',
    'Key usage/EKU and CA constraints are correct.',
    'Expiry/revocation/CT are monitored.',
  ],
};

export const keysCsrIssuance = {
  id: 'keys-csr-issuance',
  title: 'CSR to certificate — key generation, request, issuance and match',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-tls',
  level: 'core',
  minutes: 10,
  tags: ['CSR', 'PKCS#10', 'OpenSSL', 'CA', 'certificate', 'key match', 'SAN'],
  summary:
    'Generate a key, create a CSR with SAN/KU/EKU, send only the CSR to a CA, issue a certificate and prove the key/certificate match.',
  nodes: ['admin', 'entropy', 'ca', 'client', 'endpoint', 'endpoint.cert', 'scanner', 'evidence'],
  stores: ['keylab', 'pki', 'endpoint', 'trust', 'scanner', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'entropy', badge: 'generate the key', channel: 'cli',
      detail:
        'Generate the private key first, in the approved boundary. The key never goes to the CA. For ECDSA P-256, the key is a scalar on the curve; for RSA, two primes.\n\nChoose the algorithm before the CSR.',
      http: {
        req: '$ openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out app.key\n$ chmod 600 app.key',
        res: 'private key generated\nmode 0600',
      },
      tags: ['key generation', 'ECDSA', 'permissions'],
    },
    {
      from: 'admin', to: 'admin', badge: 'CSR with SAN/KU/EKU', channel: 'cli',
      detail:
        'A CSR contains the public key, subject/SAN, requested extensions and a self-signature proving possession of the private key. The CA validates identity/authorization.\n\nThe CSR is public; the private key is not.',
      http: {
        req: '$ openssl req -new -key app.key -out app.csr -config csr.cnf\n$ openssl req -in app.csr -noout -verify -text',
        res: 'verify OK\nSubject: CN=app.example.com\nSAN: DNS:app.example.com, DNS:www.example.com\nEKU: serverAuth',
      },
      tags: ['CSR', 'SAN', 'EKU', 'verify'],
    },
    {
      from: 'admin', to: 'ca', badge: 'send only the CSR', channel: 'network',
      detail:
        'Submit the CSR, not the private key. The CA checks the request signature and the requested names before issuing.\n\nA CA that asks for a private key is unsafe.',
      tags: ['CSR submission', 'CA', 'private key'],
    },
    {
      from: 'ca', to: 'ca', badge: 'validate and issue', channel: 'internal',
      detail:
        'The CA signs the certificate with its private key. The leaf contains the CSR public key, SAN, KU/EKU and validity. The CA logs the serial.\n\nA CSR signature proves possession, not domain control.',
      vault: [
        add('pki', ITEM.x509({ id: 'cert', name: 'Issued certificate', meta: 'serial 4211 · 90 days', value: 'CN=app.example.com\nSAN=app.example.com, www.example.com\nissuer=Lab Intermediate CA\nvalid 90 days' })),
      ],
      tags: ['issuance', 'serial', 'certificate'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'install leaf + chain', channel: 'report',
      detail:
        'Install the leaf and intermediates on the terminator. Use the leaf first, then the intermediate; do not send the root unless required.\n\nReload/verify the service after deployment.',
      vault: [
        add('endpoint', ITEM.chain({ id: 'served', name: 'Served chain', meta: 'leaf + intermediate', value: 'app.crt\nlab-intermediate.crt' })),
      ],
      tags: ['deployment', 'chain', 'reload'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'verify live certificate', channel: 'front',
      detail:
        'The client validates the chain, SAN, usage and expiry. The served certificate must be the one just issued, not an old file left by a failed reload.\n\nCheck the serial and fingerprint.',
      http: {
        req: '$ openssl s_client -connect app.example.com:443 -servername app.example.com -showcerts',
        res: 'subject=CN=app.example.com\nissuer=Lab Intermediate CA\nverify return code: 0 (ok)',
      },
      tags: ['live verification', 'SNI', 'serial'],
    },
    {
      from: 'scanner', to: 'evidence', badge: 'CSR/certificate match', channel: 'report',
      detail:
        'Compare the CSR and certificate public keys. They must match; a mismatch means a different key/cert pair. Record the serial, fingerprint and validation result.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'match', name: 'CSR/cert match', meta: 'public key hashes equal', value: 'CSR public key SHA256:...\ncert public key SHA256:...\nmatch: yes\nserial: 4211' })),
      ],
      tags: ['key match', 'SHA256', 'evidence'],
    },
  ],
  notes: [
    'The private key never goes to the CA.',
    'A CSR signature proves possession, not domain control.',
    'Install the leaf and intermediates, not only the leaf.',
    'Verify the live serial/fingerprint after reload.',
  ],
  config: [
    cfg('CSR workflow', [
      'Generate key in the approved boundary.',
      'Create CSR with SAN/KU/EKU.',
      'Verify CSR signature before submission.',
      'Issue/sign and build the chain.',
      'Deploy, reload and verify live.',
    ]),
  ],
  pitfalls: [
    'Sending the private key to the CA.',
    'Using CN-only and no SAN.',
    'Deploying a certificate without the intermediate.',
    'Forgetting to reload the terminator.',
  ],
  productionChecks: [
    'CSR/cert public keys match.',
    'SAN covers every hostname.',
    'Chain validates from a clean client.',
    'Renewal and deployment are automated/tested.',
  ],
};

export const keysTlsHandshake = {
  id: 'keys-tls-handshake',
  title: 'TLS handshake — ClientHello, certificate, CertificateVerify and Finished',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-tls',
  level: 'advanced',
  minutes: 12,
  tags: ['TLS 1.3', 'ClientHello', 'SNI', 'ALPN', 'certificate', 'CertificateVerify', 'Finished'],
  summary:
    'Walk a TLS 1.3 handshake: negotiation, key share, certificate, CertificateVerify, Finished and application data. See which key protects which byte.',
  nodes: ['client', 'endpoint', 'endpoint.config', 'endpoint.kex', 'endpoint.cert', 'endpoint.trust', 'endpoint.data', 'monitor', 'evidence'],
  stores: ['tls', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'endpoint.config', badge: 'ClientHello + SNI/ALPN', channel: 'front',
      detail:
        'The client offers versions, cipher suites, groups, signature algorithms, SNI and ALPN. TLS 1.3 uses `supported_versions` and key shares.\n\nSNI selects the certificate; ALPN selects HTTP/2 or HTTP/1.1.',
      http: {
        req: 'ClientHello\nsupported_versions: TLS 1.3, TLS 1.2\nSNI=app.example.com\nALPN=h2,http/1.1\ngroups=X25519MLKEM768,X25519,P-256',
        res: 'ServerHello\nTLS 1.3\ncipher=TLS_AES_256_GCM_SHA384\ngroup=X25519MLKEM768',
      },
      tags: ['ClientHello', 'SNI', 'ALPN'],
    },
    {
      from: 'endpoint.kex', to: 'client', badge: 'key share and shared secret', channel: 'back',
      detail:
        'The server selects a group and sends its key share. Both sides derive the handshake secret. A hybrid group combines a classical and PQ KEM.\n\nThe session key is fresh per connection.',
      vault: [
        add('tls', ITEM.kem({ id: 'kex', name: 'Key exchange', meta: 'X25519MLKEM768', value: 'hybrid shared secret\nHKDF -> handshake traffic secrets' })),
      ],
      tags: ['key share', 'shared secret', 'HKDF'],
    },
    {
      from: 'endpoint.cert', to: 'client', badge: 'certificate chain', channel: 'back',
      detail:
        'The server sends its leaf and intermediates. The client validates the chain, SAN, usage and validity. TLS 1.3 encrypts the certificate in the handshake.\n\nA certificate is public; the private key is not sent.',
      vault: [
        add('endpoint', ITEM.x509({ id: 'leaf', name: 'Leaf certificate', meta: 'app.example.com · ECDSA', value: 'subject=CN=app.example.com\nSAN=app.example.com\nissuer=Lab Intermediate\nvalid 90 days' })),
      ],
      tags: ['certificate', 'chain', 'validation'],
    },
    {
      from: 'endpoint.cert', to: 'client', badge: 'CertificateVerify', channel: 'back',
      detail:
        'The server signs the handshake transcript with the private key corresponding to the leaf public key. This proves possession, not just possession of a public certificate.\n\nThe client verifies the signature with the leaf public key.',
      tags: ['CertificateVerify', 'signature', 'proof of possession'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'path + hostname validation', channel: 'host',
      detail:
        'The client checks the chain to a trusted root, SAN/hostname, KU/EKU, validity and policy. A valid signature over the transcript is not enough if the certificate is not trusted for this name.\n\nA hostname mismatch is a hard failure.',
      tags: ['path validation', 'hostname', 'trust store'],
    },
    {
      from: 'client', to: 'endpoint.data', badge: 'Finished + application data', channel: 'back',
      detail:
        'Finished proves both sides derived the same keys and transcript. Application data then uses AEAD with per-record keys and sequence numbers.\n\nA change in the handshake transcript breaks Finished.',
      vault: [
        add('tls', ITEM.tlssession({ id: 'session', name: 'TLS session', meta: 'TLS 1.3 · AEAD · hybrid KEX', value: 'version TLS 1.3\ncipher TLS_AES_256_GCM_SHA384\ngroup X25519MLKEM768\ncert signature ECDSA P-256' })),
      ],
      tags: ['Finished', 'AEAD', 'record layer'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'record the negotiated parameters', channel: 'report',
      detail:
        'Record the TLS version, cipher, group, certificate serial/SAN and signature algorithm. A later scan can compare drift.\n\nA 200 response does not prove the handshake used the intended policy.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'handshake', name: 'Handshake record', meta: 'version · cipher · group · cert', value: 'TLS 1.3 / TLS_AES_256_GCM_SHA384\nX25519MLKEM768\nleaf serial 4211\nsignature ECDSA P-256' })),
      ],
      tags: ['evidence', 'negotiation', 'monitoring'],
    },
  ],
  notes: [
    'The certificate authenticates the server; the key exchange protects the session.',
    'CertificateVerify proves possession of the leaf private key.',
    'A valid chain can still fail on hostname, usage or expiry.',
    'Record the negotiated group/cipher, not just the config.',
  ],
  config: [
    cfg('TLS 1.3', [
      'TLS 1.3 preferred; TLS 1.2 only if required.',
      'AEAD cipher suites only.',
      'Hybrid group first, classical fallback.',
      'Certificate chain/SAN/KU/EKU correct.',
      'Verify the live handshake.',
    ]),
  ],
  pitfalls: [
    'Reading only the certificate and not the negotiated group.',
    'Assuming a valid signature means trusted for the name.',
    'Serving the wrong chain/SNI.',
    'Ignoring ALPN/protocol mismatch.',
  ],
  productionChecks: [
    'Live handshake uses the intended version/cipher/group.',
    'Certificate chain/SAN/usage validate from a clean client.',
    'Handshake parameters are logged/monitored.',
    'Fallback for older clients is deliberate.',
  ],
};

export const keysTlsPq = {
  id: 'keys-tls-pq',
  title: 'Hybrid TLS — negotiate X25519MLKEM768 and keep signatures separate',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-pq',
  level: 'advanced',
  minutes: 10,
  tags: ['PQC', 'TLS 1.3', 'X25519MLKEM768', 'ML-KEM', 'hybrid', 'OpenSSL', 'HAProxy'],
  summary:
    'Enable a hybrid TLS group, verify the negotiated group, and see why the certificate signature remains a separate migration.',
  nodes: ['admin', 'client', 'endpoint', 'endpoint.config', 'endpoint.kex', 'endpoint.cert', 'endpoint.trust', 'scanner', 'monitor', 'evidence'],
  stores: ['tls', 'endpoint', 'cryptopolicy', 'trust', 'scanner', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'admin', badge: 'enable hybrid TLS group', channel: 'cli',
      detail:
        'Enable a hybrid group on the TLS terminator. HAProxy passes the list to OpenSSL 3.5+; older libraries may reject unknown groups.\n\nKeep a classical fallback for clients that do not support ML-KEM.',
      http: {
        req: 'ssl-default-bind-curves X25519MLKEM768:X25519:P-256\nhaproxy -c -f /etc/haproxy/haproxy.cfg',
        res: 'configuration valid\nreload',
      },
      vault: [
        add('cryptopolicy', ITEM.cryptopolicy({ id: 'curves', name: 'TLS group policy', meta: 'hybrid first · classical fallback', value: 'X25519MLKEM768:X25519:P-256' })),
      ],
      tags: ['HAProxy', 'OpenSSL', 'hybrid group'],
    },
    {
      from: 'client', to: 'endpoint.config', badge: 'ClientHello with PQ key share', channel: 'front',
      detail:
        'A modern client offers a hybrid group. The server selects it only if the group is enabled and supported. The ClientHello also carries classical groups as fallback.\n\nA client offering a group does not prove the server accepts it.',
      http: {
        req: 'ClientHello\ngroups=X25519MLKEM768,X25519,P-256',
        res: 'ServerHello\ngroup=X25519MLKEM768',
      },
      tags: ['ClientHello', 'key share', 'negotiation'],
    },
    {
      from: 'endpoint.kex', to: 'client', badge: 'hybrid shared secret', channel: 'back',
      detail:
        'X25519 and ML-KEM-768 both contribute to the shared secret. If one component is broken, the other still protects the session. This is HNDL defence.\n\nThe group protects the session key only.',
      vault: [
        add('tls', ITEM.kem({ id: 'hybrid', name: 'Hybrid KEX', meta: 'X25519 + ML-KEM-768', value: 'X25519 shared secret\nML-KEM-768 shared secret\nHKDF -> session keys' })),
      ],
      tags: ['ML-KEM', 'X25519', 'HNDL'],
    },
    {
      from: 'endpoint.cert', to: 'client', badge: 'classical certificate signature', channel: 'back',
      detail:
        'The certificate is still signed with ECDSA/RSA/Ed25519. The CertificateVerify signature is also classical. Hybrid KEX does not make authentication post-quantum.\n\nFull PQ authentication needs a PQ certificate/chain and client trust.',
      vault: [
        add('endpoint', ITEM.x509({ id: 'leaf', name: 'Classical leaf', meta: 'ECDSA P-256 signature', value: 'subject=CN=app.example.com\nsignature=ecdsa-with-SHA256\nkey=ECDSA P-256' })),
      ],
      tags: ['certificate', 'signature', 'classical'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'validate certificate/chain', channel: 'host',
      detail:
        'The client still validates the classical chain, hostname and usage. The PQ group does not change certificate validation.\n\nRecord both the negotiated group and the certificate signature algorithm.',
      tags: ['validation', 'chain', 'signature'],
    },
    {
      from: 'scanner', to: 'monitor', badge: 'verify negotiated group', channel: 'report',
      detail:
        'Use `openssl s_client -groups X25519MLKEM768 -tls1_3` and look for the negotiated group. key-scanner reports PQ KEX separately from PQ signatures.\n\nA pass means the observed handshake used the hybrid group.',
      http: {
        req: '$ openssl s_client -groups X25519MLKEM768 -connect app.example.com:443 -tls1_3',
        res: 'Negotiated TLS1.3 group: X25519MLKEM768',
      },
      tags: ['verification', 'scanner', 'openssl'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'record PQ status without overclaiming', channel: 'report',
      detail:
        'Record: hybrid KEX negotiated, certificate signature classical, client support/fallback. Do not label the endpoint “fully quantum-safe” until signatures and trust anchors are also migrated.\n\nThis distinction is the core of PQC reporting.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'pqstatus', name: 'PQC status', meta: 'KEX hybrid · signature classical', value: 'TLS 1.3\nKEX X25519MLKEM768\ncertificate ECDSA P-256\nfull PQ authentication: no' })),
      ],
      tags: ['reporting', 'PQC', 'nuance'],
    },
  ],
  notes: [
    'Hybrid KEX protects session keys, not certificate signatures.',
    'Keep a classical fallback for compatibility.',
    'Verify the negotiated group, not only the config.',
    'A “PQ ready” endpoint can still use classical authentication.',
  ],
  config: [
    cfg('Hybrid TLS', [
      'OpenSSL 3.5+/provider with ML-KEM.',
      'TLS 1.3 enabled.',
      'Hybrid group first, classical fallback.',
      '`haproxy -c` before reload.',
      'Verify with s_client/key-scanner.',
    ]),
  ],
  pitfalls: [
    'Enabling a group name the library does not support.',
    'Removing all classical fallback and breaking old clients.',
    'Calling the endpoint fully quantum-safe from KEX alone.',
    'Forgetting to reload/verify.',
  ],
  productionChecks: [
    'Hybrid group is negotiated in a live handshake.',
    'Classical fallback is tested.',
    'Certificate signature status is recorded separately.',
    'Monitoring tracks group drift.',
  ],
};

export const keysSshPq = {
  id: 'keys-ssh-pq',
  title: 'Hybrid SSH — sntrup761x25519 and mlkem768x25519 in practice',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-pq',
  level: 'advanced',
  minutes: 10,
  tags: ['SSH', 'PQC', 'sntrup761x25519', 'mlkem768x25519', 'OpenSSH', 'KEX', 'host key'],
  summary:
    'Enable hybrid SSH KEX in OpenSSH, verify the negotiated algorithm, and keep host-key signatures in the classical column.',
  nodes: ['admin', 'client', 'endpoint', 'endpoint.config', 'endpoint.kex', 'endpoint.cert', 'endpoint.trust', 'scanner', 'monitor', 'evidence'],
  stores: ['sshkeys', 'endpoint', 'cryptopolicy', 'trust', 'scanner', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'admin', badge: 'KexAlgorithms hybrid first', channel: 'cli',
      detail:
        'OpenSSH 9.9+ supports `mlkem768x25519-sha256`; 9.0–9.8 supports `sntrup761x25519-sha512@openssh.com`. Put hybrid first, keep `curve25519-sha256` as fallback.\n\nOn older versions, including the ML-KEM name makes `sshd -t` fail.',
      http: {
        req: 'KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256\nsshd -t',
        res: 'sshd: no errors',
      },
      vault: [
        add('cryptopolicy', ITEM.cryptopolicy({ id: 'kex', name: 'SSH KEX policy', meta: 'hybrid · classical fallback', value: 'KexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256' })),
      ],
      tags: ['OpenSSH', 'KexAlgorithms', 'hybrid'],
    },
    {
      from: 'client', to: 'endpoint.config', badge: 'KEXINIT offers hybrid', channel: 'network',
      detail:
        'The client and server exchange KEXINIT lists. The first mutually supported algorithm wins. A modern client will offer both ML-KEM and sntrup if built with support.\n\nNegotiation happens before user authentication.',
      http: {
        req: 'client KEXINIT: mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256\nserver KEXINIT: same',
        res: 'kex: mlkem768x25519-sha256',
      },
      tags: ['KEXINIT', 'negotiation', 'client support'],
    },
    {
      from: 'endpoint.kex', to: 'client', badge: 'hybrid shared secret', channel: 'back',
      detail:
        'The hybrid KEX derives a session key from ML-KEM/sntrup and X25519. The server signs the exchange hash with its host key. The KEX protects the session; the host key authenticates the server.\n\nThe two protections are separate.',
      vault: [
        add('endpoint', ITEM.kem({ id: 'kex', name: 'Hybrid SSH KEX', meta: 'ML-KEM-768 + X25519', value: 'kex: mlkem768x25519-sha256\nhost key: ssh-ed25519\nsession keys derived' })),
      ],
      tags: ['hybrid KEX', 'host key', 'exchange hash'],
    },
    {
      from: 'endpoint.cert', to: 'client', badge: 'classical host-key signature', channel: 'back',
      detail:
        'The host key is still Ed25519/ECDSA/RSA. OpenSSH has not shipped ML-DSA host keys. The host-key signature is the authentication proof, so it remains classical.\n\nA hybrid KEX does not make SSH authentication post-quantum.',
      vault: [
        add('endpoint', ITEM.publickey({ id: 'host', name: 'Host key', meta: 'ed25519 · classical', value: 'ssh-ed25519 AAAAC3Nza...\nSHA256:9mQ...' })),
      ],
      tags: ['host key', 'classical', 'authentication'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'verify host key', channel: 'host',
      detail:
        'The client verifies the host key/fingerprint or host certificate. The hybrid KEX does not change this trust decision.\n\nA changed host key is still a hard stop.',
      tags: ['known_hosts', 'host key', 'verification'],
    },
    {
      from: 'scanner', to: 'monitor', badge: 'verify KEX and host key separately', channel: 'report',
      detail:
        'Check `ssh -Q kex`, `sshd -T` and `ssh -vvv` for the negotiated KEX. Report host-key signature type separately.\n\nkey-scanner marks `ssh.pq_kex` for hybrid KEX and still notes classical host keys.',
      http: {
        req: '$ ssh -Q kex | grep -E "mlkem|sntrup"\n$ ssh -vvv user@host 2>&1 | grep "kex: algorithm"',
        res: 'mlkem768x25519-sha256\nkex: algorithm: mlkem768x25519-sha256',
      },
      tags: ['verification', 'sshd -T', 'scanner'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'record PQ KEX vs classical auth', channel: 'report',
      detail:
        'Document the offered/negotiated KEX, host-key algorithm and client fallback. “PQ SSH” today means hybrid session protection, not post-quantum host/user signatures.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'sshstatus', name: 'SSH PQC status', meta: 'hybrid KEX · classical host key', value: 'KEX mlkem768x25519-sha256\nhost key ssh-ed25519\nuser auth publickey/classical\nfull PQ auth: no' })),
      ],
      tags: ['reporting', 'PQC', 'host key'],
    },
  ],
  notes: [
    'Hybrid SSH KEX protects the session key, not host-key signatures.',
    'Use `mlkem768x25519-sha256` on 9.9+; sntrup on 9.0+.',
    'Keep a classical fallback for older clients.',
    'Do not call SSH fully post-quantum without PQ host/user signatures.',
  ],
  config: [
    cfg('Hybrid SSH', [
      'OpenSSH 9.9+ for mlkem; 9.0+ for sntrup.',
      'Hybrid first in `KexAlgorithms`.',
      '`sshd -t` before reload.',
      '`ssh -Q kex` / `-vvv` verification.',
      'Keep curve25519 fallback.',
    ]),
  ],
  pitfalls: [
    'Using mlkem name on OpenSSH 9.0–9.8.',
    'Removing classical fallback and locking out clients.',
    'Assuming hybrid KEX makes host keys PQ.',
    'Not testing host-key fingerprints after upgrade.',
  ],
  productionChecks: [
    'Hybrid KEX is negotiated.',
    'Host-key verification still works.',
    'Classical fallback is tested.',
    'PQC status is reported accurately.',
  ],
};

export const keysPqMigration = {
  id: 'keys-pq-migration',
  title: 'PQC migration — inventory, hybrid rollout and crypto agility',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-pq',
  level: 'advanced',
  minutes: 12,
  tags: ['PQC', 'migration', 'inventory', 'hybrid', 'HNDL', 'crypto agility', 'roadmap'],
  summary:
    'Inventory classical dependencies, prioritize HNDL exposure, enable hybrid TLS/SSH, pilot PQ certificates and track the remaining signature/trust-anchor gap.',
  nodes: ['admin', 'scanner', 'client', 'endpoint', 'endpoint.config', 'ca', 'monitor', 'evidence'],
  stores: ['scanner', 'cryptopolicy', 'pki', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'scanner', to: 'admin', badge: 'inventory algorithms and lifetimes', channel: 'report',
      detail:
        'Inventory TLS endpoints, SSH hosts, CAs, certificates, client libraries and data lifetimes. Mark which key exchange and signature algorithms are classical.\n\nWithout inventory, the migration is blind.',
      vault: [
        add('scanner', ITEM.cryptopolicy({ id: 'inventory', name: 'Crypto inventory', meta: 'TLS · SSH · CA · clients', value: 'TLS: 42 endpoints, 12 classical-only\nSSH: 80 hosts, 30 hybrid KEX\nCAs: 2 classical roots\nlong-lived data: 10 years' })),
      ],
      tags: ['inventory', 'algorithm', 'data lifetime'],
    },
    {
      from: 'admin', to: 'admin', badge: 'prioritize HNDL exposure', channel: 'report',
      detail:
        'Prioritize long-lived confidentiality, internet-facing endpoints and slow upgrade paths. Use Mosca’s inequality: data lifetime + migration time vs time to threat.\n\nNot every endpoint needs the same urgency.',
      tags: ['HNDL', 'risk', 'Mosca'],
    },
    {
      from: 'admin', to: 'endpoint.config', badge: 'enable hybrid TLS/SSH', channel: 'cli',
      detail:
        'Enable hybrid groups on TLS terminators and hybrid KEX on SSH. Keep classical fallback. Validate and reload each service.\n\nHybrid KEX is the fastest HNDL mitigation.',
      http: {
        req: 'ssl-default-bind-curves X25519MLKEM768:X25519:P-256\nKexAlgorithms mlkem768x25519-sha256,sntrup761x25519-sha512@openssh.com,curve25519-sha256',
        res: 'TLS/SSH policy updated',
      },
      vault: [
        add('cryptopolicy', ITEM.cryptopolicy({ id: 'hybrid', name: 'Hybrid policy', meta: 'TLS + SSH', value: 'TLS group X25519MLKEM768\nSSH KEX mlkem/sntrup\nclassical fallback retained' })),
      ],
      tags: ['hybrid', 'TLS', 'SSH'],
    },
    {
      from: 'client', to: 'endpoint', badge: 'client compatibility matrix', channel: 'network',
      detail:
        'Test modern browsers, curl/OpenSSL, mobile, legacy appliances and middleboxes. A larger PQ handshake can fail on old devices. Record what negotiated and what fell back.\n\nSupport is a matrix, not a checkbox.',
      tags: ['client', 'compatibility', 'fallback'],
    },
    {
      from: 'ca', to: 'ca', badge: 'pilot PQ certificates', channel: 'internal',
      detail:
        'Pilot ML-DSA or composite certificates in a lab. Test chain size, trust store, client verification, revocation and CT. Do not assume CA support from KEX support.\n\nCertificate/trust-anchor migration is the hard part.',
      vault: [
        add('pki', ITEM.pqsig({ id: 'pilot', name: 'ML-DSA pilot', meta: 'leaf + intermediate', value: 'ML-DSA-65 certificate\nchain size ~8 KB\nclient support: lab only' })),
      ],
      tags: ['ML-DSA', 'certificate', 'pilot'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'dual chain and fallback', channel: 'report',
      detail:
        'Serve a classical chain to clients that cannot verify PQ, and a PQ/composite chain where supported. Measure handshake size and failure rates.\n\nA dual chain is a transition tool, not a permanent design.',
      tags: ['dual chain', 'fallback', 'composite'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'track negotiated algorithms', channel: 'report',
      detail:
        'Monitor TLS group, SSH KEX, certificate signature and client fallback. Alert on drift/regression. A policy change without monitoring can silently revert.\n\nReport the remaining gap: KEX hybrid vs signature classical.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'pqmetrics', name: 'PQC metrics', meta: 'KEX · signature · fallback', value: 'TLS hybrid: 68%\nSSH hybrid: 40%\nPQ cert: 0%\nclassical fallback: 32%' })),
      ],
      tags: ['monitoring', 'metrics', 'gap'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'roadmap and owners', channel: 'report',
      detail:
        'Write the migration plan: inventory owner, hybrid rollout, client matrix, CA/PQ certificate pilot, trust-anchor migration, retirement dates and residual risk.\n\nA roadmap without owners is a wish.',
      vault: [
        add('evidence', ITEM.cryptopolicy({ id: 'roadmap', name: 'PQC roadmap', meta: 'phases · owners · dates', value: 'Q1 hybrid TLS/SSH\nQ2 client matrix\nQ3 PQ cert pilot\nQ4 trust-anchor plan\nowner: platform security' })),
      ],
      tags: ['roadmap', 'governance', 'ownership'],
    },
  ],
  notes: [
    'Hybrid KEX and PQ certificates are separate migrations.',
    'Prioritize long-lived confidentiality and slow upgrade paths.',
    'Client compatibility is a matrix.',
    'Report the remaining signature/trust-anchor gap.',
  ],
  config: [
    cfg('PQC migration', [
      'Inventory algorithms, endpoints, CAs, clients, data lifetimes.',
      'Enable hybrid KEX first.',
      'Test client matrix/fallback.',
      'Pilot PQ certificates and dual chains.',
      'Monitor negotiated algorithms and drift.',
    ]),
  ],
  pitfalls: [
    'Treating “PQ KEX” as complete PQ security.',
    'Assuming CA/client support without testing.',
    'Removing fallback too early.',
    'No owner or retirement plan.',
  ],
  productionChecks: [
    'Hybrid KEX is live and monitored.',
    'Client fallback is measured.',
    'PQ certificate pilot has a trust/verification plan.',
    'Roadmap has owners, dates and residual risk.',
  ],
};

export const keysRotationRevocation = {
  id: 'keys-rotation-revocation',
  title: 'Rotation and revocation — planned change and emergency response',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ops',
  level: 'advanced',
  minutes: 10,
  tags: ['rotation', 'revocation', 'OCSP', 'CRL', 'KRL', 'expiry', 'compromise'],
  summary:
    'Rotate a certificate/key, publish revocation, verify the new material and prove the old one is rejected.',
  nodes: ['admin', 'ca', 'client', 'endpoint', 'endpoint.cert', 'endpoint.trust', 'scanner', 'monitor', 'evidence'],
  stores: ['pki', 'endpoint', 'trust', 'scanner', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'monitor', to: 'admin', badge: 'expiry or compromise alert', channel: 'report',
      detail:
        'The alert identifies the certificate/key, endpoint, expiry or compromise signal. Confirm scope and preserve evidence before revoking.\n\nDo not confuse “expiring” with “compromised”.',
      tags: ['alert', 'expiry', 'compromise'],
    },
    {
      from: 'admin', to: 'ca', badge: 'revoke the old serial', channel: 'cli',
      detail:
        'Revoke the old certificate/key and publish CRL/OCSP or KRL. Short-lived certificates reduce the window but do not replace revocation for immediate response.\n\nA revocation that verifiers do not check is not a control.',
      http: {
        req: 'openssl ca -revoke old.pem\nopenssl ca -gencrl -out crl.pem',
        res: 'revoked serial 4211\nCRL updated',
      },
      vault: [
        add('pki', ITEM.ocsp({ id: 'revoked', name: 'Revocation status', meta: 'serial 4211 · revoked', value: 'OCSP: revoked\nCRL: serial 4211\nreason: keyCompromise' })),
      ],
      tags: ['revocation', 'CRL', 'OCSP'],
    },
    {
      from: 'ca', to: 'ca', badge: 'issue/rotate the replacement', channel: 'internal',
      detail:
        'Generate the new key in the approved boundary, issue the new certificate, build the chain and record the serial. Keep the old verification material until the overlap ends.\n\nThe new key must be independent, not a copy of the old one.',
      vault: [
        add('pki', ITEM.x509({ id: 'newcert', name: 'Replacement certificate', meta: 'serial 4312 · 90 days', value: 'SAN=app.example.com\nissuer=Lab Intermediate\nserial 4312' })),
      ],
      tags: ['rotation', 'new key', 'serial'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'deploy and reload', channel: 'report',
      detail:
        'Install the new certificate/chain and reload the terminator. Verify the served serial/fingerprint; a reload that silently failed leaves the old or revoked certificate live.\n\nUse a staged endpoint first.',
      tags: ['deployment', 'reload', 'verification'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'verify the new certificate', channel: 'front',
      detail:
        'A real client validates the new chain, SAN, usage and revocation status. Check that the old certificate is no longer served.\n\nA browser cache can hide the change; use openssl/s_client and a clean profile.',
      http: {
        req: '$ openssl s_client -connect app.example.com:443 -servername app.example.com -verify_return_error',
        res: 'verify return code: 0 (ok)\nserial 4312',
      },
      tags: ['verification', 'serial', 'client'],
    },
    {
      from: 'scanner', to: 'monitor', badge: 'revocation + chain check', channel: 'report',
      detail:
        'Rescan the endpoint: chain valid, new serial, old serial revoked, OCSP/CRL healthy, no weak algorithms. Record the post-change state.\n\nA scan cannot prove the old private key was destroyed; check the custody record.',
      tags: ['scanner', 'revocation', 'post-change'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'close with evidence', channel: 'report',
      detail:
        'Record the revocation, new serial/fingerprint, deployment time, verifier, cleanup and residual risk. If a CA/key was compromised, include the incident timeline and reissue scope.\n\nRotation is complete only when the old material is rejected and the new material is verified.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'close', name: 'Rotation closure', meta: 'old revoked · new verified', value: 'old serial 4211 revoked\nnew serial 4312 verified\nold cert no longer served\ncleanup: HSM old key disabled' })),
      ],
      tags: ['closure', 'evidence', 'cleanup'],
    },
  ],
  notes: [
    'Rotation and revocation are different controls.',
    'A new key does not revoke the old one.',
    'Verify the served serial/fingerprint after reload.',
    'Check the verifier and the custody record, not just the CA.',
  ],
  config: [
    cfg('Rotation/revocation', [
      'Issue new key/cert in the approved boundary.',
      'Revoke old serial/key and publish CRL/OCSP/KRL.',
      'Deploy, reload, verify live.',
      'Test old rejection and new acceptance.',
      'Record evidence and destroy old private material.',
    ]),
  ],
  pitfalls: [
    'Rotating without revoking a compromised key.',
    'Assuming the service reloaded successfully.',
    'Forgetting OCSP/CRL/KRL propagation.',
    'Leaving the old private key recoverable.',
  ],
  productionChecks: [
    'Old material is revoked and rejected.',
    'New material is served and verified.',
    'Revocation endpoints are healthy.',
    'Evidence and custody records are complete.',
  ],
};

export const keysHsmAgent = {
  id: 'keys-hsm-agent',
  title: 'HSM and agent — signing without exporting the private key',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ops',
  level: 'advanced',
  minutes: 10,
  tags: ['HSM', 'PKCS#11', 'ssh-agent', 'FIDO2', 'non-exportable', 'custody', 'attestation'],
  summary:
    'Generate a non-exportable key in an HSM, sign through PKCS#11/ssh-agent and verify the private key never crosses the boundary.',
  nodes: ['admin', 'entropy', 'ca', 'agent', 'client', 'monitor', 'evidence'],
  stores: ['hsm', 'pki', 'agent', 'sshkeys', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'entropy', badge: 'generate inside the HSM', channel: 'cli',
      detail:
        'The key is generated inside the HSM/TPM/token and marked non-exportable. The public key leaves; the private key stays.\n\nVerify the key attributes and mechanism before using it.',
      http: {
        req: 'pkcs11-tool --module /usr/lib/libpkcs11.so --keypairgen --key-type EC:prime256v1 --label server-key',
        res: 'Key pair generated\nprivate: non-exportable\npublic: exportable',
      },
      vault: [
        add('hsm', ITEM.hsm({ id: 'key', name: 'HSM key', meta: 'P-256 · non-exportable · sign only', value: 'slot 1 · label server-key\nalgorithm EC P-256\nsign mechanism CKM_ECDSA\nprivate key export: denied' })),
      ],
      tags: ['HSM', 'non-exportable', 'key generation'],
    },
    {
      from: 'entropy', to: 'ca', badge: 'CSR/signing request', channel: 'internal',
      detail:
        'The HSM can generate a CSR or sign a CA request. The CA/HSM boundary logs the operation. The private key never appears in the CSR.\n\nFor a CA, the signing key should be HSM-protected and dual-controlled.',
      tags: ['CSR', 'signing', 'CA'],
    },
    {
      from: 'client', to: 'agent', badge: 'agent requests a signature', channel: 'internal',
      detail:
        'The client sends a challenge to ssh-agent. The agent holds a key handle or forwards the request to PKCS#11. The private key operation happens inside the boundary.\n\n`SSH_AUTH_SOCK` is a credential; protect it.',
      vault: [
        add('agent', ITEM.sshkey({ id: 'handle', name: 'Agent key handle', meta: 'PKCS#11-backed', value: 'id_ed25519_hsm (handle)\nsigning via PKCS#11\nprivate key not loaded in process memory' })),
      ],
      tags: ['ssh-agent', 'PKCS#11', 'signature'],
    },
    {
      from: 'agent', to: 'entropy', badge: 'PKCS#11 sign', channel: 'internal',
      detail:
        'The agent calls the HSM with the key label and mechanism. The HSM enforces access control/PIN and returns a signature. The private key never leaves the HSM.\n\nThe PIN/policy is part of the security boundary.',
      tags: ['PKCS#11', 'mechanism', 'PIN'],
    },
    {
      from: 'entropy', to: 'client', badge: 'signature returned', channel: 'back',
      detail:
        'The client receives the signature and sends it to the server. The server verifies it with the public key. No private material crossed the boundary.\n\nAn HSM does not protect against a compromised client that can ask it to sign.',
      tags: ['signature', 'verification', 'boundary'],
    },
    {
      from: 'admin', to: 'monitor', badge: 'audit the signing operation', channel: 'report',
      detail:
        'The HSM/agent audit log records key label, mechanism, operator/session and time. Correlate it with the SSH/TLS session.\n\nA signing operation without an identity is a forensic gap.',
      tags: ['audit', 'HSM', 'identity'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'custody and recovery record', channel: 'report',
      detail:
        'Record the key label, slot, backup/recovery method, second token/HSM and break-glass procedure. A non-exportable key with no recovery plan is an availability risk.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'custody', name: 'Key custody record', meta: 'HSM slot · backup · recovery', value: 'key server-key\nslot 1\nbackup: HSM cluster\nrecovery: second HSM + offline break-glass\npublic key SHA256:...' })),
      ],
      tags: ['custody', 'recovery', 'evidence'],
    },
  ],
  notes: [
    'Non-exportable means the key cannot leave the boundary; it does not mean the endpoint is safe.',
    'The agent socket and HSM PIN are credentials.',
    'A compromised client can ask the HSM to sign.',
    'Plan recovery before generating a non-exportable key.',
  ],
  config: [
    cfg('Hardware custody', [
      'Generate inside HSM/TPM/token.',
      'Verify non-exportable attributes.',
      'Protect PIN/agent socket.',
      'Log signing operations.',
      'Test backup/recovery and second token.',
    ]),
  ],
  pitfalls: [
    'Generating outside and importing without a ceremony.',
    'Leaving a shared agent socket.',
    'No second token/recovery plan.',
    'Assuming HSM protects a compromised client.',
  ],
  productionChecks: [
    'Keys are non-exportable where required.',
    'Signing operations are audited.',
    'Recovery is tested.',
    'Agent/PIN policy is enforced.',
  ],
};

export const keysAcme = {
  id: 'keys-acme',
  title: 'ACME automation — order, challenge, issuance and deployment',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ops',
  level: 'core',
  minutes: 10,
  tags: ['ACME', 'Let’s Encrypt', 'certificate', 'renewal', 'HTTP-01', 'DNS-01', 'deployment'],
  summary:
    'Follow an ACME order from account to challenge, issuance and deployment. See why a renewed certificate that is not deployed is still an outage.',
  nodes: ['admin', 'ca', 'client', 'endpoint', 'endpoint.cert', 'monitor', 'evidence'],
  stores: ['pki', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'admin', to: 'ca', badge: 'ACME account + order', channel: 'cli',
      detail:
        'The ACME client creates/uses an account, orders a certificate for the SAN list and selects a challenge. The private key stays local; the CSR is sent.\n\nAutomation must handle account key rotation and terms changes.',
      http: {
        req: 'POST /acme/new-order\nidentifiers: app.example.com, www.example.com',
        res: 'order created\nauthorizations pending',
      },
      tags: ['ACME', 'order', 'account'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'challenge validation', channel: 'network',
      detail:
        'HTTP-01 requires a token at a well-known path; DNS-01 requires a TXT record; TLS-ALPN-01 uses a special certificate. DNS-01 is required for wildcards.\n\nThe challenge proves control of the identifier, not the identity of the requester.',
      tags: ['HTTP-01', 'DNS-01', 'TLS-ALPN-01'],
    },
    {
      from: 'endpoint', to: 'ca', badge: 'challenge response', channel: 'back',
      detail:
        'The endpoint serves the challenge or the DNS provider publishes the TXT record. The CA validates from multiple vantage points.\n\nFirewall/CDN/proxy issues are a common ACME failure.',
      tags: ['validation', 'DNS', 'proxy'],
    },
    {
      from: 'ca', to: 'ca', badge: 'issue certificate', channel: 'internal',
      detail:
        'The CA signs the certificate for the CSR/public key. The client downloads the leaf and chain. Log the serial and expiry.\n\nA certificate that is issued but not installed is not a renewal.',
      tags: ['issuance', 'serial', 'chain'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'deploy + reload', channel: 'report',
      detail:
        'Install the new certificate/chain and reload the terminator. Verify the live serial/fingerprint. A reload failure can leave the old certificate in place until expiry.\n\nUse a deploy hook with health checks.',
      tags: ['deployment', 'reload', 'health check'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'verify live certificate', channel: 'front',
      detail:
        'A real client validates the new chain/SAN/expiry. Check the serial and the chain order. A browser cache or CDN may hide the old certificate; use openssl from multiple points.',
      http: {
        req: '$ openssl s_client -connect app.example.com:443 -servername app.example.com',
        res: 'serial 4312\nverify return code: 0 (ok)',
      },
      tags: ['verification', 'serial', 'chain'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'renewal monitoring', channel: 'report',
      detail:
        'Monitor expiry, renewal success, deployment success and live serial. Alert before expiry and after failed renewals. The certificate lifecycle is only as good as the deploy path.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'renewal', name: 'Renewal record', meta: 'issued · deployed · verified', value: 'order 2026-12-09\nissued serial 4312\ndeployed 09:20Z\nlive verify OK\nexpiry 2027-03-09' })),
      ],
      tags: ['monitoring', 'renewal', 'expiry'],
    },
  ],
  notes: [
    'ACME proves control, not identity.',
    'DNS-01 is required for wildcards.',
    'A renewed certificate that is not deployed is an outage.',
    'Monitor the live serial, not only the order.',
  ],
  config: [
    cfg('ACME', [
      'Account key protection/rotation.',
      'HTTP-01/DNS-01/TLS-ALPN-01 as appropriate.',
      'CSR/key generation local.',
      'Deploy + reload with health checks.',
      'Monitor expiry, issuance and live serial.',
    ]),
  ],
  pitfalls: [
    'Firewall/proxy blocking the challenge.',
    'Renewal succeeds but deploy fails silently.',
    'No monitoring of the live certificate.',
    'Using DNS-01 credentials with excessive scope.',
  ],
  productionChecks: [
    'Renewal and deployment are automated/tested.',
    'Live serial/fingerprint verified.',
    'Expiry and failure alerts exist.',
    'Challenge credentials are least privilege.',
  ],
};

export const keysExpiryOutage = {
  id: 'keys-expiry-outage',
  title: 'Certificate expiry outage — diagnose, reissue, deploy and roll back',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ops',
  level: 'core',
  minutes: 10,
  tags: ['expiry', 'outage', 'troubleshooting', 'reissue', 'deployment', 'rollback', 'monitoring'],
  summary:
    'A live endpoint fails because the certificate expired or the chain is wrong. Diagnose from the client, reissue, deploy, verify and write the postmortem.',
  nodes: ['admin', 'ca', 'client', 'endpoint', 'endpoint.cert', 'endpoint.trust', 'monitor', 'evidence'],
  stores: ['pki', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'monitor', to: 'admin', badge: 'expiry/health alert', channel: 'report',
      detail:
        'The monitor detects an expiry or a failed handshake. Confirm the certificate serial, endpoint and error. Do not assume the alert is the only cause.\n\nCheck whether the expiry is leaf, intermediate or root.',
      tags: ['alert', 'expiry', 'monitoring'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'client handshake failure', channel: 'front',
      detail:
        'The client reports `certificate has expired` or `unable to get local issuer certificate`. The error text distinguishes expiry from chain/trust.\n\nA 502/503 may be a proxy/backend problem, not the certificate.',
      http: {
        req: '$ openssl s_client -connect app.example.com:443 -servername app.example.com',
        res: 'verify error:num=10:certificate has expired\nverify return code: 10',
      },
      tags: ['expired', 'chain', 'client error'],
    },
    {
      from: 'admin', to: 'endpoint.trust', badge: 'diagnose the chain and serial', channel: 'host',
      detail:
        'Capture the served chain and compare it with the expected root/intermediate/leaf. Check dates on every certificate, SAN, and the reload state.\n\n`openssl verify` and `-showcerts` separate chain from application failure.',
      http: {
        req: '$ openssl s_client -showcerts ...\n$ openssl x509 -noout -dates -serial',
        res: 'notAfter: 2026-12-08\nserial 4211',
      },
      tags: ['diagnosis', 'serial', 'dates'],
    },
    {
      from: 'admin', to: 'ca', badge: 'reissue with the same names', channel: 'cli',
      detail:
        'Reissue for the same SAN/key or rotate the key if compromise is suspected. Validate the CSR/cert match and chain before deployment. Do not change names during an outage unless necessary.',
      tags: ['reissue', 'SAN', 'key rotation'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'deploy + reload + health check', channel: 'report',
      detail:
        'Install the new chain and reload. Verify the live serial and that the old certificate is gone. Use one endpoint first, then the fleet.\n\nA config change without a reload is not a fix.',
      tags: ['deployment', 'reload', 'verification'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'verify from a real client', channel: 'front',
      detail:
        'Test from a clean client and at least one different network. Check the chain, SAN, expiry and OCSP/CT. A browser may cache the old certificate; openssl is more direct.',
      http: {
        req: '$ openssl s_client -connect app.example.com:443 -servername app.example.com -verify_return_error',
        res: 'verify return code: 0 (ok)\nserial 4312',
      },
      tags: ['verification', 'client', 'clean profile'],
    },
    {
      from: 'monitor', to: 'evidence', badge: 'postmortem and prevention', channel: 'report',
      detail:
        'Record cause, timeline, blast radius, fix and prevention: shorter lifetime, automation, deploy health checks, expiry alerts and a rollback path.\n\nA postmortem without an owner/date is a story.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'postmortem', name: 'Expiry postmortem', meta: 'cause · fix · prevention', value: 'cause: renewal not deployed\nfix: reissued serial 4312\nprevention: deploy health check + 30/14/7-day alerts\nowner: platform' })),
      ],
      tags: ['postmortem', 'prevention', 'ownership'],
    },
  ],
  notes: [
    'An expired leaf, intermediate and root produce different errors.',
    'A renewed certificate is not deployed until the live serial changes.',
    'Test from a clean client/network.',
    'Prevent recurrence with automation and alerts.',
  ],
  config: [
    cfg('Expiry response', [
      'Identify which certificate expired.',
      'Capture the served chain/serial.',
      'Reissue/rotate and verify the key match.',
      'Deploy, reload, health check.',
      'Postmortem and prevention.',
    ]),
  ],
  pitfalls: [
    'Restarting the proxy without verifying the new serial.',
    'Reissuing with the wrong SAN/chain.',
    'Ignoring an expired intermediate.',
    'No clean-client verification.',
  ],
  productionChecks: [
    'Expiry alerts at 30/14/7 days.',
    'Renewal and deployment are automated.',
    'Live serial verified after deploy.',
    'Rollback and postmortem process exist.',
  ],
};

export const keysHardeningScan = {
  id: 'keys-hardening-scan',
  title: 'Hardening and scan — grade, remediate and rescan TLS/SSH',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-ops',
  level: 'advanced',
  minutes: 10,
  tags: ['hardening', 'scanner', 'TLS', 'SSH', 'KEX', 'ciphers', 'certificate', 'PQC'],
  summary:
    'Scan a TLS/SSH endpoint, read the grade/findings, fix the protocol/certificate policy and rescan to prove the intended handshake.',
  nodes: ['admin', 'scanner', 'client', 'endpoint', 'endpoint.config', 'endpoint.cert', 'monitor', 'evidence'],
  stores: ['scanner', 'cryptopolicy', 'endpoint', 'trust', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'scanner', to: 'endpoint', badge: 'TLS + SSH scan', channel: 'network',
      detail:
        'The scanner tests TLS versions, ciphers, chain, key size, signature, expiry, OCSP/CT, and SSH host keys/KEX. It is diagnostic, not a certification.\n\nScan only endpoints you own or are authorised to test.',
      http: {
        req: '$ key-scanner (lab)\nTLS app.example.com:443\nSSH app.example.com:22',
        res: 'TLS: A, TLS1.2/1.3, P-256, hybrid group\nSSH: Ed25519 host key, hybrid KEX',
      },
      tags: ['key-scanner', 'TLS', 'SSH'],
    },
    {
      from: 'scanner', to: 'monitor', badge: 'grade and findings', channel: 'report',
      detail:
        'Read the findings: weak key, SHA-1, missing chain, expiry, TLS 1.0/1.1, CBC, no FS, no PQ KEX, unsupported host key. A grade is a heuristic; verify each critical finding.\n\nRecord the scan time and endpoint.',
      vault: [
        add('scanner', ITEM.finding({ id: 'findings', name: 'Scan findings', meta: 'grade A- · 2 warnings', value: 'TLS 1.2/1.3\nECDSA P-256\nhybrid group offered\nwarning: legacy cipher enabled\nSSH: Ed25519, hybrid KEX' })),
      ],
      tags: ['findings', 'grade', 'risk'],
    },
    {
      from: 'admin', to: 'endpoint.config', badge: 'fix protocol and certificate policy', channel: 'cli',
      detail:
        'Remove TLS 1.0/1.1, CBC/weak ciphers, RSA key exchange, weak keys/SHA-1. Ensure the certificate chain, SAN, KU/EKU and lifetime are correct. Keep required compatibility.\n\nOne change at a time, validated.',
      http: {
        req: 'ssl-min-ver TLSv1.2\nssl-default-bind-ciphers ECDHE...\nKexAlgorithms hybrid...',
        res: 'policy updated',
      },
      vault: [
        add('cryptopolicy', ITEM.cryptopolicy({ id: 'hardened', name: 'Hardened policy', meta: 'TLS 1.2/1.3 · hybrid · ECDSA', value: 'TLS 1.3 preferred\nTLS 1.2 AEAD only\nhybrid group first\nEd25519/ECDSA host keys' })),
      ],
      tags: ['TLS policy', 'cipher', 'KEX'],
    },
    {
      from: 'endpoint.config', to: 'endpoint.cert', badge: 'reload and verify config', channel: 'host',
      detail:
        'Validate with the real binary (`haproxy -c`, `sshd -t`, `nginx -t`), reload and verify the live handshake. A config file that was not loaded is not a fix.\n\nKeep the old config for rollback.',
      tags: ['validation', 'reload', 'rollback'],
    },
    {
      from: 'client', to: 'endpoint', badge: 'live client verification', channel: 'front',
      detail:
        'Test with openssl/ssh and a real client. Check version, cipher, group, chain, certificate serial/SAN and host-key fingerprint. A 200 does not prove the intended policy.\n\nTest an old client for deliberate fallback.',
      tags: ['live verification', 'client', 'fallback'],
    },
    {
      from: 'scanner', to: 'evidence', badge: 'rescan and compare', channel: 'report',
      detail:
        'Rescan and compare findings. The specific finding must be gone, not just the grade. Record before/after evidence and residual risk.\n\nA grade change without a finding change is not proof.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'rescan', name: 'Before/after scan', meta: 'finding removed · verified', value: 'before: TLS 1.1, CBC, no PQ\nchange: TLS 1.2+, AEAD, hybrid\nafter: findings gone\nrescan 2026-12-09T10:00Z' })),
      ],
      tags: ['rescan', 'evidence', 'verification'],
    },
  ],
  notes: [
    'A grade is a heuristic, not an audit certification.',
    'Fix the finding, not only the score.',
    'Validate/reload and verify the live handshake.',
    'Keep a classical fallback for required clients.',
  ],
  config: [
    cfg('Hardening loop', [
      'Scan TLS/SSH from an authorised source.',
      'Triage critical findings manually.',
      'Change one policy at a time.',
      'Validate with the real binary.',
      'Rescan and compare findings.',
    ]),
  ],
  pitfalls: [
    'Blindly copying a cipher list that breaks clients.',
    'Changing config without reloading.',
    'Reporting a scan grade instead of a finding.',
    'Assuming no finding means no risk.',
  ],
  productionChecks: [
    'Protocols/ciphers/KEX/host keys are policy-compliant.',
    'Certificate chain/SAN/usage/lifetime are correct.',
    'Live handshake verified after reload.',
    'Residual risk is documented.',
  ],
};

export const keysPqCertificates = {
  id: 'keys-pq-certificates',
  title: 'Post-quantum certificates — ML-DSA chain, dual chain and trust anchors',
  topic: 'keys',
  layout: 'keys',
  category: 'keys-pq',
  level: 'advanced',
  minutes: 10,
  tags: ['PQC', 'ML-DSA', 'certificate', 'chain', 'trust anchor', 'composite', 'dual chain'],
  summary:
    'Pilot an ML-DSA certificate chain, serve a dual chain, validate the trust anchor and record why PQ authentication is a separate migration from hybrid KEX.',
  nodes: ['admin', 'ca', 'client', 'endpoint', 'endpoint.cert', 'endpoint.trust', 'scanner', 'monitor', 'evidence'],
  stores: ['pki', 'endpoint', 'trust', 'scanner', 'monitor', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'ca', to: 'ca', badge: 'ML-DSA root/intermediate pilot', channel: 'internal',
      detail:
        'Create a lab ML-DSA root and intermediate. Key/signature sizes are much larger than Ed25519; check client and record limits. The root is still a trust anchor distributed out of band.\n\nDo not assume a PQ KEX endpoint supports PQ certificates.',
      vault: [
        add('pki', ITEM.pqsig({ id: 'root', name: 'ML-DSA root', meta: 'pilot · large keys', value: 'ML-DSA-65 root\npublic key ~1952 B\nsignature ~3309 B\ntrust: lab only' })),
      ],
      tags: ['ML-DSA', 'root', 'pilot'],
    },
    {
      from: 'ca', to: 'endpoint', badge: 'dual chain: classical + PQ', channel: 'report',
      detail:
        'Serve a classical chain to clients that cannot verify ML-DSA and a PQ/composite chain where supported. Measure handshake size and failure rates. A dual chain is a transition tool.\n\nThe server must know which chain the client can accept.',
      vault: [
        add('endpoint', ITEM.chain({ id: 'dual', name: 'Dual chain', meta: 'classical + ML-DSA', value: 'classical: ECDSA leaf -> ECDSA intermediate\nPQ: ML-DSA leaf -> ML-DSA intermediate\nfallback: classical' })),
      ],
      tags: ['dual chain', 'composite', 'fallback'],
    },
    {
      from: 'client', to: 'endpoint.cert', badge: 'receive PQ certificate', channel: 'front',
      detail:
        'A PQ-capable client parses the ML-DSA certificate and checks the signature. A client without support fails or falls back. Certificate size can exceed buffers.\n\nCheck the exact client/library version.',
      http: {
        req: 'TLS 1.3 ClientHello\nsignature_algorithms includes ML-DSA',
        res: 'Certificate: ML-DSA-65 leaf\nchain: ML-DSA intermediate\nverify: lab trust anchor',
      },
      tags: ['ML-DSA', 'client support', 'size'],
    },
    {
      from: 'client', to: 'endpoint.trust', badge: 'trust-anchor validation', channel: 'host',
      detail:
        'The client must trust the PQ root/CA. A PQ certificate from an unknown root is still untrusted. Trust-store distribution and cross-signing are the hard part.\n\nA trust anchor is not “trusted because it is PQ”.',
      tags: ['trust anchor', 'root store', 'cross-sign'],
    },
    {
      from: 'scanner', to: 'monitor', badge: 'report signature algorithm separately', channel: 'report',
      detail:
        'The scanner reports TLS KEX and certificate signature independently. A hybrid KEX with a classical certificate is not full PQ authentication. Record both.\n\nA grade may not understand ML-DSA; verify manually.',
      tags: ['signature', 'KEX', 'reporting'],
    },
    {
      from: 'admin', to: 'evidence', badge: 'migration status and residual gap', channel: 'report',
      detail:
        'Record PQ KEX, certificate signature, trust anchor, client matrix and fallback. The remaining gap is explicit: classical certificates/trust anchors until the PQ chain is trusted everywhere.\n\nDo not call the endpoint fully quantum-safe prematurely.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'pqcertstatus', name: 'PQ auth status', meta: 'KEX hybrid · cert ML-DSA pilot', value: 'TLS KEX: hybrid\ncertificate: ML-DSA pilot\nclient support: lab\npublic trust: no\nfull PQ: no' })),
      ],
      tags: ['PQC', 'status', 'gap'],
    },
  ],
  notes: [
    'PQ KEX and PQ certificate signatures are separate migrations.',
    'ML-DSA keys/signatures are much larger; test size limits.',
    'A PQ certificate is untrusted until the client trusts its root.',
    'Dual chains are a transition tool.',
  ],
  config: [
    cfg('PQ certificates', [
      'ML-DSA/composite pilot in a lab.',
      'Dual chain/fallback.',
      'Client/trust-store matrix.',
      'Size/performance/record limits.',
      'Report KEX and signature separately.',
    ]),
  ],
  pitfalls: [
    'Calling hybrid KEX “full PQ”.',
    'Assuming the client trusts the PQ root.',
    'Ignoring certificate size limits.',
    'Serving a PQ chain to clients that cannot parse it.',
  ],
  productionChecks: [
    'PQ certificate/chain validates in the lab.',
    'Trust anchor distribution is planned/tested.',
    'Fallback/dual chain is verified.',
    'Residual classical authentication is documented.',
  ],
};

export const keysScenarios = [
  keysEntropyKeygen,
  keysSshAuth,
  keysSshCertificates,
  keysX509Chain,
  keysCsrIssuance,
  keysTlsHandshake,
  keysTlsPq,
  keysSshPq,
  keysPqMigration,
  keysRotationRevocation,
  keysHsmAgent,
  keysAcme,
  keysExpiryOutage,
  keysHardeningScan,
  keysPqCertificates,
];
