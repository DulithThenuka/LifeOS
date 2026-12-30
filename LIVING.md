# LifeOS 0.16.0-beta.1 • Living dashboard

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
