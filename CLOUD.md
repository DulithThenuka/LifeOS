# LifeOS 0.15.0 • From Windows to two devices

Use a single Render web service and one fresh Neon PostgreSQL database. Each device opens the same HTTPS address. Localhost remains a separate installation. This patch does not replicate two databases or upload local records.

## 1. Preserve the local copy

Finish active timers and wait for saves. In Settings → Backup & restore choose **Download workspace** and **Download finance**. Check both files are readable and store them privately outside the repository. They contain unencrypted personal information. Keep the original database and its key material intact. See IDENTITY.md for server backups. Do not run compose down with volume deletion.

## 2. Check the release and apply the patch

Save LifeOS-Phase15.patch in Downloads. Run in PowerShell. If the tag exists, verify its peeled commit against the Phase 14 merge. Leave existing tags alone.

```powershell
Set-Location "$HOME\Downloads\LifeOS" -ErrorAction Stop
git status --short --branch
git fetch origin
git tag --list v0.14.0
git ls-remote --tags origin 'refs/tags/v0.14.0*'
git show --no-patch --oneline 340cd0f3739ac3a02be2a097260e32f763b71e07
```

Only if both tag checks succeeded with no matching tag, the merge passed review and CI, and you are ready to publish Phase 14, run these commands.

```powershell
git tag -a v0.14.0 340cd0f3739ac3a02be2a097260e32f763b71e07 -m "LifeOS Phase 14 - Identity and security"
if ($LASTEXITCODE -eq 0) { git push origin refs/tags/v0.14.0 }
```

Apply once from the exact clean base. Stop if any step fails.

```powershell
& {
  Set-Location "$HOME\Downloads\LifeOS" -ErrorAction Stop
  $patch = (Resolve-Path "$HOME\Downloads\LifeOS-Phase15.patch" -ErrorAction Stop).Path
  $dirty = git status --porcelain
  if ($LASTEXITCODE -or $dirty) { throw "Check your working tree before continuing." }
  git switch main
  if ($LASTEXITCODE) { throw "Cannot switch to main." }
  git pull --ff-only origin main
  if ($LASTEXITCODE) { throw "Cannot update main." }
  if ((git rev-parse 'HEAD^{tree}') -ne 'eef708ce7d069e7f31b00f89c418e5029ab313c5') { throw "Different base. Stop and compare versions." }
  git apply --check $patch
  if ($LASTEXITCODE) { throw "Patch check failed." }
  git switch -c feature/phase-15-cloud-sync
  if ($LASTEXITCODE) { throw "Check for an existing branch." }
  git apply $patch
  if ($LASTEXITCODE) { throw "Patch failed." }
  git status --short --branch
}
```

## 3. Test and publish the source

Stop your previous LifeOS terminal with Ctrl+C. Run these individually and check each result. Use your usual -UseInstalledPostgres switch if applicable. For HTTPS without Google use -LocalHttps instead of -Google.

```powershell
npm ci --prefix web
npm test --prefix web
npm run build --prefix web
dotnet build LifeOS.slnx --configuration Release
.\Start.ps1 -Rebuild -Google
```

Close old app tabs. Open https://localhost:8443 in normal and private windows. Sign in to the same test account. Check Settings for **Live**. Change a habit on one side and watch the other. Set one window offline in DevTools → Network, edit its daily note, edit a habit in the other window and reconnect. Check both changes survived. Repeat with both editing the same note and review the conflict.

SignalR sends change notices. Authenticated reads fetch the data. Revision checks also run periodically. Independent fields may merge. Lists and the Finance ledger are each treated as a unit. Save a copy of pending work before choosing a side. Offline mode supports edits in a signed-in open tab with loaded data. Pending snapshots can include sensitive contents in unencrypted tab session storage. If storage is full, only memory may be available. Keep the tab open and wait for confirmation before closing or signing out. A fresh offline login, background sync after closing, and offline cloud AI are unsupported.

In a second terminal in LifeOS, review the changes. Keep credentials, backups and certificates outside Git.

```powershell
git branch --show-current
git add -A
git --no-pager diff --cached --stat
git diff --cached --check
```

After review on feature/phase-15-cloud-sync, commit and push if successful.

```powershell
git commit -m "feat(sync): add account-scoped live updates, offline reconciliation and cloud deployment"
if ($LASTEXITCODE -eq 0) { git push -u origin feature/phase-15-cloud-sync }
```

