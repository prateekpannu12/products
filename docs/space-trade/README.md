---
published: false
---

# Driftline · Space Trader

[Play the free demo](https://prateekpannu12.github.io/products/space-trade/) · [Current host](https://foreverai-products.pages.dev/space-trade/)

Pilot a small freighter through a changing market. Start near Haven Port, dock, select Star silk, load a few tonnes, and launch for Cinder Forge. Autopilot handles the approach and docking. Sell your cargo, refuel and compare the next route. Trade quotes move with every tonne. News can change the return before you arrive.

## Editions and files

| Build | Play area | Shipyard | Goal | Delivery |
| --- | --- | --- | --- | --- |
| DEMO | Solis, three stations | Fixed Kestrel, 12 t | 12,000 cr | Static Pages demo |
| FULL | Solis, Vela and Nyx, nine stations | Three ships, racks and engines | 120,000 cr | Offline ZIP for a paid downloadable project on `itch.io` |

This repository is public. The prebuilt FULL archive stays out of Git and Pages. The GitHub Pages address now forwards to Cloudflare Pages. Relative asset URLs work under both /products/space-trade/ and /space-trade/. Anyone with the public source and tools can compile it. There is no license server.

- `docs/space-trade/index.html` and `assets/` are generated demo files. These notes and the build log are repository documentation.
- `space-trade/src/data/` contains the validated economy, ship and sector definitions.
- `space-trade/src/sim/` owns the seeded, fixed-step markets, accounting, news, trader and flight. It has no browser or Three.js dependencies.
- `space-trade/src/render/` and `space-trade/src/ui/` draw the scene and instruments. Three.js is the sole runtime dependency.
- `space-trade/blender/` holds the procedural model and material generators. The corresponding exports are in `space-trade/src/assets/`.

## The lantern run

Open **Cabin** and walk over to Juno. Use the comms desk on the port wall to hear from Brask. To visit a planet or investigate a signal, open the sector map **in flight**, select the beacon and engage autopilot. It stops nearby. Press the indicated action to land, scan, salvage or help. At a dock the map lists departure ports only.

On foot, the map shows your heading in white. Look for green residents, orange parcels, gold resources and the blue ship. Speak to the resident before collecting parcels. Bring all three back for the reward. Resources go straight into your hold if there is room. Board and walk to the helm or nav table to lift off.

The demo includes Verdance, three signals, chapter one and two optional scenes with Juno. FULL continues through Tidewater in Vela and Emberfall in Nyx. Follow the cabin objective through the three errands, the Wren and the lantern veil. Build 120,000 cr of net worth and call Brask to finish. If the trading goal comes first, choose **Keep flying**.

Juno’s heart meter reflects your replies. Talk to her aboard and after each surface errand. The romantic ending requires a mutual choice on Emberfall and at least 60 trust. **Skip scene** moves the story forward. Toggle **Juno’s story** in Pause for a friendship-only playthrough. Trading and ship upgrades never require the story.

## Controls

| Action | Input |
| --- | --- |
| Turn and pitch | Drag, or A / D and Up / Down |
| Throttle | W / S |
| Boost and brake | Shift and Space |
| Dock, land or investigate within 340 m | E |
| Enter or exit the cabin | C |
| Walk and jog | WASD or arrows, Shift to jog outside |
| Use or talk | E |
| Choose and continue | 1–3, then Space |
| Autopilot | F |
| Cycle local destinations | R |
| Sector map or market news | M or N |
| Pause and resume | Esc or the pause button |

On touch devices use the flight stick and thrust or brake buttons. The sector map selects a local waypoint during flight. Change systems at a dock. Each departure consumes fuel. If cash runs low, sell your cargo or take a port job with an empty hold. Net worth includes credits, cargo at cost and ship investment. Reaching the goal allows continued play.

Progress saves automatically in browser storage. Use **Continue** on the title screen. **New game** and **Reset progress** ask before replacing the current pilot. **Watch it play** runs a fresh simulation and leaves the save alone.

## Recording and review

Choose **Watch it play** for an opening trip with Juno, Brask’s radio call, a landing and a walk on Verdance. The trader then returns to orbit, loads cargo, delivers it and keeps trading. The sound button toggles synthesized tones. Keep the tab visible while recording.

The game normally adjusts 3D resolution for frame rate. Append `?capture=1` to the game URL for a fixed pixel grid with anti-aliasing, at higher GPU cost. Use hardware acceleration. The HUD stays at browser resolution in both modes. The [review gallery](../../space-trade/review/) is outside the Pages site.

## Build from the repository root

Use Node 24, npm, grep, zip and unzip. The committed assets make Blender optional for a normal build.

```sh
cd space-trade
npm ci
npm run dev
npm run dev:full
```

Run one dev server at a time and open the URL Vite prints. The demo preview uses `/products/space-trade/` and the production HTML resolves assets relative to its location. Run `npm run build` to type-check, test the sim, build both variants, check the Pages output and package the offline game. `npm run build:demo` and `npm run build:full` build each edition independently. Each runs tests first. Vite sets the compile-time `DEMO` flag. Only `--mode full` enables the extra systems and equipment.

To repeat the screen checks, install a local browser with `npx playwright-core install chromium --only-shell` or set `CHROME` to a Chromium executable. With the demo dev server running, run `npm run screens` in another terminal. Look in `build/screens/`. Set `EVIDENCE` to change the destination.

After building, use `npm run preview` to serve the production demo on port 5173. In a second terminal, run `npm run journey -- local` for a real-time trade, refuel, pause, reload and reset in a temporary Chromium profile. Add `touch` to run it in a phone viewport. Set `SNAPSHOTS=trial` for screenshots. Set `CHECK_BUILD=1` when testing the local production build to compare the files loaded in the browser to the files in Git.

After deployment, run `npm run journey -- live`. This always checks SHA-256 hashes for the HTML and every asset. A mismatch can mean that the public cache still serves an older build. Retry after deployment. If the browser cannot use the host's HTTPS proxy, `CURL_TRANSPORT=1` lets curl 7.83 or newer fetch each public response for Chromium. Both paths require the public site to serve the complete game.

## Repeating the trading checks

- `npm run balance -- 5` runs one simulated hour per seed for each edition. Choose another seed count or use `npm run --silent balance -- 5 --json` for a machine-readable table. Net gains include cargo at cost and equipment, less the starting balance and outstanding fuel cost.
- `npm run watch -- live 600` starts a fresh pilot, returns to the title and chooses **Watch it play**. Leave the test running. It observes visible sales and compares each port, cargo receipt, credit balance and net worth with the seeded simulation. It checks for errors, gaps in trading and any change to the original pilot's save. It stops after a sale beyond ten minutes of both real and simulated time. Use `local` in place of `live` for preview.

- `node_modules/.bin/tsx scripts/scenes.mjs` and `node scripts/touch.mjs` check the expansion in preview. `node_modules/.bin/tsx scripts/profile.mjs` measures complete WebGL frame counts and draw calls. Run it alone for useful timing. On this Linux host, use `MESA=1 xvfb-run -a` before a browser command for Mesa software rendering.
- `node_modules/.bin/tsx scripts/offline.mjs` verifies a hull exchange, jump, goal and reload using pilot saves created through normal trading.
- `node_modules/.bin/tsx scripts/fleet.mjs` and `node_modules/.bin/tsx scripts/finale.mjs` use seeded offline saves. Supply the extracted index.html path as the first argument to test the ZIP. The finale check walks to comms, completes each branch and verifies saved flags.

To rebuild the original art with Blender 4.5 LTS, run these commands from `space-trade/` and build again.

```sh
blender -b --factory-startup --python-exit-code 1 --python blender/fleet.py
blender -b --factory-startup --python-exit-code 1 --python blender/sky.py
blender -b --factory-startup --python-exit-code 1 --python blender/scenes.py
npm run build
```

## Release procedure for the owner

1. Commit source under `space-trade/` and only the generated DEMO and project notes under `docs/space-trade/`. Push to `main` and verify both public addresses. Never add a store link or a FULL archive there.
2. Locate `space-trade/releases/Driftline-Full.zip`. Extract a test copy, disconnect from the network and open `index.html` directly. Keep the extracted path and browser profile stable for local saves. Some browsers restrict storage for local files.
3. In the creator dashboard on `itch.io`, create a game project. Choose **Downloadable** as the project kind, and upload the ZIP intact. Leave the browser embed and free-demo options off. The archive contains a single self-contained HTML game, start instructions and the Three.js license.
4. Choose the minimum amount yourself in the project's pricing settings. Complete the seller setup, preview the private page, test the download and make the project public when ready. The distributor handles transactions and delivery.
5. **PayPal setup** belongs in the distributor's seller settings. Connect the account there for direct payments or select the distributor's payout option. There is no field for a standalone PayPal link in this workflow. Do not paste one into either game, these docs, or the listing. A direct link would bypass the distributor's delivery process.

The root-level `SELLING-LINKS.md` records off-site URLs for the owner’s other products. If keeping an existing standalone PayPal URL for those channels, paste it only in that off-Pages inventory. For Driftline use the distributor listing for all referrals.
