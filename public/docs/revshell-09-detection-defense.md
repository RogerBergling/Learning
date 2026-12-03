# Detection and defense: process, network and host evidence

A reverse shell is a behavior chain, not a single file signature. The defender’s advantage is correlation: a web worker normally does not spawn a shell, and a shell normally does not open an outbound connection to an unapproved host. Each fact alone is noisy; together they are high fidelity.

> All examples are simulated. No system is scanned, accessed or changed.

## The evidence model

| Layer | Evidence | Example |
|---|---|---|
| Process | Parent, child, user, command line, start time | nginx → `/bin/sh -c ...` |
| Descriptor | Open files, sockets, PTY | fd 0/1/2 → same socket |
| Network | 5-tuple, state, bytes, direction | target → listener:4443 |
| DNS | Query name, timing, resolver | resolve listener just before connect |
| Host | File writes, persistence, credential access | new script in `/tmp` |
| Audit | `execve`, `connect`, `dup2`, `setuid` | auditd record |
| Application | Request path, input, error | injection in an export endpoint |
| Identity | Account, key, certificate | `www-data`, key fingerprint |

The strongest initial alert is usually process ancestry:

```text
web service -> /bin/sh
```

Then correlate the outbound flow and the descriptor state.

## Process ancestry

Legitimate services sometimes run scripts. The rule needs a baseline:

- which services may spawn which children?
- which service accounts may have a shell?
- which deployment tools run commands?
- which cron jobs are expected?

A web worker spawning `bash`, `sh`, `cmd.exe` or PowerShell is unusual. A Java application spawning a shell is unusual. A backup job spawning `tar` is not.

Capture before killing:

```bash
ps -eo pid,ppid,user,lstart,args --forest
cat /proc/<pid>/status
tr '\0' ' ' < /proc/<pid>/cmdline; echo
ls -l /proc/<pid>/fd
```

## Command lines

Command-line telemetry is high value:

- `/dev/tcp` or `/dev/udp`;
- `nc -e`, `ncat --sh-exec`, `socat ... EXEC`;
- `python -c` with `socket` and `dup2`;
- `powershell -EncodedCommand`;
- `bash -i`, `sh -i`;
- long base64 strings;
- `curl ... | sh`, `iwr ... | iex`;
- `setsid`, `nohup`, `script`.

Attackers can avoid some strings with alternate runtimes or built-ins, but the process tree and network flow remain.

## File descriptors

On Linux:

```bash
ls -l /proc/<pid>/fd
ss -tnp | grep <pid>
```

A shell with fd 0, 1 and 2 pointing at the same socket is a strong reverse-shell signature. A PTY on fd 3 or higher suggests an interactive upgrade.

On Windows, use handle/socket tooling and EDR telemetry. The concept is the same: a process with a network handle and a child shell.

## Network flows

| Signal | Why |
|---|---|
| Outbound to an uncommon port | Weak alone, useful with process context |
| Outbound to a new ASN/country | Context-dependent |
| Long-lived low-volume TCP | Interactive shell pattern |
| Beacon-like periodic connections | Framework or C2 pattern |
| DNS resolution just before connect | Listener discovery |
| TLS SNI/JA3/JA4 mismatch | Encrypted payload metadata |
| Inbound listener on a service account | Bind shell or tunnel |

Flow logs, firewall logs, Zeek, NetFlow and cloud VPC logs are complementary. Packet capture is expensive but decisive when authorized.

## Host and audit telemetry

Linux:

- auditd `execve`, `connect`, `dup2`, `setuid`, `ptrace`;
- eBPF-based process and network sensors;
- `/var/log/auth.log`, `journalctl`;
- shell history (unreliable but useful);
- file integrity monitoring;
- SELinux/AppArmor denials.

Windows:

- Sysmon process creation and network connection events;
- PowerShell script block logging;
- command-line process auditing;
- Defender/EDR alerts;
- Windows event logs.

Correlate by process ID and timestamp. A process may exit before the network event is collected; flow and process records must be joined.

