# Reverse shell glossary

Every term used in the reverse-shell track, in one place. Definitions are operational; the chapters contain the full context.

## Shell and process

**Shell** — A process that reads commands and executes them. Common examples: `sh`, `bash`, `zsh`, `cmd.exe`, PowerShell.

**Process** — A running program with an address space, user, environment, parent and open file descriptors.

**Parent process** — The process that created another process. Process ancestry is a primary detection signal.

**PID / PPID** — Process ID and parent process ID.

**Session** — A collection of process groups associated with a controlling terminal; `setsid` creates a new one.

**Process group** — A group of processes that receive signals together, often used for a pipeline.

**Foreground process group** — The group that receives terminal-generated signals such as Ctrl-C and Ctrl-Z.

**Job control** — The shell and terminal mechanism for suspending, resuming and backgrounding jobs.

**PTY** — Pseudo-terminal. A kernel pair (master/slave) that gives a process terminal semantics.

**TTY** — A terminal device. A PTY is a pseudo-terminal; `/dev/tty` refers to the controlling terminal.

**termios** — The terminal settings interface: canonical mode, echo, special characters and baud rate.

**Canonical mode** — Line-oriented terminal mode where input is buffered until Enter.

**Raw mode** — Terminal mode where characters are passed through without line editing or signal generation.

**Echo** — Terminal behavior that displays typed characters. `stty -echo` disables it.

**TERM** — The name of the terminal type used to look up terminfo capabilities.

**terminfo** — The database of terminal capabilities used by full-screen programs.

**Window size** — The PTY’s rows and columns, reported by `stty size` and changed with `stty rows/cols` or `SIGWINCH`.

## Descriptors and sockets

**File descriptor (FD)** — A small integer referring to an open file, socket, pipe or device.

**stdin / stdout / stderr** — File descriptors 0, 1 and 2.

**Socket** — A kernel endpoint for network communication, identified by protocol, addresses and ports.

**TCP** — Transmission Control Protocol. Reliable, ordered, connection-oriented transport.

**UDP** — User Datagram Protocol. Unreliable, unordered datagrams.

**Connect** — The client-side operation that initiates a TCP association.

**Listen / accept** — The server-side operations that wait for and accept incoming connections.

**`dup2`** — Duplicate a file descriptor onto a specific number, often used to attach a socket to 0, 1 and 2.

**`execve`** — Replace the current process image with a new program, such as a shell.

**Three-way handshake** — SYN, SYN-ACK, ACK; the TCP connection setup.

**Five-tuple** — Protocol, source address, source port, destination address, destination port.

**NAT** — Network Address Translation. Rewrites addresses/ports between networks.

**Egress** — Outbound traffic from a network.

**Ingress** — Inbound traffic to a network.

## Shell types and payloads

**Reverse shell** — A shell whose stdio is attached to a socket initiated by the target toward the operator.

**Bind shell** — A shell that listens on the target and is reached by the operator.

**Payload** — The code that runs after an execution primitive and creates a session.

**Stager** — A small first-stage payload that retrieves or maps a larger stage.

**Stageless** — A payload that contains the full implementation in one artifact.

**Staged** — A payload split into a stager and a stage.

**Shellcode** — Machine code intended to be executed directly, often delivered by a loader.

**Handler** — The listener or framework component that speaks the payload protocol.

**Session** — The interactive channel produced by a payload and handler.

**Callback** — The target-initiated connection to a listener.

**Listener** — The endpoint that waits for a callback.

**Bind address** — The local address a listener binds to; decides reachability.

**LHOST / LPORT** — Listener host and port used by a payload.

**One-liner** — A payload expressed as a single shell command.

**Fetch-and-run** — A small command that downloads and executes a larger stage.

## Tools and transports

**netcat (`nc`)** — A family of tools for reading/writing TCP or UDP; variants differ in flags.

**Ncat** — The Nmap netcat implementation, with TLS and brokering options.

