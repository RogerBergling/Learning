import { add, del, ITEM, cfg } from './helpers.js';

/* SSH simulations. Every host, key, fingerprint, address and command output is
   documentation data. No connection is made and no real credential exists. */

const LABELS = {
  client: { name: 'Workstation', sub: 'ssh · ~/.ssh/config · agent' },
  agent: { name: 'ssh-agent', sub: 'loaded keys · signing only' },
  network: { name: 'Network path', sub: 'TCP 22 · KEX · encrypted channel' },
  bastion: { name: 'Jump host', sub: 'bastion · sshd · audit' },
  service: { name: 'Local service', sub: '127.0.0.1:5432 · database' },
  ca: { name: 'Access CA', sub: 'user and host certificates' },
  monitor: { name: 'Logs & audit', sub: 'auth.log · journald · fail2ban' },
  server: { name: 'SSH server', sub: 'sshd · policy · keys' },
  'sshd.config': { name: 'sshd_config', sub: 'policy · ciphers · auth' },
  'sshd.auth': { name: 'authorized_keys', sub: 'keys · options · principals' },
  'sshd.session': { name: 'Session', sub: 'PTY · channels · forwards' },
};

export const sshFirstConnection = {
  id: 'ssh-first-connection',
  title: 'First connection — version exchange, KEX, host key and public-key auth',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-foundations',
  level: 'core',
  minutes: 14,
  tags: ['SSH', 'transport', 'KEX', 'host key', 'publickey', 'ed25519', 'known_hosts', 'session'],
  summary:
    'Follow one SSH login from key generation to an interactive session. See the version banner, algorithm negotiation, host-key verification, the public-key challenge and the encrypted channel that carries the shell.',
  nodes: ['client', 'agent', 'network', 'server', 'monitor'],
  stores: ['local', 'agent', 'sshnet', 'sshd', 'sshaudit'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'agent', badge: 'ssh-keygen -t ed25519', channel: 'cli',
      detail:
        'Create a key pair on the workstation. The private key stays local and is protected by a passphrase; the public key is the only half that goes to the server.\n\nEd25519 is a modern default for OpenSSH. RSA keys remain valid where compatibility requires them, but use at least 3072 bits and prefer rsa-sha2 signatures. Never generate a key on a shared host and copy the private half around.',
      http: {
        req: '$ ssh-keygen -t ed25519 -a 64 -C "lab@example.com" -f ~/.ssh/id_ed25519_lab',
        res: 'Generating public/private ed25519 key pair.\nYour identification has been saved in ~/.ssh/id_ed25519_lab\nYour public key has been saved in ~/.ssh/id_ed25519_lab.pub\nSHA256:7Yt... lab@example.com',
      },
      vault: [
        add('agent', ITEM.sshkey({ id: 'key', name: 'id_ed25519_lab', meta: 'private · mode 0600 · passphrase protected', value: '[private key material omitted — never displayed or copied in this lab]' })),
        add('local', ITEM.fingerprint({ id: 'fp', name: 'Public key fingerprint', meta: 'ed25519 · SHA256 base64', value: 'SHA256:7Yt8m... lab@example.com (ED25519)' })),
      ],
      tags: ['ssh-keygen', 'ed25519', 'passphrase', 'private key'],
    },
    {
      from: 'client', to: 'network', badge: 'TCP connect + version exchange', channel: 'network',
      detail:
        'The client resolves the name, opens TCP to port 22 and both sides send an identification string. This happens in clear text before encryption, so it contains the protocol version and software banner — useful for diagnosis and for attackers.\n\nA timeout here is a network or firewall problem. A reset or an immediate close often means a proxy, a tcp wrapper, fail2ban or a listener that is not sshd.',
      http: {
        req: '$ nc -v lab.example.com 22',
        res: 'Connection to lab.example.com 22 port [tcp/ssh] succeeded!\nSSH-2.0-OpenSSH_9.8',
      },
      vault: [
        add('sshnet', ITEM.netconn({ id: 'tcp', name: 'TCP connection', meta: '198.51.100.23:51544 → 203.0.113.10:22', value: '198.51.100.23:51544 -> 203.0.113.10:22 ESTABLISHED\nversion: SSH-2.0-OpenSSH_9.8' })),
      ],
      tags: ['TCP 22', 'version exchange', 'banner', 'timeout'],
    },
    {
      from: 'network', to: 'server', badge: 'KEXINIT + curve25519-sha256', channel: 'network',
      detail:
        'Both sides send a KEXINIT list of algorithms: key exchange, host-key algorithms, ciphers, MACs and compression. The first mutually supported choice wins according to each side’s order.\n\nModern OpenSSH defaults put the hybrid sntrup761x25519-sha512@openssh.com first, then curve25519-sha256, with chacha20-poly1305 or aes-gcm and ed25519 host keys. A mismatch produces “no matching key exchange method found” before any user authentication.',
      http: {
        req: 'client KEXINIT: kex=sntrup761x25519-sha512@openssh.com,curve25519-sha256,...\nserver KEXINIT: kex=curve25519-sha256,...',
        res: 'kex: curve25519-sha256\nhost key: ssh-ed25519\ncipher: chacha20-poly1305@openssh.com\nMAC: implicit (AEAD)',
      },
      vault: [
        add('sshnet', ITEM.sshsession({ id: 'kex', name: 'Key exchange', meta: 'curve25519-sha256 · AEAD', value: 'kex algorithm: curve25519-sha256\nhost key algorithm: ssh-ed25519\ncipher: chacha20-poly1305@openssh.com\ncompression: none' })),
      ],
      tags: ['KEXINIT', 'curve25519', 'chacha20-poly1305', 'algorithm negotiation'],
    },
    {
      from: 'server', to: 'client', badge: 'host key signature + known_hosts check', channel: 'back',
      detail:
        'The server proves possession of its host private key by signing the exchange hash. The client looks the host up in known_hosts and compares the key or certificate.\n\nThis authenticates the server, not the user. A mismatch is a hard stop, not a prompt to delete the entry. If the host key legitimately changed, verify the new fingerprint through a separate trusted channel and update the entry deliberately.',
      http: {
        req: '$ ssh-keygen -F lab.example.com',
        res: 'lab.example.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI...\nHost key fingerprint: SHA256:9mQ...',
      },
      vault: [
        add('local', ITEM.knownhosts({ id: 'known', name: 'known_hosts entry', meta: 'hashed host · ed25519', value: '|1|Fq3...|9mQ... ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI...\nSHA256:9mQ... (ED25519)' })),
        add('sshd', ITEM.fingerprint({ id: 'hostfp', name: 'Host key fingerprint', meta: 'server identity', value: 'SHA256:9mQ... (ED25519)\n/etc/ssh/ssh_host_ed25519_key' })),
      ],
      tags: ['host key', 'known_hosts', 'fingerprint', 'MITM'],
    },
    {
      from: 'client', to: 'sshd.auth', badge: 'publickey offer · key algorithm and blob', channel: 'network',
      detail:
        'The client offers a public key: the algorithm name and the key blob. It does not send the private key. The server checks whether that key is authorized for the target account.\n\nSSH can offer several keys in sequence. Too many offers can hit MaxAuthTries and produce “Too many authentication failures”. `IdentitiesOnly yes` and an explicit `-i` keep the client from offering every key in the agent.',
      http: {
        req: 'SSH_MSG_USERAUTH_REQUEST\nuser=deploy service=ssh method=publickey\nkey algorithm=ssh-ed25519',
        res: 'SSH_MSG_USERAUTH_PK_OK\ncontinue with signature',
      },
      vault: [
        add('sshd', ITEM.authorizedkeys({ id: 'auth', name: 'authorized_keys match', meta: 'deploy · ed25519 · no restrictions', value: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... lab@example.com' })),
      ],
      tags: ['publickey', 'authorized_keys', 'MaxAuthTries', 'IdentitiesOnly'],
    },
    {
      from: 'server', to: 'client', badge: 'signed challenge · prove private key', channel: 'back',
      detail:
        'The server sends a challenge derived from the session. The client signs it with the private key — directly or through ssh-agent. The server verifies the signature with the offered public key.\n\nIf the key is passphrase-protected, the agent or the client prompts locally. The passphrase never crosses the network. A hardware token can require a touch for each signature.',
      http: {
        req: 'challenge = H(session_id || userauth request)',
        res: 'signature algorithm=ssh-ed25519\nsignature over the challenge',
      },
      vault: [
        add('agent', ITEM.sshsession({ id: 'sign', name: 'Signature request', meta: 'agent · private key never exported', value: 'agent signing request\nkey: SHA256:7Yt...\nsignature: ssh-ed25519 (simulated)' })),
      ],
      tags: ['signature', 'challenge', 'ssh-agent', 'hardware token'],
    },
    {
      from: 'client', to: 'agent', badge: 'agent signs · private key stays local', channel: 'internal',
      detail:
        'ssh-agent holds decrypted private keys and performs signatures on request over a local socket. The key material is not sent to the client process or the server.\n\nThe agent socket is a credential. Anyone who can talk to it may be able to use the loaded keys. Protect `SSH_AUTH_SOCK`, avoid agent forwarding to untrusted hosts, and use `ssh-add -t` to expire keys.',
      vault: [
        add('agent', ITEM.sshkey({ id: 'loaded', name: 'Loaded key', meta: 'agent · expires in 8 h', value: 'id_ed25519_lab (SHA256:7Yt...)\nagent lifetime: 8h\nconfirm: no' })),
      ],
      tags: ['SSH_AUTH_SOCK', 'ssh-add -t', 'agent forwarding'],
    },
    {
      from: 'sshd.auth', to: 'client', badge: 'authenticated · account and policy checks', channel: 'back',
      detail:
        'The server accepts the signature, then applies account policy: shell, home directory, AllowUsers/AllowGroups, Match blocks, PAM, account expiry, SELinux/AppArmor and forced commands.\n\nA successful key check is not the same as an allowed login. Read the sshd log line for the exact user, key fingerprint or certificate serial and the policy decision.',
      http: {
        req: 'Accepted publickey for deploy from 198.51.100.23 port 51544 ssh2: ED25519 SHA256:7Yt...',
        res: 'uid=1000(deploy) gid=1000(deploy) groups=1000(deploy)\nLast login: ...',
      },
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'accepted', name: 'Accepted login', meta: 'deploy · publickey · 198.51.100.23', value: 'Accepted publickey for deploy from 198.51.100.23 port 51544 ssh2\nED25519 SHA256:7Yt...' })),
      ],
      tags: ['authorization', 'PAM', 'AllowUsers', 'audit'],
    },
    {
      from: 'client', to: 'sshd.session', badge: 'session channel + PTY request', channel: 'network',
      detail:
        'The connection layer opens a session channel and requests a PTY, a shell, an exec command or a subsystem. The PTY is what gives interactive programs job control, signals and a terminal size.\n\n`ssh host command` uses an exec request without a PTY by default. `ssh -t host command` allocates one. A command that behaves differently under `ssh` than in a local terminal often depends on a TTY or environment.',
      http: {
        req: 'channel open: session\npty-req: TERM=xterm-256color cols=120 rows=40\nshell request',
        res: 'channel success\nPTY allocated on /dev/pts/0\nshell: /bin/bash',
      },
      vault: [
        add('sshd', ITEM.sshsession({ id: 'session', name: 'Interactive session', meta: 'session channel · PTY · bash', value: 'channel 0: session\nPTY /dev/pts/0 · TERM=xterm-256color\nshell /bin/bash · pid 2214' })),
      ],
      tags: ['session channel', 'PTY', 'exec', 'subsystem'],
    },
  ],
  notes: [
    'The host key authenticates the server; the user key authenticates the user. They solve different problems.',
    'Version exchange and algorithm negotiation happen before user authentication. Read them as separate phases.',
    'The private key never crosses the network. The agent signs locally; the server verifies with the public key.',
    'A successful signature is only one authorization input. Account policy, Match blocks and PAM still apply.',
  ],
  config: [
    cfg('Workstation side', [
      '`~/.ssh/config`: `Host lab-*` with `User deploy`, `IdentityFile ~/.ssh/id_ed25519_lab` and `IdentitiesOnly yes`.',
      '`~/.ssh` is mode 0700; private keys are 0600. SSH refuses keys that are readable by others.',
      '`ssh-keygen -lf ~/.ssh/id_ed25519_lab.pub` prints the SHA256 fingerprint used for verification.',
      '`ssh -vvv lab-db` shows version exchange, KEX, host-key and authentication phases in order.',
    ]),
    cfg('Server side', [
      '`/etc/ssh/sshd_config`: `PubkeyAuthentication yes`, `PasswordAuthentication no`, `PermitRootLogin no`.',
      '`~deploy/.ssh/authorized_keys` is owned by the account and not writable by anyone else.',
      '`sshd -T` prints the effective configuration; `sshd -t` validates syntax before reload.',
      '`journalctl -u ssh` or `/var/log/auth.log` records the accepted key fingerprint and source address.',
    ]),
  ],
  pitfalls: [
    'Deleting a known_hosts entry on a mismatch instead of verifying the new fingerprint out of band.',
    'Copying the private key to a server or repository instead of using the public key or a CA.',
    'Assuming a key that works for one account is authorized everywhere; authorized_keys is per account and policy.',
    'Using `ssh -t` to hide a non-interactive problem that should be fixed with a proper command or environment.',
  ],
  productionChecks: [
    'Host keys are inventoried and their fingerprints are published through a trusted channel.',
    'User keys are passphrase-protected, agent lifetimes are bounded and private key modes are checked.',
    'sshd policy is validated with `sshd -T`, not inferred from the file.',
    'Successful and failed logins are logged, alerted and retained with source address and key identity.',
  ],
};

