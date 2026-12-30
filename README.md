# Life OS

## Phase 16 beta · Living dashboard

See [Living dashboard](LIVING.md) for scenes, interactive widgets, references and checks.

A local personal planner built with React, TypeScript, ASP.NET Core 10 and PostgreSQL. The garden rewards daily habits. The clock connects your schedule to the current time. Task classification runs in the browser.

## Phase 15 · Cloud and device sync

See [the deployment and recovery guide](CLOUD.md) for the Render Blueprint, separate database, private registration, backup workflow and mobile setup. Local mode still works independently. Open Settings to check sync. Keep your signed-in tab open until disconnected edits are saved.

## Phase 14 · Identity and security

Start from version 0.13.0. Read the [upgrade, recovery and deployment guide](IDENTITY.md) before launching. Security is available in the sidebar. Local mode stays on loopback. Optional email and Google sign-in require server configuration.

## Phase 13 · Life OS 2.0

Use the Phase 12 (0.12.0) tree. Close other Life OS tabs, stop the previous server, apply the patch and launch with `./Start.ps1 -Rebuild` and the same database option as before. The update uses existing account JSON and the separate Finance API. No new database tables or npm packages are required.

- Use Ctrl+K or Cmd+K to find commands, workspaces, notes, journal entries, habits, goals and tasks. Arrow keys move the selection and Enter opens it. Search stays in the browser. A task opens its Planner date. Use More for additional workspaces on small screens.
- Choose Customize on Today to drag widget names, use arrow buttons or hide panels. The bell lists dated goals, exams, timed or starred tasks and due flashcards. These are in-app reminders. The profile menu opens Settings or account options.
- The daily briefing ranks starred tasks first and then scheduled tasks. Generate AI priorities is optional and discloses what is sent before contacting Groq. Configure a key in Settings via Copilot. The language preference sets the assistant default and date locale. The rest of the interface remains in English.
- Weather is opt-in. Check sends the entered city to Open-Meteo geocoding and the first matching city's coordinates to its forecast service. No GPS or background location access. Weather data by [Open-Meteo](https://open-meteo.com/), place data by [GeoNames](https://www.geonames.org/).
- Settings saves appearance, profile, widget and notification preferences to your workspace. The home privacy toggle conceals financial figures and recent note titles on Today only. It does not lock other pages. Sign out on shared devices.
- Back up the workspace and Finance separately. These are private plaintext JSON files, including conversations and the profile picture where applicable. Saved API keys and account passwords are stored separately. Finish or reset the timer before backing up. Restore trusted Life OS exports only. Each restore replaces one data set for the signed-in account after confirmation and requests a safety download. Save a separate verified backup first since browsers can block downloads. Conflicting revisions are rejected by the API.
- The production build generates the manifest, icons and a service worker. Use the install control when offered by a supported browser. The offline cache only includes the static shell. Signing in and accessing personal data require the server. The existing server accepts localhost and 127.0.0.1 only. A phone cannot connect to your PC through its own localhost. Mobile installation on another device needs a separate secure deployment. Close open app windows when updating builds.
- Check with `npm test --prefix web` and `npm run build --prefix web`. For the isolated browser tests serve api/wwwroot on 127.0.0.1 port 5184 and run `python tests/shell.py` and `python tests/analytics.py` with Playwright Chromium. Both use fixtures. The shell test checks the static cache after a simulated network outage.

## Phase 12 · Life Analytics

Start with v0.11.0. Stop the existing server and run `./Start.ps1 -Rebuild` with your usual database option. No schema migration or new app dependency is required. Open Analytics and select a period. Weeks begin on Monday. Partial periods compare the same number of elapsed dates where available. Completed months and years use full calendar periods.

- Balance is logging coverage. Each day can contribute six points for completed tasks by scheduled date, a current habit target reached, completed-session focus minutes, flashcard attempts, a journal entry or mood, and sleep or a workout. Blank dates contribute zero. Historical coverage can change when records or habit targets change.
- Select a bar, radar axis or heatmap cell to explore results. Use Widgets to show or hide panels. Settings travel with the account workspace. Hidden widgets do not filter reports.
- Focus minutes follow the hour worked, while sessions follow completion dates. Peak hour measures logged time only. The workload reminder uses three days of four focus hours each within the selected period. It cannot assess burnout. Sleep correlation requires five paired days with varying observations.
- Forecasts use the current 28-day milestone pace. Records use all saved history. Annual review groups achievements by month. Only recorded expenses in the selected currency count.
- Local answers support common English questions. Groq runs only after an explicit AI action and receives the question plus current and prior statistics including sleep. Automatic context omits financial amounts, note bodies, task names and journal text. The locally generated PDF includes expense totals if available. Review it before sharing.
- Run `npm test --prefix web` and `npm run build --prefix web`. To test the built dashboard, serve api/wwwroot on 127.0.0.1 port 5184 and run `python tests/analytics.py` with Playwright and Chromium. The test intercepts API traffic using synthetic fixtures.