**socat** — A relay tool with explicit address syntax and PTY/TLS options.

**rlwrap** — A line-editing wrapper for raw streams.

**OpenSSL** — A toolkit that can wrap a connection in TLS.

**TLS** — Transport Layer Security. Encrypts and authenticates a byte stream when configured with verification.

**SSH remote forward (`-R`)** — A relay listener that forwards connections back to the initiating host over SSH.

**GatewayPorts** — Server policy controlling remote-forward bind addresses.

**PermitOpen / PermitListen** — Server allow-lists for forward destinations and listeners.

**autossh** — A wrapper that reconnects an SSH tunnel.

**Framework** — A tool such as Metasploit that packages payloads, handlers and sessions. It does not create authorization or a vulnerability.

## Encoding and quoting

**Encoding** — Representing bytes in another alphabet or format, such as base64 or URL encoding. Not encryption.

**Base64** — A reversible encoding of binary data into text (RFC 4648).

**UTF-16LE** — A Unicode encoding used by PowerShell `-EncodedCommand`.

**URL encoding** — Percent-encoding reserved characters for URLs.

**Quoting** — Syntax that groups words and protects special characters for a specific parser.

**Escaping** — Adding syntax to make a character literal in a parser.

**Double encoding** — Encoding an already encoded value, useful only when the receiver decodes twice.

**Obfuscation** — Making code harder for a human or tool to read. It is not a security control.

## Detection and response

**Process ancestry** — The parent-child chain of processes; high-value detection context.

**Command line** — The arguments a process was started with, visible in telemetry.

**Telemetry** — Data collected from hosts, networks and applications for monitoring and investigation.

**EDR** — Endpoint Detection and Response. Host-level sensor and analysis platform.

**auditd** — The Linux audit subsystem, able to record `execve`, `connect`, `dup2` and more.

**Sysmon** — A Windows system monitoring tool that records process, network and file events.

**eBPF** — A Linux kernel mechanism used by modern observability and security tools.

**NetFlow / IPFIX** — Flow records describing network conversations.

**PCAP** — Packet capture. Detailed but expensive and sensitive.

**IOC** — Indicator of Compromise. An observable associated with an intrusion, such as a hash, domain or address.

**TTP** — Tactics, Techniques and Procedures. Behavior patterns rather than static indicators.

**MITRE ATT&CK** — A knowledge base of adversary tactics and techniques.

**Containment** — Limiting the spread and impact of an incident.

**Eradication** — Removing the cause, persistence and compromised credentials.

**Recovery** — Restoring trusted service and verifying the fix.

**Chain of custody** — Documented handling of evidence to preserve its integrity.

## Simulate it

- [Reverse callback](#/sim/revshell-reverse-callback)
- [Bind shell](#/sim/revshell-bind-shell)
- [Listeners](#/sim/revshell-listener)
- [TTY upgrade](#/sim/revshell-tty-upgrade)
- [SSH reverse tunnel](#/sim/revshell-ssh-tunnel)
- [Detection and response](#/sim/revshell-detect-respond)

## References and further reading

- [POSIX — definitions](https://pubs.opengroup.org/onlinepubs/9699919799/)
- [RFC 9293 — TCP](https://www.rfc-editor.org/rfc/rfc9293)
- [RFC 768 — UDP](https://www.rfc-editor.org/rfc/rfc768)
- [RFC 4648 — Base64](https://www.rfc-editor.org/rfc/rfc4648)
- [RFC 4254 — SSH Connection Protocol](https://www.rfc-editor.org/rfc/rfc4254)
- [MITRE ATT&CK](https://attack.mitre.org/)
- [NIST SP 800-61 — Incident response](https://csrc.nist.gov/pubs/sp/800/61/r2/final)
- [NIST SP 800-115 — Technical security testing](https://csrc.nist.gov/pubs/sp/800/115/final)