## Application evidence

The initial access vector is part of the incident:

- request path and method;
- input field or upload;
- response timing and errors;
- application logs;
- WAF/API gateway logs;
- deployment and feature-flag changes.

Without the entry vector, you remove the shell but leave the vulnerability.

## Detection engineering

A useful rule has:

| Component | Example |
|---|---|
| Data source | EDR process creation + flow |
| Logic | web parent → shell child → outbound flow |
| Context | service account, unusual destination |
| Severity | high |
| Response | isolate, preserve, investigate |
| Test | benign script vs malicious behavior |

Test the rule against legitimate automation. A rule that fires on every deploy script will be disabled by the operations team.

## Prevention

Prevention is cheaper than detection:

- patch and remove the execution primitive;
- run services as unprivileged, shell-less accounts;
- use read-only containers and minimal images;
- apply AppArmor/SELinux/seccomp profiles;
- default-deny egress with explicit destinations;
- block direct outbound access from application subnets;
- require a proxy for outbound HTTP(S);
- remove netcat, socat and interactive shells from production images;
- restrict package managers and compilers;
- rotate credentials and secrets;
- monitor new listening sockets.

## Incident response sequence

1. **Verify** the alert; avoid acting on a single weak signal.
2. **Preserve** volatile evidence: process list, `/proc`, sockets, logs.
3. **Scope** the host, account, network path and initial vector.
4. **Contain** at the network and identity layers.
5. **Eradicate** the execution path, persistence and credentials.
6. **Recover** with a verified rebuild or cleanup.
7. **Report** the timeline, impact, gaps and actions.
8. **Re-test** the detection and the fix.

Do not kill the shell before capturing the process and socket state if you still need evidence. Do not block only the listener while the vulnerable service remains reachable.

## MITRE ATT&CK mapping

| Behavior | Technique |
|---|---|
| Command and scripting interpreter | T1059 |
| Application layer protocol | T1071 |
| Non-standard port | T1571 |
| Obfuscated files or information | T1027 |
| Ingress tool transfer | T1105 |
| Remote services (SSH) | T1021.004 |
| Create or modify system process | T1543 |

Mapping is a communication tool, not a detection. The detection is the specific data source and logic.

## Home user view

- Patch routers, NAS devices and IoT.
- Do not expose management interfaces to the internet.
- Segment IoT from laptops and backups.
- Watch for unexpected outbound connections from devices that should not make them.
- Use a DNS resolver with logging if appropriate.
- If a device is compromised, rebuild it; do not trust a cleaned-up firmware.

## Advanced administrator view

- Build an egress allow-list and monitor denials.
- Instrument process ancestry for all service accounts.
- Correlate EDR, flow, DNS and application logs.
- Run tabletop exercises for a reverse-shell incident.
- Keep an offline forensic toolkit.
- Test containment and credential rotation.
- Measure time to detect, contain and recover.

## Simulate it

- [Detect and respond — process tree, flow and evidence](#/sim/revshell-detect-respond)
- [Reverse callback — the behavior being detected](#/sim/revshell-reverse-callback)

## References and further reading

- [MITRE ATT&CK](https://attack.mitre.org/)
- [MITRE ATT&CK — T1059 Command and Scripting Interpreter](https://attack.mitre.org/techniques/T1059/)
- [MITRE ATT&CK — T1071 Application Layer Protocol](https://attack.mitre.org/techniques/T1071/)
- [MITRE ATT&CK — T1021 Remote Services](https://attack.mitre.org/techniques/T1021/)
- [NIST SP 800-61 — Incident response](https://csrc.nist.gov/pubs/sp/800/61/r2/final)
- [NIST SP 800-53 — Audit and accountability](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)
- [Linux audit documentation](https://github.com/linux-audit/audit-documentation)
- [Sysmon documentation](https://learn.microsoft.com/sysinternals/downloads/sysmon)
- [Zeek documentation](https://docs.zeek.org/)

Next: [Troubleshooting a callback step by step](#/learn/revshell-10-troubleshooting).