## Phase 11 · Focus Studio

Upgrade from the clean Phase 10 (0.10.0) source. Close older tabs, stop the running API and use `./Start.ps1 -Rebuild` from PowerShell. Preserve your existing database and launcher option. No database migration or audio download is needed.

### Running a session

- Today, Planner and Focus share one timer. Pick an intention and optionally connect a Planner task from the selected date, a goal or a Second Brain note. Linked tasks can supply a goal or note. Review the choices before starting. Finishing a session leaves the task and milestone completion decisions to you.
- Defaults are 25 minutes of focus, a five-minute short break and a 15-minute long break. Set each interval to 1–180 whole minutes when idle. After every fourth completed focus interval on the same local day, the next interval is a long break. Start each interval manually. Pausing freezes the countdown. Reset discards the current interval and its distraction count.
- Use + Distraction to count interruptions during focus. Rain, forest and café are synthesized soundscapes using Web Audio. They play only after your selection, continue during pauses and stop when you leave Focus or select Off. Full screen falls back to a page overlay if the browser declines native full screen. Use the exit button or Escape.
- The device clock determines the deadline. Running timers continue while the tab is closed. Reopening the account settles a finished interval using its original deadline. Wait for Saved to PostgreSQL before leaving. Avoid simultaneous edits on multiple devices. A still-running Phase 10 timer on the same browser is carried forward on the first upgrade.

### Statistics and privacy

- Focus minutes and heatmaps split active time by local hour, including the current interval. Pauses and breaks are excluded. Sessions, streaks, distractions in completed sessions and XP belong to the finish date. A completed session earns one bloom and one XP per full five minutes. The illustration shows up to 18 plants. These are timer records, not a measure of attention.
- The coach uses a local seven-day summary. Ask Groq sends the session, minute and distraction totals plus the most active hour through the existing server assistant. It is an explicit one-off request independent of the Copilot chat setting. Intentions, note contents, titles and identifiers are excluded. A local suggestion remains available if the request fails.
- The signed-in account's workspace contains settings, intention, selected links, timer state and session history. They are included in JSON backups and count towards the shared workspace request limit. Ambient audio settings last only while Focus Studio is open.
- Run `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. Use `python tests/focus.py` only with a disposable PostgreSQL database and the built API on port 5184. The Playwright test creates two accounts, advances browser time and simulates Groq.

## Phase 10 · Second Brain

Start with version 0.9.0. Close older tabs, stop the old server and run `./Start.ps1 -Rebuild` in PowerShell. Keep the existing database and launcher option. No schema migration is needed. Notes, subjects, links, review history and cards live in the account's versioned JSON workspace. They are included in JSON exports. The existing 5 MB request limit covers the whole workspace. Use text notes up to 50,000 characters each and wait for the save indicator before closing.

### Notes and links

- Select Notes, then create a note or add three example networking notes. Set a notebook path such as `University / Networks / Routing`. Folders are derived from paths and disappear when empty. Use search for titles, body, subjects, paths and tags.
- Markdown is the saved format. Rich text supports bold, italic and plain-text paste. Read & check renders simple headings, quotes, bullets, basic emphasis, inline code, fenced code with token highlighting, and interactive `- [ ]` items. Raw HTML is displayed as text.
- Link notes through Links for stable references across renames. A `[[Title]]` reference follows the current title, so use unique titles and update the text when renaming. The Graph shows note links. Drag nodes or the background and use the zoom controls. Layout changes last until you leave the graph.
- In Details, choose a goal or create a revision task. The first available slot between 08:00 and 22:00 is used. A full day leaves the task unscheduled. Follow the task from Links to Planner. Removing a note detaches its tasks and removes its study cards and associated XP.

### Study and privacy

- Select text, then open AI and choose Explain selection. Ask notes ranks excerpts locally by matching words across the library. Review the Groq preview before sending. Ask Groq submits the selected request and up to 2,900 characters through the existing assistant even if Copilot chat is disabled. Existing chat features may share task titles when enabled. Avoid sensitive material.
- English and Sinhala model responses use the configured Groq key. The local fallback provides original-language extracts, keyword suggestions and card templates. Format a note as `Term: definition` for local generation. Review generated text before adding it. Each card draft line uses `Question | Answer`.
- Add a subject in Details. In Study, set an exam date, filter by subject and review due cards. Again returns a card to the queue. Successful intervals are 1, 3, 7, 14, 30 and 60 days. Each correct card earns 5 XP once per day. Statistics and XP use the last 500 attempts per card. Practice quizzes are self-scored.
- Verify with `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. With an isolated disposable database, API on port 5184 and Playwright Chromium, run `python tests/brain.py`. The test creates accounts and simulates the cloud response.

