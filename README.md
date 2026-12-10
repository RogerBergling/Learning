# Learning Lab

> **Live demos and hosted apps:** <https://blog.bergling.net/apps/>

**Project facts (2026-12-10):** version **2.10.1** · browser SPA + Python/Node static server · 7101 static checks, 80 smoke tests · MIT licensed.

[![CI](https://github.com/RogerBergling/Learning/actions/workflows/ci.yml/badge.svg)](https://github.com/RogerBergling/Learning/actions/workflows/ci.yml)

An interactive, offline learning platform for **OneGate federation, Docker on Linux, Git & GHCR, HAProxy, ESXi performance, BIND DNS, IPv4/IPv6 networking, SSH, reverse shells, ethical pentesting and advanced keys, certificates and post-quantum cryptography**. Choose a track, read the chapters, run the animated simulations, use the IP calculator and verify each flow step by step.

**Eleven learning tracks. One hundred and sixty-three written chapters. One hundred and twenty-seven animated simulations. A 127-question quiz, an interactive IPv4/IPv6 calculator, local progress and site-wide search in the header.** No build step, no runtime dependencies; once the image or files are present, the lab runs offline.

```text
Topics → chapters → simulations → live artifact vault → quiz
```

<img src="docs/learning.svg" alt="Learning Lab icon" width="96" height="96">

[![blog.bergling.net](https://img.shields.io/badge/blog-blog.bergling.net-21759b?logo=wordpress&logoColor=white)](https://blog.bergling.net)

## Screenshots

| Topic hub (dark) | Topic hub (light) |
|---|---|
| ![Learning Lab topic hub in dark theme](docs/screenshots/home.png) | ![Learning Lab topic hub in light theme](docs/screenshots/home-light.png) |

| Docker track |
|---|
| ![Docker on Linux track](docs/screenshots/docker-topic.png) |

| Docker simulator | Git & GHCR simulator |
|---|---|
| ![Docker run simulation](docs/screenshots/docker-simulator.png) | ![Git release to GHCR simulation](docs/screenshots/git-simulator.png) |

| HAProxy track | HAProxy simulator |
|---|---|
| ![HAProxy learning track](docs/screenshots/haproxy-topic.png) | ![HAProxy HTTPS request simulation](docs/screenshots/haproxy-simulator.png) |

| ESXtop track | ESXtop simulator |
|---|---|
| ![ESXtop learning track](docs/screenshots/esxtop-topic.png) | ![ESXtop batch capture simulation](docs/screenshots/esxtop-simulator.png) |

| BIND & DNS track | BIND simulator |
|---|---|
| ![BIND learning track](docs/screenshots/bind-topic.png) | ![BIND recursive query simulation](docs/screenshots/bind-simulator.png) |

More screenshots: [Git & GHCR track](docs/screenshots/git-topic.png) · [Docker quiz](docs/screenshots/docker-quiz.png).

All screenshots are captured from the running site with simulated data. The screenshot grid predates the SSH, reverse-shell, pentest, keys/PQC and IPv4/IPv6 tracks; those tracks reuse the same design system.

---

## The easy way

**You only need Docker.** No clone, Python, Node or build step. The Compose file is the only file you download.

```bash
curl -O https://raw.githubusercontent.com/RogerBergling/Learning/main/compose.yaml
docker compose up -d
```

Open **<http://localhost:8003>** and pick a track.

- Read a chapter or jump straight into a simulation.
- Every token, container, commit, proxy, ESXi counter and DNS answer is simulated.
- Progress stays in your browser.

Stop it with `docker compose down`. The container runs read-only, drops Linux capabilities and does **not** mount the Docker socket.

If the image pull is denied, the GHCR package is still private: make it public once under **Packages → learning → Package settings → Change visibility → Public**, or run `docker login ghcr.io`.

**No Docker?** Clone the repository and run `./start.sh` (or `python3 start.py`) with Python 3.8+. See [Detailed setup](#detailed-setup) for local, Windows, Node, source-build and operational details.

## Theme modes

`APP_THEME` sets the first-visit theme. The theme toggle saves the visitor's
explicit choice, which overrides this default.

| Value | Behavior |
|---|---|
| `dark` | Dark “control room” theme (default) |
| `light` | Light/white theme |
| `system` | Follow the browser/OS `prefers-color-scheme` |

Set it in `.env` or Compose:

```yaml
environment:
  APP_THEME: ${APP_THEME:-dark}
```

Invalid values fall back to `dark`. The default is served by `/theme.js` and
applied before first paint, so there is no theme flash. Both the Python and
Node launchers implement the same `/theme.js` endpoint.

## Detailed setup

Use this section when you need local Python, Windows, the optional Node launcher, a source build, GHCR publishing details or deployment verification.

### Docker (published image)

The repository includes a ready-to-use [`compose.yaml`](compose.yaml). It pulls the published multi-arch image, publishes the lab on port **8003**, keeps the version stamp visible, and uses explicit pull/recreate updates.

```bash
curl -O https://raw.githubusercontent.com/RogerBergling/Learning/main/compose.yaml
docker compose up -d
```

Open **<http://localhost:8003>**. No Python, Node or clone is required.

If the first `docker compose up` gets an authentication error, the GHCR package is still private. Make it public once in **Packages → learning → Package settings → Change visibility → Public**, or authenticate the host with `docker login ghcr.io`.

Update to the newest published image:

```bash
docker compose pull
docker compose up -d --force-recreate
curl -s http://localhost:8003/version.json | python3 -m json.tool
```

If the version, commit or build date does not change, the host is still running the old container or the image was not pulled.

### Linux / macOS

```bash
./start.sh
```

or:

```bash
python3 start.py
```

### Windows

Double-click **`start.bat`**, or from a terminal:

```bat
py -3 start.py
```

The launcher serves `public/` on the first free port in **8080–8099** and opens your browser. Stop it with `Ctrl+C`.

```bash
python3 start.py --no-browser     # serve without opening a browser
python3 start.py --port 8080      # try 8080 first
python3 start.py --host 0.0.0.0   # reachable from the LAN (be deliberate)
```

**Requirement:** Python 3.8+ (stdlib only). No `pip install`.

### Optional Node launcher

If you have Node 18+ but not Python:

```bash
npm start
# or
node server.mjs --port 8080 --no-browser
```

The Python launcher is the primary path; both serve exactly the same static files.

> Open the site through the server, not as a `file://` URL. ES modules and the Markdown chapters are fetched over HTTP.

### Build the image from source

The image contains only the static site and the Python stdlib launcher:

```bash
docker build -t learning-lab .
docker run --rm -p 8080:8080 learning-lab
```

Open <http://localhost:8080>. The container runs as an unprivileged user and listens on port 8080.

### Docker Compose details

Users only need [`compose.yaml`](compose.yaml); the Docker commands above download and start it. The file defines the published image, port `8003:8080`, read-only/capability hardening, resource limits and restart policy. It deliberately does **not** mount the Docker socket.

Stop it with `docker compose down`.

The GHCR package must be public for anonymous pulls, or the user must run `docker login ghcr.io` first. A new GHCR package is private by default even when the repository is public; make it public once under **Packages → learning → Package settings → Change visibility → Public**, or grant `read:packages` to the server.

Updates are explicit:

```bash
docker compose pull
docker compose up -d --force-recreate
```

This avoids mounting `/var/run/docker.sock` into an updater. Socket access is effectively root-equivalent control of the Docker host, so the Compose file intentionally has no automatic in-place updater. Verify the image digest and `/version.json` after each update.

### Automatic publishing to GitHub Container Registry

[`.github/workflows/docker-publish.yml`](.github/workflows/docker-publish.yml) runs on every push, and manually from **Actions → Publish Docker image → Run workflow**. It builds `linux/amd64` and `linux/arm64` images and pushes them to GHCR:

```text
ghcr.io/rogerbergling/learning
```

No repository secrets are required: the workflow authenticates with the built-in `GITHUB_TOKEN`.

| Trigger | Image tags |
|---|---|
| Push to `main` | `latest`, `main`, `sha-<short>` |
| Push to another branch | `<branch>`, `sha-<short>` |
| Push a tag such as `v1.2.0` | `v1.2.0`, `sha-<short>` |
| Manual run | Tags for the selected ref |

Pull and run the published image:

```bash
docker pull ghcr.io/rogerbergling/learning:latest
docker run --rm -p 8080:8080 ghcr.io/rogerbergling/learning:latest
```

**First-time checklist**

1. Commit and push these files. The first workflow run creates the package automatically.
2. Make sure Actions is enabled (**Settings → Actions → General**). If your organization restricts package creation, allow GitHub Actions to publish packages.
3. A new GHCR package is private by default. To allow anonymous pulls, open the package → **Package settings** → **Change visibility** → **Public**.
4. To pull a private image locally, authenticate with a token that has `read:packages`:

   ```bash
   echo "$CR_PAT" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
   ```

   `GITHUB_TOKEN` only works inside Actions; locally, use a personal access token with package read permission.

If you meant Docker Hub rather than GHCR, the same workflow can also push there after adding `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` secrets and a Docker Hub login step.

### Version and deployment status

The home page and footer show the same deployment stamp:

- **Version** — the application version from `package.json`
- **Build** — the UTC build timestamp as `YYYYMMDD.HHMM`
- **Image** — the Docker tag/ref produced by the publish workflow
- **Commit** — the 12-character Git SHA baked into the image
- **Built** — the UTC build timestamp, always displayed with a 24-hour clock
- **Local time** — a live clock in the visitor's browser, forced to a 24-hour cycle in every locale

The same version, build, image, commit, build date and clock appear in the footer of every page. The raw metadata is available at:

```text
/version.json
```

Local development serves the committed fallback:

```json
{
  "version": "2.10.1",
  "imageTag": "local",
  "commit": "local",
  "buildDate": null
}
```

The Docker build overwrites that file with real build metadata. The publish workflow passes `APP_VERSION` from `package.json`, `IMAGE_TAG` from the generated image metadata, `GIT_SHA`, and a UTC `BUILD_DATE` as Docker build arguments. The build number is derived in the browser from `buildDate` as `YYYYMMDD.HHMM`, so the JSON schema is unchanged.

To verify that a web server has pulled the newest image:

```bash
curl -s http://YOUR_HOST:8003/version.json | python3 -m json.tool
```

Compare that output with the image labels:

```bash
docker inspect ghcr.io/rogerbergling/learning:latest \
  --format '{{index .Config.Labels "io.onegate.build.version"}} {{index .Config.Labels "io.onegate.build.image-tag"}} {{index .Config.Labels "io.onegate.build.revision"}} {{index .Config.Labels "io.onegate.build.date"}}'
```

If the page still shows an old commit or build date, the host is still running an old container image or the browser is serving a cached page. The launchers send `Cache-Control: no-store`; the version fetch also uses `no-store`.

For a manual Docker build, stamp it explicitly:

```bash
docker build \
  --build-arg APP_VERSION=2.10.1 \
  --build-arg IMAGE_TAG=manual \
  --build-arg GIT_SHA="$(git rev-parse --short HEAD)" \
  --build-arg BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  -t learning-lab .
```

---

## Public internet exposure

This lab ships **without authentication** and has no user data, database or upload endpoint. That lowers the data-loss risk, but it does **not** make direct public exposure safe: anyone who can reach the port can use the site, consume bandwidth and verify which content version is running.

The default Compose file binds port **8003 to `127.0.0.1` only**. For any shared, LAN or public deployment, put a reverse proxy in front and do not publish the container port directly.

### Recommended public deployment

1. **Terminate TLS at a reverse proxy** (HAProxy, nginx, Caddy or your ingress) and redirect HTTP to HTTPS. Send **HSTS** on the HTTPS response, for example `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
2. **Require authentication for the whole site.** Use OIDC, SAML, an identity-aware proxy or at least HTTP Basic Auth over TLS. The lab has no login of its own; authentication must be enforced at the proxy, not by hiding links.
3. **Bind the container to loopback** and let only the proxy reach it. Override the Compose port mapping, or use a separate override file:

   ```yaml
   services:
     learning-lab:
       ports:
         - "127.0.0.1:8003:8080"
   ```

4. **Add per-IP rate limiting and request limits** at the proxy: connections and requests per second, maximum request body size, header size and read/idle timeouts. The app serves static GET/HEAD content only, so a small body limit is sufficient.
5. **Restrict egress and ingress with firewall rules.** Allow inbound only to the proxy on 443. Do not allow inbound to `8003`. The container itself needs no outbound network access at runtime.
6. **Pin the production image** to a reviewed version tag or, preferably, a digest:

   ```yaml
   image: ghcr.io/rogerbergling/learning@sha256:<digest>
   ```

   Verify the digest and the deployed metadata after every update:

   ```bash
   docker inspect ghcr.io/rogerbergling/learning:latest \
     --format '{{index .Config.Labels "io.onegate.build.revision"}} {{index .Config.Labels "io.onegate.build.date"}}'
   curl -fsS https://YOUR_HOST/version.json
   ```

   Do not track `latest` on a public host without a deliberate review step.
7. **Keep automatic updaters and the Docker socket out of the deployment.** The Compose file intentionally has no automatic in-place updater and does not mount `/var/run/docker.sock`. Socket access is effectively root-equivalent control of the Docker host.

### Repository and package controls

- Protect `main`: require pull requests and reviews, block force pushes, and require CI to pass.
- Protect release tags and the GHCR package. Limit who can publish and approve package versions.
- Review Dependabot updates for the base image and GitHub Actions instead of accepting them blindly.
- Treat a compromised maintainer account as a supply-chain incident: the published image is what users run.

These controls complement the application hardening already present: read-only container, non-root user, all capabilities dropped, `no-new-privileges`, no Docker socket, no runtime dependencies, strict CSP and a generic `Server` header.

---

## What is in the lab

| Page | What it does |
|---|---|
| **Topics** (`#/`) | Choose OneGate federation, Docker on Linux, Git & GHCR, HAProxy, ESXtop, BIND & DNS, IPv4 & IPv6, SSH, reverse shells, pentesting or keys & PQC |
| **Search** (`Ctrl/⌘ K`) | Search every chapter section, simulation, learning track, quiz question and site page from the header |
| **Topic pages** (`#/topic/{id}`) | A guided path, chapter groups, simulations, progress and glossary for one track |
| **Learn** (`#/learn`) | One hundred and sixty-three chapters across eleven tracks, full-text search, TOC and completion tracking |
| **Simulations** (`#/scenarios`) | Filter/search all 127 flows by topic, category, level, tag or keyword; topic pages deep-link with that topic preselected |
| **Simulator** (`#/sim/{id}`) | Animated stage, live artifact vault, HTTP/CLI wire view, config and pitfalls |
| **IP calculator** (`#/ipcalc`) | Client-side IPv4/IPv6 network, mask, range, binary/expanded view and subnet split tables |
| **Compare** (`#/compare`) | JWT vs opaque, the storage matrix and a decision helper (OneGate context only) |
| **Glossary** (`#/glossary`) | OneGate terms; Docker, Git, HAProxy, ESXtop, BIND, IPv4/IPv6, SSH, reverse-shell, pentest and keys/PQC tracks have their own glossaries |
| **Quiz** (`#/quiz`) | A 127-question knowledge check across the tracks, with saved progress |
| **Self-check** (`#/selftest`) | Runtime validation of topics, scenarios, tokens, quizzes and all docs |

The header search opens with `Ctrl+K` (or `⌘K` on macOS) and searches the full Markdown chapter text plus simulations, learning tracks, quiz questions and site pages. The Learn page keeps its own inline chapter search; both use the same Markdown index.

The header navigation is context-aware. In a learning track, **Glossary** and **Quiz** point at that track's glossary and quiz; **Compare** appears only in the OneGate track. Global pages keep the cross-track navigation.

The home-page track boxes and topic pages also include a **Companion project** card for Docker (`docker-mgmt`), Git (`git-create`), HAProxy (`haproxy-gui`), ESXtop (`esxtop-perf`), BIND (`bind-gui`), SSH (`ssh`), reverse shells (`reverse-shell`), pentesting (`pentest`) and keys/PQC (`key-scanner`), with a short explanation of what each tool does and a direct GitHub link. The learning track remains the primary link.

Every scenario has five tabs:

- **Explain** — the current hop, actors, channel, a “What to notice” rule, tags and the full token or artifact journey.
- **Wire** — the HTTP request/response, shell command or output shape for the hop.
- **Tokens / artifacts** — decode simulated JWTs/entity statements, inspect tokens, images, commits, Compose files, SSH keys, certificates, shells and other artifacts.
- **Setup** — the launcher, sshd, relay, zone, resolver or proxy configuration behind the flow, plus design notes.
- **Watch out** — troubleshooting for the current hop, common traps and a before-production checklist.

The right rail adds a **Scenario guide** (goal, one thing to remember, first trap), the **live artifact vault** and the **step list**.

Keyboard: `Space` play/pause, `←` `→` step, `R` restart. Click any vault chip to inspect a token, image, commit, configuration or other artifact.

---

## The scenarios

### Setup walkthrough

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 1 | Control Center setup | Core | 15 | Virtual Host Selector, Local Provider, Remote Client, RP, BFF, Web Resource + ACL, attribute source, Activate Changes |

### Foundations

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 2 | [Client credentials](public/docs/09-scenario-catalog.md) | Core | 8 | A service authenticates with client ID + secret; no user, no refresh token. The manual does not document this grant |
| 3 | [JWT vs opaque](public/docs/07-tokens-and-lifecycle.md) | Core | 7–8 | Local validation vs introspection; revocation, latency, disclosure. The manual mentions introspection only as claim context; no endpoint is documented |

### Browser apps

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 4 | Public SPA — Authorization Code + PKCE | Core | 13 | A public client logs in safely; the token still reaches JavaScript |
| 5 | Confidential web app | Core | 17 | Server-side code flow; browser gets only a session cookie |
| 6 | BFF login | Core | 19 | OneGate as OP **and** RP; cookie + CSRF; tokens stay server-side |
| 7 | Legacy app behind the proxy | Core | 10 | Web Resource + normal auth + ACL; configured `X-USERID`; no app changes |

### Tokens, sessions and delegation

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 8 | Refresh token rotation | Advanced | 10 | Rotate on use; reuse detection; invalidate the set |
| 9 | Multi-audience | Advanced | 12 | One login, one token per API; `aud` and resource indicators |
| 10 | Logout | Core | 10 | Local session, OP session, partner session, revocation caveats |
| 11 | BFF with a partner IdP | Advanced | 18 | The same BFF, federated; local user mapping; reject vs JIT |
| 12 | BFF exchange | Advanced | 13 | Delegation with `sub` + `act`; never trust `requested_subject` |

### Federation, SAML and attributes

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 13 | Federation in — OneGate as RP | Advanced | 16 | Validate a partner ID token, map the user, enrich, create a local session |
| 14 | Federation in — OneGate as SAML SP | Advanced | 11 | Validate an inbound assertion; link the identity |
| 15 | Federation out — OneGate as SAML IdP | Advanced | 11 | Issue a signed assertion to a partner SP |
| 16 | Attribute source (REST) | Core | 16 | Lookup at issuance, `realm`/`subject`/`requested_attributes`, caching, claims mapping |
| 17 | Delegated attributes | Advanced | 14 | The `actor` object; cache keyed by subject + actor |
| 18 | [OpenID Federation](public/docs/12-openid-federation.md) | Advanced | 12–16 | Entity statements, trust anchors, trust chains, metadata policy and automatic registration. Standards-based; not documented in the OneGate manual |

### Docker on Linux

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 19 | Docker run — image to container | Core | 10 | CLI → Engine, registry pull, ports, bridge network, volume, logs, exec, stop/remove |
| 20 | Docker build | Core | 8 | Dockerfile, build context, `.dockerignore`, layers/cache, push and deploy |
| 21 | Docker Compose | Core | 9 | Services, network, volume, resource limits and explicit updates |
| 22 | Docker operations | Advanced | 9 | Logs, exec, inspect, stats, events, disk use and safe cleanup |
| 23 | Docker security | Advanced | 8 | Non-root, read-only, capabilities, limits and runtime verification |
| 24 | GHCR delivery | Advanced | 7 | Tags, digests, package access, explicit pull/recreate and the version stamp |

### Git & GHCR

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 25 | First repository | Core | 8 | init, index, review, signed commit, remote, first push |
| 26 | Branches and merge | Core | 7 | Branch refs, fast-forward, merge commit, safety refs |
| 27 | Rebase | Advanced | 7 | Fetch, divergence, safety ref, replay, force-with-lease and merge-vs-rebase |
| 28 | Undo and recovery | Advanced | 7 | Restore, soft reset, revert, reflog and stash |
| 29 | Secrets and history | Advanced | 8 | Ignore rules, scanning, rotation and coordinated history rewrite |
| 30 | Remotes and auth | Core | 7 | SSH, `gh auth`, fetch, fast-forward, rejected push and upstream |
| 31 | Release to GHCR | Advanced | 8 | Tag, Actions, image digest, deployment pull and `/version.json` |

### HAProxy

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 32 | HTTPS request | Core | 6 | Frontend bind/TLS, ACL, backend selection, server and logs |
| 33 | ACL routing | Core | 7 | First-match order, default backend and the 503 path |
| 34 | TLS termination and SNI | Advanced | 9 | Termination vs passthrough, loopback terminator and forwarded headers |
| 35 | Health checks and balancing | Core | 7 | check/rise/fall, backup servers, 502/503/504 |
| 36 | Timeouts and logs | Advanced | 7 | queue/connect/server timeouts, 504 and timer diagnosis |
| 37 | Security | Advanced | 7 | TLS, headers, client certificates, admin socket and trust boundaries |
| 38 | Operations and upgrades | Advanced | 7 | `haproxy -c`, reload, rollback and 2.8 → 3.x changes |

### ESXtop & ESXi performance

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 39 | Batch capture | Core | 5 | SSH → `-b -a -d -n` → gzip → PDH-CSV → findings |
| 40 | CPU ready | Core | 5 | `%RDY`, `%MLMTD`, `%CSTP`, monster VM and the limit-vs-contention decision |
| 41 | Memory reclaim | Core | 5 | `MCTLSZ`, `SWCUR`, swap rates, overcommit and `N%L` |
| 42 | Storage latency | Advanced | 5 | vSCSI → NMP → HBA/LUN, `DAVG`, `KAVG`, `GAVG`, queues |
| 43 | Storage queue | Advanced | 4 | `QUED`, `ACTV`, `%USD`, `DQLEN`/`AQLEN`, aborts/resets |
| 44 | Network drops | Core | 4 | `%DRPTX`/`%DRPRX`, uplink, physical switch, host CPU |
| 45 | Focused rc | Advanced | 4 | `W`, `-c`, panel letters, no Datastore panel, large-sample sizing |
| 46 | Triage and report | Advanced | 5 | System worlds, P95/P05, action plan, HTML/PDF hand-off |

### BIND & DNS

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 47 | Recursive query | Core | 8 | Stub → resolver → root → TLD → authority, cache and flags |
| 48 | Authoritative answers | Core | 6 | AA, positive answer, NXDOMAIN, NODATA and negative TTL |
| 49 | Zone delegation | Advanced | 6 | Parent NS, glue, zone cut, lame delegation and DS hand-off |
| 50 | Zone file | Core | 7 | `$ORIGIN`, SOA, records, serial, `named-checkzone`, reload |
| 51 | named.conf | Core | 7 | Options, ACLs, views, includes and `named-checkconf` |
| 52 | DNSSEC chain | Advanced | 8 | Trust anchor, DS, DNSKEY, RRSIG, AD and bogus DS |
| 53 | DNSSEC rollover | Advanced | 7 | `dnssec-policy`, KSK, DS timing, `rndc dnssec` |
| 54 | Primary and secondary | Advanced | 7 | NOTIFY, IXFR, TSIG, journal, EXPIRE and verification |
| 55 | Dynamic update | Advanced | 7 | DHCP, TSIG UPDATE, `update-policy`, journal and reverse DNS |
| 56 | Open resolver | Core | 7 | Recursion exposure, amplification, ACLs, RRL and cookies |
| 57 | Split horizon | Advanced | 7 | Views, `match-clients`, RPZ and per-view DNSSEC |
| 58 | Home lab | Core | 7 | DHCP, private zone, forwarders, DoT/DoH and verification |
| 59 | SERVFAIL troubleshooting | Core | 7 | `dig`, `delv`, delegation, DNSSEC and evidence collection |
| 60 | Change workflow | Core | 7 | Validate, semantic diff, stage, reload, verify and roll back |

### SSH & secure remote access

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 61 | First connection | Core | 9 | Version exchange, KEX, host key, public-key auth, agent signing, PTY |
| 62 | Config precedence | Core | 8 | System/user config, Host/Match, first value, `-o`, `ssh -G` |
| 63 | Jump host | Advanced | 8 | `ProxyJump`, nested transports, agent-forwarding risk, two-host audit |
| 64 | Local forwarding | Core | 8 | `-L`, bind address, `direct-tcpip`, `ExitOnForwardFailure`, verification |
| 65 | Reverse tunnel | Advanced | 8 | `-R`, `GatewayPorts`, `PermitOpen`, autossh, exposure and revocation |
| 66 | Hardening sshd | Advanced | 9 | Root/password policy, AllowGroups, Match, crypto, `sshd -t/-T`, fail2ban |
| 67 | SSH certificates | Advanced | 8 | CA, principals, critical options, host certificates, KRL |
| 68 | Troubleshooting | Core | 8 | TCP, KEX, host key, publickey, `ssh -G`, `sshd -T`, logs |

### Reverse shells & remote access

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 69 | Reverse callback | Core | 9 | Service execution, socket, egress, listener, `dup2`, PTY, evidence |
| 70 | Bind shell | Core | 7 | Target listener, inbound NAT, exposure, detection |
| 71 | Listeners | Core | 8 | `nc`/`ncat`/`socat`/`rlwrap`, bind address, TLS, verification |
| 72 | TTY upgrade | Advanced | 8 | PTY, `pty.spawn`, Ctrl-Z, `stty raw`, TERM, rows/cols, job control |
| 73 | Encoding | Advanced | 8 | Quoting layers, base64, URL encoding, PowerShell UTF-16LE |
| 74 | SSH reverse tunnel | Advanced | 8 | `ssh -R`, relay policy, forced key, “a tunnel is not a shell” |
| 75 | Framework payloads | Advanced | 8 | Staged/stageless, MSFVenom shapes, handler, encoders, session type |
| 76 | Detect and respond | Advanced | 8 | Process tree, descriptors, flow, evidence, containment, report |
| 77 | Troubleshooting | Core | 8 | Listener, path, capture, payload, descriptors, TTY, retest |

### Pentesting

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 78 | Engagement scope | Core | 7 | Authorisation, allow-list, ownership, data handling, stop condition |
| 79 | Recon and OSINT | Core | 7 | DNS/CT/ASN, JavaScript, API inventory, ownership validation |
| 80 | Network enumeration | Core | 8 | Discovery, TCP/UDP, SMB/LDAP/SNMP, normalization, safe rate |
| 81 | IPv6 and lateral paths | Advanced | 8 | RA/DHCPv6, dual-stack policy, detection gap, containment |
| 82 | AD enumeration | Advanced | 8 | LDAP, BloodHound, Kerberoasting, ADCS, ACL paths |
| 83 | AD lateral movement | Advanced | 8 | PtH/PtT, relay, ADCS, trusts, MSSQL, cleanup |
| 84 | Web recon | Core | 8 | Crawl, content discovery, JS/source maps, endpoint inventory |
| 85 | Authentication and access | Advanced | 8 | Sessions, BOLA/BFLA/BOPLA, role matrix, CSRF/CORS |
| 86 | Injection | Advanced | 8 | SQL/NoSQL/command/SSTI/XXE, bounded proof, fix |
| 87 | File handling and SSRF | Advanced | 9 | Upload, traversal, SSRF, mock metadata, cleanup |
| 88 | API authorization | Core | 8 | OpenAPI, two tokens, BOLA/BFLA, mass assignment |
| 89 | API fuzzing | Advanced | 8 | Baseline, negative cases, race, rate limits, triage |
| 90 | GraphQL | Advanced | 8 | Introspection, field auth, batching, query-cost controls |
| 91 | OAuth/OIDC | Advanced | 8 | PKCE, state/nonce, redirect URI, audience/tenant |
| 92 | JWT | Advanced | 8 | Decode, validate, audience/expiry, key handling, replay |
| 93 | Cloud tenant | Advanced | 8 | Entra ID, roles/consent, managed identity, audit |
| 94 | Cloud API surface | Advanced | 8 | Storage, serverless, API gateway, exposure, cleanup |
| 95 | Linux privesc | Advanced | 8 | SUID/sudo/cron/services, root canary, audit |
| 96 | Windows privesc | Advanced | 8 | Services, ACLs, tokens, AppLocker, local admin, EDR |
| 97 | Reporting and retest | Core | 8 | Findings, CVSS, executive report, retest states |

### Keys, certificates and post-quantum

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 98 | Entropy to keypair | Core | 7 | CSPRNG, RSA/ECDSA/Ed25519, formats, fingerprint, inventory |
| 99 | SSH authentication | Core | 7 | KEXINIT, host key, publickey challenge, agent signing, known_hosts |
| 100 | SSH certificates | Advanced | 8 | User CA, principals, critical options, host certs, KRL |
| 101 | X.509 chain | Advanced | 7 | Root/intermediate/leaf, SAN/KU/EKU, path validation, chain order |
| 102 | CSR to certificate | Core | 7 | Key generation, CSR, CA issuance, deployment, key/cert match |
| 103 | TLS handshake | Advanced | 7 | ClientHello, SNI/ALPN, key share, CertificateVerify, Finished |
| 104 | Hybrid TLS | Advanced | 7 | X25519MLKEM768, HNDL, classical certificate signatures, verification |
| 105 | Hybrid SSH | Advanced | 7 | sntrup761x25519, mlkem768x25519, host-key separation |
| 106 | PQC migration | Advanced | 8 | Inventory, HNDL priority, hybrid rollout, PQ certificate pilot, metrics |
| 107 | Rotation and revocation | Advanced | 7 | Revoke, reissue, deploy, verify, KRL/CRL/OCSP, closure |
| 108 | HSM and agent | Advanced | 7 | Non-exportable keys, PKCS#11, ssh-agent, audit, recovery |
| 109 | ACME automation | Core | 7 | Order, challenge, issuance, deploy, live verification |
| 110 | Certificate expiry outage | Core | 7 | Diagnose, reissue, deploy, rollback, postmortem |
| 111 | Hardening and scan | Advanced | 6 | key-scanner findings, policy, reload, rescan, evidence |
| 112 | Post-quantum certificates | Advanced | 6 | ML-DSA pilot, dual chain, trust anchors, residual gap |

### IPv4, IPv6 and NAT

| # | Scenario | Level | Steps | Teaches |
|---|---|---|---|---|
| 113 | IPv4 packet journey | Core | 7 | On-link decision, ARP, route lookup, TTL, frame rewrite, return path |
| 114 | Subnetting and VLSM | Core | 6 | Prefix sizing, largest-first allocation, alignment, summarisation |
| 115 | ARP resolution | Core | 6 | ARP request/reply, cache states, stale entries, L2 diagnosis |
| 116 | Source NAT | Advanced | 7 | SNAT/PAT, conntrack, public source, reverse translation, logging |
| 117 | Destination NAT | Advanced | 7 | VIP, DNAT before routing, post-NAT firewall tuple, backend reply |
| 118 | Hairpin NAT | Advanced | 6 | Internal client to VIP, DNAT+SNAT, hairpin return path |
| 119 | NAT troubleshooting | Advanced | 7 | Conntrack states, asymmetric return, MTU/PMTUD, ICMP policy |
| 120 | IPv6 packet journey | Core | 7 | RA/NDP, global addresses, hop limit, no NAT, stateful firewall |
| 121 | IPv6 SLAAC | Advanced | 6 | RS/RA, prefix/IID, DAD, default route, RA lifetime |
| 122 | IPv6 subnetting | Core | 6 | /48 to /56 to /64, summarisation, reserve, IPAM |
| 123 | Dual stack | Advanced | 6 | A/AAAA, address selection, Happy Eyeballs, fallback diagnosis |
| 124 | NAT64 and DNS64 | Advanced | 7 | AAAA synthesis, NAT64 state, return path, DNSSEC caveat |
| 125 | Path MTU | Advanced | 6 | DF, tunnel MTU, ICMP/ICMPv6 PTB, MSS clamping |
| 126 | IPv6 firewalling | Advanced | 6 | Essential ICMPv6, RA Guard, ND inspection, extension headers |
| 127 | Longest-prefix match | Advanced | 6 | Candidate routes, longest match, next hop, asymmetric return |

Every scenario is reachable from the Simulations page and from the written chapters. The OneGate catalog with “start here if…” guidance is in [chapter 9](public/docs/09-scenario-catalog.md). The HAProxy track is a learning path only — there is no config editor or active debug console. The ESXtop track is simulation-only: it does not connect to an ESXi host, run esxtop, or change a real VM. The BIND track is simulation-only: it does not bind port 53, run `named`, contact a resolver or change real DNS. All zone data, keys, TSIG secrets and answers are documentation values. The SSH track is simulation-only: it does not contact sshd, load a key, open a tunnel or change a server. The reverse-shell track is simulation-only and defensive: it does not generate or execute a payload, open a listener or contact a target; every address is documentation-only and every example is for an isolated, authorized lab. The pentest track is simulation-only and defensive: it does not scan, exploit, pivot or contact a target. Its scope, hosts, credentials, findings and cloud tenants are fictional, and every technique is framed for written-authorization testing, evidence and remediation. The keys/PQC track is simulation-only: it does not generate real keys, issue certificates, contact a CA, load an HSM or scan an endpoint; every key, fingerprint, certificate and handshake is documentation data. The IPv4/IPv6 track is simulation-only: it does not send packets, query devices, change routes/NAT or scan networks; every route, NAT state, capture and address is documentation data. The IP calculator runs locally in the browser.

---

## OneGate track — the big picture

```
        untrusted                              trusted network
 ┌──────────────────┐        ┌──────────────────────────────┐        ┌─────────────────┐
 │  Browser / user  │───────▶│            OneGate           │───────▶│ Frontend server │
 │                  │◀───────│  proxy · OP · RP · BFF       │◀───────│ (SPA host / app)│
 └──────────────────┘        │  token handler · attr client │        └─────────────────┘
         │                   └───────┬──────────────┬───────┘
         │                    ┌──────▼──────┐  ┌────▼─────────┐
         │                    │ Local OP    │  │ Backend API  │
         │                    │ (issues)    │  │ (validates)  │
         │                    └─────────────┘  └──────────────┘
         │                           │
         │                    ┌──────▼──────────────┐
         └───────────────────▶│ Partner IdP / SP    │
              federation      │ Entra · SAML · OIDC │
                              └─────────────────────┘
```

**The surprising part:** in the BFF flow OneGate talks to itself. The BFF uses an RP configuration; that RP's remote provider is OneGate's own Local Provider. Same protocol, same validation, no privileged shortcut. That is why the simulator wires `BFF → RP → OP` inside the same box.

Read [chapter 1](public/docs/01-architecture.md) for the trust boundaries and the five roles.

---

## Where tokens are allowed to live

| Credential | Browser | OneGate | Frontend / BFF | Backend API |
|---|---|---|---|---|
| Authorization code | One hop | Creates/consumes | Exchanges | Never |
| Access token (JWT) | SPA only, in memory | Yes | Yes | Validate, don't store |
| Access token (opaque) | SPA only, in memory | Yes | Yes | Introspect |
| Refresh token | **Never** | Yes | Confidential server only | Never |
| ID token | SPA briefly | Yes (RP) | Yes | **Never** |
| BFF cookie | Yes (HttpOnly) | Yes | No | No |
| Client secret | **Never** | Yes | Yes (confidential) | Only if it is the client |
| SAML assertion | One POST | Yes | No | No |
| CSRF token | Yes (readable) | Yes | Yes | No |

Two rules prevent most incidents:

1. **If JavaScript can read it, assume it will leak.**
2. **A cookie is not a token.** It points at server-side state and carries no claims.

The [Compare page](#/compare) has the full matrix and a JWT-vs-opaque decision helper. Every simulation's live vault shows the same information for the flow you are watching.

---

## Client ID vs client secret

`client_id` identifies the application and is not secret. `client_secret` authenticates a **confidential** client at the token endpoint. If the component cannot keep a secret, it must not have one.

| Scenario | Client ID | Client secret | Why |
|---|---|---|---|
| SPA | Yes | **No** | JavaScript is public; use PKCE or a BFF |
| Mobile app | Yes | **No** | The binary is inspectable; use the system browser + PKCE |
| Native desktop app | Yes | **No** | Same rule; never ship a secret |
| BFF | Yes | Yes | Server-side secret and tokens; browser gets a cookie |
| Reverse proxy / token handler | Yes (if OAuth client) | Yes (if OAuth client) | Only if it actually acts as an OAuth client |
| Traditional web app | Yes | Yes | Server-side code flow |
| Client credentials flow | Yes | Yes (or stronger) | A service authenticates itself |

> **OneGate Web Resource note.** A plain **Web Resource** proxy is not an OAuth client: it uses normal authentication + ACL + configured custom headers. If a proxy also acts as a BFF/token handler, it is a confidential client.
>
> **Manual caveat.** The OneGate Administration Manual does not document the client-credentials grant. Treat that row as generic OAuth 2.0 background and verify support in your version.

**Ask yourself: can this component safely store a secret?** Browser → no. Mobile app → no. Desktop app → no. Server-side web app/BFF/token handler → yes. If no, use PKCE or a BFF. “No shared secret” does not mean “no client authentication”: a client can use `private_key_jwt` or mTLS instead.

Full definitions of SPA, traditional web app, BFF, mobile, native desktop, reverse proxy/token handler and service clients are in [chapter 2](public/docs/02-oidc-basics.md).

---

## Written chapters

All in [`public/docs/`](public/docs/), rendered by the site and readable on GitHub:

| # | Chapter | What it covers |
|---|---|---|
| 1 | [The big picture](public/docs/01-architecture.md) | Topology, five roles, trust boundaries, OneGate talking to itself |
| 2 | [OIDC & OAuth 2.0](public/docs/02-oidc-basics.md) | Roles, SPA/mobile/native/BFF/web/service clients, client_id vs client_secret, code flow, PKCE, JWT anatomy |
| 3 | [Configuring the OpenID Provider](public/docs/03-onegate-local-provider.md) | Local Providers, Realm Settings, Remote Clients, keys, a worked registration |
| 4 | [Federation: RP, SAML IdP, SAML SP](public/docs/04-federation-rp-saml.md) | Inbound OIDC, user mapping, assertions, NameID, validation |
| 5 | [Backend for Frontend](public/docs/05-bff.md) | Cookie/CSRF model, self-OP/RP, exchange, logout, the debug trap |
| 6 | [Attribute sources & the User Attribute API](public/docs/06-attribute-providers.md) | LDAP/REST/Graph, subject/actor/ext, access tokens, JsonPath, caching, delegation |
| 7 | [Tokens, storage and lifetimes](public/docs/07-tokens-and-lifecycle.md) | JWT vs opaque, storage, rotation, revocation, logging |
| 8 | [Server-to-server](public/docs/08-server-to-server.md) | Client credentials, secret rotation, audience design, exchange |
| 9 | [Scenario catalog](public/docs/09-scenario-catalog.md) | Every simulation, how to read the stage, suggested routes |
| 10 | [Troubleshooting](public/docs/10-troubleshooting.md) | Error codes, cookies, CORS, clocks, JWKS, SAML, a triage checklist |
| 11 | [The Control Center, end to end](public/docs/11-control-center.md) | Virtual Host Selector, Monitoring, Administration, Server/Auth/Federation, Activate Changes, manual caveats |
| 12 | [OpenID Federation](public/docs/12-openid-federation.md) | Entity statements, trust chains, metadata policy, trust marks, automatic registration — standards-based, not a OneGate manual feature |
| — | [Glossary](public/docs/glossary.md) | Every acronym in the lab |

### Docker track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/docker-01-mental-model.md) | CLI, daemon, image, container, registry, namespaces and persistence |
| [Images and builds](public/docs/docker-02-images-and-builds.md) | Dockerfile, context, `.dockerignore`, layers, cache, multi-stage, GHCR |
| [Container lifecycle](public/docs/docker-03-containers-lifecycle.md) | run/ps/logs/exec/inspect/stop/rm, ports, restart policy, healthchecks |
| [Storage and networking](public/docs/docker-04-storage-networking.md) | Named volumes, bind mounts, bridge networks, DNS, published ports |
| [Compose](public/docs/docker-05-compose.md) | Every line of the provided `compose.yaml`, resources and explicit updates |
| [Operations and security](public/docs/docker-06-operations-security.md) | Debugging, cleanup, daemon settings, rootless, capabilities, secrets |
| [GHCR and updates](public/docs/docker-07-ghcr-and-updates.md) | Tags, digests, package visibility, pull/recreate, version verification |
| [Docker glossary](public/docs/docker-glossary.md) | Every Docker term used in the track |

### Git & GHCR track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/git-01-mental-model.md) | Working tree, index, commits, refs, graph, HEAD, fetch vs pull |
| [First repository](public/docs/git-02-first-repository.md) | Identity, defaults, init, staging, commit, remote and first push |
| [Everyday workflow](public/docs/git-03-everyday-workflow.md) | Status, stage, diff, commit, log and safe review |
| [Branches, merge and rebase](public/docs/git-04-branches-merge-rebase.md) | Fast-forward, merge commits, rebase safety and conflicts |
| [Undo and recovery](public/docs/git-05-undo-recovery.md) | Restore, reset, revert, reflog, stash and amend |
| [Remotes and GitHub](public/docs/git-06-remotes-github.md) | Origin/upstream, SSH, `gh auth`, divergence, PRs and protection |
| [Settings, files and secrets](public/docs/git-07-settings-files-secrets.md) | Global settings, `.gitignore`, signing, `.env` and history scanning |
| [Tags, releases and GHCR](public/docs/git-08-tags-releases-ghcr.md) | Tags, releases, GitHub Actions, image digests and verification |
| [Git glossary](public/docs/git-glossary.md) | Every Git/GHCR term used in the track |

### HAProxy track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/haproxy-01-mental-model.md) | Frontend, backend, listen, global/defaults, request pipeline and modes |
| [Routing and ACLs](public/docs/haproxy-02-routing-acls.md) | ACL order, use_backend, default backend, 503 and negative tests |
| [TLS and SNI](public/docs/haproxy-03-tls-and-sni.md) | Termination, passthrough, loopback terminator and forwarded headers |
| [Health and balancing](public/docs/haproxy-04-health-balancing.md) | check/rise/fall, algorithms, backups and 502/503/504 |
| [Timeouts and logging](public/docs/haproxy-05-timeouts-logging.md) | Queue/connect/server timers, logs, stats and diagnosis |
| [Security](public/docs/haproxy-06-security.md) | TLS policy, headers, client certificates and admin-plane exposure |
| [Operations and upgrades](public/docs/haproxy-07-operations-upgrades.md) | `haproxy -c`, reload, rollback, 2.8 → 3.x and observability |
| [HAProxy glossary](public/docs/haproxy-glossary.md) | Every HAProxy term used in the track |

### ESXtop & ESXi performance track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/esxtop-01-mental-model.md) | Worlds, groups, panels, PDH-CSV, interactive/batch/replay and the counter path |
| [Capture modes](public/docs/esxtop-02-capture-modes.md) | `-b`, `-a`, `-c`, `-d`, `-n`, `-l`, `-u`, `-R`, gzip and capture quality |
| [CPU scheduling](public/docs/esxtop-03-cpu-scheduling.md) | `%RDY`, `%MLMTD`, `%CSTP`, `%SWPWT`, monster VMs and the decision tree |
| [Memory and NUMA](public/docs/esxtop-04-memory-numa.md) | Ballooning, VMkernel swap, compression, overcommit, `N%L`, `NRMEM` |
| [Storage latency](public/docs/esxtop-05-storage-latency.md) | `DAVG`, `KAVG`, `GAVG`, `QAVG`, queues, paths, aborts/resets and datastore mapping |
| [Network and vSAN](public/docs/esxtop-06-network-vsan.md) | TX/RX drops, packet size, throughput, uplinks, vSAN and power/interrupt context |
| [Focused captures](public/docs/esxtop-07-focused-capture.md) | `W`, rc file format, panels, storage bundles, large-sample sizing and limits |
| [Triage and reporting](public/docs/esxtop-08-triage-reporting.md) | P95/P05, system worlds vs VMs, action plans, change control and HTML/PDF reports |
| [Counter reference](public/docs/esxtop-09-counter-reference.md) | Full CPU/memory/storage/network/vSAN counter map, thresholds, status semantics, field coverage and report scope |
| [ESXtop glossary](public/docs/esxtop-glossary.md) | Every ESXi performance term used in the track |

Primary sources: [Yellow Bricks — ESXTOP](https://www.yellow-bricks.com/esxtop/) · [Broadcom 344099 — storage performance](https://knowledge.broadcom.com/external/article/344099) · [Broadcom 1008205](https://knowledge.broadcom.com/external/article?legacyId=1008205) · [Broadcom 326309 — exporting esxtop data](https://knowledge.broadcom.com/external/article/326309/exporting-esxtop-performance-data-as-a-c.html) · [vSphere 8.0 monitoring and performance](https://techdocs.broadcom.com/us/en/vmware-cis/vsphere/vsphere/8-0/vsphere-monitoring-and-performance.html).

### BIND & DNS track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/bind-01-mental-model.md) | Names, zones, RRsets, authority vs recursion, caching, flags and EDNS |
| [Architecture](public/docs/bind-02-architecture.md) | `named`, files, includes, roles, validation, systemd and container layout |
| [named.conf](public/docs/bind-03-named-conf.md) | Options, ACLs, listen addresses, views, transfers, logging and review |
| [Zone files](public/docs/bind-04-zone-files.md) | `$ORIGIN`, `$TTL`, owners, escaping, `$INCLUDE`, `$GENERATE`, TXT and reverse zones |
| [Records](public/docs/bind-05-records.md) | A/AAAA, CNAME/DNAME, MX/SPF/DKIM/DMARC, SRV/SVCB, CAA/TLSA/SSHFP, PTR and DNSSEC records |
| [SOA, NS and delegation](public/docs/bind-06-soa-ns-delegation.md) | Every SOA field/timer, serial strategies, TTL changes, glue, zone cuts and DS |
| [DNSSEC chain](public/docs/bind-07-dnssec-chain.md) | DNSKEY, DS, RRSIG, NSEC/NSEC3, algorithms, validation states and `delv` |
| [DNSSEC operations](public/docs/bind-08-dnssec-operations.md) | `dnssec-policy`, inline signing, KSK/ZSK rollover, NSEC3, expiry and backup |
| [Recursion security](public/docs/bind-09-recursion-security.md) | Open resolvers, ACLs, cache limits, QNAME minimisation, cookies, RRL and forwarders |
| [Transfers and TSIG](public/docs/bind-10-transfers-tsig.md) | AXFR/IXFR, NOTIFY, secondaries, journals, TSIG, hidden primary and troubleshooting |
| [Views, RPZ and updates](public/docs/bind-11-views-rpz.md) | Split horizon, `match-clients`, RPZ, RFC 2136 updates, catalog zones, DoT/DoH |
| [Operations](public/docs/bind-12-operations.md) | Logging, metrics, `rndc`, reload vs restart, incidents and backups |
| [Hardening](public/docs/bind-13-hardening.md) | Version, listeners, firewall, recursion, transfers, DNSSEC, management and secrets |
| [dig and troubleshooting](public/docs/bind-14-dig-troubleshooting.md) | dig anatomy, RCODEs, NXDOMAIN vs NODATA, `+trace`, `+cd`, `delv +rtrace` |
| [Reference](public/docs/bind-15-reference.md) | Directive and record tables, tooling, RFCs and the scenario map |
| [BIND glossary](public/docs/bind-glossary.md) | Every DNS/BIND term used in the track |

Primary sources: [BIND 9 ARM](https://bind9.readthedocs.io/en/latest/) · [BIND 9 DNSSEC guide](https://bind9.readthedocs.io/en/latest/dnssec-guide.html) · [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) · [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) · [RFC 4033](https://www.rfc-editor.org/rfc/rfc4033) · [RFC 4034](https://www.rfc-editor.org/rfc/rfc4034) · [RFC 4035](https://www.rfc-editor.org/rfc/rfc4035) · [RFC 5155](https://www.rfc-editor.org/rfc/rfc5155) · [RFC 8945](https://www.rfc-editor.org/rfc/rfc8945) · [DNSViz](https://dnsviz.net/).

### SSH & secure remote access track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/ssh-01-mental-model.md) | Transport, user authentication and connection layers; version exchange, KEX, host keys, channels and PTYs |
| [ssh_config precedence](public/docs/ssh-02-config-precedence.md) | Host/Match/Include, first-value rules, command-line overrides, connection multiplexing and `ssh -G` |
| [Keys and authentication](public/docs/ssh-03-keys-and-auth.md) | Public-key challenge, key types, `ssh-keygen`, agent, permissions, `authorized_keys` options and rotation |
| [Host keys and known_hosts](public/docs/ssh-04-host-keys-known-hosts.md) | Fingerprints, TOFU, `StrictHostKeyChecking`, `ssh-keyscan`, host certificates, MITM and rotation |
| [Jump hosts](public/docs/ssh-05-jump-hosts.md) | `ProxyJump`, `ProxyCommand`, bastion policy, agent-forwarding risk, SSH over TLS and nested audit |
| [Port forwarding](public/docs/ssh-06-port-forwarding.md) | `-L`, `-R`, `-D`, `-W`, bind addresses, `GatewayPorts`, `PermitOpen`, keepalives and exposure |
| [sshd hardening](public/docs/ssh-07-sshd-hardening.md) | Root/password policy, AllowUsers/Groups, Match, crypto, timeouts, logging, fail2ban and `sshd -T` |
| [SSH certificates](public/docs/ssh-08-certificates.md) | CA keys, principals, critical options, host certificates, short validity and KRL revocation |
| [Agent and file hygiene](public/docs/ssh-09-agent-file-hygiene.md) | File modes, agent lifetime, forwarding, hardware keys, backups, rotation and repository hygiene |
| [Troubleshooting](public/docs/ssh-10-troubleshooting.md) | DNS/TCP, KEX, host key, publickey, PTY, forwarding, `-vvv`, `ssh -G`, `sshd -T` and exit codes |
| [Reference](public/docs/ssh-11-reference.md) | Directive tables, algorithm guidance, diagnostic commands, common errors, RFCs and sources |
| [SSH glossary](public/docs/ssh-glossary.md) | Every SSH term used in the track |

Primary sources: [RFC 4251](https://www.rfc-editor.org/rfc/rfc4251) · [RFC 4252](https://www.rfc-editor.org/rfc/rfc4252) · [RFC 4253](https://www.rfc-editor.org/rfc/rfc4253) · [RFC 4254](https://www.rfc-editor.org/rfc/rfc4254) · [RFC 5656](https://www.rfc-editor.org/rfc/rfc5656) · [RFC 8308](https://www.rfc-editor.org/rfc/rfc8308) · [RFC 8332](https://www.rfc-editor.org/rfc/rfc8332) · [RFC 8709](https://www.rfc-editor.org/rfc/rfc8709) · [RFC 9142](https://www.rfc-editor.org/rfc/rfc9142) · [OpenSSH manual](https://man.openbsd.org/ssh) · [OpenSSH release notes](https://www.openssh.com/releasenotes.html).

### Reverse shells & remote access track

| Chapter | What it covers |
|---|---|
| [Mental model](public/docs/revshell-01-mental-model.md) | Processes, file descriptors, sockets, reverse vs bind direction, payload/listener/handler and detection surfaces |
| [Payload families](public/docs/revshell-02-payload-families.md) | Bash, netcat variants, socat, Python, Perl/Ruby/PHP/Node, PowerShell, OpenSSL and transport trade-offs |
| [Listeners](public/docs/revshell-03-listeners.md) | `nc`, `ncat`, `socat`, `rlwrap`, TLS, bind addresses, `ss`, firewall/NAT, run order and logging |
| [TTY upgrades](public/docs/revshell-04-tty-upgrades.md) | PTY, `pty.spawn`, `script`, `socat pty`, raw mode, Ctrl-Z, `fg`, TERM, rows/cols, signals and detection |
| [Encoding and quoting](public/docs/revshell-05-encoding-quoting.md) | Quoting layers, base64, URL/JSON escaping, PowerShell UTF-16LE, fetch-and-run and TLS transports |
| [Bind shells and NAT](public/docs/revshell-06-bind-shells-nat.md) | Inbound direction, port forwarding, exposure, authentication, Windows and detection |
| [SSH reverse tunnels](public/docs/revshell-07-ssh-reverse-tunnel.md) | `ssh -R`, `GatewayPorts`, `PermitOpen`, forced keys, autossh, relay audit and tunnel-vs-shell |
| [Frameworks and payloads](public/docs/revshell-08-frameworks-payloads.md) | Staged/stageless, shellcode formats, MSFVenom command shapes, handlers, encoders and session privilege |
| [Detection and defense](public/docs/revshell-09-detection-defense.md) | Process ancestry, descriptors, flows, DNS/TLS, auditd/EDR, MITRE mapping, containment and IR |
| [Troubleshooting](public/docs/revshell-10-troubleshooting.md) | Listener, path, capture, execution, descriptors, TTY, transport mismatch and one-change retesting |
| [Reference](public/docs/revshell-11-reference.md) | Payload/listener pairs, encoding, tunnel options, indicators, error strings, RFCs and sources |
| [Reverse shell glossary](public/docs/revshell-glossary.md) | Every reverse-shell term used in the track |

Primary sources: [RFC 9293 — TCP](https://www.rfc-editor.org/rfc/rfc9293) · [RFC 768 — UDP](https://www.rfc-editor.org/rfc/rfc768) · [RFC 4648 — Base64](https://www.rfc-editor.org/rfc/rfc4648) · [RFC 4254 — SSH](https://www.rfc-editor.org/rfc/rfc4254) · [MITRE ATT&CK](https://attack.mitre.org/) · [NIST SP 800-61](https://csrc.nist.gov/pubs/sp/800/61/r2/final) · [NIST SP 800-115](https://csrc.nist.gov/pubs/sp/800/115/final) · [OpenBSD nc](https://man.openbsd.org/nc) · [socat](https://www.dest-unreach.org/socat/doc/socat.html).

### Pentesting track

| Chapter | What it covers |
|---|---|
| [Ethics and scope](public/docs/pentest-01-ethics-scope.md) | Authorisation, rules of engagement, asset allow-lists, cloud approvals, data handling, stop conditions |
| [Methodology and evidence](public/docs/pentest-02-methodology.md) | PTES/OWASP/NIST/ATT&CK, engagement lifecycle, finding states, evidence standard, tiers |
| [Lab and toolchain](public/docs/pentest-03-lab-toolchain.md) | Isolated lab, snapshots, proxy CA, tooling, rate control, evidence capture, cleanup |
| [Networking foundations](public/docs/pentest-04-network-foundations.md) | TCP/IP, IPv6, ARP, routing, NAT, DNS, HTTP, TLS, proxies and load balancers |
| [Recon and OSINT](public/docs/pentest-05-recon-osint.md) | Passive sources, DNS/CT/ASN, code and cloud storage, ownership validation |
| [Scanning and enumeration](public/docs/pentest-06-scanning-enumeration.md) | Host discovery, TCP/UDP, service versions, SMB/LDAP/SNMP/RPC, safe rates |
| [AD foundations](public/docs/pentest-07-ad-foundations.md) | Forests, domains, OUs, trusts, Kerberos, NTLM, LDAP, SMB, ADCS, ACLs, GPO |
| [AD enumeration](public/docs/pentest-08-ad-enumeration.md) | PowerView, BloodHound, Kerberoasting, AS-REP, delegation, ADCS, trusts, attack paths |
| [AD exploitation](public/docs/pentest-09-ad-exploitation.md) | PtH/PtT, relay, ADCS, DCSync, trusts, MSSQL, remote execution, detection and cleanup |
| [Web foundations](public/docs/pentest-10-web-foundations.md) | HTTP methods/status, headers, cookies, same-origin, CORS, CSP, caching, HTTP/2/3 |
| [Web recon](public/docs/pentest-11-web-recon.md) | Crawling, content discovery, JavaScript/source maps, API inventory, WAF fingerprinting |
| [Auth and access control](public/docs/pentest-12-auth-access-control.md) | Sessions, MFA, CSRF, CORS, role matrix, BOLA/BFLA/BOPLA, business logic |
| [Injection](public/docs/pentest-13-injection.md) | SQL/NoSQL, command, SSTI, LDAP/XPath, XXE, deserialization, safe proof |
| [Files and SSRF](public/docs/pentest-14-file-upload-ssrf.md) | Upload validation, traversal/LFI/RFI, SSRF, metadata, open redirect, request smuggling |
| [API foundations](public/docs/pentest-15-api-foundations.md) | REST/SOAP/GraphQL, OpenAPI, auth, BOLA/BFLA/BOPLA, mass assignment, gateways |
| [API fuzzing](public/docs/pentest-16-api-fuzzing.md) | Schema-driven and negative testing, automation, race conditions, business logic |
| [GraphQL](public/docs/pentest-17-graphql.md) | Schema/introspection, resolvers, field auth, injection, batching, DoS controls, CSRF/SSRF |
| [OAuth and OIDC](public/docs/pentest-18-oauth-oidc.md) | Code + PKCE, state/nonce, redirect URI, scopes/claims, BFF, token handler, consent |
| [JWT security](public/docs/pentest-19-jwt.md) | JOSE, validation, algorithm/key handling, kid/jku, claims, replay, revocation |
| [Cloud identity](public/docs/pentest-20-cloud-identity.md) | Entra ID, M365, Azure, app registrations, consent, PIM, managed identity, IMDS |
| [Cloud API surface](public/docs/pentest-21-cloud-api-surface.md) | Public storage, serverless/API gateway, control plane, tenant isolation, cleanup |
| [Linux privesc](public/docs/pentest-22-linux-privesc.md) | Enumeration, SUID/SGID, sudo, capabilities, cron/systemd, containers, credentials |
| [Windows privesc](public/docs/pentest-23-windows-privesc.md) | Services, ACLs, tokens, scheduled tasks, AppLocker/AMSI, credentials, LAPS |
| [Pivoting and OPSEC](public/docs/pentest-24-pivoting-opsec.md) | SSH/SOCKS, Chisel/Ligolo/sshuttle, IPv6, redirectors, scope, detection |
| [Reporting and retest](public/docs/pentest-25-reporting-retest.md) | Finding structure, CVSS 4.0, impact, executive report, retest states, programme metrics |
| [Expert path](public/docs/pentest-26-expert-path.md) | Certifications, labs, specialisations, deliberate practice, research, ethics |
| [Reference](public/docs/pentest-27-reference.md) | Standards, RFCs, tool index, command shapes, evidence checklist, sources |
| [Pentest glossary](public/docs/pentest-glossary.md) | Every pentest term used in the track |

Primary sources: [PTES](http://www.pentest-standard.org/) · [OWASP WSTG](https://owasp.org/www-project-web-security-testing-guide/) · [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x00-header/) · [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) · [NIST SP 800-115](https://csrc.nist.gov/pubs/sp/800/115/final) · [NIST SP 800-61](https://csrc.nist.gov/pubs/sp/800/61/r2/final) · [MITRE ATT&CK](https://attack.mitre.org/) · [CVSS 4.0](https://www.first.org/cvss/v4-0/) · [Black Hat GraphQL](https://nostarch.com/black-hat-graphql) · [Cloud Native Data Security with OAuth](https://www.oreilly.com/library/view/cloud-native-data/9781098164881/).

### Keys, certificates and post-quantum track

| Chapter | What it covers |
|---|---|
| [Cryptographic model](public/docs/keys-01-crypto-model.md) | Guarantees, threat modelling, entropy, CSPRNGs, security levels, AEAD, KDFs, side channels |
| [Asymmetric cryptography](public/docs/keys-02-asymmetric-math.md) | RSA, finite-field DH, ECDSA, EdDSA, X25519, signatures versus key agreement |
| [Key lifecycle](public/docs/keys-03-key-lifecycle.md) | Generation, storage, activation, rotation, revocation, backup, destruction, inventory |
| [Encodings and formats](public/docs/keys-04-encodings-formats.md) | PEM/DER/ASN.1, PKCS#1/#7/#8/#10/#12, SEC1, SPKI, OpenSSH, JWK, conversions |
| [OpenSSH key anatomy](public/docs/keys-05-openssh-key-anatomy.md) | Private container, bcrypt KDF, agent protocol, FIDO2, fingerprints |
| [SSH authentication](public/docs/keys-06-ssh-auth-in-depth.md) | Version exchange, KEXINIT, host-key signature, publickey auth, certificates, rekeying |
| [SSH certificates at scale](public/docs/keys-07-ssh-ca.md) | User/host CAs, principals, critical options, KRL, signing services |
| [X.509 anatomy](public/docs/keys-08-x509-anatomy.md) | TBSCertificate, SAN, KU/EKU, constraints, path validation, CT, revocation |
| [TLS handshake](public/docs/keys-09-tls-handshake.md) | TLS 1.3/1.2 flows, key schedule, CertificateVerify, Finished, PSK/0-RTT, records |
| [PKI operations](public/docs/keys-10-pki-operations.md) | Roots, intermediates, cross-signing, ACME, CT, OCSP, CRLs, lifetime schedule |
| [Creating certificates](public/docs/keys-11-certificate-creation.md) | OpenSSL key/CSR/CA/leaf/chain creation, HAProxy/nginx deployment, live verification |
| [Algorithm selection](public/docs/keys-12-key-algorithms.md) | RSA, ECDSA, EdDSA, X25519, signature schemes, performance, side channels, agility |
| [HSM, TPM, FIDO2 and agents](public/docs/keys-13-hardware-keys.md) | Non-exportable keys, PKCS#11, attestation, agent sockets, recovery |
| [The quantum threat](public/docs/keys-14-quantum-threat.md) | Shor, Grover, harvest-now-decrypt-later, Mosca, separate KEX/signature migrations |
| [PQC algorithms](public/docs/keys-15-pqc-algorithms.md) | ML-KEM, ML-DSA, SLH-DSA, Falcon, hybrids, sizes/performance, what each protects |
| [Post-quantum TLS](public/docs/keys-16-pq-tls.md) | X25519MLKEM768, OpenSSL/HAProxy, client matrix, certificate signature boundary |
| [Post-quantum SSH](public/docs/keys-17-pq-ssh.md) | sntrup761x25519, mlkem768x25519, OpenSSH versions, host-key limits |
| [Post-quantum certificates](public/docs/keys-18-pq-certificates.md) | ML-DSA chains, composites, dual chains, trust-anchor migration, client verification |
| [Rotation and revocation](public/docs/keys-19-rotation-revocation.md) | Overlap, CRL/OCSP/KRL, compromise playbook, revocation testing |
| [Inventory and monitoring](public/docs/keys-20-monitoring-inventory.md) | Discovery, key-scanner metrics, CT/revocation monitoring, drift, ownership |
| [Hardening TLS and SSH](public/docs/keys-21-hardening.md) | Protocols, ciphers, KEX, host keys, certificate hygiene, HAProxy/sshd baselines |
| [Troubleshooting](public/docs/keys-22-troubleshooting.md) | Handshake phases, chain/key mismatch, SNI, SSH errors, PQC negotiation, change control |
| [Reference](public/docs/keys-23-reference.md) | Formats, algorithm sizes, OpenSSL/OpenSSH commands, policy tables, RFCs/NIST |
| [Keys and PQC glossary](public/docs/keys-glossary.md) | Every term used in the track, with short operational definitions |

Primary sources: [NIST SP 800-57](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final) · [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/ipd) · [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) · [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) · [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) · [RFC 5280](https://www.rfc-editor.org/rfc/rfc5280) · [RFC 8446](https://www.rfc-editor.org/rfc/rfc8446) · [RFC 4253](https://www.rfc-editor.org/rfc/rfc4253) · [RFC 8555](https://www.rfc-editor.org/rfc/rfc8555) · [OpenSSH post-quantum](https://www.openssh.com/pq.html) · [key-scanner](https://github.com/RogerBergling/key-scanner).

### IPv4 & IPv6 track

| Chapter | What it covers |
|---|---|
| [The network model](public/docs/net-01-mental-model.md) | Layers, encapsulation, frames versus packets, control/data plane, MTU and failure domains |
| [IPv4 header](public/docs/net-02-ipv4-header.md) | Fields, TTL, options, fragmentation, DF/PMTUD, MSS and capture reading |
| [IPv4 addressing](public/docs/net-03-ipv4-addressing.md) | CIDR, masks, wildcards, private/special ranges, /31, /32 and on-link decisions |
| [IPv4 subnetting](public/docs/net-04-subnetting.md) | Block sizes, worked examples, VLSM, summarisation and allocation policy |
| [Routing and longest prefix](public/docs/net-05-routing.md) | RIB/FIB, connected/static/dynamic, metrics, policy routing, VRF, ECMP and asymmetry |
| [ARP and neighbour discovery](public/docs/net-06-arp.md) | ARP cache, gratuitous/proxy ARP, NDP, DAD, RAs and L2 troubleshooting |
| [NAT foundations](public/docs/net-07-nat-foundations.md) | SNAT, DNAT, PAT, conntrack, hook order and what NAT breaks |
| [Source NAT](public/docs/net-08-source-nat.md) | SNAT/masquerade, port allocation, return paths, CGNAT, hairpin and logging |
| [Destination NAT](public/docs/net-09-destination-nat.md) | Port forwarding, VIPs, firewall tuples, hairpin, ALGs and DNAT troubleshooting |
| [NAT troubleshooting](public/docs/net-10-nat-troubleshooting.md) | Conntrack, asymmetry, MTU/PMTUD, checksums, ALGs, port exhaustion and captures |
| [IPv6 header](public/docs/net-11-ipv6-header.md) | Fixed header, extension chain, flow label, source-only fragmentation and 1280 MTU |
| [IPv6 addressing](public/docs/net-12-ipv6-addressing.md) | Notation, GUA/ULA/link-local/multicast, IIDs, SLAAC versus DHCPv6 and anycast |
| [IPv6 subnetting](public/docs/net-13-ipv6-subnetting.md) | Nibble boundaries, /48-/56-/64 plans, /127, summarisation and renumbering |
| [IPv6 NDP and SLAAC](public/docs/net-14-ipv6-ndp.md) | RS/RA/NS/NA, flags, timers, DAD, first-hop selection and first-hop security |
| [IPv6 routing](public/docs/net-15-ipv6-routing.md) | Link-local next hops, OSPFv3/IS-IS/BGP, anycast, ECMP and source selection |
| [IPv6 firewalling](public/docs/net-16-ipv6-firewalling.md) | Essential ICMPv6, extension headers, RA Guard, ND inspection and policy |
| [Dual stack](public/docs/net-17-dual-stack.md) | RFC 6724, Happy Eyeballs, A/AAAA steering, service parity and migration |
| [IPv6 transition](public/docs/net-18-ipv6-transition.md) | NAT64/DNS64, 464XLAT, DS-Lite, 6rd, deprecated tunnels and troubleshooting |
| [IPv4 versus IPv6](public/docs/net-19-ipv4-vs-ipv6.md) | Side-by-side differences across headers, discovery, NAT, routing and operations |
| [Using the IP calculator](public/docs/net-20-ip-calculator.md) | Worked IPv4/IPv6 examples, verification tools and calculator limits |
| [Packet-level troubleshooting](public/docs/net-21-troubleshooting.md) | Evidence ladder, dual-side captures, MTU, NAT, DNS and change control |
| [Network reference](public/docs/net-22-reference.md) | Special ranges, prefix tables, protocol/ICMP types, commands and RFC index |
| [IPv4 and IPv6 glossary](public/docs/net-glossary.md) | Every addressing, routing, NAT, security and operational term used in the track |

The interactive [IPv4/IPv6 calculator](public/docs/net-20-ip-calculator.md) is at [`#/ipcalc`](#/ipcalc): network/broadcast, usable range, mask/wildcard, special-range classification, binary/expanded view and subnet split tables.

Primary sources: [RFC 791](https://www.rfc-editor.org/rfc/rfc791) · [RFC 8200](https://www.rfc-editor.org/rfc/rfc8200) · [RFC 4291](https://www.rfc-editor.org/rfc/rfc4291) · [RFC 4861](https://www.rfc-editor.org/rfc/rfc4861) · [RFC 3022](https://www.rfc-editor.org/rfc/rfc3022) · [RFC 4787](https://www.rfc-editor.org/rfc/rfc4787) · [RFC 4890](https://www.rfc-editor.org/rfc/rfc4890) · [RFC 6146](https://www.rfc-editor.org/rfc/rfc6146) · [RFC 8305](https://www.rfc-editor.org/rfc/rfc8305).

The Markdown is the single source of truth: the site fetches and renders the same files you read on GitHub.

---

## Project structure

```
Learning/
├── .github/workflows/
│   ├── ci.yml                   Static checks, HTTP smoke test + JS syntax
│   └── docker-publish.yml       Build + push the image to GHCR on every push
├── .github/dependabot.yml       Monthly updates for actions + base image
├── public/
│   ├── index.html               App shell and navigation
│   ├── assets/
│   │   ├── css/app.css           Design system, simulator, responsive, print
│   │   └── js/
│   │       ├── app.js            Hash router, theme, doc loader
│   │       ├── content.js        Topics, chapters, categories and paths
│   │       ├── markdown.js       Dependency-free Markdown renderer + TOC
│   │       ├── progress.js       Local-only chapter/quiz progress
│   │       ├── quiz-data.js      Quiz questions, answers and explanations
│   │       ├── search.js         Full-text chapter index and structured site search
│   │       ├── site-search.js    Header search dialog and keyboard navigation
│   │       ├── tokens.js         Simulated JWTs, stores, token kinds
│   │       ├── ui.js             Icons, toast, helpers
│   │       ├── version.js        Build metadata + local clock formatting
│   │       ├── pages/            Home, topic, learn, list, simulator, quiz, IP calculator, compare, selftest
│   │       ├── scenarios/        127 scenario definitions + helpers
│   │       └── sim/              Layout geometry + the animation player
│   ├── version.json              Local fallback; overwritten by Docker build
│   └── docs/                     One hundred and sixty-three Markdown chapters across eleven tracks
├── scripts/
│   ├── verify.py                 Dependency-free static registry/link checks
│   └── smoke.py                  Starts start.py and checks real HTTP responses
├── docs/screenshots/             README screenshots from the running site
├── Dockerfile                    Container image (Python static server)
├── .dockerignore                 Keeps the build context small
├── compose.yaml                  Compose stack with explicit pull/recreate updates
├── start.py                     Python stdlib server (primary launcher)
├── start.sh                     Linux/macOS launcher
├── start.bat                    Windows launcher
├── server.mjs                   Optional Node launcher
├── package.json                 `npm start` (type: module, no dependencies)
├── CONTRIBUTING.md              Scenario, chapter and launcher conventions
├── LICENSE                       MIT license
└── README.md
```

No bundler, no framework, no runtime dependency. The browser loads ES modules directly.

---

## How the simulation works

- A fixed **1000 × 600** virtual topology per scenario layout (`onegate`, `docker`, `git`, `haproxy`, `esxtop`, `bind`, `net`, `ssh`, `revshell`, `pentest`, `keys`). Nodes are HTML positioned in percentages; wires are SVG paths in the same coordinate space.
- A scenario is plain data: `{ id, topic, layout, title, category, level, minutes, summary, nodes, nodeLabels, initial, variants, steps, notes, config, pitfalls }`.
- A step is `{ from, to, badge, detail, channel, http, vault, tags }`.
- The vault is recomputed from `initial` plus every step's `vault` operations (`add`, `del`, `clearStore`), so it is always consistent with the current step.
- JWT values are built with a fake signature but real base64url header/payload, so the inspector can decode them.
- The **token journey** table is generated from the same vault operations.

To add a scenario, create a file in `public/assets/js/scenarios/`, export the object, and register it in `scenarios/index.js`. Add a `topic`, a `layout`, a flow line, a top-level `tags` array and, if you like, a chapter link. Run [Self-check](#/selftest) to validate the data.

---

## Verification

- **Static checks** (`python3 scripts/verify.py`) validate the document and scenario registries, quiz data, internal links, actors, token stores, assets, search wiring, packaging metadata and server headers without a browser.
- **Smoke test** (`python3 scripts/smoke.py`) starts the real `start.py` launcher on a free port and checks the app shell, ES modules, Markdown, known SPA routes, unknown-path 404s, dot-segment traversal paths, `HEAD`, `OPTIONS`, `POST`, the `Server` header and security headers.
- **Self-check** (`#/selftest`) validates scenario shape, actor IDs, channels, vault operations, token kinds, Markdown rendering and every doc fetch at runtime. It should report 100%.
- **curl** the routes: `/`, `/assets/js/app.js`, `/docs/01-architecture.md`, `/version.json`, `/sim/bff-login` should be 200; `/.git/config`, `/admin` and `/server` should be 404.
- Browser check: open `#/`, `#/topic/onegate`, `#/topic/docker`, `#/topic/git`, `#/topic/haproxy`, `#/topic/esxtop`, `#/topic/bind`, `#/topic/net`, `#/topic/ssh`, `#/topic/revshell`, `#/topic/pentest`, `#/topic/keys`, `#/learn/haproxy-07-operations-upgrades`, `#/learn/esxtop-08-triage-reporting`, `#/learn/ssh-10-troubleshooting`, `#/learn/revshell-10-troubleshooting`, `#/learn/pentest-25-reporting-retest`, `#/learn/keys-21-hardening`, `#/learn/net-21-troubleshooting`, `#/sim/haproxy-https-request`, `#/sim/esxtop-batch-capture`, `#/sim/ssh-first-connection`, `#/sim/ssh-reverse-tunnel`, `#/sim/revshell-reverse-callback`, `#/sim/revshell-detect-respond`, `#/sim/pentest-engagement-scope`, `#/sim/pentest-ad-enum`, `#/sim/pentest-api-bola`, `#/sim/keys-entropy-keygen`, `#/sim/keys-tls-pq`, `#/sim/keys-ssh-pq`, `#/sim/net-ipv4-packet-journey`, `#/sim/net-source-nat`, `#/sim/net-ipv6-slaac`, `#/sim/net-nat64`, `#/ipcalc`, `#/compare`, `#/quiz/haproxy`, `#/quiz/esxtop`, `#/quiz/ssh`, `#/quiz/revshell`, `#/quiz/pentest`, `#/quiz/keys`, `#/quiz/net`, `#/glossary`, `#/selftest`.

Both checks use only the Python standard library and run in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on every push and pull request. The optional Node launcher is syntax-checked and smoke-tested separately.

If a chapter 404s, make sure you are serving `public/` (the launcher does) rather than opening `index.html` from disk.

---

## Notes and disclaimers

- **Everything is simulated.** Tokens, images, commits, container IDs, registry digests, hosts, captures, performance counters, SSH keys, certificates, handshakes, IP packets, routes, NAT state, shells, listeners and network flows are illustrative. There are no third-party requests and no real infrastructure is touched; the app only fetches its own same-origin docs and `version.json`.
- **Docker, Git and ESXtop examples are teaching paths.** Container names, ports, images, commits, hosts, captures and counter values are deliberately simple. Verify commands against your Docker/Compose, Git and ESXi versions before running them on a real host.
- **The Git track scope is informed by [`RogerBergling/git-create`](https://github.com/RogerBergling/git-create)**, a safe menu-driven Git/GitHub assistant. This lab teaches the concepts and safety decisions; the tool itself is not required.
- **Endpoint paths are illustrative.** Examples use `/mg-local/portal/...`, `/bff/login`, `/rp/callback`, `ONEGATE_BFF` and `X-CSRFTOKEN`. The Administration Manual names only `/mg-local/(realm)/bff/logout` and `/mg-local/(realm)/bff/accessToken`; the rest are examples. Real deployments generate their own paths, cookie names and menu labels; confirm them in your environment.
- **Menu names follow the OneGate Administration Manual.** The core objects are Local Providers, Realm Settings, Remote Clients, Remote Providers, RP Authentication, Backend For Frontend, Attribute Sources, Remote/Local Service Providers, Remote IDPs, Attribute Profiles, Access Control Lists (ACL), the Virtual Host Selector and Activate Changes. Labels can differ slightly between versions.
- **OpenID Federation is standards-based.** The OneGate Administration Manual does not document entity statements, trust anchors, trust chains or automatic registration. The new simulation and chapter explain OpenID Federation 1.0 as a standard, not as a claimed OneGate feature. Verify support in your version.
- **The manual is authoritative; generic OIDC is background.** The manual does not document the client-credentials grant, a token introspection endpoint, token revocation, OIDC back-channel logout, a public-client `none` auth method, a consent screen/policy, or a “PKCE required” switch. Where the lab uses one of these, it is labelled as generic OAuth/OIDC and marked “verify in your deployment”.
- **Earlier versions of this lab used “JVAP”.** That term does not appear in the manual. The feature is **Attribute Sources**; a REST source calls the **User Attribute API** contract. The lab now uses the manual’s terminology.
- **Checked against the vendor manual.** This edition was reviewed against the **OneGate Administration Manual**; the PDF is kept locally for reference and is not redistributed in the repository.
- **The HAProxy track scope is informed by [`RogerBergling/haproxy-gui`](https://github.com/RogerBergling/haproxy-gui)**, a local-first HAProxy configuration workbench. This lab teaches and simulates the concepts; it deliberately excludes the workbench editor and active debug console.
- **HAProxy is a registered trademark of HAProxy Technologies.** This lab is unofficial and is not affiliated with or endorsed by HAProxy Technologies. The HAProxy track is a teaching model, not a config editor, live debugger, deployment tool or replacement for `haproxy -c` and the official configuration manual.
- **The ESXtop track is simulation-only.** It does not connect to an ESXi host, run esxtop, collect a real capture, or change a VM. Every host, world, capture and counter is modeled. Counter semantics and thresholds are based on Broadcom/VMware documentation and Yellow Bricks field guidance; verify against your exact ESXi build. ESXi, ESXtop and VMware are trademarks of Broadcom. This lab is unofficial and not affiliated with Broadcom.
- **The BIND track is simulation-only.** It does not bind port 53, run `named`, send DNS queries, transfer zones or change real DNS. Every zone, key, signature, TSIG secret and answer is modeled with documentation values. Validate real deployments with the exact BIND tools (`named-checkconf -z`, `named-checkzone`, `dig`, `delv`, `named-checkds`) and a staged rollback. BIND is developed by Internet Systems Consortium; this lab is unofficial and not affiliated with or endorsed by ISC.
- **The BIND track scope is informed by [`RogerBergling/bind-gui`](https://github.com/RogerBergling/bind-gui)**, a local-first BIND configuration workbench. This lab teaches the concepts and simulations; the workbench itself is not required and no configuration file is imported into the browser here.
- **The SSH track is simulation-only.** It does not contact sshd, generate or load a real key, open a tunnel or change a server. Every key, fingerprint, certificate, session and forwarding path is modeled with documentation values. Validate real deployments with the exact OpenSSH version (`ssh -G`, `sshd -t`, `sshd -T`, `ssh -vvv`) and a tested rollback. OpenSSH is developed by the OpenBSD project; this lab is unofficial and not affiliated with or endorsed by it.
- **The SSH track scope is informed by [`RogerBergling/ssh`](https://github.com/RogerBergling/ssh)**, a browser-only SSH config and tunnel studio. This lab teaches the concepts; the tool itself is not required, and no real key or config is imported into this site.
- **The reverse-shell track is simulation-only and defensive.** It does not generate, execute or deliver a payload; it does not open a listener, contact a target or change a host. Every address is from a documentation range. The examples exist to explain the mechanism, the listener/TTY/transport requirements and the detection evidence. Use this material only on systems you own or have explicit written permission to test; encoding, frameworks and tunnels do not grant authorization.
- **The reverse-shell track scope is informed by [`RogerBergling/reverse-shell`](https://github.com/RogerBergling/reverse-shell)**, a local-first payload and reverse-tunnel workbench. This lab explains and simulates the concepts; the workbench is not required and no payload is executed here.
- **The pentest track is simulation-only and defensive.** It does not scan, exploit, pivot, contact a target or change a cloud tenant. Every scope, account, credential, finding, host and token is fictional. The track is built from the local knowledge corpus and the three methodology playbooks in the [Pentest Workbench](https://github.com/RogerBergling/pentest); it is for written-authorization testing, evidence and remediation, not for unauthorised activity.
- **The pentest track scope is informed by [`RogerBergling/pentest`](https://github.com/RogerBergling/pentest)**, a local-first case-file, methodology and reporting workbench. The workbench never scans or contacts a target; this lab teaches the concepts and simulations.
- **Pentest track sources.** The track synthesizes the local knowledge corpus — PWK 2.0, WEB-200, Hacking Enterprises 2025, OWASP API Security material, Curity/Nordic APIs OAuth and JWT references, Black Hat GraphQL and the Notes command corpus — together with the Web & API, Network and Microsoft Cloud methodology tracks in the Pentest Workbench. It is a new curriculum, not a reproduction of those works, and reflects their 2020–2025 editions.
- **The keys/PQC track is simulation-only.** It does not generate real keys, create or sign certificates, contact a CA, load an HSM, run a handshake or scan an endpoint. Every key, fingerprint, certificate, serial, handshake and scan result is documentation data. Validate real deployments with the exact OpenSSL/OpenSSH versions (`openssl version`, `ssh -V`, `sshd -t`, `openssl s_client`, `openssl verify`) and a tested rollback.
- **The keys/PQC track scope is informed by [`RogerBergling/key-scanner`](https://github.com/RogerBergling/key-scanner)**, an offline-first TLS/SSH future-readiness scanner with hybrid post-quantum checks and remediation guidance. This lab teaches the concepts and simulations; the scanner is not required, and no private key or scan target is imported into the site.
- **Post-quantum support changes quickly.** Hybrid group names, OpenSSH versions, CA support and the CA/Browser Forum lifetime schedule are stated as of the track’s sources; verify the current standards, library and CA documentation before deployment.
- **The IPv4/IPv6 track is simulation-only.** It does not send packets, query devices, change routes/NAT or scan networks. Every address, route, NAT state, capture and counter is documentation data. The IP calculator runs entirely in the browser and never transmits the input.
- Reverse-shell and SSH techniques can be dual-use. The lab presents them for education, defensive engineering and authorized testing. It is not a C2, exploitation framework, evasion suite or persistence tool, and it is not a substitute for a professional penetration test and written authorization.
- The lab is an unofficial study aid, not affiliated with the vendor. It is not a substitute for the product documentation or a security review.
- No analytics, no external fonts, no CDN, no cookies. Chapter and quiz progress is stored in this browser's `localStorage` and never leaves the machine.

---

## License / use

Released under the [MIT License](LICENSE).

Use it for training, onboarding and design reviews. If you adapt it, keep the “simulated, not real credentials” warning visible — the whole point is to learn where tokens go without putting real ones anywhere.

---

## Development note

This project was developed with AI assistance and human review. The maintainer
defines the requirements, threat model, edge cases and acceptance criteria; AI
helps write and refactor code; the maintainer tests, breaks and verifies it.
The software is provided as-is, without warranty. See
[How this was built](https://apps.bergling.net/how-this-was-built/) for the
longer explanation.
