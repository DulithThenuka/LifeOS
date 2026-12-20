# Life OS

A local personal planner built with React, TypeScript, ASP.NET Core 10 and PostgreSQL. The garden rewards daily habits. The clock connects your schedule to the current time. Task classification runs in the browser.

## Phase 05 · Interactive scheduling

- **Today** displays a 24-hour clock. Midnight is at the top and noon at the bottom. The marker follows the device clock. Colored arcs represent scheduled blocks. Select the clock to open Planner.
- **Day** shows one horizontal 24-hour track. Scroll to a time, then drag a task within the day. Positions snap to five minutes. A collision restores the original time. Select a block or the corresponding agenda row for precise keyboard editing. Completed tasks and fixed events stay pinned during dragging.
- **Week** starts Monday. Use previous and next week, or pick a date to open that day. The top date arrows move one day.
- **Add task → Scheduling** includes fixed events, tasks with chosen times, and flexible tasks. Fixed events require a start time. Blank times enter the unscheduled list. **Plan my day** prioritizes starred tasks and then focus work. Select **Replan flexible tasks** to include existing flexible work. The preview leaves current, completed and fixed blocks in place. Only **Apply schedule** saves changes. Tasks that do not fit retain their previous times. The scheduling logic is deterministic. It uses the existing local classifier for task categories.
- **Busy hours** shows booked minutes within each clock hour. Free time is the unbooked portion of a nominal 24-hour day including overnight hours. Done counts the durations of completed scheduled blocks. These totals are planning estimates. Tasks cannot cross midnight. There is no external calendar sync.
- **Coming up** shows up to four open scheduled items from the selected date onward. **Day notes** holds up to 2,000 characters per date, separately from journal reflections.
- Use [GITHUB.md](GITHUB.md) for the GitHub setup. This is a local development project. Do not publish personal exports or database files.

## Setup

For a source checkout use Node.js 24, the .NET 10 SDK and PostgreSQL or Docker Desktop. Install and build the web project before running the service. The downloadable release includes a prebuilt frontend.

## Upgrading from Phase 03 or 04

Use your existing account. The existing database schema is supported. New scheduling fields are optional. Keep earlier folders in Downloads, save your work and stop the old server before starting the new one. The Windows launcher looks beside this project for the previous Docker configuration, in LifeOS-Phase04, LifeOS-Phase03 and LifeOS-Phase02 in that order. If you moved your old folder, copy its .env into LifeOS-Phase05 manually before running. For an installed PostgreSQL setup, keep using the same database.

See PHASE05.txt for quick start. Windows may mark scripts as downloaded. After reviewing the source, unblock just the Start.ps1 in this release if required. The ZIP includes a production web build.

## What the garden tracks

- Each completed habit earns 25 XP once per local calendar day. Every 100 XP adds a level. Seedling, Sapling, Blossom, Grove, Orchard, Woodland and Forest are the seven visual stages. Levels continue after Forest. Existing saved days count automatically.
- Flowers grow with progress. The landscape shows up to 16 plants. Each habit also has its own plant in Habits. Water uses the same count in both the pitcher and the tile. Correct mistakes with the minus buttons.
- The streak on a tile counts consecutive completed dates through today, or through yesterday when today is unfinished. A missed full day resets the run. The trophy shelf shows your longest historical run. Future dates cannot earn rewards.
- XP and all eight achievements are derived from the current records. Deleting or undoing qualifying entries reverses the corresponding rewards. Task and journal trophies track their own milestones, without granting extra XP.
- Auto uses your device clock. Morning starts at 05:00, afternoon at 12:00, dusk at 17:00 and night at 20:00. Manual sky previews do not change the real time or app theme. They reset when the page reloads.
- Breathe offers 1, 3, 5 and 10 minutes. The orb expands for four seconds and contracts for six. Pause, resume or reset at any time. It is a standalone timer. Leaving the exercise screen stops it. Log mindfulness separately. Reduced-motion preferences disable the garden animations.
- This version runs locally. The hosted prototype is separate. For a missing account, check your chosen database and launcher before registering again.

## Upgrading directly from Phase 02
1. In Phase 02 wait for changes to save. Use Me → Export JSON for an extra backup. Stop the Phase 02 API with Ctrl+C and close old tabs. Keep its project folder and database.
2. Extract the package so LifeOS-Phase05 and LifeOS-Phase02 sit beside each other. No files in the earlier project need replacing.
3. In PowerShell, from the new folder, review Start.ps1 and run `Unblock-File -LiteralPath .\Start.ps1` if Windows has marked it as downloaded.
4. Use the same database option as last time. With Docker Desktop running, launch Start.cmd. The launcher copies only the Phase 02 Docker password setting into the new .env when needed. The Compose project name intentionally stays lifeos-phase02 to preserve the database volume. If your older folder was renamed, copy its .env manually before starting. With installed PostgreSQL, use Start-Installed-Postgres.cmd with the same database details as before.
5. Visit http://127.0.0.1:5184 and select **New here? Create account**. Use a username with 3–32 letters, digits, periods, underscores or hyphens, and a unique password of 12–128 characters.
6. If you previously saved data, select **Copy my Phase 02 planner** during registration. Enter the 16-character code printed by the server in your terminal. Keep that code private. If you expected the option and do not see it, verify that you connected to the right database before registering. If you never saved, simply create a fresh account.