## Phase 09 · Goals and projects

Start from the merged 0.8.0 source. Close old tabs, stop the old API, and run `./Start.ps1 -Rebuild` in PowerShell. Keep using `-UseInstalledPostgres` if you previously used that option. Goals and milestones are optional fields in the existing per-account workspace. No database reset or new API key is needed. Workspace JSON exports include goals and milestones.

- In Goals, save a specific outcome, success measure, realistic plan, motivation and deadline. Pick a horizon and area. Vision board displays your caption with an illustrated landscape. Select a card to return to the goal.
- Add a milestone or choose Break down goal. Type a project name to create a group within a goal. Use the project label on a milestone to move it. Empty groups disappear. Drag between board columns or use the status menu on touch devices and keyboards.
- Local draft uses templates. Ask Groq explicitly submits the title, measure, plan and deadline through the existing authenticated assistant, independently of the Copilot chat preference. Review up to six lines before saving. A failed request supplies a local draft. Once added, linked tasks are ordinary Planner tasks and may appear in enabled cloud assistant context.
- Steps are spaced across the selected start and deadline. Each gets the first available five-minute-aligned slot in 08:00–22:00 on its day, after the current minute for today. If there is no room it stays unscheduled. Open the date link to edit in Planner. Deleting the task deletes that milestone. Removing a goal detaches its tasks and reverses its XP.
- Progress is the fraction of milestones completed. Each earns 10 XP on completion, even when finished early. Completing every milestone in a nonempty goal adds 50 XP. Reopening work reverses the relevant rewards. Reviews use the top date selector, Monday-based weeks and calendar months. Counts reflect current records, with actual completion dates kept separately from planned dates.
- Run `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. With a disposable PostgreSQL instance and API on port 5184, run `python tests/goals.py` with Playwright Chromium installed. This creates test accounts.

## Phase 08 · Health, wellness and lifestyle

Start with a clean, committed Phase 07 (0.7.0) checkout. Stop the old API and run `./Start.ps1 -Rebuild` from the project root, adding `-UseInstalledPostgres` if that is your existing setup. The API stores validated wellness entries inside the signed-in account's versioned daily workspace. No PostgreSQL schema change is required. Close older Life OS tabs before using this build.

### Daily check-in

- Select **Wellness → Daily**. Use the date arrows to add or correct past entries. The three animated rings open their weekly charts. The XP total covers all habits, including reading.
- Log the night on the date you woke up. Sleep duration is the local clock interval from bedtime to wake time, including midnight rollover. It does not measure awakenings or sleep stages. Enter a self-reported quality rating from 1 to 5.
- Log weight in kilograms and waist, chest or hip measurements in centimeters. Select a measurement to open its chart. Mood is shared with the journal. Select a stress rating from 1 to 5 or tap the selected value to clear it.
- Add a meal and optionally enter whole kcal and grams of protein. Daily totals sum the supplied values only. No automatic nutrient estimation is performed. Select any logged meal, workout or practice to edit or delete it.
- Water uses the same glass count as Today. Workouts and mindfulness sessions add minutes to their corresponding garden habits. Garden progress stops at the target while this workspace shows the full minutes. The garden awards 25 XP per completed habit per day. Only record each activity once. To replace an earlier manual entry, remove those manual minutes before adding a detailed workout. Deleting the workout restores the remaining manual minutes.

### Mind studio and reports

**Mind studio** provides visual prompts for breathing and meditation. Choose 1, 3, 5 or 10 minutes. Timers support pause, resume and reset. Select **Log completed session** once after finishing. Changing day, leaving the studio or reloading resets an unfinished timer.

**Weekly report** covers Monday to Sunday. Select a metric and a date to inspect the trend, or use the arrows to move between weeks. Averages for sleep, stress, nutrition and body measurements omit missing readings. Workout and practice minutes include manual garden progress. The CSV includes daily numbers and mood, excluding names of meals and workouts.

The local nearest-neighbor model ranks incomplete habits using up to five similar days from the previous 60 logged days. It compares progress on the other habits and favors matching weekdays. With fewer than three examples, suggestions use current progress. This feature offers habit prompts only. It does not diagnose conditions, recommend treatments or set medical targets.

### Privacy and verification

The existing planner JSON backup now contains wellness data. Keep that file and weekly CSV exports private. Database administrators can read the workspace. The app does not separately encrypt wellness records. The suggestion model runs in the browser without a provider key. Existing opt-in cloud chat can still share habit progress or any details you type. It does not automatically include the dedicated wellness log.

Run `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. For optional end-to-end checks run `python tests/wellness.py` with Python Playwright and Chromium against a disposable local database and API on port 5184. The test creates accounts with synthetic data and checks weekly downloads, account isolation, XP restoration and responsive views.