export const sshConfigPrecedence = {
  id: 'ssh-config-precedence',
  title: 'ssh_config precedence — patterns, Match and ssh -G',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-foundations',
  level: 'core',
  minutes: 11,
  tags: ['ssh_config', 'Host', 'Match', 'Include', 'precedence', 'ssh -G', 'patterns'],
  summary:
    'One host name resolves through system config, user config, Match blocks and command-line overrides. Learn first-obtained-value semantics and prove the result with ssh -G instead of guessing.',
  nodes: ['client', 'network', 'server'],
  stores: ['local', 'agent', 'sshd'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'client', badge: 'read the system config', channel: 'internal',
      detail:
        'OpenSSH reads `/etc/ssh/ssh_config` first, including any `Include` files. Distribution packages use this layer for defaults such as hashing known hosts or sending the locale.\n\nSystem configuration is not a suggestion you can ignore: a value set here applies to every user unless a later, more specific source overrides it.',
      http: {
        req: '$ grep -v "^#\\|^$" /etc/ssh/ssh_config',
        res: 'Include /etc/ssh/ssh_config.d/*.conf\nHost *\n    SendEnv LANG LC_*\n    HashKnownHosts yes',
      },
      vault: [
        add('local', ITEM.sshconfig({ id: 'system', name: '/etc/ssh/ssh_config', meta: 'system defaults', value: 'Host *\n  SendEnv LANG LC_*\n  HashKnownHosts yes' })),
      ],
      tags: ['system config', 'Include', 'defaults'],
    },
    {
      from: 'client', to: 'client', badge: 'read the user config', channel: 'internal',
      detail:
        'The user file `~/.ssh/config` is read next. It can include other files, which are processed at the point of the Include.\n\nThere is no “merge all matching values” rule. For most options the first value obtained wins. That makes file order and block specificity more important than the apparent length of a block.',
      http: {
        req: '$ cat ~/.ssh/config',
        res: 'Include ~/.ssh/config.d/*.conf\nHost lab-db\n  HostName db.example.com\n  User deploy\n  IdentityFile ~/.ssh/id_ed25519_lab\n\nHost *\n  ServerAliveInterval 30',
      },
      vault: [
        add('local', ITEM.sshconfig({ id: 'user', name: '~/.ssh/config', meta: 'user rules + Include', value: 'Host lab-db\n  HostName db.example.com\n  User deploy\n  IdentityFile ~/.ssh/id_ed25519_lab\n\nHost *\n  ServerAliveInterval 30' })),
      ],
      tags: ['user config', 'Include order', 'first value wins'],
    },
    {
      from: 'client', to: 'client', badge: 'Host pattern match — lab-db', channel: 'internal',
      detail:
        '`Host` takes one or more patterns. `*` and `?` are wildcards; a leading `!` negates a match. A block applies only if the host matches the positive pattern and does not match a negation.\n\nThe host here is the name you typed on the command line before `HostName` rewriting. `ssh -G` shows the final value after all applicable blocks.',
      http: {
        req: 'Host lab-* !lab-legacy',
        res: 'lab-db matches\nlab-legacy does not match',
      },
      tags: ['Host', 'wildcard', 'negation'],
    },
    {
      from: 'client', to: 'client', badge: 'Match block — user, host, exec', channel: 'internal',
      detail:
        '`Match` can test `host`, `originalhost`, `user`, `localuser`, `exec`, `address`, `localaddress` and `tag`. It applies only when every criterion matches.\n\n`Match exec` runs a local command. That command executes with your privileges, so review configs you did not write. `Match all` is useful to return to unconditional settings after a specific block.',
      http: {
        req: 'Match host *.example.com user deploy\n  IdentityFile ~/.ssh/id_ed25519_prod\n\nMatch all\n  ServerAliveInterval 30',
        res: 'host pattern matches · user matches\nIdentityFile resolved for this connection',
      },
      tags: ['Match', 'exec', 'originalhost', 'Match all'],
    },
    {
      from: 'client', to: 'client', badge: 'first obtained value wins', channel: 'internal',
      detail:
        'For a given option, the first assignment encountered wins. A later `Host *` block does not override an earlier specific block. This is the opposite of a typical “last one wins” config system.\n\nThe practical rule: put specific blocks first, generic defaults later, and never rely on a later block to correct an earlier one.',
      http: {
        req: 'Host lab-db\n  User deploy\nHost *\n  User root',
        res: 'User = deploy\n(the later Host * value is ignored for this option)',
      },
      tags: ['precedence', 'first value', 'Host *'],
    },
    {
      from: 'client', to: 'client', badge: 'command-line -o and -F override', channel: 'cli',
      detail:
        'Command-line options are applied last and generally take precedence over files. `-F` selects a different config file; `-o` sets an individual option; `-i` selects an identity file; `-J` adds a jump path.\n\nA command line is part of the evidence. If a connection works interactively but fails in automation, compare the exact command and environment.',
      http: {
        req: '$ ssh -F ~/.ssh/config.lab -o User=backup -i ~/.ssh/id_lab lab-db',
        res: 'resolved: user=backup, identity=~/.ssh/id_lab',
      },
      tags: ['-o', '-F', '-i', '-J', 'command line'],
    },
    {
      from: 'client', to: 'client', badge: 'ssh -G prints the final config', channel: 'cli',
      detail:
        '`ssh -G host` prints the effective configuration without connecting. It resolves host patterns, Match blocks, defaults and command-line overrides.\n\nThis is the fastest way to answer “why is it using that key, user, port or proxy?”. It also shows defaults you never wrote, which is often the surprise.',
      http: {
        req: '$ ssh -G lab-db | egrep "^(hostname|user|port|identityfile|proxyjump) "',
        res: 'hostname db.example.com\nuser deploy\nport 22\nidentityfile ~/.ssh/id_ed25519_lab\nproxyjump none',
      },
      vault: [
        add('local', ITEM.sshconfig({ id: 'resolved', name: 'Resolved configuration', meta: 'ssh -G · final values', value: 'hostname db.example.com\nuser deploy\nport 22\nidentityfile ~/.ssh/id_ed25519_lab\nidentitiesonly yes\nserveraliveinterval 30' })),
      ],
      tags: ['ssh -G', 'verification', 'effective config'],
    },
    {
      from: 'client', to: 'network', badge: 'connect with the resolved values', channel: 'network',
      detail:
        'Only after resolution does the client open TCP, negotiate SSH and authenticate. The server never sees your config file; it sees the resulting user, key or certificate and requested channel.\n\nWhen a connection fails, separate a resolution mistake (wrong user, key or host) from a network or server-policy failure. `ssh -G` plus `ssh -vvv` gives you both sides of that boundary.',
      http: {
        req: '$ ssh lab-db',
        res: 'Connected to db.example.com\nAuthenticated as deploy\nSession channel opened',
      },
      vault: [
        add('sshd', ITEM.sshsession({ id: 'sess', name: 'Session', meta: 'deploy · session channel', value: 'user deploy · host db.example.com\nsession channel 0 · pty' })),
      ],
      tags: ['resolution', 'connection', 'verification'],
    },
  ],
  notes: [
    'Most ssh_config options use first-obtained-value semantics; do not expect a later block to override.',
    '`Host` matches the name you typed; `HostName` is the resolved target. `Match originalhost` preserves the distinction.',
    'Includes are processed in place, so moving an Include changes precedence.',
    '`ssh -G` is the authoritative view of what the client will do with the current files and command line.',
  ],
  config: [
    cfg('A predictable client config', [
      'Specific `Host` blocks first; a final `Host *` block for safe defaults such as `ServerAliveInterval` and `HashKnownHosts`.',
      '`IdentitiesOnly yes` prevents the agent from offering unrelated keys.',
      '`CanonicalizeHostname` and `CanonicalDomains` can rewrite names; check them before debugging DNS.',
      '`ssh -G <host>` before every support call; paste the relevant resolved fields, not the whole file.',
    ]),
  ],
  pitfalls: [
    'Assuming the last matching Host block wins.',
    'Mixing `HostName`, `Host` and `Match host` as if they test the same name.',
    'Letting `Match exec` run arbitrary local commands from an untrusted config.',
    'Debugging DNS when `ssh -G` already shows the wrong HostName or ProxyJump.',
  ],
  productionChecks: [
    'Client config is version-controlled and reviewed like code.',
    'Effective values are verified with `ssh -G` for each critical host.',
    'Includes have an explicit ownership and ordering convention.',
    'Secrets and private keys never live in the config file; only paths and non-secret options do.',
  ],
};

