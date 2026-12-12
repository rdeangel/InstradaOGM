# Changelog

[⬆️ Back to Documentation Home](docs/DOCUMENTATION_INDEX.md)

## Overview

All notable changes to the InstradaOGM project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]
## [2.0.1] - 2026-12-12

### Fixed
- With `ALLOW_HTTP=false`, server actions no longer fail because the app's internal calls to its own API were redirected to HTTPS. The redirect now skips requests sent to loopback or to the `INTERNAL_APP_URL` host. Set `INTERNAL_APP_URL` to `localhost` or a Docker service name, not a LAN IP or public hostname, because browsers using that host would also skip the redirect and could reach the app over plain HTTP. Details: `docs/SETUP/ENVIRONMENT_SETUP_GUIDE.md`.

### 🐛 Bug Fixes
- fix(middleware): skip HTTPS redirect for internal server-action calls ([1342cf8](https://github.com/rdeangel/InstradaOGM/commit/1342cf8))

### 📚 Documentation
- docs(changelog): add 2.0.1 notes under Unreleased ([8e166e3](https://github.com/rdeangel/InstradaOGM/commit/8e166e3))

### 📝 Chore
- chore: prepare release v2.0.1 ([779e441](https://github.com/rdeangel/InstradaOGM/commit/779e441))

## [2.0.0] - 2026-11-15

### Security
- **Upgrade — reverse proxies and client IP.** The app only trusts `X-Forwarded-For` / `X-Real-IP` / `X-Forwarded-Host` from addresses in `TRUSTED_PROXY_CIDRS`. Unset uses an automatic list (loopback outside Docker; inside Docker, the container's own networks **except** the gateway). If nginx, Caddy, Nginx Proxy Manager, or another reverse proxy runs on the Docker host or on a **different machine** and forwards to the published app port, set `TRUSTED_PROXY_CIDRS` to the proxy address **the app sees** before or right after upgrading. The container log prints the exact value when headers are ignored (`Proxy headers from untrusted peer … set TRUSTED_PROXY_CIDRS=<ip>/32`). Without that setting, every visitor looks like the proxy: self-service shows the wrong IP, own-device access fails, and login lockouts share one IP ceiling. Direct LAN access to `:3000` is unchanged. Details: `docs/CONFIGURATION/CONFIGURATION_INDEX.md`, `docs/CONFIGURATION/NGINX-PROXY-SETTINGS.md`, `docs/CONFIGURATION/CADDY-PROXY-SETTINGS.md`.
- Security updates to bundled libraries. Updated the web framework, sign-in library, and email library to versions that fix publicly reported security issues. Removed several unused libraries. No configuration changes are needed. Rebuild or pull the new image. If someone was halfway through signing in with an external provider during the upgrade, they may need to click "Sign in" again.
- API keys now look like `<id>_<secret>` and are checked much faster. Keys created before this version still work, but their first use after each restart is rate-limited per address (HTTP 429 `Legacy API key lookup limited` if exceeded). The account page marks them as legacy. Create a new key, update your scripts, then delete the old one. Limits are kept in memory per app process.
- Login redirects are origin-checked. A `callbackUrl` that points at another site, a protocol-relative URL (`//evil.com`), or a DNS name that looks like a private IP now lands on `NEXTAUTH_URL`. Redirects to localhost and private IPv4 addresses still work unless you set `AUTH_ALLOW_PRIVATE_REDIRECTS=false`. Redirects to a `10.x` LAN IP now work (they previously fell back to the base URL).
- `/api/admin/provider-display-names` requires an ADMIN or SUPER_ADMIN session or API key (HTTP 401 anonymous, HTTP 403 other signed-in roles).
- `/api/health` no longer includes a `version` field. When the database is down it returns HTTP 503 with `error: "database unavailable"` and does not include driver text.
- Missing, weak, or example `NEXTAUTH_SECRET` and `BACKUP_ENCRYPTION_SECRET_KEY` values log a `SECURITY:` warning at startup and show an alert on the System Summary tab. Example env files use non-working `REPLACE_ME_…` placeholders. Generate real values with `openssl rand -base64 32` and `openssl rand -hex 32`.
- Browser writes from other sites are now rejected. Cookie-session `POST`/`PUT`/`PATCH`/`DELETE` to `/api/*` must be same-origin (`Sec-Fetch-Site`) or send an `Origin` that matches `Host`, a trusted `X-Forwarded-Host`, or the host in `NEXTAUTH_URL`. If a reverse proxy rewrites the `Host` header, also send `X-Forwarded-Host` (and set `TRUSTED_PROXY_CIDRS`), or set `NEXTAUTH_URL` to the URL users type. As a last resort, set `CSRF_PROTECTION=false` and report it. `X-Forwarded-Host` from untrusted peers is ignored.
- Changing your email, password or username now requires your current password (or an authenticator code). The Profile page has a new **Current Password** field. API keys can no longer change a password, email or username through `PUT /api/account/update-profile` (HTTP 403). Name-only updates still work for API keys and SSO users. Changing your password there now signs you out everywhere and disables your API keys, the same as `/api/account/set-password`. Changing your email marks it unverified.
- SSO sign-in no longer links automatically to an existing local account that has two-factor authentication turned on, or whose owner changed its email and has not verified it yet. Those users see "Account Link Required" (`OidcLinkRequired`) and can sign in with their local password instead. Verifying the new email lifts the second restriction. Accounts already linked to SSO are not affected. The IdP's `email_verified` claim is still not required.
- Self-service device management can now only assign devices to the same host groups anonymous visitors can see. Assignments to hidden or globally disabled groups are rejected (HTTP 403), for single and batch assign alike; admins and explicit `*` permission are unchanged. Group-management state that cannot be verified now fails closed with HTTP 503 in host-group assignment, DHCP reservations and the VPN safe restart, instead of allowing the action. `includeDisabled=true` on the network groups list is now honored for admins only.
- The cross-site write check now also applies to API requests without a session cookie (for example, tools posting to `/api/*` from servers or other sites). Public `/api/auth/*` routes and requests carrying an API-key header remain exempt.
- Two-factor accounts no longer get their failed-login counter reset by entering only a correct password. The counter now clears when the authenticator (or backup) code step succeeds, when a forced password change completes, or for accounts without two-factor as before. The forced password-change page is rate-limited like sign-in: repeated wrong current-password or code attempts return HTTP 429 with `Retry-After`.
- Completing a password reset now enforces the minimum password length (`AUTH_PASSWORD_MIN_LENGTH`, default 8), rejects oversized input, and signs the account out of all sessions. API keys stay enabled after a reset.
- `/api/opnsense/aliases/{uuid}` (read, edit, delete a host alias, and add or remove an IP in a network group) now requires an ADMIN or SUPER_ADMIN session or API key (HTTP 401 anonymous, HTTP 403 other roles). Before, any signed-in account could change any alias or group membership. The UUID and IP address are validated (HTTP 400). Self-service and device pages use `/api/opnsense/host-group-management`, which applies per-device permissions. The self-service "remove from group" action now uses it too.
- DHCP reservations: a USER account can delete only reservations for IP addresses it may manage (the same rule as creating one). Bulk delete is limited to ADMIN/SUPER_ADMIN (HTTP 403). The reservation lookup no longer shows a USER the reserved MAC address and vendor of devices they can't manage. Conflict flags are still returned.
- Turning on two-factor authentication now needs your current password together with the first authenticator code. Regenerating backup codes also needs your password. API keys can no longer set up 2FA or regenerate backup codes (HTTP 403). Starting 2FA setup on an account that already has 2FA is refused, so setup can no longer silently replace or switch off an existing authenticator. For accounts with a password, the confirmation for changing your email, username, or password and for turning 2FA off is now always the current password. An authenticator or backup code alone is no longer accepted. Accounts without a password (SSO-only) still confirm with an authenticator code or a recent sign-in. The unused endpoints POST /api/auth/2fa/enable and POST /api/auth/2fa were removed.
- Self-registration no longer marks the e-mail address as verified. SSO sign-in will not automatically link to a self-registered account until its owner has verified the address through the verification e-mail (`/api/auth/resend-verification`). Until then, a matching SSO sign-in shows "Account Link Required". Accounts created by an admin and existing SSO links are unchanged. This only matters when public registration is enabled (off by default). If you had registration enabled, review self-registered accounts created before this release.

### Fixed
- The first admin is created from `INITIAL_ADMIN_PASSWORD`, or a random password printed once in the logs. **The container now exits if database seeding fails** (for example a DB blip at startup, or two replicas seeding an empty DB at once); check the logs and restart. On the next start the seed is skipped because the admin already exists.
- OPNsense HTTPS no longer turns off certificate checks for the whole process. A self-signed firewall needs `OPNSENSE_CA_CERT` (a PEM or a file path). `SKIP_SSL_VERIFICATION=true` still skips checks for OPNsense only, and only when you set it.
- OPNsense responses that are not JSON (for example a captive-portal page or a proxy error page returned with status 200) are now treated as errors instead of silently counted as success. Empty successful responses are still treated as success.
- Host alias reconfigure failures: `/api/opnsense/host-alias-management` (POST, PUT, DELETE) now returns HTTP 500 (`success: false`) when an alias write succeeds in OPNsense but firewall reconfiguration fails (replacing former 207 Multi-Status responses). POST returns the created `uuid` alongside the error, and DELETE directs administrators to apply changes in OPNsense (Firewall > Aliases).
- Kea DHCP reservations: creating, deleting, or bulk-deleting reservations via `/api/opnsense/dhcp` now automatically triggers `/api/kea/service/reconfigure`. If Kea reconfiguration fails, the API returns HTTP 500 with guidance to apply changes in OPNsense (Services > Kea DHCP) and records a `DHCP_RESERVATION_APPLY_FAILURE` audit event. Reservation descriptions are sanitized (newlines and control characters collapsed to spaces, capped at 255 characters).
- Safe restart and VPN service controls: `/api/vpn/safe-restart` validates WireGuard client state (rejecting disabled clients with HTTP 403, already-connected clients with HTTP 403, and missing clients with HTTP 404). OpenVPN, WireGuard, and IPsec restart failures return HTTP 500 without leaking upstream internal error messages. `/api/opnsense/openvpn-service/restart` supports WireGuard client restart with prerequisite validation (400 if client is disabled, 404 if missing, 500 on failure).
- IPsec identifiers and byte counters: unified IPsec session resolution on canonical `ikeid` with fallback to `name`. Fixed an issue in `/api/admin/system-summary` where IPsec received and transmitted byte counters remained 0 B due to matching on description instead of connection identifier.
- Alias descriptions: alias descriptions sent to OPNsense via `addAliasItem` and `setAliasItem` are sanitized to strip null/control characters and newlines, trimmed, and capped at 255 characters to prevent upstream payload rejection.

### Changed
- Normalized all upstream OPNsense API endpoints to snake_case (`add_item`, `set_item`, `del_item`, `find_references`, `list_network_aliases`, `get_table_size`, `search_sessions`, `toggle_client`) to align with OPNsense 25.7+ least-privilege ACL requirements.
- Postgres in Docker Compose is no longer reachable on the host port; connect with `docker compose exec`. The Traefik stack no longer publishes the app on port 3000 or a dashboard on port 8080. Traefik is pinned to v3.7.13. The plain stack still publishes the app on port 3000.
- New local and SSO accounts are never made super-admin automatically. Use the seeded `admin` account (`INITIAL_ADMIN_PASSWORD`, or the generated password printed once in the logs). If the user table is empty, re-run `npm run prisma:seed` or restart the container.
- `scripts/backup_manager.sh` destination paths expand a leading `~` and `$HOME` only. Other `$VAR` in the destination is no longer expanded. Verbose and dry-run logs no longer print SMTP passwords or API bearer tokens.

### ⚠️ Breaking Changes
- feat(api)!: enforce per-device/per-group permission checks ([652c778](https://github.com/rdeangel/InstradaOGM/commit/652c778))

### 🔒 Security
- fix(security): gate password reset and login links on local login flag ([22cd23c](https://github.com/rdeangel/InstradaOGM/commit/22cd23c))
- feat(security): restrict profile updates to name, split dev image tags ([c605955](https://github.com/rdeangel/InstradaOGM/commit/c605955))
- feat(security): harden 2FA enrolment, DHCP ownership and add branch CI builds for GHCR ([97e6dab](https://github.com/rdeangel/InstradaOGM/commit/97e6dab))
- feat(security): tighten CSRF scope, preserve 2FA lockout, throttle forced password change ([bed9da7](https://github.com/rdeangel/InstradaOGM/commit/bed9da7))
- feat(security): restrict self-service target groups, fail closed on unmanaged checks ([647b814](https://github.com/rdeangel/InstradaOGM/commit/647b814))
- feat(security): require re-auth for sensitive profile changes, restrict OIDC auto-link ([09c2bae](https://github.com/rdeangel/InstradaOGM/commit/09c2bae))
- feat(security): Origin/Sec-Fetch-Site CSRF check for cookie-session API writes ([68721ab](https://github.com/rdeangel/InstradaOGM/commit/68721ab))
- feat(security): warn on placeholder secrets ([4dd8497](https://github.com/rdeangel/InstradaOGM/commit/4dd8497))
- fix(security): load xff-guard in prebuilt package and systemd ([b8aa065](https://github.com/rdeangel/InstradaOGM/commit/b8aa065))
- fix(security): xff-guard CJS lint and getClientIp NODE_ENV stubs ([df847d7](https://github.com/rdeangel/InstradaOGM/commit/df847d7))
- fix(security): self-service gate before fail-open block in VPN safe-restart ([efe31de](https://github.com/rdeangel/InstradaOGM/commit/efe31de))
- fix(security): Traefik trusts no LAN forwarded headers by default ([22d4635](https://github.com/rdeangel/InstradaOGM/commit/22d4635))
- fix(security): HTTPS redirect uses Host, never X-Forwarded-For ([5b178cc](https://github.com/rdeangel/InstradaOGM/commit/5b178cc))
- feat(security): trusted-proxy guard and single client-IP source ([4165f74](https://github.com/rdeangel/InstradaOGM/commit/4165f74))
- fix(security): look up password reset by indexed SHA-256 token hash ([9e33e8f](https://github.com/rdeangel/InstradaOGM/commit/9e33e8f))
- feat(security): bind re-auth and JWT revoke to sign-in authTime ([b361e4e](https://github.com/rdeangel/InstradaOGM/commit/b361e4e))
- feat(security): harden account-takeover paths and seed admin ([b56298b](https://github.com/rdeangel/InstradaOGM/commit/b56298b))
- feat(security): gate anonymous self-service APIs and fail closed on unmanaged checks ([b6cafe4](https://github.com/rdeangel/InstradaOGM/commit/b6cafe4))
- fix(security): reject non-string IPs and tighten host/path guards ([8174795](https://github.com/rdeangel/InstradaOGM/commit/8174795))
- fix(security): validate IPs and OPNsense ids; drop ip neigh shell ([9828ef3](https://github.com/rdeangel/InstradaOGM/commit/9828ef3))
- fix(security): treat ADMIN/SUPER_ADMIN as alias-permission wildcard (D2) ([b66ab5d](https://github.com/rdeangel/InstradaOGM/commit/b66ab5d))

### ✨ Features
- feat(schedules): per-alias schedule buttons on Device/Network cards ([2708c84](https://github.com/rdeangel/InstradaOGM/commit/2708c84))
- feat(opnsense): description sanitizer + reconfigure failure guards ([37fb045](https://github.com/rdeangel/InstradaOGM/commit/37fb045))
- feat(dhcp): add confirmation dialog before deleting reservations ([c7ce5d8](https://github.com/rdeangel/InstradaOGM/commit/c7ce5d8))
- feat(install): add --package option to install from local archive ([e6b5d7a](https://github.com/rdeangel/InstradaOGM/commit/e6b5d7a))
- feat(api-keys): issue prefixed keys and flag legacy ones ([8afb7fb](https://github.com/rdeangel/InstradaOGM/commit/8afb7fb))
- feat(api-keys): add a unique key prefix column ([1b85fd4](https://github.com/rdeangel/InstradaOGM/commit/1b85fd4))
- feat(auth): rate-limit password reset requests ([4bcd8d6](https://github.com/rdeangel/InstradaOGM/commit/4bcd8d6))
- feat(auth): share login lockout with the password-change check ([57959fa](https://github.com/rdeangel/InstradaOGM/commit/57959fa))
- feat(auth): throttle credential failures in authorize ([342b1c1](https://github.com/rdeangel/InstradaOGM/commit/342b1c1))
- feat(auth): add in-memory login and reset counters ([742292d](https://github.com/rdeangel/InstradaOGM/commit/742292d))
- feat(backup): add name/path guard and argv process helper ([107a9b7](https://github.com/rdeangel/InstradaOGM/commit/107a9b7))
- feat(schedules): add run-in delay for ONCE schedules ([5ca1160](https://github.com/rdeangel/InstradaOGM/commit/5ca1160))
- feat(schedules): add duplicate schedule endpoint and list action ([5dfe442](https://github.com/rdeangel/InstradaOGM/commit/5dfe442))
- feat(ui): add TimeInput component with shared HH:MM parsing ([7adec7d](https://github.com/rdeangel/InstradaOGM/commit/7adec7d))
- feat(ui): implement robust device detail refreshing ([207279c](https://github.com/rdeangel/InstradaOGM/commit/207279c))
- feat: implement server-side hidden network alias filtering and local UI state synchronization ([b5c2de5](https://github.com/rdeangel/InstradaOGM/commit/b5c2de5))

### 🐛 Bug Fixes
- fix(ui): keep admin table action buttons on a single row ([94e3f46](https://github.com/rdeangel/InstradaOGM/commit/94e3f46))
- fix(opnsense): final-review hardening - first-toggle guard, id assert, alias reconfigure messages, POST uuid ([9a6b5a3](https://github.com/rdeangel/InstradaOGM/commit/9a6b5a3))
- fix(opnsense): apply Kea reservations via reconfigure; sanitize reservation descriptions ([2e522c0](https://github.com/rdeangel/InstradaOGM/commit/2e522c0))
- fix(opnsense): unify IPsec session ids on ikeid with name fallback; fix summary counter match ([7ccf5ea](https://github.com/rdeangel/InstradaOGM/commit/7ccf5ea))
- fix(opnsense): rewrite safe-restart success checks; harden WG restart helper ([20fc745](https://github.com/rdeangel/InstradaOGM/commit/20fc745))
- fix(opnsense): host alias reconfigure failures return 500, not 207 ([16f032f](https://github.com/rdeangel/InstradaOGM/commit/16f032f))
- fix(schedules): remount edit form with saved values after save ([4806e83](https://github.com/rdeangel/InstradaOGM/commit/4806e83))
- fix(opnsense): reject non-JSON 2xx responses in fetchFromOpnsense ([be71aad](https://github.com/rdeangel/InstradaOGM/commit/be71aad))
- fix(ci): build arm64 prebuilts natively instead of via QEMU ([7f1229c](https://github.com/rdeangel/InstradaOGM/commit/7f1229c))
- fix(ci): native multi-arch builds with branch tags ([4bcab06](https://github.com/rdeangel/InstradaOGM/commit/4bcab06))
- fix(install): load .env in systemd service and display initial admin credentials ([9e6e064](https://github.com/rdeangel/InstradaOGM/commit/9e6e064))
- fix(ci): remove secrets reference from step if conditional in docker-publish ([70ebf66](https://github.com/rdeangel/InstradaOGM/commit/70ebf66))
- fix(proxy): drop X-Forwarded-Host from untrusted peers ([832eb44](https://github.com/rdeangel/InstradaOGM/commit/832eb44))
- fix(types): accept a partial env in placeholder warnings ([a820043](https://github.com/rdeangel/InstradaOGM/commit/a820043))
- fix(auth): never auto-grant SUPER_ADMIN on registration or SSO ([9a90d13](https://github.com/rdeangel/InstradaOGM/commit/9a90d13))
- fix(scripts): remove eval from backup_manager.sh ([3f168fd](https://github.com/rdeangel/InstradaOGM/commit/3f168fd))
- fix(api): require admin for provider display names; trim health ([941e7d7](https://github.com/rdeangel/InstradaOGM/commit/941e7d7))
- fix(auth): origin-checked redirect callback ([bdd620d](https://github.com/rdeangel/InstradaOGM/commit/bdd620d))
- fix(docker): fail closed when database seeding fails ([1114dc2](https://github.com/rdeangel/InstradaOGM/commit/1114dc2))
- fix(seed): move initial-admin helper beside seed for standalone images ([ac728ea](https://github.com/rdeangel/InstradaOGM/commit/ac728ea))
- fix(docker): align runner prisma pin with lockfile (6.19.3) ([987c720](https://github.com/rdeangel/InstradaOGM/commit/987c720))
- fix(deps): patch prisma config transitive (deepmerge-ts override) ([2649d3a](https://github.com/rdeangel/InstradaOGM/commit/2649d3a))
- fix(deps): nodemailer 10.0.13 ([5b93c17](https://github.com/rdeangel/InstradaOGM/commit/5b93c17))
- fix(deps): next-auth 4.24.15 ([4e994f5](https://github.com/rdeangel/InstradaOGM/commit/4e994f5))
- fix(deps): next 15.5.27 and eslint-config-next 15.5.27 ([f9a15de](https://github.com/rdeangel/InstradaOGM/commit/f9a15de))
- fix(opnsense): time out hung requests; tighten TLS isolation test ([7ffdf42](https://github.com/rdeangel/InstradaOGM/commit/7ffdf42))
- fix(api-keys): look keys up by prefix and compare once ([3b7c696](https://github.com/rdeangel/InstradaOGM/commit/3b7c696))
- fix(opnsense): stop clearing NODE_TLS_REJECT_UNAUTHORIZED ([b3b6129](https://github.com/rdeangel/InstradaOGM/commit/b3b6129))
- fix(opnsense): pin the firewall CA on the OPNsense agent ([9e25812](https://github.com/rdeangel/InstradaOGM/commit/9e25812))
- fix(compose): pin Traefik and stop publishing the app and dashboard ([a52a10c](https://github.com/rdeangel/InstradaOGM/commit/a52a10c))
- fix(compose): stop publishing Postgres on the host ([15e5879](https://github.com/rdeangel/InstradaOGM/commit/15e5879))
- fix(auth): consume login pair slot so rapid alternation still locks ([aed21c7](https://github.com/rdeangel/InstradaOGM/commit/aed21c7))
- fix(auth): look up NextAuth headers without object-injection lint ([16288a5](https://github.com/rdeangel/InstradaOGM/commit/16288a5))
- fix(backup): exact-match by-name file ops in versions/[filename] ([bdf8ba0](https://github.com/rdeangel/InstradaOGM/commit/bdf8ba0))
- fix(backup): drop shell exec, validate names, match restore by listing ([79343a4](https://github.com/rdeangel/InstradaOGM/commit/79343a4))
- fix(auth): treat revoked JWT as signed out; test jwt callback wiring ([6d836a4](https://github.com/rdeangel/InstradaOGM/commit/6d836a4))

### ♻️ Refactor
- refactor(opnsense): snake_case endpoints + per-client WireGuard restart ([f691724](https://github.com/rdeangel/InstradaOGM/commit/f691724))
- refactor(ui): replace ad-hoc HH:MM inputs with TimeInput ([206942a](https://github.com/rdeangel/InstradaOGM/commit/206942a))

### ⚡ Performance
- perf(backup): stream encrypt/decrypt to avoid heap exhaustion on large backups ([c6f415f](https://github.com/rdeangel/InstradaOGM/commit/c6f415f))
- perf(api): optimize batch host group operations using in-memory snapshots ([3095a2b](https://github.com/rdeangel/InstradaOGM/commit/3095a2b))

### 📚 Documentation
- docs(changelog): reword non-JSON fix note, drop two entries ([34e475f](https://github.com/rdeangel/InstradaOGM/commit/34e475f))
- docs: slim README into docs/ pages, add CONTRIBUTING guide ([5be81f0](https://github.com/rdeangel/InstradaOGM/commit/5be81f0))
- docs: align public docs with OPNsense 26.7.8_2 remediation behavior ([ff9c6d5](https://github.com/rdeangel/InstradaOGM/commit/ff9c6d5))
- docs(changelog): call out TRUSTED_PROXY_CIDRS for reverse-proxy upgrades ([c1c917f](https://github.com/rdeangel/InstradaOGM/commit/c1c917f))
- docs: CSRF and proxy notes ([b95a475](https://github.com/rdeangel/InstradaOGM/commit/b95a475))
- docs: changelog for Phase 13a ([5528f4a](https://github.com/rdeangel/InstradaOGM/commit/5528f4a))
- docs: changelog for Phase 12b seed hotfix ([6af8f06](https://github.com/rdeangel/InstradaOGM/commit/6af8f06))
- docs: changelog entry ([bc0526d](https://github.com/rdeangel/InstradaOGM/commit/bc0526d))
- docs: explain the new API key format and rotation ([c810246](https://github.com/rdeangel/InstradaOGM/commit/c810246))
- docs: pin the OPNsense CA and correct two host-setup lines ([f6460cb](https://github.com/rdeangel/InstradaOGM/commit/f6460cb))
- docs: describe unpublished Postgres and the closed Traefik dashboard ([33381aa](https://github.com/rdeangel/InstradaOGM/commit/33381aa))
- docs(auth): document login and reset rate limits ([dc1f251](https://github.com/rdeangel/InstradaOGM/commit/dc1f251))
- docs: trusted proxies, NGINX snippet, upgrade note ([bf66d0b](https://github.com/rdeangel/InstradaOGM/commit/bf66d0b))
- docs(api): backup name rules ([dd894d9](https://github.com/rdeangel/InstradaOGM/commit/dd894d9))
- docs(api): describe signed password-change tokens and re-auth ([c9cbac7](https://github.com/rdeangel/InstradaOGM/commit/c9cbac7))
- docs(api): describe self-service 403/503 and host-alias auth ([e858431](https://github.com/rdeangel/InstradaOGM/commit/e858431))
- docs(api): describe admin alias wildcard by role without internal codes ([a41c9a5](https://github.com/rdeangel/InstradaOGM/commit/a41c9a5))
- docs(schedules): document run-in and duplicate actions ([b1a1641](https://github.com/rdeangel/InstradaOGM/commit/b1a1641))

### 🎨 Style
- style(ui): remove unused ScrollArea import in DuplicateAliasesModal ([0e989a0](https://github.com/rdeangel/InstradaOGM/commit/0e989a0))

### 🧪 Tests
- test(opnsense): follow search_sessions rename in safe-restart n2 mock ([881d68b](https://github.com/rdeangel/InstradaOGM/commit/881d68b))
- test(seed): tighten seed import guard ([9681ad3](https://github.com/rdeangel/InstradaOGM/commit/9681ad3))
- test(backup): drop unused runTool mock params for S1 lint ([f40796c](https://github.com/rdeangel/InstradaOGM/commit/f40796c))
- test(backup): sqlite and postgres scratch dump/restore round-trips ([434181c](https://github.com/rdeangel/InstradaOGM/commit/434181c))
- test(middleware): cover revoked-JWT filter ([fa9faaa](https://github.com/rdeangel/InstradaOGM/commit/fa9faaa))

### 🏗️ Build
- build(docker): npm ci for runtime deps; drop dead deps stage ([b949442](https://github.com/rdeangel/InstradaOGM/commit/b949442))
- ci: pin actions to SHAs and scope contents:write ([2574c9a](https://github.com/rdeangel/InstradaOGM/commit/2574c9a))

### 📝 Chore
- chore: prepare release v2.0.0 ([53fc323](https://github.com/rdeangel/InstradaOGM/commit/53fc323))
- chore(deps): upgrade Next 16 + Zod 4, align ESLint config ([a23f40f](https://github.com/rdeangel/InstradaOGM/commit/a23f40f))
- chore(lint): allow non-literal fs paths in encryption and tests ([65ee4cd](https://github.com/rdeangel/InstradaOGM/commit/65ee4cd))
- chore: ignore .worktrees directory in gitignore ([0394361](https://github.com/rdeangel/InstradaOGM/commit/0394361))
- chore(deps): tighten prisma ranges to ^6.19.3 ([2685742](https://github.com/rdeangel/InstradaOGM/commit/2685742))
- chore(deps): postcss, vitest patch + npm audit fix (non-force) ([061c272](https://github.com/rdeangel/InstradaOGM/commit/061c272))
- chore(deps): remove unused firebase, ip-cidr, patch-package ([a671dc0](https://github.com/rdeangel/InstradaOGM/commit/a671dc0))
- chore(backup): lint hoisted test requires and type the runTool mock ([339f057](https://github.com/rdeangel/InstradaOGM/commit/339f057))
- chore: ignore agent scratch and spec artifacts ([54722bc](https://github.com/rdeangel/InstradaOGM/commit/54722bc))
- chore: ignore firecrawl cache ([b363cf0](https://github.com/rdeangel/InstradaOGM/commit/b363cf0))
- chore(deps): bump node to v24 and update core dependencies ([dd87292](https://github.com/rdeangel/InstradaOGM/commit/dd87292))

## [1.2.3] - 2026-05-19

### 🎨 Style
- style(ui): improve layout and scrolling in DuplicateAliasesModal ([e3b2778](https://github.com/rdeangel/InstradaOGM/commit/e3b2778))

### 📝 Chore
- chore: prepare release v1.2.3 ([a743e60](https://github.com/rdeangel/InstradaOGM/commit/a743e60))

## [1.2.2] - 2026-05-18

### ✨ Features
- feat(db): add network alias visibility overlay ([7d9966a](https://github.com/rdeangel/InstradaOGM/commit/7d9966a))

### 📚 Documentation
- docs(network): update documentation for alias visibility feature ([c108d6b](https://github.com/rdeangel/InstradaOGM/commit/c108d6b))

### 📝 Chore
- chore: prepare release v1.2.2 ([9a2a2bf](https://github.com/rdeangel/InstradaOGM/commit/9a2a2bf))

## [1.2.1] - 2026-05-14

### ✨ Features
- feat(ui): add silent refresh callback for network alias management ([19d2b81](https://github.com/rdeangel/InstradaOGM/commit/19d2b81))

### 🐛 Bug Fixes
- fix: implement group type toggle logic and support move operations for network aliases ([1b06501](https://github.com/rdeangel/InstradaOGM/commit/1b06501))

### 📝 Chore
- chore: prepare release v1.2.1 ([62d9023](https://github.com/rdeangel/InstradaOGM/commit/62d9023))

## [1.2.0] - 2026-05-14

### 🔒 Security
- fix: resolve security linter warnings and update network alias tab dependency tracking ([1c2808c](https://github.com/rdeangel/InstradaOGM/commit/1c2808c))

### ✨ Features
- feat: add react-grab development tool to project layout and styling ([874235e](https://github.com/rdeangel/InstradaOGM/commit/874235e))
- feat(schedules): improve preview accuracy and implement execution deduplication ([e6c8f2f](https://github.com/rdeangel/InstradaOGM/commit/e6c8f2f))
- feat: implement persistent selection and state caching for devices and network aliases using localStorage ([c5dfaca](https://github.com/rdeangel/InstradaOGM/commit/c5dfaca))
- feat: implement focus and visibility-based in-place refresh for network data and expose silent refresh methods via component handles ([c3ab40e](https://github.com/rdeangel/InstradaOGM/commit/c3ab40e))
- feat: implement network alias change analytics with associated audit log tracking and dashboard visualization ([1310197](https://github.com/rdeangel/InstradaOGM/commit/1310197))
- feat: implement CIDR list viewing and integrate group-based VPN status indicators into Network Alias management ([3f3e9e6](https://github.com/rdeangel/InstradaOGM/commit/3f3e9e6))
- feat(network): lift network alias state to admin page and enhance bulk operations ([dbfd048](https://github.com/rdeangel/InstradaOGM/commit/dbfd048))
- feat(network): implement friendly name resolution and VPN status tracking ([398204c](https://github.com/rdeangel/InstradaOGM/commit/398204c))
- feat(analytics): add network alias assignment history and tracking ([6cb3603](https://github.com/rdeangel/InstradaOGM/commit/6cb3603))
- feat(network): implement network management page and enhance alias validation ([bda31de](https://github.com/rdeangel/InstradaOGM/commit/bda31de))
- feat: implement network alias management system ([9f76d9e](https://github.com/rdeangel/InstradaOGM/commit/9f76d9e))

### 🐛 Bug Fixes
- fix: visually disable inactive aliases and update group assignment helper text ([d5c13a0](https://github.com/rdeangel/InstradaOGM/commit/d5c13a0))
- fix: add network alias validation and improve execution error handling ([624118a](https://github.com/rdeangel/InstradaOGM/commit/624118a))
- fix: update dependency arrays for network alias callbacks and remove unused AlertTriangle icon ([9ae6a82](https://github.com/rdeangel/InstradaOGM/commit/9ae6a82))

### ♻️ Refactor
- refactor: consolidated Network Aliases Management toggle with multiple refresh dialog states into a single unified object and update dialog overlay accessibility ([f3ef305](https://github.com/rdeangel/InstradaOGM/commit/f3ef305))
- refactor: implement network alias support, normalize audit logging, and add VPN status indicators to alias management ([5cc4f49](https://github.com/rdeangel/InstradaOGM/commit/5cc4f49))
- refactor: optimize network alias management with targeted membership updates, silent background fetches, and improved audit logging logic. ([9b8b74c](https://github.com/rdeangel/InstradaOGM/commit/9b8b74c))
- refactor(network): implement exclusive group assignment and enhance alias metadata ([db26847](https://github.com/rdeangel/InstradaOGM/commit/db26847))

### 📚 Documentation
- docs: README update and cross platform build local save commands ([c44f3b8](https://github.com/rdeangel/InstradaOGM/commit/c44f3b8))
- docs: add network alias management and analytics documentation ([15cbeb1](https://github.com/rdeangel/InstradaOGM/commit/15cbeb1))
- docs: small readme update ([07fefac](https://github.com/rdeangel/InstradaOGM/commit/07fefac))
- docs(readme): simplify readme and add scheduled assignments ([e1556c7](https://github.com/rdeangel/InstradaOGM/commit/e1556c7))

### 📝 Chore
- chore: prepare release v1.2.0 ([f175f2c](https://github.com/rdeangel/InstradaOGM/commit/f175f2c))
- chore: update nodemailer to v8.0.5 and ignore .mcp.json files ([e845728](https://github.com/rdeangel/InstradaOGM/commit/e845728))

## [1.1.0] - 2026-03-26

### ✨ Features
- feat: Implement duplicate host alias detection and management, including removal with group unassignment, across host alias components and API routes. ([dd0bc3a](https://github.com/rdeangel/InstradaOGM/commit/dd0bc3a))
- feat: Implement searchable and scrollable multi-select for target host aliases with loading states and reposition the execution time field for 'ONCE' schedules. ([ecff61a](https://github.com/rdeangel/InstradaOGM/commit/ecff61a))
- feat: Introduce scheduled assignment management with new API endpoints, database schema, and feature documentation. ([912650d](https://github.com/rdeangel/InstradaOGM/commit/912650d))
- feat: improved bulk scheduling operations ([9f27671](https://github.com/rdeangel/InstradaOGM/commit/9f27671))
- feat: p3 - implement admin UI for schedule management with list, create, and edit capabilities. ([9fbd851](https://github.com/rdeangel/InstradaOGM/commit/9fbd851))
- feat: p2 - Add and integrate a new service for executing network group schedules based on defined time boundaries. ([2888e39](https://github.com/rdeangel/InstradaOGM/commit/2888e39))
- feat: p1 - Implement scheduled assignment management with new API routes, data models, and validation. ([278e0cf](https://github.com/rdeangel/InstradaOGM/commit/278e0cf))
- feat: script for quick start pre-built package installation and docs ([9cdc2d5](https://github.com/rdeangel/InstradaOGM/commit/9cdc2d5))

### 🐛 Bug Fixes
- fix: Shorten DHCP conflict badge text and adjust badge display in MacTrackingTable. ([0119b11](https://github.com/rdeangel/InstradaOGM/commit/0119b11))

### 🚀 Improvements
- feat(schedules): add schedule info modal and improve cron display ([b235626](https://github.com/rdeangel/InstradaOGM/commit/b235626))
- style(schedules): improve scrollbar styling ([831be28](https://github.com/rdeangel/InstradaOGM/commit/831be28))
- feat(schedules): add time window info modal and improve timeline UX ([c90e31d](https://github.com/rdeangel/InstradaOGM/commit/c90e31d))
- Update ScheduleTimelineGrid to improve usability ([68a22e7](https://github.com/rdeangel/InstradaOGM/commit/68a22e7))
- refactor(schedules): replace MOVE/REMOVE ops with ASSIGN/UNASSIGN ([51f3d50](https://github.com/rdeangel/InstradaOGM/commit/51f3d50))
- refactor: Relocate scheduled assignments management to a dedicated tab within the admin dashboard. ([4370310](https://github.com/rdeangel/InstradaOGM/commit/4370310))
- doc: updated docker image documenation ([6d41540](https://github.com/rdeangel/InstradaOGM/commit/6d41540))

### 📝 Chore
- chore: prepare release v1.1.0 ([622a711](https://github.com/rdeangel/InstradaOGM/commit/622a711))

## [1.0.1] - 2026-01-17

### ✨ Features
- feat: add docker-publish.yml GitHub Actions workflow and fix ARM64 build ([2653cfe](https://github.com/rdeangel/InstradaOGM/commit/2653cfe))
- feat: Add pre-built distribution package creation script and CI workflow, updating seed environment loading and build configurations. ([2c9fd76](https://github.com/rdeangel/InstradaOGM/commit/2c9fd76))
- feat: Add 512x512 logo assets and exclude from Docker builds ([72ee01a](https://github.com/rdeangel/InstradaOGM/commit/72ee01a))

### 🐛 Bug Fixes
- fix: resolve session tracking issues - Created missing API endpoint for session usage tracking - Corrected API endpoint paths in frontend hooks, analytics routes, and exclusion lists to fix 404 errors. - Updated API documentation to reflect the actual session tracking implementation and authentication model. ([59ab80e](https://github.com/rdeangel/InstradaOGM/commit/59ab80e))
- fix: Added scroll bar to HostAliasListModal and added standard pagination ([d5b967f](https://github.com/rdeangel/InstradaOGM/commit/d5b967f))
- fix: resolved issue "Application error: a client-side exception" when loading System Summary without having any rules defined in "Self-Service Access". Refactored `allowedNetworks` parsing in API routes. ([bff015f](https://github.com/rdeangel/InstradaOGM/commit/bff015f))

### 📝 Chore
- chore: prepare release v1.0.1 ([39aa5fd](https://github.com/rdeangel/InstradaOGM/commit/39aa5fd))

## [1.0.0] - 2025-12-16

### ✨ Features
- feat: first release v1.0.0 ([dfda9f0](https://github.com/rdeangel/InstradaOGM/commit/dfda9f0))

### 📚 Documentation
- docs: create initial CHANGELOG.md file ([fb95a26](https://github.com/rdeangel/InstradaOGM/commit/fb95a26))

