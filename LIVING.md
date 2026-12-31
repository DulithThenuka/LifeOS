# LifeOS 0.16.4-beta.1 • Living dashboard

This frontend patch targets the Phase 15 merge 4fc34f82bb5817730c96c270060c67ecae14f9eb. It does not publish a release, modify the database schema, change Render configuration or transfer your local records. See CLOUD.md for the separate hosting workflow. The local and cloud databases are independent.

## Explore

1. Open Today or Habits. Use the landscape button in the top right of the illustration. Pick Village, Camp, Lotus, Lanterns or Classic. Auto follows local time and uses the night scene in dark mode. A time override lasts for this visit. The landscape, dark mode, reduce-motion preference and clock visibility are saved with the workspace.
2. Enable Show planner clock on Today for the interactive dial. The new landscapes hide it by default. The clock still opens Planner. Classic uses the previous illustrated hills.
3. Existing customized widget order is retained. Use Customize to move individual widgets. Reset layout restores all widgets and the new default order after confirmation. It replaces your layout preferences.
4. The bookshelf displays up to nine notes with pinned notes first. Click a spine to open it. Add note creates a Second Brain note under Bookshelf. Note privacy hides titles.
5. Drag the moon or move the slider to change the proposed duration in 15-minute steps, anchored to wake time. Exact times are also editable. Log sleep writes to Wellness for the night ending today. Review previous nights in Wellness.
6. In Explore, Travel creates five-minute unscheduled Planner tasks prefixed with “Pack · ”. Complete them from either view. Renaming a task to remove the prefix takes it off the packing list. Study shows the nearest upcoming exam and due cards. Yoga logs a completed light workout and updates movement progress. Edit mistakes in Wellness.

## Scope and QA

The dashboard and selectors are implemented. Travel, Study and Yoga are compact widgets. Full trip itineraries, geographic maps and guided video classes are outside this beta. Existing account, planner, garden and study pages remain in place.

Run npm ci --prefix web, npm test --prefix web and npm run build --prefix web. Start the local application and use a test account. Check desktop and phone sizes, light and dark mode, reduced motion, keyboard navigation, sleep over midnight, a packing item in Planner and an opened note. Check the same account on a second browser before merging. Use separate test records for screenshot sessions.

## Design references and runtime choices

All 17 linked project READMEs were reviewed. Only three npm packages are added to the runtime. The project and lock files pin their versions. The canvas scenes use original drawing routines with a cached scenery layer and a separate particle pass. Animation pauses out of view. See THIRD-PARTY-NOTICES.txt for dependencies.