## Phase 07 · Personal finance

Start with Phase 06.2 committed. Stop the previous server, then run `./Start.ps1 -Rebuild` from the project root in PowerShell. Keep the same database option (add `-UseInstalledPostgres` if appropriate). The API creates the separate `lifeos_finance` table on startup. Your database role needs permission to create that table. There is no data reset.

### First month

1. Open **Finance → Add account**. Choose a nickname, opening balance and currency. Record cash, bank and digital accounts manually. Never enter bank credentials, card numbers or PINs.
2. Choose **+ Transaction** to add income or an expense. Select a row in **Activity** to edit or delete it. Account balance includes the opening balance and all recorded transactions, including any future-dated entries. The other overview figures refer to the selected month and currency. Opening balances are excluded from income.
3. Set a monthly spending limit. The dashboard flags approximately 80% usage, actual overspending, unpaid bills that would exceed the limit and projected overspending. Alerts appear in the Finance page only. Click a monthly bar to change month or a category to filter activity.
4. In **Goals & bills**, add savings targets and update saved amounts manually. Goals track progress without moving money. Add a subscription with its first payment date and optional end date. Short months use their last day. **Mark paid** posts one expense for that due date. Deleting the expense reopens the bill. Deleting a subscription keeps recorded payments. Schedule edits affect unpaid occurrences including earlier months. There is no automatic debit or bank connection.
5. Select days in **Calendar** to inspect or record entries. In **Report**, download a monthly CSV or the separate all-currency JSON export. Finance data is excluded from the planner backup and assistant context. Keep export files private. This release provides export only.

### Calculation and storage

Amounts use integer minor units, with up to two decimal places. The supported currencies are LKR, USD, EUR, GBP, INR, AUD, CAD and SGD. Currency views stay separate. There is no currency conversion. Use one spending limit per month per currency.

The local forecast compares month-to-date expenses with the same point in each of the preceding 12 months. With at least three months of expenses it estimates remaining spending from the three closest months. With less history, a daily-pace estimate appears from day five when spending is recorded. Forecasts are estimates based on your entries. Incomplete history, irregular purchases and future entries can distort comparisons. No cloud AI key is needed.

The authenticated API reads and writes only the signed-in account's ledger. The database stores JSONB, with revision checks for concurrent edits. Reload before retrying a stale save. The ledger is not encrypted separately from the database. Administrators with database access can read it. The local edition supports up to 100 accounts, 15,000 transactions, 500 subscriptions, 200 goals and 1,500 budgets per user, subject to the request size limit.

### Verification

