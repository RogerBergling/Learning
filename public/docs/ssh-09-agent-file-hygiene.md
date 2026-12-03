# Agents, file permissions and key hygiene

SSH security is mostly local hygiene. A strong cipher suite does not help if the private key is world-readable, the agent socket is shared with a compromised host, or the key was pasted into a chat window. This chapter is the operational checklist.

> All keys, paths and fingerprints are simulated examples.

## File permissions

| Path | Recommended mode | Why |
|---|---|---|
| `~/.ssh` | `0700` | Only the owner can list or traverse |
| `~/.ssh/id_*` | `0600` | Private keys are readable only by the owner |
| `~/.ssh/id_*.pub` | `0644` | Public keys can be shared |
| `~/.ssh/authorized_keys` | `0600` or `0644` | Must not be group/world writable |
| `~/.ssh/known_hosts` | `0644` or `0600` | Trust store integrity |
| `~/.ssh/config` | `0600` or `0644` | May contain host names and key paths |
| `/etc/ssh/ssh_host_*_key` | `0600` | Host private keys |
| `/etc/ssh/sshd_config` | `0600` or `0644` | Policy must not be writable by untrusted users |

OpenSSH refuses private keys with unsafe permissions. `StrictModes` on the server checks ownership and permissions of the home directory, `.ssh` and `authorized_keys`.

Check:

```bash
stat -c '%a %U %G %n' ~/.ssh ~/.ssh/id_* ~/.ssh/authorized_keys
```

Fix:

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/id_ed25519_lab ~/.ssh/authorized_keys
chmod 644 ~/.ssh/id_ed25519_lab.pub ~/.ssh/known_hosts
```

Do not make a private key “work” by opening its permissions. That is a finding, not a fix.

## The agent is a credential

`ssh-agent` holds decrypted keys and signs on request. The socket in `SSH_AUTH_SOCK` is the access path.

```bash
echo "$SSH_AUTH_SOCK"
ssh-add -l
ssh-add -t 8h ~/.ssh/id_ed25519_lab
ssh-add -c ~/.ssh/id_ed25519_lab     # confirm each use where supported
ssh-add -D
```

- Use a finite lifetime (`-t`) so keys do not stay loaded forever.
- Use `-c` where interactive confirmation is practical.
- Remove keys when finished.
- Do not run an agent on a shared account.
- Do not expose the socket over a network or a shared filesystem.

A process that can talk to the agent can use the keys without reading the private key file. Treat agent access as equivalent to key access for the lifetime of the loaded key.

## Agent forwarding

`ForwardAgent yes` or `ssh -A` exposes the agent to the remote host. It is convenient for a quick second hop and dangerous as a default.

Risks:

- a compromised remote account can authenticate as you;
- root on the remote host can access the forwarded socket;
- the socket may persist in a tmux/screen session;
- the remote host may keep the connection open after you think you left.

Prefer `ProxyJump`. If forwarding is required:

- use a dedicated key with `from=` and `command=` restrictions;
- keep the agent lifetime short;
- avoid shared accounts and bastions;
- close the session and remove the forwarding socket.

## IdentitiesOnly and key selection

`IdentitiesOnly yes` tells the client to offer only the keys configured with `IdentityFile`, not every key in the agent. This prevents:

- “Too many authentication failures”;
- offering a personal key to a work server;
- accidentally using the wrong identity;
- leaking key fingerprints to every host you touch.

Example:

```text
Host lab-db
    HostName db.example.com
    User deploy
    IdentityFile ~/.ssh/id_ed25519_lab
    IdentitiesOnly yes