export const sshJumpHost = {
  id: 'ssh-jump-host',
  title: 'Jump host — ProxyJump, nested transports and agent risk',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-tunnels',
  level: 'advanced',
  minutes: 15,
  tags: ['ProxyJump', 'bastion', 'jump host', 'ProxyCommand', 'agent forwarding', 'nested SSH', 'audit'],
  summary:
    'Reach a private server through a bastion with ProxyJump. See the two independent SSH transports, the host key checked at each hop, why agent forwarding is dangerous and what the bastion can and cannot see.',
  nodes: ['client', 'bastion', 'network', 'server', 'monitor'],
  stores: ['local', 'agent', 'sshnet', 'bastion', 'sshd', 'sshaudit'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'client', badge: 'ssh -J bastion server', channel: 'cli',
      detail:
        '`ProxyJump` tells the client to open a connection to the bastion, then ask it to relay a TCP connection to the final server. The client still runs the end-to-end SSH protocol with the final server.\n\nThe bastion sees the encrypted inner stream and the metadata of the relayed connection, but not the inner session contents. That is the point of a jump host rather than a shell on the bastion.',
      http: {
        req: '$ ssh -J deploy@bastion.example.com deploy@db.internal',
        res: 'ProxyJump chain: client -> bastion -> db.internal\ninner SSH runs client <-> db.internal',
      },
      vault: [
        add('local', ITEM.sshconfig({ id: 'jump', name: 'ProxyJump config', meta: 'two-hop route', value: 'Host db.internal\n  ProxyJump deploy@bastion.example.com\n  User deploy\n  IdentityFile ~/.ssh/id_ed25519_lab' })),
      ],
      tags: ['ProxyJump', 'bastion', 'end-to-end'],
    },
    {
      from: 'client', to: 'bastion', badge: 'outer transport + bastion host key', channel: 'network',
      detail:
        'The outer connection is an ordinary SSH session to the bastion. The client verifies the bastion host key against known_hosts and authenticates to the bastion as its own user.\n\nThis is a separate trust decision from the final server. A compromised bastion can log metadata, terminate the relay or attempt a man-in-the-middle on the inner host key if the client does not verify it.',
      http: {
        req: 'outer KEX: curve25519-sha256\nbastion host key: ssh-ed25519 SHA256:bastion...',
        res: 'outer transport established\nbastion authenticated as deploy',
      },
      vault: [
        add('local', ITEM.knownhosts({ id: 'bastion-kh', name: 'Bastion host key', meta: 'verified · SHA256:bastion', value: 'bastion.example.com ssh-ed25519 AAAAC3Nza...\nSHA256:bastion...' })),
        add('bastion', ITEM.sshsession({ id: 'outer', name: 'Outer session', meta: 'client → bastion', value: 'outer channel: session\nclient 198.51.100.23:51544\nuser deploy' })),
      ],
      tags: ['outer transport', 'bastion host key', 'trust boundary'],
    },
    {
      from: 'bastion', to: 'client', badge: 'relay request · direct-tcpip channel', channel: 'back',
      detail:
        'The client opens a `direct-tcpip` channel on the bastion to the final host and port. The bastion checks `AllowTcpForwarding`, `PermitOpen` and any Match policy before connecting.\n\nIf the bastion refuses, the failure is policy, not DNS. `sshd -T` and the bastion log show the effective forwarding policy and the rejected channel.',
      http: {
        req: 'channel open: direct-tcpip\nhost=db.internal port=22',
        res: 'channel open confirmed\nrelay to db.internal:22',
      },
      vault: [
        add('bastion', ITEM.forward({ id: 'relay', name: 'Relayed channel', meta: 'direct-tcpip · db.internal:22', value: 'direct-tcpip db.internal:22\npolicy: AllowTcpForwarding yes\nPermitOpen db.internal:22' })),
      ],
      tags: ['direct-tcpip', 'AllowTcpForwarding', 'PermitOpen'],
    },
    {
      from: 'client', to: 'server', badge: 'inner transport + server host key', channel: 'network',
      detail:
        'Inside the relayed TCP stream, the client performs a complete SSH handshake with the final server: version exchange, KEX, host-key verification and user authentication.\n\nThe final server’s host key must be verified independently. `StrictHostKeyChecking` and known_hosts still apply; the bastion cannot make that decision for you.',
      http: {
        req: 'inner KEX: curve25519-sha256\nserver host key: ssh-ed25519 SHA256:db...',
        res: 'inner transport established\nserver authenticated\nuser deploy',
      },
      vault: [
        add('sshd', ITEM.fingerprint({ id: 'serverfp', name: 'Final server host key', meta: 'SHA256:db...', value: 'SHA256:db... (ED25519)\nverified against known_hosts' })),
        add('sshd', ITEM.sshsession({ id: 'inner', name: 'Inner session', meta: 'client ↔ db.internal', value: 'inner channel: session\nauth: publickey deploy\nhost: db.internal' })),
      ],
      tags: ['inner transport', 'host key', 'known_hosts'],
    },
    {
      from: 'client', to: 'agent', badge: 'key selection without agent forwarding', channel: 'internal',
      detail:
        'The key for the final server is used locally; it does not need to be copied to the bastion. That is the main advantage of ProxyJump over “ssh to bastion, then ssh again” with agent forwarding.\n\nAgent forwarding exposes the agent socket on the bastion. A root or compromised account there can use the forwarded agent to authenticate elsewhere while your session is open. Prefer ProxyJump, or a separate key restricted by command and source address.',
      vault: [
        add('agent', ITEM.sshkey({ id: 'final', name: 'Final-server key', meta: 'used locally · never on bastion', value: 'id_ed25519_lab (SHA256:7Yt...)\nagent signing only\nforwarding: disabled' })),
        add('bastion', ITEM.evidence({ id: 'noagent', name: 'Agent forwarding', meta: 'disabled on the bastion', value: 'AllowAgentForwarding no\nno SSH_AUTH_SOCK exposed' })),
      ],
      tags: ['agent forwarding', 'ProxyJump', 'least privilege'],
    },
    {
      from: 'server', to: 'client', badge: 'inner session channel', channel: 'back',
      detail:
        'The final server opens the session channel, allocates a PTY if requested and runs the shell or command. The bastion only relays the encrypted stream.\n\nFrom the final server’s point of view, the connection comes from the bastion address (or a proxy address), not the original client. Source-based policy must account for that.',
      http: {
        req: 'inner channel: session\npty-req TERM=xterm-256color',
        res: 'inner session established\nsource address: bastion 203.0.113.20',
      },
      vault: [
        add('sshd', ITEM.sshsession({ id: 'shell', name: 'Inner shell', meta: 'deploy · PTY · source bastion', value: 'channel: session\nsource: 203.0.113.20\nPTY allocated' })),
      ],
      tags: ['source address', 'session channel', 'relay metadata'],
    },
    {
      from: 'bastion', to: 'monitor', badge: 'log both hops · correlate identities', channel: 'report',
      detail:
        'The bastion logs the outer login, the direct-tcpip channel and the target. The final server logs the inner login. To reconstruct the path, correlate timestamps and source/destination addresses across both.\n\nA bastion provides control and audit only if each hop is logged, synchronized and retained. Without correlation, you have two unrelated login records.',
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'logs', name: 'Correlated audit trail', meta: 'outer + inner · same session', value: '2026-12-03T09:10:01Z bastion Accepted publickey deploy from 198.51.100.23\n2026-12-03T09:10:02Z bastion direct-tcpip db.internal:22\n2026-12-03T09:10:03Z db Accepted publickey deploy from 203.0.113.20' })),
      ],
      tags: ['audit', 'correlation', 'timestamps'],
    },
    {
      from: 'client', to: 'bastion', badge: 'close nested channels in order', channel: 'back',
      detail:
        'Closing the inner session closes the direct-tcpip channel; closing the outer session closes the bastion login. A dangling relay can keep resources and audit noise alive.\n\nUse `-N` only when you intentionally want no shell, and pair it with `ExitOnForwardFailure` and keepalives for forwarding sessions.',
      tags: ['channel close', 'cleanup', 'keepalive'],
    },
  ],
  notes: [
    'ProxyJump gives end-to-end SSH with the final host; the bastion relays TCP and sees metadata, not the inner plaintext.',
    'The bastion and final server have independent host keys and independent user authorization.',
    'Agent forwarding turns the bastion into a potential user of your agent. Prefer ProxyJump or a restricted key.',
    'The final server sees the bastion source address, not the original client address.',
  ],
  config: [
    cfg('Client jump configuration', [
      '`Host bastion` with its own user, port and identity; `Host db.internal` with `ProxyJump bastion`.',
      '`IdentitiesOnly yes` on both blocks prevents the agent from offering unrelated keys.',
      '`ServerAliveInterval 30` and `ServerAliveCountMax 3` detect a dead path without hanging forever.',
      'For automation, use `ssh -J` with explicit `-i` and `-o BatchMode=yes`; do not rely on an interactive agent.',
    ]),
    cfg('Bastion policy', [
      '`AllowTcpForwarding local` or `remote` as required; disable what the role does not need.',
      '`PermitOpen db.internal:22` limits a relay to the intended destination.',
      '`AllowAgentForwarding no` unless a reviewed use case requires it.',
      'Log the outer login, channel type, destination and byte counts; retain them with the final server logs.',
    ]),
  ],
  pitfalls: [
    'Forwarding the agent to the bastion “because it is convenient”.',
    'Assuming the final server sees the original client IP.',
    'Forgetting that both hops need host-key verification and separate authorization.',
    'Using a shared bastion account without per-user audit or key attribution.',
  ],
  productionChecks: [
    'Bastion and final server are separately hardened and patched.',
    'Forwarding policy is explicit and tested with a denied destination.',
    'Host keys and certificates are verified at both hops.',
    'Audit records from both hops can be correlated by time and address.',
  ],
};

