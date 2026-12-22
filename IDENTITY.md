# Phase 14 · Accounts and deployment

## Phase 14 completion checklist

Use the existing feature/phase-14-identity-security branch after Phase 14.2. Keep the existing database. Stop the old launcher and close open tabs first.

1. From a new Windows PowerShell window run `./Set-LifeOSMail.ps1` if the earlier save failed. The script accepts spaces in a 16-character Google app password. The sender address may differ from the Life OS account.
2. Run `dotnet dev-certs https --trust` once to trust the local development certificate. Check with `dotnet dev-certs https --check --trust`. The launcher does not change certificate trust.
3. Run `./Start.ps1 -Rebuild -LocalHttps`. Include `-UseInstalledPostgres` if that was your previous choice. Visit https://localhost:8443 and sign in. The new address has a separate browser session. Confirm mail is enabled at /api/setup. Verify a recovery address if needed. Restart in a fresh terminal and confirm saved settings load. The old HTTP launcher remains available. Local HTTPS uses the same database but a different web origin. Do not run both servers simultaneously.
4. Security → Set up authenticator. Use a time-based entry, confirm a fresh code and save the one-time recovery code offline. Keep the first session open and test a new sign-in in a private window with the next code. Confirm Security shows both sessions. Revoke the test session and verify it loses access on refresh.
5. In Google Cloud, configure the OAuth consent screen and add your test account if the app is in testing. Create a Web application OAuth client with the exact authorized redirect URI `https://localhost:8443/signin-google`. Stop Life OS. Run `./Start.ps1 -Google` with your usual database option. This enables local HTTPS and prompts for the client ID and secret each launch unless provided by environment variables. Do not use your Gmail app password for this prompt. Keep the Google client secret private. The google flag at /api/setup only indicates configuration.
6. Sign in to Life OS using your password and authenticator. In Security choose Link Google account and confirm with your Life OS password and a fresh code. Test Continue with Google in a private window, verify the same workspace and second factor, and confirm password login still works. Avoid screenshots of QR codes, setup keys, client secrets, recovery codes or verification links.

### Pull request and release

Review `git status --short` and `git diff --stat`. Stage only intended source files on the feature branch. Exclude credentials, exports, local settings and certificates. Review `git --no-pager diff --cached --stat` and run `git diff --cached --check`. Run the web tests, production web build and release .NET build. Commit and push the feature branch. Open a pull request into main, record the local smoke test results, and wait for Life OS checks to pass. The existing CI workflow covers the frontend tests and builds. Live provider tests remain manual.

After the pull request is merged, update main and check the actual merged commit in GitHub. Verify the version in web/package.json is 0.14.0 and the merged files include Set-LifeOSMail.ps1 and web/src/Identity.tsx. Confirm that v0.14.0 is unused both locally and remotely. Tag the verified merge commit, push the tag and publish the release notes. Never move a published tag to correct a different commit.

## Phase 14.2 · Sign-in and saved mail

Apply after the Phase 14 SMTP465 update. Keep the same account and database. Use the Life OS password with your username or verified recovery address. A pending address cannot sign in. In Security, resending requires reauthentication and replaces the previous link. Expired requests can be started again by entering the address. New passwords have a browser-only strength estimate. The existing 12–128 character rule still applies.

### Remember Gmail on Windows

Open a fresh PowerShell window in the project folder. Run `./Set-LifeOSMail.ps1` once and enter the sending Gmail address and Google app password (grouping spaces are accepted). Launch with `./Start.ps1 -Rebuild` and the usual database option. Use `./Start.ps1` for subsequent launches. The launcher uses implicit TLS on port 465. Check for "Using saved Gmail settings on port 465." Run the setup script again to replace the saved account or use `./Set-LifeOSMail.ps1 -Forget` to remove it. Removing the file does not revoke the app password at Google.

The Windows credential file at `%LOCALAPPDATA%\LifeOS\gmail.xml` contains a readable address and a DPAPI-protected password scoped to the same Windows user and computer. Processes running as that user can access the credential. Keep the file private. The server receives the password through its process environment. Hosted deployments, explicit SMTP settings and local pickup bypass the saved file. Stop any old server and use a new shell to avoid stale variables. The Gmail sender is independent of the recovery email on each Life OS account.

Run tests/verificationUI.py against a disposable instance with a private empty Mail__LocalPickup folder. This test covers registration, resending, confirmation and mobile email login.

## Upgrade from 0.13.0

Back up PostgreSQL and the server's Data Protection keys before starting. Export your workspace and Finance separately for convenience. These JSON exports do not contain the account credentials. Stop the old server, close other tabs, apply the patch and run `./Start.ps1 -Rebuild` with your existing database option. The first startup adds identity columns, indexes, security events and one-time links. Keep the same database, app path and operating system user. Existing users sign in with their current username and password. If an installed PWA shows the earlier screen, close it and reopen while online.