```

Use `ssh -i` for one-off tests and `ssh -G` to confirm the resolved key.

## Passphrases and key storage

- Protect every private key with a strong passphrase.
- Store keys in an encrypted home directory or a hardware token.
- Do not store private keys in cloud notes, chat, email or a repository.
- Do not back up a private key to an unencrypted share.
- If a key must be backed up, encrypt the backup separately and document the recovery path.
- Prefer hardware-backed keys (FIDO2) for high-value access.

A passphrase protects a key file at rest. It does not protect a running agent, a compromised endpoint or a key that was copied while unlocked.

## Hardware tokens and platform authenticators

OpenSSH supports FIDO/U2F keys:

```bash
ssh-keygen -t ed25519-sk -O resident -O verify-required -C "yubikey@example.com"
```

Options:

- `-O resident` stores a discoverable credential on the token.
- `-O verify-required` requires a PIN or user verification.
- `-O no-touch-required` is a weaker mode; avoid it unless the threat model justifies it.

The private key operation happens on the token. A stolen public key is not enough. Losing the token is still an availability event; keep a second enrolled key.

## Rotate keys safely

1. Generate the new key on the client.
2. Add the new public key or certificate to the server.
3. Verify the new key in a second session.
4. Remove the old key.
5. Verify the old key is rejected.
6. Update inventory, monitoring and backups.
7. Revoke certificates if certificates are used.

A rotation that removes the old key first can lock you out. A rotation that never removes the old key leaves a stale credential.

## What not to put in a repository

- private keys of any kind;
- `authorized_keys` with comments that reveal internal host names or usernames;
- `known_hosts` that maps internal infrastructure;
- `ssh_config` with internal addresses and jump paths;
- scripts containing passwords or key passphrases;
- exported agent sockets or session files.

Use secret scanning and review before publishing. A private key in a public repository is compromised even if you delete it later; history and forks may retain it.

## Shell history and command lines

Commands are visible in:

- shell history;
- process listings (`ps`);
- audit logs;
- CI logs;
- terminal scrollback and screenshots.

Avoid secrets on the command line. Use an agent, a credential helper, a file descriptor or an environment variable with a short lifetime. `ssh -i` exposes a path, not the key; `ssh-add` reads a passphrase interactively.

Clear or avoid history entries that contain sensitive paths or tokens. Do not rely on `history -c` as a security control.

## Shared accounts and tmux

A shared `deploy` account breaks attribution and lets one user use another’s agent or keys. Use personal accounts or certificates with principals.

In `tmux` or `screen`, the agent socket may remain available after the original session ends. Close the multiplexer or remove the socket. Do not leave a persistent session on a bastion.

## Home user checklist

- One key per device, passphrase protected.
- `0700` on `~/.ssh`, `0600` on private keys.
- Agent lifetime bounded; remove keys when done.
- No agent forwarding to a VPS you do not fully trust.
- Back up the public key and recovery instructions, not the private key in a public place.
- Remove old keys when a laptop or phone is retired.

## Advanced administrator checklist

- Inventory keys by fingerprint, owner, device and purpose.
- Enforce key and certificate policy centrally.
- Use hardware-backed keys for privileged access.
- Monitor key additions, removals and certificate issuance.
- Scan repositories and build logs for private keys.
- Test rotation and revocation.
- Treat agent forwarding as a privileged feature, not a default.

## Simulate it

- [First connection — key generation and agent signing](#/sim/ssh-first-connection)
- [Jump host — why ProxyJump avoids forwarding the agent](#/sim/ssh-jump-host)

## References and further reading

- [ssh-agent(1) — OpenBSD manual](https://man.openbsd.org/ssh-agent)
- [ssh-add(1) — OpenBSD manual](https://man.openbsd.org/ssh-add)
- [ssh-keygen(1) — key generation and FIDO keys](https://man.openbsd.org/ssh-keygen)
- [sshd_config(5) — StrictModes](https://man.openbsd.org/sshd_config)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [NIST SP 800-57 — Key management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)
- [CIS Benchmarks](https://www.cisecurity.org/cis-benchmarks)

Next: [Troubleshooting SSH: from TCP to authentication](#/learn/ssh-10-troubleshooting).
