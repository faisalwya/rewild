# Rewild

A cozy restoration game prototype. A drought and pollution left a valley silent; you clean the river, reshape the land and plant, and wildlife returns species by species.

Portrait, mobile-first, soft clay 3D (three.js r128, kept in `vendor/` so it works offline). Single file on purpose: one file is one complete snapshot.

## Play

- Latest: `index.html` (served by GitHub Pages)
- Every earlier prototype is kept in `versions/` (`rewild-v01.html` to `rewild-v20.html`)

## Working on it

- **Balance numbers** live in the `TUNE` block near the top of the script (energy, costs, stones, seed limits, growth, settle times, gifts, dawn gathering, water). Species needs live in `SPECIES`.
- **Playtest log** (lab panel): when each species showed signs, visited, settled or left, seeds in by source, seeds planted and dried out, energy per day, habitat counts. "Copy log" puts it on the clipboard to paste into a chat.
- **Habitat map** (lab panel toggle): the valley in 2 m squares labelled water, wetland, woodland, scrub, stone, bank, meadow or bare (bare is not drawn). Rules are in `computeHabitat()`.
- **Habitat recipes** (`HABITATS`, next to `TUNE`): a habitat forms wherever everything it needs fits inside one area of the habitat map (its own size per habitat, anywhere). Grown plants and square labels both count. The lab panel shows each recipe's best area so far; formed habitats get an outline and name on the map.
- **Errors** show as a dark bar at the top of the screen (tap to dismiss), since an iPhone Home Screen app has no console.
- **Before pushing**, run `node tools/check.js`. It loads `index.html` and every page in `versions/`, and reports JavaScript errors, broken version links, time jumps after backgrounding and energy over its cap. It needs Playwright once: `npm i --no-save playwright && npx playwright install chromium`.
- **Every push:** bump `BUILD` next to `VERSION` (shown as v17.5 in the lab panel and tab title). A phone running an older build shows a "New version · tap to update" button.
- **New version:** bump `VERSION` and `VERSION_NOTE` and reset `BUILD` to 1 at the top of the script (title, lab label, settings key and "Open vNN" links follow), then run `sh tools/snapshot.sh` to save `versions/rewild-vNN.html`.

## Current state (v20)

- Tools: Plant (6 seeds), Shovel (dig and raise; turns up rocks), Clean (net), Hands (carry one rock or log at a time: seal seeps, riffles, piles; fell dead trees, dig out stumps)
- Polluted river with three sludge seeps, downstream flow, reeds and riffles that filter
- 12 species in tiers (Easy to Rare), clues, a field journal, gifts on settling
- Habitat recipes: Willow bank (beaver, its dam goes there), Reedbed (frogs), Bramble meadow (rabbits), Glade (deer). Other species still use valley-wide needs
- Morning seed gathering, daily energy, pouch limits; Normal and Sandbox rules in the lab panel

## Next

The valley saves itself (localStorage key `rewild-valley`) every 10 seconds and when the app goes to the background, and is restored on launch. Copies in `versions/` don't load or save. If what is saved changes shape, bump `SAVE_FORMAT` so old saves start a fresh valley instead of breaking. While the app is closed or in the background, time passes at `TUNE.away.dayPerHour` game days per real hour, up to `TUNE.away.maxDays` (now 1 day per hour, at most 1 day). On return the valley catches up in one-second steps and a "While you were away" card lists what happened. `TUNE.catchUpMax` now only stops a stalled frame from jumping progress.

Open design topics: species comfort and habitat loss (residents don't leave yet when their habitat breaks up), more recipes and tighter constraints, beaver dam flooding, animal models and movement.