Open [the pull request](https://github.com/DulithThenuka/LifeOS/compare/main...feature/phase-15-cloud-sync?expand=1). A credential with permission to change Actions workflows is needed. Review the workflow changes carefully. Require **verify** and **sync** to pass before merging. The sync job uses a disposable database. Confirm main includes render.yaml before provisioning.

## 4. Create a staging deployment

1. In [Neon](https://console.neon.tech/) create an empty free project near Singapore. Choose a direct connection with pooling off. Use the database name, user, raw password and hostname from Connect. Use a dedicated database owner that can create tables. Do not reuse your local credentials.
2. On your trusted Windows PC run `.\New-LifeOSCloudKey.ps1`. Disable clipboard history and sync first. Type COPY when ready. Save the result privately in a password manager. The Windows account copy is under %LOCALAPPDATA%\LifeOS\cloud-key.xml. Keep the independent password manager copy for disaster recovery. This key protects the server key ring in PostgreSQL. Changing or losing it can make existing protected values unreadable.
3. In [Render](https://dashboard.render.com/) create a Blueprint from DulithThenuka/LifeOS on main using render.yaml. Check Singapore, Docker and Free before applying. Decline upgrades if the plan is unavailable. The Blueprint does not provision a database. Enter Cloud__KeyPfx from the clipboard, then clear it with `Set-Clipboard -Value ' '`. Enter ConnectionStrings__LifeOS using the following Npgsql format, replacing placeholders. Escape any embedded double quote in the password by doubling it.

```text
Host=YOUR_DIRECT_HOST;Port=5432;Database=YOUR_DB;Username=YOUR_USER;Password="YOUR_PASSWORD";SSL Mode=VerifyFull;Maximum Pool Size=8;Timeout=15
```

4. Apply the Blueprint. Render supplies PORT and RENDER_EXTERNAL_HOSTNAME. Keep Cloud__Render enabled only behind Render's TLS proxy. Keep Cloud__Invite private. It is generated once for registration. Do not share screenshots of Environment. Use the actual assigned HTTPS URL. A custom domain requires LifeOS__PublicUrl set to its exact HTTPS origin and updated OAuth settings.
5. Check /live for ok, /api/health for database connected, and /api/setup for invite true and legacy false. The first probe checks process liveness only. Look at Render Events, Metrics and Logs for failures. Watch for repeated 403 responses, database errors and reconnect loops. Inspect Settings for sync status. Review usage limits and alert settings in Render, Neon and backup storage. Free services can sleep and wake slowly. Frequent probes or open tabs can consume quotas. Use a single instance. No distributed SignalR backplane is configured.

## 5. Configure cloud identity

- In [Google Auth Platform](https://console.cloud.google.com/auth/clients) edit the web client. Keep the local callback and add exactly https://YOUR-ACTUAL-HOST/signin-google as an authorized redirect URI. Add your account as a test user if required. Set Google__ClientId and Google__ClientSecret in Render Environment. Keep secrets out of the web build.
- Render free web services block outbound SMTP, including Gmail port 465. For cloud email set Mail__ResendKey and Mail__From to a sending key and authorized sender from [Resend](https://resend.com/docs). Sending to other users can require a verified domain. Local Gmail settings stay on your PC. Review provider terms and pricing first.
- Redeploy. Check /api/setup. True flags only indicate configuration. Create a disposable account with the private registration code from Cloud__Invite. Verify actual email delivery, sign-in and recovery. Link Google in Security after signing in with a password. Test Google and two-factor login separately in a private window. Keep recovery codes offline. Recheck sign-in after a redeploy.

## 6. Enable and prove backups before migration

The optional backup workflow sends a PostgreSQL archive through a GitHub-hosted runner to your own private S3-compatible storage. Plaintext exists temporarily on the runner. Review this data path before enabling it. Check pricing, restrict repository writes and protect main and the workflow files.

1. Create a private bucket, disable public access, scope upload credentials to the lifeos/ prefix and set a retention policy such as 30 days. Keep recovery read credentials separately.
2. On a trusted computer outside the repo run `age-keygen -o lifeos-recovery.key` with [age](https://github.com/FiloSottile/age). Back up the private key offline. Only the public age1… recipient goes into Actions.
3. Create GitHub environment **lifeos-backup**, restricted to main. Add environment secrets PGHOST, PGDATABASE, PGUSER, PGPASSWORD for a direct database connection with read access to all LifeOS tables, plus AGE_RECIPIENT, BACKUP_ACCESS_KEY, BACKUP_SECRET_KEY, BACKUP_ENDPOINT (HTTPS), BACKUP_BUCKET. Set BACKUP_REGION if your provider requires a region other than auto.
4. Set repository variable LIFEOS_BACKUPS to enabled. Run Actions → Encrypted PostgreSQL backup → Run workflow from main. Verify the private object exists. Scheduled daily at 20:37 UTC, 02:07 Sri Lanka time the next day. Scheduling can be delayed. Enable failure notifications and check archive dates.
5. Download a test archive privately. Run the following from a protected directory, using a new empty isolated test database and a PostgreSQL 18 client configured for verified TLS. Never target the live database. Use a password prompt or protected password file.

```text
age -d -i lifeos-recovery.key -o check.dump downloaded.dump.age
pg_restore --exit-on-error --no-owner --no-acl --dbname=EMPTY_TEST_DATABASE check.dump
```

Verify table counts and a disposable login in isolation with the same Cloud__KeyPfx and outbound mail disabled. Remove temporary plaintext. A successful archive listing alone does not prove recovery. Retest restores periodically. Keep infrastructure secrets and the cloud key backed up separately.

## 7. Move a copy and install

Only after staging passes, create your own empty cloud account. Verify email, enable two-factor sign-in and link Google again if desired. Finish local edits, export both files again and pause local use. In cloud Settings → Backup & restore choose **Restore workspace**, wait for success, then **Restore finance**. Each replaces its destination. Check the user, dates, notes, wallet balances and totals. Each request must fit the 5 MB server limit. If rejected, stop and keep the original. Passwords, protected API keys, sessions and recovery credentials are separate. Reconfigure Copilot privately.

Open the same public URL on your phone. Use the browser install menu on Android or Safari → Share → Add to Home Screen on iOS. Test a reversible change in each direction. Keep the local server and exports as fallback. Cloud edits do not flow into the old local database. Before switching back, preserve any newer cloud changes separately.

Check GitHub Actions and Render deploy events after subsequent main merges. The Blueprint requests deployment after checks pass. For a failed app release, redeploy a known compatible image. Restore a database only into a separate empty target first. Tag v0.15.0 on the verified merge after hosted acceptance, never on the previous main commit.

Provider references: [Render free limits](https://render.com/docs/free), [Blueprint fields](https://render.com/docs/blueprint-spec), [Neon connections](https://neon.tech/docs/connect/connect-from-any-app).