Run `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. The existing CI workflow includes these checks. To run optional browser checks, start the app with a disposable database and Chromium installed through Python Playwright. Run `python tests/finance.py`. It creates two temporary test users and checks isolation, reports, balances, subscriptions and stale writes.

## Phase 06.2 · Life Copilot

Start from a committed Phase 06.1 checkout. Stop any old server and run `./Start.ps1 -Rebuild` in PowerShell. Keep your usual database option. The first launch automatically adds the nullable `protected_groq_key` column to `lifeos_accounts`. The database role must be able to alter that table.

- **Copilot** opens the persistent workspace. The small **Ask Life OS** dialog is still available for temporary chats. The new workspace keeps the last 40 exchanges in the account's PostgreSQL workspace. Clear them in Copilot settings. JSON exports contain these exchanges. Do not enter secrets in chat.
- **Weekly report** uses the Monday–Sunday week containing the selected date. Completed focus minutes use estimated durations. **Coach me** and the weekly chart suggest next steps. Recommendations appear within the app. There are no background notifications.
- **Plan my week** applies the 60-day scheduling model to each remaining day in that week. It proposes times for unscheduled or flexible work on the original day. Review before applying. Fixed and completed tasks stay put.
- **Break down a task** uses local templates for study, software work, writing, wellness and other tasks. Choose an unfinished task of three minutes or more that is not fixed. Applying replaces it with three steps whose durations add up to the original duration.
- Choose **English** or **සිංහල**. Try “Add reading at 16:00 for 30 min” or “එක් කරන්න පාඩම් කිරීම 16:00 මිනිත්තු 30”. The Sinhala controls offer weekly plans, reports, coaching and habits. Some interface labels remain English. Open-ended bilingual conversation requires cloud chat.
- The microphone uses browser speech recognition and places the transcript in the composer for review. **Listen** uses speech synthesis. Browser services may process audio or text online. Microphone permissions and available voices vary by language and device.

### Personal keys and data sharing

Copilot starts in local mode. Use **Copilot → Settings** to save a personal Groq key, then turn on **Enable Groq chat**. A saved key is untested until a reply succeeds. A green indicator means the last cloud response succeeded. If a request fails, Copilot shows the local response. Weekly planning, task creation drafts and breakdowns run locally.

With cloud enabled, Copilot sends your question, daily planner facts, habit suggestion, weekly summary and up to five previous Groq exchanges (1,800 history characters) to the provider. It excludes journal text and daily notes unless pasted into the chat. The older quick assistant keeps its own opt-in and session-only conversation.

ASP.NET Core Data Protection protects each personal key with an account-specific purpose. The API returns status only. The key is excluded from workspace exports. Keep the app on loopback and protect the server's OS account and Data Protection key ring. Losing the ring may require re-entering the key. A personal key overrides the optional shared server key for both assistants. Removing it restores the server fallback if set.

### Checks

Run `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. The existing CI workflow includes those checks. For optional browser tests use a disposable PostgreSQL database, no server Groq key, and Python Playwright with Chromium. Run `python tests/copilot.py` on the built app at port 5184. The test creates isolated accounts and simulates provider replies. Check real speech and a live key separately on your device.

## Phase 06.1 · Interactive calendar

Open **Planner → Day** or select the small clock on Today. Choose **Full screen** to fill the browser window. Escape closes an open editor first, then exits the expanded calendar. The compact Today dashboard still has the original timeline and quick planning controls.

- Midnight sits at the top of the 24-hour dial. The orange marker shows local time, and the inner violet hand tracks minutes. Live hands are shown on today's date. Hover or keyboard-focus an arc for a detail card. Select it or press Enter to edit. On a small screen use the agenda for short arcs.
- Drag a colored arc to move a task within the day in five-minute increments. Completed and fixed tasks stay pinned. Overlaps and moves through midnight revert. Use the circle next to an agenda entry to finish or reopen it.
- **Week** shows a scrollable 24-hour grid with seven day columns. Select a heading or event to open that day. Unscheduled items are counted in the heading.
- **Optimize schedule** previews changes for unscheduled tasks and future flexible tasks from 08:00 to 22:00. Stars take the earliest available slot. Other tasks use a local statistical model that estimates the likelihood of completion by hour and category from up to 60 prior days. Defaults favor focus work around 10:00, personal tasks around 14:00 and wellness around 17:00. The model uses scheduled times and completion flags, not measured work times. Proposals are greedy and can leave work unscheduled. Review the list before selecting **Apply changes**. This feature works independently of Groq.

Run the existing web checks and build before publishing. For the optional Playwright test run `python tests/studio.py` on a disposable local database with the built API running. It creates a sample account. Use a pull request from `feature/phase-06-1-clock` based on Phase 06 and tag the verified merged commit `v0.6.1`.