export const sshLocalForward = {
  id: 'ssh-local-forward',
  title: 'Local forwarding — publish a private database on a local port',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-tunnels',
  level: 'core',
  minutes: 12,
  tags: ['-L', 'local forward', 'port forwarding', 'ExitOnForwardFailure', 'bind address', 'database'],
  summary:
    'Use ssh -L to reach a database that listens only on the server loopback. Follow the client listener, the direct-tcpip channel, the server-side connection and the bind-address decision that decides who can use the tunnel.',
  nodes: ['client', 'network', 'server', 'service', 'monitor'],
  stores: ['local', 'sshnet', 'sshd', 'sshaudit'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'client', badge: 'ssh -L 127.0.0.1:5433:db.internal:5432', channel: 'cli',
      detail:
        '`-L [bind_address:]port:host:hostport` makes the client listen locally. Each connection to the local port opens a `direct-tcpip` channel through SSH to the server, which then connects to the target host and port.\n\nThe target is resolved and reached from the SSH server, not from your workstation. That is why a database bound to 127.0.0.1 on the server becomes reachable through the tunnel.',
      http: {
        req: '$ ssh -N -L 127.0.0.1:5433:db.internal:5432 deploy@lab.example.com',
        res: 'local listener 127.0.0.1:5433\nforward: db.internal:5432\n-N: no shell requested',
      },
      vault: [
        add('local', ITEM.forward({ id: 'local', name: 'Local listener', meta: '127.0.0.1:5433 → db.internal:5432', value: 'bind 127.0.0.1:5433\nremote target db.internal:5432\nmode local forward' })),
      ],
      tags: ['-L', 'local listener', 'direct-tcpip'],
    },
    {
      from: 'client', to: 'server', badge: 'session setup + first channel', channel: 'network',
      detail:
        '`-N` suppresses the remote shell request but still establishes the SSH transport and authentication. The client keeps the connection open and opens a channel only when a local client connects.\n\nWithout `-N`, an interactive shell also opens and the tunnel shares the connection. For scripts and services, `-N` avoids a stray shell and makes intent explicit.',
      http: {
        req: 'SSH transport established\nno shell request (-N)\nwaiting for local connections',
        res: 'transport ready\nforwarding enabled',
      },
      vault: [
        add('sshnet', ITEM.sshsession({ id: 'transport', name: 'Transport', meta: 'authenticated · no shell', value: 'transport established\nuser deploy\nauth publickey\nsession: none (-N)' })),
      ],
      tags: ['-N', 'transport', 'authentication'],
    },
    {
      from: 'client', to: 'server', badge: 'application connects to 127.0.0.1:5433', channel: 'network',
      detail:
        'A local application connects to 127.0.0.1:5433. The SSH client accepts the TCP connection, maps it to a new channel and forwards the bytes over the existing encrypted transport.\n\nThe application believes it is talking to a local database. It has no idea the traffic crosses an SSH session. That is convenient, and also why the local bind address matters.',
      http: {
        req: '$ psql "host=127.0.0.1 port=5433 dbname=app"',
        res: 'connected to local listener\nchannel 0: direct-tcpip',
      },
      vault: [
        add('local', ITEM.netconn({ id: 'app', name: 'Application socket', meta: '127.0.0.1:5433 · local', value: '127.0.0.1:58422 -> 127.0.0.1:5433 ESTABLISHED\nforwarded over ssh channel 0' })),
      ],
      tags: ['local bind', 'application', 'channel mapping'],
    },
    {
      from: 'sshd.session', to: 'service', badge: 'server connects to db.internal:5432', channel: 'network',
      detail:
        'The server receives the `direct-tcpip` request, checks `AllowTcpForwarding` and `PermitOpen`, then opens a TCP connection to the requested host and port from the server’s network position.\n\nThe target can be localhost, a private DNS name or another host the server can reach. It cannot be a host the server cannot route to, no matter what the client requests.',
      http: {
        req: 'channel: direct-tcpip\nhost=db.internal port=5432',
        res: 'policy allowed\nconnected to 10.20.30.40:5432',
      },
      vault: [
        add('sshd', ITEM.forward({ id: 'channel', name: 'direct-tcpip channel', meta: 'db.internal:5432', value: 'channel 0: direct-tcpip\ndestination db.internal:5432\npolicy AllowTcpForwarding yes · PermitOpen any' })),
        add('sshd', ITEM.netconn({ id: 'db', name: 'Database socket', meta: 'server → database', value: '10.20.30.10:49152 -> 10.20.30.40:5432 ESTABLISHED' })),
      ],
      tags: ['PermitOpen', 'AllowTcpForwarding', 'server-side target'],
    },
    {
      from: 'service', to: 'client', badge: 'database banner and TLS handshake', channel: 'back',
      detail:
        'The database speaks first with its banner or TLS handshake. The bytes travel back through the SSH channel to the local application. SSH provides confidentiality and integrity in transit; it does not replace the database’s own authentication or TLS policy.\n\nIf the database requires TLS, the application still performs that handshake end to end through the tunnel. Inspecting it at the SSH layer is not possible without terminating it.',
      http: {
        req: '(application bytes)',
        res: 'database banner: PostgreSQL 17\nTLS negotiation (application end to end)',
      },
      vault: [
        add('sshnet', ITEM.forward({ id: 'data', name: 'Forwarded bytes', meta: 'encrypted at SSH layer', value: 'channel 0 open\nbytes client→server: 842\nbytes server→client: 1290' })),
      ],
      tags: ['end-to-end TLS', 'confidentiality', 'application protocol'],
    },
    {
      from: 'client', to: 'client', badge: 'verify the listener with ss', channel: 'cli',
      detail:
        'Verify the local bind address and process before debugging the application. `ss -ltnp` shows whether the listener is on loopback or on every interface.\n\n`-L 5433:...` (without an address) may bind to loopback or all interfaces depending on `GatewayPorts` and the client build. Be explicit: `-L 127.0.0.1:5433:...` when only local users should connect.',
      http: {
        req: '$ ss -ltnp | grep 5433',
        res: 'LISTEN 0 128 127.0.0.1:5433 0.0.0.0:* users:(("ssh",pid=3311,fd=5))',
      },
      tags: ['ss', 'bind address', 'loopback'],
    },
    {
      from: 'client', to: 'server', badge: 'ExitOnForwardFailure + keepalive', channel: 'network',
      detail:
        '`ExitOnForwardFailure yes` makes the client fail instead of silently running without a forward when the local port is already in use or the server rejects the request. For automation, use it together with `ServerAliveInterval` and a supervisor.\n\nA tunnel that silently does nothing is worse than a tunnel that fails loudly. Log the listener, destination and exit status.',
      http: {
        req: '$ ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 \\\n    -L 127.0.0.1:5433:db.internal:5432 deploy@lab.example.com',
        res: 'forward established\nkeepalive every 30 s',
      },
      tags: ['ExitOnForwardFailure', 'ServerAliveInterval', 'automation'],
    },
    {
      from: 'sshd.session', to: 'monitor', badge: 'log forwarding use', channel: 'report',
      detail:
        'The server logs the channel type and destination when logging is configured. Forwarding can be a legitimate administrative path or a data exfiltration path; the difference is policy and visibility.\n\nMonitor who opens forwards, to which destinations, and from which source. Deny destinations that are not required, and alert on unusual use.',
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'fwdlog', name: 'Forwarding audit', meta: 'user · destination · bytes', value: '2026-12-03T09:20Z deploy direct-tcpip db.internal:5432\nbytes_out 842 · bytes_in 1290\npolicy PermitOpen db.internal:5432' })),
      ],
      tags: ['audit', 'exfiltration', 'PermitOpen'],
    },
  ],
  notes: [
    'The local listener is opened by the SSH client; the server opens the connection to the destination.',
    'Be explicit about the bind address. A forwarding listener on 0.0.0.0 exposes the service to your network.',
    'SSH encrypts the tunnel, but the application’s own TLS and authentication still matter end to end.',
    'Use `-N` and `ExitOnForwardFailure=yes` for unattended tunnels.',
  ],
  config: [
    cfg('Client tunnel', [
      '`-L 127.0.0.1:5433:db.internal:5432` — local bind address included explicitly.',
      '`-N` — no shell; forwarding only.',
      '`-o ExitOnForwardFailure=yes` — fail if the forward cannot be established.',
      '`-o ServerAliveInterval=30 -o ServerAliveCountMax=3` — detect a dead path.',
    ]),
    cfg('Server policy', [
      '`AllowTcpForwarding local` — allow client-originated forwards only.',
      '`PermitOpen db.internal:5432` — restrict the destination.',
      '`ClientAliveInterval 30` / `ClientAliveCountMax 3` — clean up dead sessions.',
      'Log channel type and destination; alert on unexpected forwarding.',
    ]),
  ],
  pitfalls: [
    'Binding a tunnel to 0.0.0.0 and exposing a private service to the LAN.',
    'Assuming the server resolves the target from the client’s DNS view.',
    'Forgetting that the client process must stay alive for the tunnel to exist.',
    'Treating SSH encryption as a replacement for the database’s own TLS and authentication.',
  ],
  productionChecks: [
    'Tunnel bind address is loopback unless a reviewed use case says otherwise.',
    'Server forwarding policy restricts destinations and is tested with a denied target.',
    'The tunnel runs under a supervisor with keepalives and alerting.',
    'The server logs forwarding use and retains it for investigation.',
  ],
};

