# Life OS • GitHub setup on Windows

Use one working copy for future phases. The release ZIP contains a Git bundle with the Phase 04 source baseline on main, tag v0.4.0, and the Phase 05 commits on feature/phase-05-scheduling. The baseline is an import of the release, not a reconstruction of earlier development. The prepared commits use the neutral Life OS Build identity. New commits should use your own Git identity.

## 1. Prepare the tools

Install Git for Windows, Node.js 24, .NET 10 SDK and GitHub CLI. If gh is missing, use the following in PowerShell and reopen the terminal.

```powershell
winget install --id GitHub.cli -e
```

Save the ZIP to Downloads, then extract it directly into Downloads. Do not replace an existing Git repository. If you edited an earlier release locally, keep those files and compare them with the new working copy before pushing.

## 2. Clone the local history

Run once. Stop on any error. Leave the existing release folder in place until the clone is verified.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    Set-Location "$HOME\Downloads"
    if (Test-Path .\LifeOS) { throw 'LifeOS already exists. Keep it and inspect it first.' }
    git clone -b main .\LifeOS-Phase05\LifeOS.bundle LifeOS
    if ($LASTEXITCODE) { throw 'Clone failed' }
    Set-Location .\LifeOS
    git switch -c feature/phase-05-scheduling --track origin/feature/phase-05-scheduling
    if ($LASTEXITCODE) { throw 'Branch setup failed' }
    git remote remove origin
    git status -sb
    git log --oneline --decorate --all
    git config user.name
    git config user.email
}
```

The removed origin pointed only to the local bundle. No GitHub repository is deleted. If your identity is missing or wrong, set it locally using git config user.name and git config user.email with your own quoted values. Use your GitHub no-reply email if desired.

## 3. Verify before publishing

```powershell
Set-Location "$HOME\Downloads\LifeOS"
npm.cmd ci --prefix web
npm.cmd test --prefix web
npm.cmd run build --prefix web
dotnet build LifeOS.slnx --configuration Release
git status --short
git diff --stat main...HEAD
git check-ignore .env api/wwwroot/index.html
```

Check each command succeeded. Status should be clean and both paths should be ignored. If you need to run the app, stop the old Life OS terminal with Ctrl+C. Start Docker Desktop and run .\Start.cmd here. For installed PostgreSQL use .\Start-Installed-Postgres.cmd. Keep your original database and .env. See README.md.

## 4. Connect the intended GitHub account

```powershell
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
gh auth setup-git
gh api user --jq .login
```

Check that the printed login is yours. Never paste passwords or sign-in codes in chat. If you already have a repository for this project, verify its history before using it. The following commands are only for a **new private repository**. Stop if the name is taken. Do not force-push.

## 5. Publish the baseline before the feature

Run this block only after confirming the account above. It pushes the prepared source and workflow files. It does not upload the ignored .env, database or downloaded ZIP.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    Set-Location "$HOME\Downloads\LifeOS"
    $owner = gh api user --jq .login
    if ($LASTEXITCODE -or !$owner) { throw 'Sign in to GitHub first.' }
    if (git remote) { throw 'Remote already configured. Inspect git remote -v before continuing.' }
    if (git status --porcelain) { throw 'Review your local changes before publishing.' }
    if ((git branch --show-current) -ne 'feature/phase-05-scheduling') { throw 'Check the active branch.' }
    gh repo create "$owner/LifeOS" --private --source . --remote origin
    if ($LASTEXITCODE) { throw 'Creation failed. Do not push to an unverified remote.' }
    git push -u origin main
    if ($LASTEXITCODE) { throw 'Baseline push failed.' }
    git push origin v0.4.0
    if ($LASTEXITCODE) { throw 'Tag push failed.' }
    git push -u origin feature/phase-05-scheduling
    if ($LASTEXITCODE) { throw 'Feature push failed.' }
    gh pr create --base main --head feature/phase-05-scheduling --title "Phase 05 - Interactive clock and scheduling" --body "Adds the live dial, day and week planner, collision checks, flexible task proposals, event locking, day notes and CI. Review the calendar changes and build checks before merging."
}
```

If a step after creation fails, check git remote -v and resume at the failed command. Do not create a second repository. For a workflow permission error, use gh auth refresh -h github.com -s workflow and retry the failed push.

## 6. Review, merge and continue

```powershell
gh pr view --web
gh pr checks --watch
```

Review the Files changed tab and the check results. When ready, merge using GitHub. The GitHub workflow runs the frontend tests and builds both projects. The database browser smoke test is a separate local check. After merging, update your local copy.

```powershell
git switch main
git pull --ff-only origin main
git switch -c feature/phase-06-health
```

For each future change, use git status, stage relevant files by name, inspect git diff --cached, commit a focused change, and push the feature branch. Open a pull request for review. Create release tags only after merging and verifying main.