## Phase 06 · Life assistant

Stop the old server, then run `./Start.ps1 -Rebuild` in PowerShell from the project root. Add `-UseInstalledPostgres` if you already use installed PostgreSQL. Keep your existing database. No schema change is required.

Choose a date and open **Ask Life OS** beside the date arrows. The assistant starts in local mode each time.

- Try **Add urgent study notes at 3 pm for 45 minutes**. Use one English task at a time, 12-hour or 24-hour time, and whole minutes or hours. Default duration is 30 minutes. Select the date first. Recurring tasks and reminders are outside this release.
- Try **Add reading for 20 min**, apply it, then **Plan my day**. The planner fills open five-minute slots between 08:00 and 22:00, starting after the current minute today. It keeps existing blocks and reports tasks that do not fit. If a new task overlaps, review the proposed alternative before applying.
- **Priorities** highlights imminent work, starred tasks and focus tasks. **Insights** counts completed tasks and estimated focus minutes over seven calendar days ending on the selected date. **Habits** suggests a small next step based on logged days. **Morning briefing** and **Evening recap** run on demand.
- Local mode uses the task classifier, scheduling rules and templated replies. It works without a cloud connection once the app and dependencies are installed. Life OS still needs its local server and database.

### Optional Groq chat

Create a key at [Groq Console](https://console.groq.com/keys). Check [plan limits](https://console.groq.com/docs/rate-limits). Keep it off GitHub. To avoid putting the key into command history, run in PowerShell before launching the app.

```powershell
$env:GROQ_API_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Groq key" -AsSecureString)).Password
try { .\Start.ps1 -Rebuild } finally { Remove-Item Env:GROQ_API_KEY -ErrorAction SilentlyContinue }
```

Turn on **Use Groq for chat and briefings** in the assistant. The authenticated server calls `openai/gpt-oss-20b`. The key is shared by local accounts through the server. The provider receives the question, up to three recent cloud exchanges, selected date, local time, priorities, scheduled task details, habit suggestion and progress totals. Journal text, planner notes and mood are excluded unless you type them into chat. Closing the dialog clears chat in the browser. Provider retention policies apply separately.

Cloud responses are read-only. Check suggestions against your calendar. A missing key, timeout or provider error switches that response to local rules. Task drafts, conflict checks and automatic scheduling stay local.

### Verification and release

Run `npm test --prefix web`, `npm run build --prefix web` and `dotnet build LifeOS.slnx -c Release`. These checks also run on pull requests to main. For optional browser coverage use a disposable PostgreSQL database with the API running on loopback port 5184, no Groq key, and Python Playwright with Chromium installed. Run `python tests/assistant.py`. It creates a test account and mocks the cloud success response.

Open a pull request from `feature/phase-06-ai-assistant` into main. Review the diff and wait for CI before merging. After verifying the merged commit, tag that commit as `v0.6.0` and publish release notes covering the local defaults and optional data sharing.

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

Use your avatar to edit your greeting, export your planner or sign out. Accounts have separate tasks, daily notes, mood, habits, category examples and theme. The Focus Studio deadline is saved with the signed-in account. Sessions expire after eight hours. Reload and sign in again if a session expires. If a save fails, export unsaved changes before reloading. Use separate browser profiles for simultaneous logins.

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
- Focus Studio uses the browser clock and persists its deadline in the account workspace. The previous hosted demo uses a different browser origin. It stays independent and its data is not imported.
- The local Naive Bayes classifier uses example words and labels from saved tasks. Unrecognized terms default to Personal. A deterministic scheduler places high-priority tasks first, then Focus tasks, at five-minute intervals within the selected window. Tasks with no room remain unscheduled. The local classifier and scheduler run without an external AI call or API key.

## Verification

Run npm test in web for offline classifier and scheduler tests. The optional Python Playwright test in tests/smoke.py expects a disposable database, a running API, Playwright Chromium and environment variables LIFEOS_TEST_ID (short unique alphanumeric suffix) and LIFEOS_TEST_PASS (a disposable 12–128 character password). LIFEOS_BROWSER can specify a Chromium executable. It creates two test users and writes data. Never point it at your personal database. The optional LIFEOS_IMPORT test uses a dedicated fixture with the name Legacy. Restart the API and run the same test with the restart argument to verify persistence.