- Today → Get started opens the optional three-step guide. Edit it later in Settings. The layout presets reorder widgets and clear hidden widgets. Region and time zone format security history. Planner and Focus follow the device clock.
- Security → Set up authenticator. Enter your password, copy the setup secret into a time-based authenticator app and confirm with a fresh code. Save the single backup code offline. The same time step cannot be used twice. A backup code used at login or password reset removes the authenticator and closes prior sessions. Enroll again immediately. Losing both factors can lock you out even with a verified email.
- Security → Active devices lists browser sessions. New browser signatures and failed sign-ins produce in-app alerts. Identical browser signatures can appear on different devices. Updates poll once per minute and on window focus. The dashboard shows the last 50 events and startup removes events older than 90 days. Session expiry is absolute. Remember me persists the cookie up to the selected limit. Otherwise the limit is at most eight hours. Shortening the limit caps existing sessions from now.
- Account deletion removes the live account, workspace, financial records and linked credentials after confirmation. Previously exported files and external backups remain. Finish edits before revoking access. Concurrent changes still use revision checks. Reload a stale workspace before editing on another device.

## Optional email and Google

For local SMTP, set Mail__Host, Mail__From, Mail__Port (default 587), Mail__Username and Mail__Password in the server environment before launch. Use port 465 for implicit TLS or 587 for required STARTTLS. For a custom port set Mail__ImplicitTls=true if the server expects immediate TLS. Never commit SMTP credentials. The server logs SMTP acceptance or the failure stage. Acceptance does not confirm inbox delivery. Go to Security → Add recovery email and verify the link within 20 minutes. Forgot password uses the verified address. Local links open the active Life OS address on the same machine. Registration works without an email. Delivery is best effort with no retry queue. In disposable tests only, Mail__LocalPickup can point to a private absolute directory outside the repo and web root. Delete these messages after tests. They contain working links.

Google requires the HTTPS configuration below. Register a web client with the exact redirect URI `https://your-domain/signin-google`. Sign in locally first, choose Security → Link Google account and reauthenticate to confirm. Matching email alone never links an account. Google sign-in still requires the Life OS second factor if enabled.

## Single-host staging

The production Compose file starts a separate database. It does not copy local data. Use a private staging host first. Store a valid domain certificate with its private key in private/site.pfx, readable by the non-root app user. Create a restricted .env.production file with these settings and replace all placeholders.

```dotenv
PUBLIC_URL=https://your-domain
DB_PASSWORD=replace_with_64_random_hex_characters
PFX_PASSWORD=replace_with_certificate_password
SMTP_HOST=
SMTP_PORT=587
SMTP_FROM=
SMTP_USERNAME=
SMTP_PASSWORD=
GOOGLE_ID=
GOOGLE_SECRET=
```

Run the following in PowerShell with Docker Compose v2. Keep the public URL at the domain root. Bind DNS and open TCP 443 only for intended clients.

```powershell
$prod = @('compose','--env-file','.env.production','-f','compose.production.yaml')
docker @prod config --quiet
if ($LASTEXITCODE) { throw 'Check configuration' }
docker @prod up -d --build
if ($LASTEXITCODE) { throw 'Check containers' }
docker @prod ps
```

Test /api/health, session revocation on two browsers, verification, reset, Google linking and certificate renewal in staging. Kestrel terminates TLS directly on 8443 inside the container. No proxy headers are trusted. PostgreSQL traffic stays on an isolated Docker network without TLS. Do not use this connection string across hosts. The web container uses the database bootstrap role for schema creation. Before public exposure separate migrations from a least-privilege runtime role, restrict registration as needed, review abuse controls and shared API quotas, update dependencies, arrange secret storage and audit the deployment. Registration is open. Rate limits are per process. Environment values are visible to Docker administrators.

## Backup and restore drill

Schedule a nightly custom-format dump and another before each update. For the local Docker database use `$prod = @('compose')` instead. For installed PostgreSQL use pg_dump with your normal connection and a file destination. Keep the backup directory private and on encrypted storage.

```powershell
$stamp = Get-Date -Format yyyyMMdd-HHmmss
New-Item -ItemType Directory -Force backups | Out-Null
docker @prod exec -T db pg_dump -U lifeos -d lifeos -Fc -f "/tmp/$stamp.dump"
if ($LASTEXITCODE) { throw 'Dump failed' }
docker @prod exec -T db pg_restore --list "/tmp/$stamp.dump" | Out-Null
if ($LASTEXITCODE) { throw 'Unreadable dump' }
docker @prod cp "db:/tmp/$stamp.dump" "./backups/$stamp.dump"
if ($LASTEXITCODE) { throw 'Copy failed' }
docker @prod exec -T db rm "/tmp/$stamp.dump"
```

Back up the keys volume separately, including after rotation, and preserve the application path and host key protection credentials. Container key files need encrypted storage. Local Windows keys can be tied to the original user and machine. Verify decryption before migration. Keep encrypted off-site copies with access controls and a retention limit, for example seven daily and four weekly sets.

Monthly, restore into an empty isolated test database with pg_restore --exit-on-error --no-owner, using the correct database role. Before connecting the app to the restored copy, clear lifeos_sessions and lifeos_links in that copy and invalidate pending OTP enrollment. Start with matching keys and external integrations disabled. Check login, MFA, workspace revisions, private records and Finance balances. Record restore time and securely remove drill data. For rollback restore the pre-upgrade copy with the matching source and keys.

## Checks

Run npm test and npm run build inside web, then dotnet build api from the root. Against a disposable local PostgreSQL instance only, run tests/identity.py with requests, pyotp and the same empty private Mail__LocalPickup as the server. tests/identityUI.py uses Python Playwright and Chromium. LIFEOS_BROWSER may specify a browser executable. Restart the disposable server between suites to reset rate limits.