export const sshReverseTunnel = {
  id: 'ssh-reverse-tunnel',
  title: 'Reverse tunnel — publish a service from behind NAT with ssh -R',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-tunnels',
  level: 'advanced',
  minutes: 15,
  tags: ['-R', 'remote forward', 'GatewayPorts', 'PermitOpen', 'reverse tunnel', 'autossh', 'NAT'],
  summary:
    'A host behind NAT opens an SSH session to a public relay and asks it to listen on a port. Follow the remote forward, the bind-address policy, the exposure decision and the keepalive that keeps the tunnel alive.',
  nodes: ['client', 'bastion', 'network', 'service', 'monitor'],
  stores: ['local', 'sshnet', 'bastion', 'sshaudit'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'bastion', to: 'bastion', badge: 'relay policy: GatewayPorts clientspecified', channel: 'cli',
      detail:
        'The relay must permit the remote forward. `AllowTcpForwarding` must allow remote forwards, and `GatewayPorts` decides whether the relay listens only on loopback or on a client-specified address.\n\nThe safe default is `GatewayPorts no` (loopback only), which means a user on the relay can reach the forwarded port but the internet cannot. Exposing a service publicly is a deliberate decision, not a default.',
      http: {
        req: '# /etc/ssh/sshd_config\nAllowTcpForwarding remote\nGatewayPorts no\nPermitOpen localhost:80',
        res: 'sshd -T validation\nallowtcpforwarding remote\ngatewayports no\npermitopen localhost:80',
      },
      vault: [
        add('bastion', ITEM.sshdconfig({ id: 'policy', name: 'Relay forwarding policy', meta: 'remote only · loopback bind', value: 'AllowTcpForwarding remote\nGatewayPorts no\nPermitOpen localhost:80' })),
      ],
      tags: ['GatewayPorts', 'AllowTcpForwarding', 'PermitOpen'],
    },
    {
      from: 'client', to: 'bastion', badge: 'ssh -N -R 8080:localhost:80 relay', channel: 'cli',
      detail:
        'The client behind NAT opens an outbound SSH session to the relay. No inbound port needs to be open on the client side; the tunnel exists because the client initiated the connection.\n\n`-R 8080:localhost:80` asks the relay to listen on 8080 and forward each connection back over the SSH channel to `localhost:80` on the client side.',
      http: {
        req: '$ ssh -N -R 8080:localhost:80 tunnel@relay.example.com',
        res: 'remote forward requested\nrelay listener: 127.0.0.1:8080\nclient target: localhost:80',
      },
      vault: [
        add('local', ITEM.forward({ id: 'remote', name: 'Remote forward', meta: 'relay 8080 → client localhost:80', value: 'remote forward\nrelay bind 127.0.0.1:8080\nclient target localhost:80' })),
        add('sshnet', ITEM.sshsession({ id: 'transport', name: 'Reverse transport', meta: 'client-initiated · -N', value: 'client 198.51.100.23 → relay 203.0.113.10:22\ntransport established · no shell' })),
      ],
      tags: ['-R', 'outbound', 'NAT traversal'],
    },
    {
      from: 'bastion', to: 'client', badge: 'request remote forward · check policy', channel: 'back',
      detail:
        'The relay checks the requested bind address against `GatewayPorts` and `PermitOpen`. If the address is not allowed, the request fails and the client should exit when `ExitOnForwardFailure=yes` is set.\n\nA silent failure leaves the tunnel absent while the SSH session looks healthy. Always verify the listener on the relay and test the path end to end.',
      http: {
        req: 'tcpip-forward bind 127.0.0.1:8080',
        res: 'forwarding permitted\ngatewayports resolves to loopback',
      },
      tags: ['tcpip-forward', 'policy check', 'ExitOnForwardFailure'],
    },
    {
      from: 'bastion', to: 'client', badge: 'service reaches relay:8080', channel: 'network',
      detail:
        'A user or health check connects to the relay’s 8080. The relay opens a `forwarded-tcpip` channel back down the existing SSH session to the client, which connects to its local service.\n\nFrom the relay’s point of view, the listener is local. From the client’s point of view, it receives a forwarded connection over the outbound session. Neither side needs a new inbound path to the client.',
      http: {
        req: '$ curl http://127.0.0.1:8080/health',
        res: 'forwarded-tcpip -> client\nclient connects localhost:80\n200 OK',
      },
      vault: [
        add('bastion', ITEM.netconn({ id: 'inbound', name: 'Relay listener', meta: '127.0.0.1:8080', value: '127.0.0.1:52210 -> 127.0.0.1:8080 ESTABLISHED\nforwarded-tcpip' })),
        add('local', ITEM.netconn({ id: 'local', name: 'Local service connection', meta: 'localhost:80', value: '127.0.0.1:40122 -> 127.0.0.1:80 ESTABLISHED' })),
      ],
      tags: ['forwarded-tcpip', 'health check', 'relay listener'],
    },
    {
      from: 'bastion', to: 'bastion', badge: 'exposure decision: loopback vs public', channel: 'internal',
      detail:
        'With `GatewayPorts no`, the relay listens on loopback and only users on the relay can connect. With `GatewayPorts clientspecified`, the client can request `0.0.0.0:8080` and the service becomes reachable from the network.\n\nPublic exposure requires authentication, TLS termination, rate limiting and monitoring. A reverse tunnel is a path, not a security control.',
      vault: [
        add('bastion', ITEM.firewall({ id: 'exposure', name: 'Exposure decision', meta: 'loopback vs 0.0.0.0', value: 'GatewayPorts no -> 127.0.0.1:8080\nGatewayPorts clientspecified + -R 0.0.0.0:8080 -> public' })),
      ],
      tags: ['exposure', '0.0.0.0', 'authentication'],
    },
    {
      from: 'client', to: 'bastion', badge: 'keepalive + reconnect loop', channel: 'network',
      detail:
        'A remote forward disappears when the SSH session ends. Use `ServerAliveInterval`/`ServerAliveCountMax` to detect a dead peer and a supervisor or `autossh` to reconnect.\n\nReconnect loops can mask a policy failure. Log the exit status and the forwarding error; a tunnel that repeatedly reconnects without a listener is not healthy.',
      http: {
        req: '$ autossh -M 0 -N -o ServerAliveInterval=30 \\\n    -o ServerAliveCountMax=3 -R 8080:localhost:80 tunnel@relay',
        res: 'monitor disabled (-M 0)\nkeepalive via SSH\nreconnect on exit',
      },
      tags: ['autossh', 'keepalive', 'reconnect', 'supervision'],
    },
    {
      from: 'bastion', to: 'monitor', badge: 'log remote forward + source', channel: 'report',
      detail:
        'The relay should log who requested the forward, the bind address, the target and the bytes transferred. Without that, a reverse tunnel is an invisible path into a private network.\n\nAlert on new forwarding users, unexpected bind addresses and long-lived sessions. Restrict `PermitOpen` to the exact target the use case needs.',
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'rlog', name: 'Remote-forward audit', meta: 'user · bind · target · bytes', value: '2026-12-03T09:30Z tunnel tcpip-forward 127.0.0.1:8080\nforwarded-tcpip localhost:80\nsession duration 4h12m' })),
      ],
      tags: ['audit', 'alerting', 'long-lived session'],
    },
    {
      from: 'client', to: 'bastion', badge: 'close tunnel and revoke access', channel: 'back',
      detail:
        'Close the session when the service no longer needs to be published, and remove the authorized key or certificate used for the tunnel. A tunnel key is a remote-access credential and should have a short lifetime.\n\nIf the key is stolen, an attacker can publish their own service through your relay or reach the target service. Use a dedicated key or certificate with a forced command and source-address restriction.',
      tags: ['credential lifetime', 'revocation', 'forced command'],
    },
  ],
  notes: [
    'The client behind NAT initiates the connection; no inbound port is opened on the client.',
    'GatewayPorts controls whether the relay can bind a public address or only loopback.',
    'PermitOpen restricts the target the forward may reach; it does not authenticate the users of the tunnel.',
    'A reverse tunnel can publish a service, not just a shell. Treat the relay listener as an exposed endpoint.',
  ],
  config: [
    cfg('Client side', [
      '`-R 8080:localhost:80` — relay port 8080 to the client’s local service.',
      '`-N` — no shell; the session exists only for forwarding.',
      '`-o ExitOnForwardFailure=yes` — fail when the relay rejects the forward.',
      '`-o ServerAliveInterval=30 -o ServerAliveCountMax=3` — detect a dead relay.',
    ]),
    cfg('Relay side', [
      '`AllowTcpForwarding remote` — required for -R.',
      '`GatewayPorts no` — loopback only; use `clientspecified` only with a reviewed exposure decision.',
      '`PermitOpen localhost:80` — restrict the target.',
      'Log remote-forward requests and retain the session identity.',
    ]),
  ],
  pitfalls: [
    'Assuming -R opens the relay port on the public interface by default; GatewayPorts decides.',
    'Leaving a tunnel key valid forever after the service is retired.',
    'Exposing an unauthenticated internal service through the relay.',
    'Ignoring reconnect loops that hide a permanent policy failure.',
  ],
  productionChecks: [
    'Relay forwarding policy is explicit and tested from outside.',
    'Tunnel key or certificate is dedicated, short-lived and revocable.',
    'The relay listener is protected by TLS/authentication and rate limits if public.',
    'Forwarding requests and byte counts are logged and alerted.',
  ],
};