Only one new account can claim the legacy snapshot. Import is offered only during registration. The code changes when the API restarts. The old table stays intact. Changes after the copy are independent. Do not run the older API alongside this one because it still exposes the old workspace without login.

## Profiles and sessions

Use your avatar to edit your greeting, export your planner or sign out. Accounts have separate tasks, daily notes, mood, habits, category examples and theme. The timer deadline is local to the device and keyed by account. Sessions expire after eight hours. Reload and sign in again if a session expires. If a save fails, export unsaved changes before reloading. Use separate browser profiles for simultaneous logins.

This is local development software. The API listens on loopback HTTP. Keep it off shared networks. People with access to the local database or the server terminal may access sensitive data. No password recovery, email verification or encrypted journal vault is included. Keep .env and exports out of version control.

## Run on Windows with Docker Desktop

1. Extract the whole ZIP into a writable folder. Review the startup script before unblocking it as described above.
2. Install .NET 10 **SDK** and start Docker Desktop in Linux containers mode. The first launch needs internet for NuGet packages and the PostgreSQL image.
3. Double-click Start.cmd. Keep the terminal open. After "Now listening" appears, open http://127.0.0.1:5184 in your browser.
4. Click **Try example tasks** for five editable examples, or add your own. Leave a start time blank, choose **Plan my day**, adjust the time window, then apply the proposed slots. Set your name under **Me**.
5. Press Ctrl+C to stop the API. From this folder, run `docker compose stop db` to stop PostgreSQL. The next launch reuses the data.

The launcher generates a password in .env for the first Docker launch. Keep it private and keep it with this installation. The named Docker volume persists separately. Removing the volume destroys its data. Database port 55432 and API port 5184 must be free.

## Run with installed PostgreSQL instead

In pgAdmin, create a dedicated empty database named **lifeos** owned by the PostgreSQL login you intend to use. Double-click Start-Installed-Postgres.cmd and enter the local port, user and password. The password prompt hides input. The service creates its own table. Docker is unnecessary for this option.

Alternatively set the environment variable `ConnectionStrings__LifeOS` to an Npgsql connection string pointing at a dedicated database. With the prebuilt interface, run `dotnet run --project api` from this directory. This also works on Linux and macOS. Do not commit credentials.

## Develop

Open this folder in VS Code. LifeOS.slnx opens the API project in a .NET IDE. The web source is in web/src. The release ZIP includes api/wwwroot. Git excludes this generated folder.

With Node.js 24 and the API running, open a second terminal in web and run:

```sh
npm ci
npm test
npm run dev
```

Open the Vite URL printed in that terminal. The dev server forwards /api to port 5184. To refresh the packaged UI run `npm run build` inside web, then restart the API. On Windows, running `.\\Start.ps1 -Rebuild` from the root also runs the frontend install, tests and build.

## What persists

- Each local calendar date has its own task list, habit progress, mood and note. Daily habit definitions, theme, first name and up to 100 categorized task examples are common to the workspace.
- GET /api/health checks database connectivity. GET /api/workspace returns the current revision and workspace. PUT /api/workspace saves the complete versioned JSON document into the signed-in user’s row in lifeos_accounts using a conditional update. A stale revision returns 409. Overlapping scheduled tasks or invalid time ranges return 400.
- Look for **Saved to PostgreSQL** before closing. On a conflict, export your unsaved copy before reloading. Export is a JSON snapshot for inspection or manual recovery. There is no import screen yet.
- The 25-minute timer uses the browser clock and local storage for its running deadline. It is device-specific. The previous hosted demo uses a different browser origin. It stays independent and its data is not imported.
- The local Naive Bayes classifier uses example words and labels from saved tasks. Unrecognized terms default to Personal. A deterministic scheduler places high-priority tasks first, then Focus tasks, at five-minute intervals within the selected window. Tasks with no room remain unscheduled. There is no external AI call or API key.

## Verification

Run npm test in web for offline classifier and scheduler tests. The optional Python Playwright test in tests/smoke.py expects a disposable database, a running API, Playwright Chromium and environment variables LIFEOS_TEST_ID (short unique alphanumeric suffix) and LIFEOS_TEST_PASS (a disposable 12–128 character password). LIFEOS_BROWSER can specify a Chromium executable. It creates two test users and writes data. Never point it at your personal database. The optional LIFEOS_IMPORT test uses a dedicated fixture with the name Legacy. Restart the API and run the same test with the restart argument to verify persistence.