| Reference | Role |
| --- | --- |
| [GSAP](https://github.com/greensock/GSAP) | Installed for scene transitions |
| [spectral.js](https://github.com/rvanwijnen/spectral.js) | Installed for mountain palette mixing |
| [hairline](https://github.com/lucasmarkes/hairline) | Installed for the interactive Travel terrain |
| [unslop](https://github.com/heydamir/unslop), [Impeccable](https://github.com/pbakaus/impeccable) | Visual review of hierarchy, text and controls |
| [dimensional-drawing](https://github.com/enesozturk/dimensional-drawing), [anatomy](https://github.com/wheresryan22/anatomy) | References for geometry and direct manipulation of the sleep dial |
| [shadcn/ui](https://github.com/shadcn-ui/ui), [liquid-glass](https://github.com/bilalgursen/liquid-glass) | Picker interaction and translucent control references, implemented with native dialog and CSS |
| [canvas-ui](https://github.com/DavidHDev/canvas-ui), [pixelcore](https://github.com/xikhar/pixelcore), [css-doodle](https://github.com/css-doodle/css-doodle), [GLSL studies](https://github.com/gokayfem/glsl-studies) | Layering, repetition and light references for the 2D renderer |
| [looseleaf](https://github.com/kevintngo/looseleaf), [Tegaki](https://github.com/gkurt/tegaki) | Evaluated for journal treatments. Handwriting is deferred |
| [MapToPoster](https://github.com/originalankur/maptoposter), [Three.js](https://github.com/mrdoob/three.js) | Evaluated for future map or 3D work. The trip widget uses no map service or geolocation |

## Phase 16.2 · Stillwater Lake

Choose Explore (the mountain icon on phones) beside the landscape picker.
The lake opens over the current day. Scene changes the lighting, weather,
season and rendering quality. The white marker toggles the cabin lights.
Grove adds progress to the selected day's usual habits. Completed habits
add shoreline trees, with up to twelve shown. Future dates are read-only.
Use Daily habits to correct an entry. Sound reuses the Focus sound generator.
It starts muted, continues with the controls hidden and stops on exit.
Scene choices reset on exit. Habit updates use normal workspace sync.

Use Hide for a quiet view, Show controls to return and the X to leave.
The full-screen control appears on supporting browsers. Escape may first
leave browser full-screen mode or dismiss a panel. Eco targets 15 frames per
second and High targets 30. Auto adapts to screen size and slow frames.
Still and system reduced motion disable animation. The landscape is an
original Canvas 2D illustration. Weather is simulated locally.

For a quick check, switch between Day and Night, toggle the cabin, try
Snow with Eco, and change the viewport. In a test account complete one
habit in Grove and verify the same total in Daily habits after closing.

## Phase 16.3 · Bloom navigation

On phones and tablets, Today, Planner, Habits and Journal stay in the bottom
bar. More opens the remaining workspaces, search and the trophy shelf.
On a desktop, use the sidebar toggle to switch between icons and labels.
Settings → Appearance includes Bloom. Existing accent choices are retained.
Your saved landscape and widget order remain in place. Explore opens
Stillwater Lake from Today and Habits.

For a quick check, open More → Focus, return to Today, change the theme,
then increase and decrease Water. Check that the glass and habit agree.
On a narrow screen, open More and rotate or resize to desktop width.
The sheet should close and the sidebar should become available.

## Phase 16.4 · Living Garden

Each habit grows from seed to sprout, bud, bloom and glowing bloom as you
log progress. Choose a flower when creating a habit. The plants in Today
and the landscape use the same daily entries. Undoing progress also
reverses growth. The My day ring tracks completed habits, while the XP
in the greeting counts habit rewards for that day. Find profile setup
in the profile menu.

Try completing the last habit with Pour a glass. Check Full bloom,
then remove one glass and confirm the ring, plant and XP update.

## Phase 16.5 · Glasshouse Garden

Choose Visit garden beside Daily habits on Today or Habits. Select a
flower, then use + or − to change that habit on the selected date.
The Water plant button plays an effect without logging a drink or earning XP.
Future days are read-only. Manage workout and breathing session minutes
in Wellness. Gardens hold four habits per bed. Use the arrows for more.

Scene changes last until you leave. Pick a season and light, pause
movement, or use full screen where supported. Escape dismisses the scene
panel or leaves the garden. Device reduced motion takes priority.

Your account's existing XP lights the lantern path at 100, adds water
lilies at 200 and grows a flowering orchard at 300. Undoing activity
can hide those features again. There is no separate garden save.

To verify, log the final glass in the garden, check the new total on
Today, reload, then undo it. Check that watering alone leaves XP unchanged.

## Phase 16.6 · Cinematic garden

Open Today or Habits → Visit garden → Scene. Auto uses Eco when the
viewport is narrower than 600 px at selection, the browser reports four
or fewer logical cores, or reported device memory is under 4 GB. Otherwise
it starts in Balanced. Six successive rendered frames more than 110 ms
apart trigger an Eco fallback in Auto. Explicit 3D choices override this
speed check. Invalid WebGL contexts and load failures fall back to Eco.

Balanced and High load Three.js on demand. Use + Glasshouse to move in
and Garden view to pull back. Mouse movement gently turns the camera.
High adds a moving shadow map, denser foliage and a larger reflection
buffer. The main drawing buffer is capped at about 0.95 or 2.1 megapixels.
Rendering pauses on hidden tabs. With reduced motion camera changes are
instant and the lake is still. Choose Rain in Winter for snowfall.
Eco keeps the original 2D scene, without the 3D zoom.

Graphics and scene choices apply to the current visit. Changing light,
season, quality, motion or unlock tier may reset the camera. Habit
progress, logging, XP and the calendar continue to use the existing data.
No database changes or remote graphics assets are required.

For a local check, compare Eco and Balanced, move the camera, switch to
Night, log and undo a glass, then leave and refresh. Also check selection
and scene switching with reduced motion enabled and WebGL unavailable.

## Phase 16.7 · Interactive sanctuary

From Daily habits choose Visit garden. Garden, Glasshouse and Pond are
available in every graphics mode. Moon cove opens at 200 total XP.
The original + Glasshouse zoom is still available in 3D. The Glasshouse
tab opens the illustrated interior. Use Escape to dismiss a panel, leave
Relax or return outdoors before leaving the garden.

Water each collectible three times to grow it. Décor cycles through
brass, porcelain and jade. These settings and growth use the existing
workspace preferences. They do not add XP or change hydration records.
Dawn lotus is always available. Amber star opens at 100 XP, Iris mist
at a three-day best habit streak, Jade lily after a completed focus
session and Moon orchid at 300 XP. Rewards follow the underlying records.
Undoing progress can lock a flower again without erasing its growth.

Tap the pond for rings or the night light for a firefly burst. Relax
hides controls. Scene offers optional locally generated environmental
audio, a volume slider, camera tour and device-local lighting. Audio
starts off and closes on exit. 3D tours glide around the garden and Eco
uses a slow pan. Local time checks the device clock every 30 seconds.
Manual lighting overrides it. Motion settings suppress moving effects.

## Phase 16.8 — Living ecosystem

In Garden, open Scene to place lanterns on either or both banks. This preference
travels with the botanical collection. Balanced and High allow three camera
steps in each direction. Centre camera resets the angle. The existing glasshouse
zoom and automatic tour are still available.

Butterflies appear during dry daylight and golden hour outside winter. A blue
morpho joins them at 100 XP or a three-day habit streak. Eco uses a flat blue
butterfly and fewer particles. The WebGL flock shares a single instanced mesh.
Look for drifting clouds, mist, autumn leaves, rain rings and the night sky.

Tap the pond to scatter food or use Feed koi for a central feeding spot.
The fish approach and return to their previous routes. With motion paused,
food appears without moving the fish. Feeding awards no XP, writes no habit
data and leaves no history. Camera rotation lasts for this garden visit.

## Phase 16.9 — Growth journal

Open Habits and scroll below Daily habits. The journal shows a rolling seven-day
window ending on the selected date, capped at today. Select a calendar day or
flower to explore earlier days. Today returns to the current date. Each plant
represents that day's mean progress across all current habits. Colours cycle
by position. An explicit zero counts, while dates without any habit entries
are excluded from averages. Historical scores use current targets because
the workspace does not store target snapshots.

Focus sessions count on their completion date. The fifth completed session
unlocks Quiet rose in the Glasshouse. The journal calculates its milestones
from existing records and updates after reversals. Opening the journal
does not write records or grant XP. No migration or new dependency is needed.