export const sshHardening = {
  id: 'ssh-hardening',
  title: 'Hardening sshd — effective policy, crypto and verification',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-ops',
  level: 'advanced',
  minutes: 14,
  tags: ['sshd_config', 'PermitRootLogin', 'PasswordAuthentication', 'AllowUsers', 'Match', 'sshd -T', 'fail2ban'],
  summary:
    'Harden a server without locking yourself out: read the effective config, disable root and password auth, scope access with AllowUsers and Match, tighten algorithms, validate with sshd -t and verify the result from the client.',
  nodes: ['server', 'monitor', 'client', 'network'],
  stores: ['sshd', 'sshaudit', 'local'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'monitor', to: 'sshd.config', badge: 'sshd -T baseline', channel: 'cli',
      detail:
        'Start from the effective configuration, not the file you think is active. `sshd -T` prints the merged result after includes, Match blocks and defaults.\n\nRecord the version and the baseline before changing anything. A later comparison proves exactly what changed.',
      http: {
        req: '# sshd -T | egrep "permitrootlogin|passwordauthentication|pubkeyauthentication|allowusers|ciphers|kexalgorithms"',
        res: 'permitrootlogin prohibit-password\npasswordauthentication yes\npubkeyauthentication yes\nciphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com,...\nkexalgorithms sntrup761x25519-sha512@openssh.com,curve25519-sha256,...',
      },
      vault: [
        add('sshd', ITEM.sshdconfig({ id: 'baseline', name: 'Effective sshd policy', meta: 'sshd -T · before hardening', value: 'permitrootlogin prohibit-password\npasswordauthentication yes\npubkeyauthentication yes\nallowusers unset' })),
      ],
      tags: ['sshd -T', 'baseline', 'effective config'],
    },
    {
      from: 'sshd.config', to: 'sshd.config', badge: 'PermitRootLogin no', channel: 'internal',
      detail:
        'Root should log in as a normal user and elevate deliberately. `PermitRootLogin no` removes a direct root target and forces attribution to a named account.\n\n`prohibit-password` still allows root with a key, which may be acceptable for a controlled appliance but is rarely the best default for a general server.',
      http: {
        req: 'PermitRootLogin no',
        res: 'effective: prohibit-password -> no',
      },
      tags: ['root login', 'attribution', 'least privilege'],
    },
    {
      from: 'sshd.config', to: 'sshd.config', badge: 'PasswordAuthentication no', channel: 'internal',
      detail:
        'Public-key or certificate authentication removes password guessing and password reuse from the SSH path. Disable both `PasswordAuthentication` and `KbdInteractiveAuthentication` unless PAM-based MFA is deliberately configured.\n\nTest a key login in a second session before closing the current one. A hardening change that removes your only access path is an outage.',
      http: {
        req: 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPubkeyAuthentication yes',
        res: 'password methods disabled\npublickey enabled',
      },
      tags: ['password auth', 'keyboard-interactive', 'lockout'],
    },
    {
      from: 'sshd.config', to: 'sshd.config', badge: 'AllowUsers / AllowGroups', channel: 'internal',
      detail:
        '`AllowUsers` and `AllowGroups` restrict which authenticated principals may log in at all. Prefer groups for maintainability; a user removed from the group loses access at the next login.\n\nThese directives are global or Match-scoped. They do not replace account expiry, shell policy or per-key restrictions.',
      http: {
        req: 'AllowGroups ssh-admins ssh-deploy\nAllowUsers backup@10.20.0.0/24',
        res: 'only listed groups/users may authenticate',
      },
      tags: ['AllowGroups', 'AllowUsers', 'authorization'],
    },
    {
      from: 'sshd.config', to: 'sshd.config', badge: 'Match block for a restricted role', channel: 'internal',
      detail:
        'A Match block applies settings only to matching users, groups, hosts or addresses. Use it to give a deployment account no PTY, no forwarding and a forced command while administrators keep an interactive shell.\n\nMatch blocks are easy to mis-order. `sshd -T -C user=deploy,host=...,addr=...` shows the effective result for a specific connection.',
      http: {
        req: 'Match Group ssh-deploy\n  PermitTTY no\n  AllowTcpForwarding no\n  ForceCommand /usr/local/bin/deploy',
        res: 'match group ssh-deploy\npermittty no\nallowtcpforwarding no\nforcecommand /usr/local/bin/deploy',
      },
      vault: [
        add('sshd', ITEM.sshdconfig({ id: 'match', name: 'Match policy', meta: 'ssh-deploy · no PTY · forced command', value: 'Match Group ssh-deploy\n  PermitTTY no\n  AllowTcpForwarding no\n  X11Forwarding no\n  ForceCommand /usr/local/bin/deploy' })),
      ],
      tags: ['Match', 'ForceCommand', 'PermitTTY', 'service account'],
    },
    {
      from: 'sshd.config', to: 'sshd.config', badge: 'algorithm and timeout policy', channel: 'internal',
      detail:
        'Modern OpenSSH defaults are already strong. If you override them, prefer curve25519 or hybrid KEX, chacha20-poly1305 or AES-GCM, and ed25519 host keys. Remove legacy SHA-1 and CBC modes for new deployments.\n\nSet `LoginGraceTime`, `MaxAuthTries`, `MaxSessions` and client-alive limits to bound unauthenticated work and idle sessions. Timeouts are not a substitute for network controls, but they reduce exposure.',
      http: {
        req: 'KexAlgorithms sntrup761x25519-sha512@openssh.com,curve25519-sha256\nCiphers chacha20-poly1305@openssh.com,aes256-gcm@openssh.com\nMACs hmac-sha2-512-etm@openssh.com\nLoginGraceTime 30\nMaxAuthTries 3\nMaxSessions 5',
        res: 'policy applied (verify with sshd -T)',
      },
      tags: ['KEX', 'ciphers', 'MACs', 'LoginGraceTime', 'MaxAuthTries'],
    },
    {
      from: 'monitor', to: 'sshd.config', badge: 'sshd -t then reload', channel: 'cli',
      detail:
        '`sshd -t` validates syntax and key files without applying the change. Reload with the service manager so existing sessions are not killed; a restart is only needed when the listener itself changes.\n\nKeep the previous config and a second access path until the new policy is verified from a real client.',
      http: {
        req: '# sshd -t && systemctl reload ssh',
        res: 'sshd: no errors\nreload requested\nactive sessions preserved',
      },
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'reload', name: 'Configuration change', meta: 'validated + reloaded', value: 'sshd -t: no errors\nreload: 2026-12-03T09:40Z\nprevious config retained' })),
      ],
      tags: ['sshd -t', 'reload', 'rollback'],
    },
    {
      from: 'client', to: 'network', badge: 'verify from a real client', channel: 'network',
      detail:
        'Test the intended path and the denied paths: allowed admin key, denied password, denied root, denied forwarding for the deploy group. Verification is a matrix, not a single successful login.\n\nCheck the server log for the exact rejection reason. “Permission denied” on the client is deliberately vague; `sshd` logs the specific cause on the server.',
      http: {
        req: '$ ssh -o PreferredAuthentications=password deploy@lab.example.com',
        res: 'Permission denied (publickey).\nserver log: password authentication disabled',
      },
      vault: [
        add('local', ITEM.evidence({ id: 'verify', name: 'Verification matrix', meta: 'allowed and denied paths', value: 'admin key: accepted\ndeploy password: denied\nroot key: denied\ndeploy forward: denied' })),
      ],
      tags: ['verification', 'negative test', 'sshd log'],
    },
    {
      from: 'sshd.config', to: 'monitor', badge: 'fail2ban + alerting', channel: 'report',
      detail:
        'Rate limiting and banning reduce noise, but they do not fix authentication. Use `fail2ban`/`sshguard` with a short ban, a watchlist and alerting on repeated failures.\n\nAlert on successful logins from new networks, changed key fingerprints, root attempts, forwarding use and authentication-policy changes. A green dashboard after a policy change is not proof.',
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'fail2ban', name: 'Ban and alert policy', meta: 'failed auth · new network · policy change', value: 'fail2ban: sshd jail, maxretry 5, bantime 1h\nalert: new source network\nalert: policy file changed' })),
      ],
      tags: ['fail2ban', 'alerting', 'monitoring'],
    },
  ],
  notes: [
    '`sshd -T` is the effective configuration; `sshd -t` only validates it.',
    'Disable both password and keyboard-interactive auth unless PAM-based MFA is intentional.',
    'Use Match blocks to give service accounts less capability than human administrators.',
    'Keep a second access path and the previous config until the new policy is verified.',
  ],
  config: [
    cfg('Baseline sshd_config', [
      '`PermitRootLogin no`, `PasswordAuthentication no`, `KbdInteractiveAuthentication no`.',
      '`AllowGroups ssh-admins ssh-deploy` and a Match block for the deploy group.',
      '`LoginGraceTime 30`, `MaxAuthTries 3`, `MaxSessions 5`, `ClientAliveInterval 300`.',
      '`X11Forwarding no`, `AllowAgentForwarding no`, `AllowTcpForwarding no` unless required.',
      'Modern KEX, cipher and MAC lists; do not copy legacy compatibility lists without a reason.',
    ]),
    cfg('Verification sequence', [
      '`sshd -t` — syntax and key files.',
      '`sshd -T -C user=deploy,host=...,addr=...` — effective policy for a connection.',
      'Reload, then test allowed and denied paths from a real client.',
      'Read `journalctl -u ssh` for the server-side reason behind each result.',
    ]),
  ],
  pitfalls: [
    'Changing sshd_config and restarting without testing a second session.',
    'Disabling password auth but forgetting KbdInteractiveAuthentication.',
    'Assuming AllowUsers is enough without account expiry and key restrictions.',
    'Copying a legacy cipher list that re-enables algorithms you meant to remove.',
  ],
  productionChecks: [
    'Effective policy is recorded before and after the change.',
    'Negative tests prove denied users, methods and forwards are actually denied.',
    'A break-glass access path is documented and tested.',
    'Authentication changes are logged, alerted and reviewed.',
  ],
};

