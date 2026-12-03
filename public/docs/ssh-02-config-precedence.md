# ssh_config: patterns, precedence and Match

OpenSSH client behaviour is not decided by one file. It is decided by a sequence of configuration sources, pattern matches and first-obtained-value rules. If you cannot explain why a connection used a particular user, key or jump host, `ssh -G` is the tool that ends the argument.

> The examples are simulated documentation values. No host is contacted.

## Where the client reads configuration

The client reads, in order:

1. command-line options such as `-p`, `-i`, `-o`, `-J`;
2. the user configuration file, by default `~/.ssh/config`;
3. the system configuration file, usually `/etc/ssh/ssh_config`.

`-F <file>` replaces the user configuration file. `-o <option>=<value>` applies an individual option. Both are useful for deterministic tests.

Include files are processed at the point of the `Include` directive, not after the whole file. Moving an Include changes precedence.

## The first obtained value wins

For most options, the first value encountered is used. Later values do not override it.

```text
Host lab-db
    User deploy

Host *
    User root
```

For `lab-db`, the user is `deploy`. The later `Host *` value is ignored for that option. This is the single most common source of “my config is ignored” confusion.

A useful layout is therefore:

```text
# specific blocks first
Host lab-db
    HostName db.example.com
    User deploy
    IdentityFile ~/.ssh/id_ed25519_lab
    IdentitiesOnly yes

# generic defaults last
Host *
    ServerAliveInterval 30
    ServerAliveCountMax 3
    HashKnownHosts yes
```

## Host patterns

`Host` takes one or more patterns separated by spaces. `*` matches any number of characters; `?` matches one. A leading `!` negates a pattern.

```text
Host lab-* !lab-legacy
    User deploy
```

A block applies when at least one positive pattern matches and no negative pattern matches. Patterns are matched against the host name you typed, before `HostName` substitution. This is why `Host db` with `HostName db.example.com` still matches `db`.

`Match` can test the original name and the final name separately:

| Criterion | Tests |
|---|---|
| `host` | the final host name after substitution |
| `originalhost` | the name from the command line |
| `user` | the remote user |
| `localuser` | the local account running ssh |
| `address` | the remote address |
| `localaddress` | the local address of the connection |
| `exec` | the exit status of a local command |
| `tag` | a tag set by `Tag` or `-o Tag=...` |

## Match blocks

`Match` applies only when every listed criterion matches:

```text
Match host *.example.com user deploy
    IdentityFile ~/.ssh/id_ed25519_prod

Match all
    ServerAliveInterval 30
```

`Match all` is useful to return to unconditional settings after a specific block. Without it, later options may remain inside the previous Match context depending on the file structure.

`Match exec` runs a local command. That command runs with your local privileges, so a config file from an untrusted source can execute code. Treat an imported config as code, not as data.

## Command-line overrides

Command-line options are applied after files and generally take precedence:

```bash
ssh -F ~/.ssh/config.lab \
    -o User=backup \
    -o IdentitiesOnly=yes \
    -i ~/.ssh/id_ed25519_backup \
    -J deploy@bastion.example.com \
    lab-db
```

`-J` is shorthand for a ProxyJump chain. `-W host:port` forwards a single stdio connection. `-o` values are parsed with the same rules as config file lines.

A command line is also evidence. If an interactive login works but automation fails, compare the exact command, environment and config file. `BatchMode=yes` changes behaviour: it disables prompts instead of hanging.

## Expansion tokens

Many options expand tokens:

| Token | Expands to |
|---|---|
| `%h` | remote host name |
| `%p` | remote port |
| `%r` | remote user |
| `%d` | local user’s home directory |
| `%i` | local user ID |
| `%L` | first component of the local host name |
| `%n` | original host name |
| `%C` | hash of connection parameters (useful for ControlPath) |
| `%%` | literal `%` |

A control path such as `~/.ssh/control/%C` avoids collisions between different users, hosts and ports on the same connection.

## Common directives and what they actually do

| Directive | Effect |
|---|---|
| `HostName` | The real target after pattern matching |
| `User` | Remote account name |
| `Port` | Remote TCP port |
| `IdentityFile` | Private key path; may appear multiple times |
| `IdentitiesOnly` | Only offer explicitly configured keys, not every agent key |
| `CertificateFile` | User certificate path |
| `ProxyJump` | Relay through one or more SSH hosts |
| `ProxyCommand` | Arbitrary transport command using stdio |
| `LocalForward` | `-L` forward, one per line |
| `RemoteForward` | `-R` forward, one per line |
| `DynamicForward` | `-D` SOCKS proxy |
| `ServerAliveInterval` | Seconds between keepalive probes |
| `ServerAliveCountMax` | Missed probes before disconnect |
| `ExitOnForwardFailure` | Fail if a requested forward cannot be established |
| `AddKeysToAgent` | Add keys to the agent on first use |
| `ForwardAgent` | Expose the local agent to the remote host |
| `StrictHostKeyChecking` | Host-key verification policy |
| `UserKnownHostsFile` | Alternative known_hosts path |
| `CanonicalizeHostname` | Rewrite host names through DNS/canonical rules |
| `ControlMaster` / `ControlPath` / `ControlPersist` | Connection multiplexing |

## Connection multiplexing

Multiplexing lets several sessions share one TCP transport:

```text
Host *
    ControlMaster auto
    ControlPath ~/.ssh/control/%C
    ControlPersist 10m
```

The first connection becomes the master; later connections reuse it. This is fast and convenient, but the control socket is a credential. Protect the directory and do not share it between users.

A stale control socket can make a host unreachable even when the network is fine. Remove the socket or use `ssh -O check` / `ssh -O exit`.

## Policy in the client versus policy on the server

A client config can make you *offer* a key, a forwarding request or an algorithm. It cannot make the server *accept* it. The server still applies `sshd_config`, `authorized_keys` options, certificates, PAM and account policy.

For example:

- `LocalForward` requests a `direct-tcpip` channel; the server may deny it with `AllowTcpForwarding no` or `PermitOpen`.
- `IdentityFile` offers a key; the server may not have it in `authorized_keys`.
- `ForwardAgent yes` exposes the agent; the *server* may refuse agent forwarding.

Do not treat a client option as an authorization control.

## Verify, do not guess

```bash
ssh -G lab-db | egrep '^(hostname|user|port|identityfile|proxyjump|proxycommand|serveraliveinterval) '
```

`ssh -G` prints the resolved configuration without connecting. It shows values you never wrote, defaults included. It is the fastest way to confirm the effect of Host, Match, Include and `-o`.

If `ssh -G` is correct and the connection still fails, move to the network or server side. If `ssh -G` is wrong, fix the client configuration before touching anything else.

## Simulate it

- [ssh_config precedence — patterns, Match and ssh -G](#/sim/ssh-config-precedence)
- [First connection — KEX, host key and public-key auth](#/sim/ssh-first-connection)

## References and further reading

- [ssh_config(5) — OpenBSD manual](https://man.openbsd.org/ssh_config)
- [ssh(1) — OpenBSD manual](https://man.openbsd.org/ssh)
- [OpenSSH release notes](https://www.openssh.com/releasenotes.html)
- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)

Next: [Keys, agents and public-key authentication](#/learn/ssh-03-keys-and-auth).