export const sshCertificates = {
  id: 'ssh-certificates',
  title: 'SSH certificates — a CA, principals and short-lived access',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-keys',
  level: 'advanced',
  minutes: 13,
  tags: ['SSH CA', 'certificate', 'principals', 'TrustedUserCAKeys', 'KRL', 'short-lived', 'host certificate'],
  summary:
    'Replace per-host authorized_keys files with a CA-signed certificate. Follow the signing request, principals, validity window, server trust configuration and revocation decision.',
  nodes: ['ca', 'client', 'server', 'network', 'monitor'],
  stores: ['ca', 'local', 'sshd', 'sshaudit'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'ca', to: 'ca', badge: 'create the user CA key', channel: 'cli',
      detail:
        'The CA is a key pair that signs user or host certificates. It should live in a controlled system, preferably with the private key in an HSM or a dedicated signing service.\n\nCA key compromise is equivalent to compromising every certificate it could sign. Separate user and host CAs, restrict signing rights and log every signature.',
      http: {
        req: '# ssh-keygen -t ed25519 -f /etc/ssh/ca/user_ca -C "user-ca"',
        res: 'CA key created\nuser_ca (private, protected)\nuser_ca.pub (trust anchor)',
      },
      vault: [
        add('ca', ITEM.sshkey({ id: 'cakey', name: 'User CA key', meta: 'ed25519 · offline / HSM', value: '[CA private key held offline or in an HSM — omitted from the simulation]' })),
        add('ca', ITEM.fingerprint({ id: 'cafp', name: 'CA fingerprint', meta: 'trusted by servers', value: 'SHA256:CA... user-ca (ED25519)' })),
      ],
      tags: ['CA', 'signing key', 'HSM', 'compromise'],
    },
    {
      from: 'ca', to: 'client', badge: 'sign the user public key with principals', channel: 'cli',
      detail:
        'Sign the user’s public key, not the private key. The certificate binds the public key to principals (account names), a validity window and optional critical options such as `force-command`, `source-address` or `verify-required`.\n\nThe certificate is public and can be copied freely; possession of the private key is still required to authenticate.',
      http: {
        req: '# ssh-keygen -s /etc/ssh/ca/user_ca -I deploy-2026-12-03 \\\n    -n deploy -V 202612030800:202612030900 ~/.ssh/id_ed25519_lab.pub',
        res: 'Signed user key ~/.ssh/id_ed25519_lab-cert.pub\nprincipals: deploy\nvalid: 2026-12-03T08:00:00..2026-12-03T09:00:00',
      },
      vault: [
        add('local', ITEM.sshcerta({ id: 'cert', name: 'deploy certificate', meta: 'CA-signed · 1 hour', value: 'ssh-ed25519-cert-v01@openssh.com AAAAIHNzaC1lZDI1...\nprincipals="deploy"\nvalid: 2026-12-03T08:00Z..2026-12-03T09:00Z\nserial: 4211' })),
      ],
      tags: ['ssh-keygen -s', 'principals', 'validity', 'serial'],
    },
    {
      from: 'client', to: 'server', badge: 'offer the certificate', channel: 'network',
      detail:
        'The client offers the certificate and proves possession of the matching private key. The server verifies both the CA signature and the signature made with the certified key.\n\nA certificate without the private key cannot authenticate. This is why certificates can be distributed by configuration management or a short-lived credential service.',
      http: {
        req: 'publickey offer: ssh-ed25519-cert-v01@openssh.com\nuser deploy',
        res: 'certificate signature and key signature verified',
      },
      tags: ['certificate offer', 'proof of possession'],
    },
    {
      from: 'sshd.auth', to: 'sshd.auth', badge: 'TrustedUserCAKeys + principals', channel: 'internal',
      detail:
        '`TrustedUserCAKeys` lists the CA public keys the server trusts for user certificates. The certificate’s principal must match the target account (or `AuthorizedPrincipalsFile` / `AuthorizedPrincipalsCommand` must allow it).\n\nIf the CA key is trusted but the principal does not match, authentication fails. The server log reports the certificate details and the reason.',
      http: {
        req: '# /etc/ssh/sshd_config\nTrustedUserCAKeys /etc/ssh/ca/user_ca.pub',
        res: 'CA trusted\nprincipal deploy matches account deploy',
      },
      vault: [
        add('sshd', ITEM.sshdconfig({ id: 'ca', name: 'TrustedUserCAKeys', meta: '/etc/ssh/ca/user_ca.pub', value: 'TrustedUserCAKeys /etc/ssh/ca/user_ca.pub\nAuthorizedPrincipalsFile none\naccount deploy exists' })),
      ],
      tags: ['TrustedUserCAKeys', 'AuthorizedPrincipalsFile', 'principal match'],
    },
    {
      from: 'sshd.auth', to: 'client', badge: 'certificate accepted · session opens', channel: 'back',
      detail:
        'The server applies the certificate constraints, then the account and Match policy. A short-lived certificate reduces the window in which a stolen key is useful, but it does not remove the need to protect the private key.\n\nLog the certificate serial and CA identity so an access can be attributed after the certificate expires.',
      http: {
        req: 'Accepted certificate ID "deploy-2026-12-03" serial 4211\nCA ED25519 SHA256:CA...',
        res: 'session opened\nprincipal deploy',
      },
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'accepted', name: 'Certificate login', meta: 'serial 4211 · principal deploy', value: 'Accepted certificate ID "deploy-2026-12-03" serial 4211\nprincipal deploy · CA SHA256:CA...\nvalid 08:00-09:00' })),
      ],
      tags: ['certificate serial', 'attribution', 'session'],
    },
    {
      from: 'ca', to: 'sshd.config', badge: 'host certificate for the server', channel: 'cli',
      detail:
        'The same model works in the other direction: a host CA signs the server host key, and clients trust the host CA instead of pinning every host key. This scales host-key verification across a fleet.\n\nHost certificates must be rotated before expiry and the client must trust the correct host CA. A host certificate does not remove the need to protect the host private key.',
      http: {
        req: '# ssh-keygen -s /etc/ssh/ca/host_ca -I lab-server-01 \\\n    -h -n lab.example.com -V -5m:+52w /etc/ssh/ssh_host_ed25519_key.pub',
        res: 'host certificate issued\nhosts: lab.example.com\nvalid 52 weeks',
      },
      tags: ['host certificate', 'host CA', 'rotation'],
    },
    {
      from: 'monitor', to: 'ca', badge: 'audit serials and expiry', channel: 'report',
      detail:
        'Record every issued certificate: serial, principal, validity, critical options and requester. Alert on certificates with unusually long validity, wildcard principals or privileged critical options.\n\nClock skew matters. A certificate that is valid for one hour fails immediately if the client and server clocks disagree.',
      vault: [
        add('ca', ITEM.evidence({ id: 'issue', name: 'Certificate inventory', meta: 'serial · principal · validity', value: 'serial 4211 · principal deploy · 08:00-09:00\nserial 4212 · principal backup · 08:00-08:15\nall signatures logged' })),
      ],
      tags: ['inventory', 'clock skew', 'long validity'],
    },
    {
      from: 'ca', to: 'sshd.config', badge: 'revoke with a KRL before expiry', channel: 'cli',
      detail:
        'When a key or certificate is compromised, add it to a Key Revocation List and configure `RevokedKeys` on the server. Short validity limits the window, but revocation is still required for immediate response.\n\nTest that the KRL is loaded and that the revoked certificate is rejected. A revocation file that is not read is worse than none, because it creates false confidence.',
      http: {
        req: '# echo "serial: 4211" > /etc/ssh/ca/krl-spec\n# ssh-keygen -k -f /etc/ssh/ca/revoked.krl -s /etc/ssh/ca/user_ca.pub /etc/ssh/ca/krl-spec\n# sshd -T | grep revokedkeys',
        res: 'KRL updated\nRevokedKeys /etc/ssh/ca/revoked.krl\nrevoked certificate rejected',
      },
      vault: [
        add('sshd', ITEM.sshdconfig({ id: 'krl', name: 'Revocation policy', meta: 'RevokedKeys · KRL', value: 'RevokedKeys /etc/ssh/ca/revoked.krl\nKRL serial 4211 revoked' })),
      ],
      tags: ['RevokedKeys', 'KRL', 'incident response'],
    },
  ],
  notes: [
    'The CA signs public keys; the private key still proves possession and never leaves the user or host.',
    'A principal is an account name claim. The server must still authorize the principal for the target account.',
    'Short validity reduces exposure but does not replace revocation and private-key protection.',
    'Host certificates scale server identity verification the same way user certificates scale user access.',
  ],
  config: [
    cfg('User certificate policy', [
      '`TrustedUserCAKeys` points to the CA public key, never the private key.',
      '`AuthorizedPrincipalsFile` or a principal naming convention maps certificate principals to accounts.',
      'Critical options: `force-command`, `source-address`, `verify-required` where appropriate.',
      'Keep certificate lifetimes short and align client/server clocks with NTP.',
    ]),
    cfg('Host certificate policy', [
      'A separate host CA signs host public keys with `-h` and the DNS names in `-n`.',
      'Clients use `@cert-authority` in known_hosts or a managed host CA configuration.',
      'Rotate before expiry and monitor the expiry date.',
      'Protect the host private key even when the host certificate is valid.',
    ]),
  ],
  pitfalls: [
    'Trusting a CA for every principal without checking the target account.',
    'Issuing certificates with long validity because renewal is inconvenient.',
    'Forgetting to distribute the host CA to clients and then disabling host-key checks.',
    'Assuming a short lifetime makes revocation unnecessary.',
  ],
  productionChecks: [
    'CA private keys are offline or in an HSM and every signature is logged.',
    'Principal mapping is tested for allowed and denied accounts.',
    'Certificate expiry and KRL loading are monitored.',
    'Clock synchronization is verified on clients, servers and signers.',
  ],
};

export const sshTroubleshoot = {
  id: 'ssh-troubleshoot',
  title: 'Troubleshooting SSH — separate TCP, KEX, host key and auth',
  topic: 'ssh',
  layout: 'ssh',
  category: 'ssh-ops',
  level: 'core',
  minutes: 12,
  tags: ['ssh -vvv', 'ssh -G', 'sshd -T', 'Permission denied', 'host key mismatch', 'auth.log', 'exit code'],
  summary:
    'A failed login is not one error. Walk the phases in order: DNS and TCP, version exchange, KEX, host-key verification, user authentication and session setup. Use the client and server evidence for each phase.',
  nodes: ['client', 'network', 'server', 'monitor', 'agent'],
  stores: ['local', 'sshnet', 'sshd', 'sshaudit', 'agent'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'client', to: 'network', badge: 'DNS, route and TCP 22 first', channel: 'network',
      detail:
        'Start below SSH. Resolve the name, confirm the route and test TCP 22. A timeout usually means a firewall, security group, wrong address or a host that is down. Connection refused usually means the host is reachable but no process is listening.\n\nDo not change SSH config until the network path is proven. `ssh -vvv` will show “Connecting to … port 22” and then hang or fail before version exchange.',
      http: {
        req: '$ getent hosts lab.example.com\n$ nc -vz -w 3 lab.example.com 22',
        res: '203.0.113.10 lab.example.com\nConnection to lab.example.com 22 port [tcp/ssh] succeeded!',
      },
      tags: ['DNS', 'TCP', 'timeout', 'connection refused'],
    },
    {
      from: 'network', to: 'client', badge: 'read the first failure phase in -vvv', channel: 'back',
      detail:
        'Read `ssh -vvv` from the top. The first failure after “remote software version” is usually KEX or host key. A failure before that is transport or proxy. A failure after “Authentications that can continue” is user authentication.\n\nThe client output is a timeline. Do not jump to the last line; the first abnormal line is the useful one.',
      http: {
        req: '$ ssh -vvv lab.example.com 2>&1 | head -40',
        res: 'debug1: Connecting to lab.example.com [203.0.113.10] port 22.\ndebug1: Remote protocol version 2.0, remote software version OpenSSH_9.8\ndebug1: kex: algorithm: curve25519-sha256\ndebug1: Server host key: ssh-ed25519 SHA256:9mQ...',
      },
      tags: ['-vvv', 'first failure', 'phase'],
    },
    {
      from: 'client', to: 'server', badge: 'host key mismatch is a hard stop', channel: 'network',
      detail:
        'A host-key mismatch means the key presented now differs from the key stored in known_hosts. It can be a legitimate rebuild, a DNS change, a load balancer or an active man-in-the-middle.\n\nDo not use `StrictHostKeyChecking=no` or delete the entry as a reflex. Verify the new fingerprint out of band, then update the entry deliberately.',
      http: {
        req: '@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nWARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!',
        res: 'Host key verification failed.\nconnection closed before authentication',
      },
      vault: [
        add('local', ITEM.knownhosts({ id: 'mismatch', name: 'known_hosts conflict', meta: 'stored key does not match', value: 'lab.example.com ssh-ed25519 AAAAC3Nza...\nreceived: SHA256:new...\nstored: SHA256:old...' })),
      ],
      tags: ['host key mismatch', 'MITM', 'StrictHostKeyChecking'],
    },
    {
      from: 'sshd.auth', to: 'client', badge: 'Permission denied (publickey)', channel: 'back',
      detail:
        '“Permission denied (publickey)” means the server rejected every offered key. It can be the wrong key, a missing authorized_keys entry, wrong ownership or permissions, a certificate principal mismatch, an AllowUsers/Group denial, a locked account or PAM rejection.\n\nThe client message is intentionally generic. The server log names the actual reason.',
      http: {
        req: '$ ssh deploy@lab.example.com',
        res: 'deploy@lab.example.com: Permission denied (publickey).',
      },
      vault: [
        add('sshd', ITEM.authorizedkeys({ id: 'denied', name: 'No matching key', meta: 'offered key not authorized', value: 'offered: SHA256:7Yt...\nauthorized_keys: no match\nor principal mismatch / account denied' })),
      ],
      tags: ['Permission denied', 'publickey', 'authorized_keys'],
    },
    {
      from: 'client', to: 'agent', badge: 'ssh -G + ssh-add -l', channel: 'cli',
      detail:
        'Confirm the resolved user, host, port, identity file and proxy. Then check whether the agent actually has the key loaded and whether `IdentitiesOnly` is preventing the expected key from being offered.\n\n`ssh-add -l` shows fingerprints, not private keys. `ssh -i` and `-o IdentitiesOnly=yes` make the test deterministic.',
      http: {
        req: '$ ssh -G lab.example.com | egrep "^(user|hostname|identityfile|proxyjump) "\n$ ssh-add -l',
        res: 'user deploy\nhostname lab.example.com\nidentityfile ~/.ssh/id_ed25519_lab\n2048 SHA256:7Yt... id_ed25519_lab (ED25519)',
      },
      tags: ['ssh -G', 'ssh-add -l', 'IdentitiesOnly', 'agent'],
    },
    {
      from: 'monitor', to: 'sshd.config', badge: 'sshd -T + auth.log', channel: 'report',
      detail:
        'On the server, read the effective policy and the exact log line. `sshd -T` answers “what policy applies?”; `journalctl -u ssh` or `auth.log` answers “what happened to this attempt?”.\n\nCheck the user, source address, key fingerprint or certificate serial, and the rejection reason. Then check account state, home directory permissions and SELinux/AppArmor denials.',
      http: {
        req: '# sshd -T -C user=deploy,host=lab.example.com,addr=198.51.100.23\n# journalctl -u ssh -n 20',
        res: 'permitrootlogin no\npasswordauthentication no\nallowgroups ssh-admins ssh-deploy\nFailed publickey for deploy from 198.51.100.23: key not found',
      },
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'log', name: 'sshd rejection', meta: 'publickey · key not found', value: 'Failed publickey for deploy from 198.51.100.23 port 51544 ssh2\nkey not found in authorized_keys' })),
      ],
      tags: ['sshd -T', 'journalctl', 'auth.log', 'SELinux'],
    },
    {
      from: 'client', to: 'sshd.session', badge: 'fix one thing and retest the same command', channel: 'network',
      detail:
        'Change one variable at a time: authorized_keys entry, ownership, principal, AllowGroups, key path or agent state. Retest the exact command that failed and capture both client and server evidence.\n\nA fix that only works with `-o StrictHostKeyChecking=no` or `-o PreferredAuthentications=password` is not a fix; it is a bypass.',
      http: {
        req: '$ ssh -i ~/.ssh/id_ed25519_lab -o IdentitiesOnly=yes deploy@lab.example.com',
        res: 'Authenticated to lab.example.com\nsession channel opened',
      },
      tags: ['one change', 'retest', 'evidence'],
    },
    {
      from: 'sshd.session', to: 'monitor', badge: 'turn the fix into a monitor', channel: 'report',
      detail:
        'Record what failed, why it failed and which check would have caught it earlier. Add an alert for the specific condition: certificate expiry, missing authorized key, repeated password failures, new source network or forwarding use.\n\nThe next incident should be detected before a user reports it.',
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'followup', name: 'Follow-up control', meta: 'expiry · key inventory · alert', value: 'alert: certificate expires in 24h\nalert: user key removed from authorized_keys\nrunbook updated' })),
      ],
      tags: ['monitoring', 'runbook', 'regression'],
    },
  ],
  notes: [
    'The first abnormal line in `ssh -vvv` is more useful than the final error.',
    'A host-key mismatch is a security decision; never turn verification off to “make it work”.',
    'The client message is generic by design. The server log contains the specific rejection reason.',
    'Change one variable at a time and retest with the exact command that failed.',
  ],
  config: [
    cfg('Diagnostic commands', [
      '`ssh -vvv <host>` — full client timeline.',
      '`ssh -G <host>` — resolved client configuration.',
      '`ssh-add -l` — keys currently loaded in the agent.',
      '`sshd -T -C user=...,host=...,addr=...` — effective server policy for a connection.',
      '`journalctl -u ssh` / `/var/log/auth.log` — server-side reason.',
    ]),
  ],
  pitfalls: [
    'Turning off host-key checking to get past a mismatch.',
    'Changing sshd_config without reading the server log that names the real reason.',
    'Blaming DNS when `ssh -G` shows the wrong user or identity file.',
    'Testing with a different command than the one that failed.',
  ],
  productionChecks: [
    'Diagnostic evidence includes client and server side for the same timestamp and source.',
    'Certificate and key expiry are monitored before they cause an outage.',
    'Every bypass is treated as an incident, not a permanent config.',
    'A runbook maps each phase to the commands and log source that prove it.',
  ],
};

export const sshScenarios = [
  sshFirstConnection,
  sshConfigPrecedence,
  sshJumpHost,
  sshLocalForward,
  sshReverseTunnel,
  sshHardening,
  sshCertificates,
  sshTroubleshoot,
];
