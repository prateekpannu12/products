---
published: false
---

# Driftline build log

Times are UTC. Work began 17 December 2026 at 13:02:51. The target is a free, playable Pages demo and a separate offline download.

## 17 December · 13:34 · M1 — Playable freight loop

- Built the Three.js, TypeScript and Vite project and its fixed-step trading and flight simulation. Seeded market drift, a marginal rate for every tonne, news, route estimates, fuel, equipment, net worth, manual controls, autopilot and the watch trader now share one set of rules. Added local saves, pause, reset, help, generated tones and a win screen.
- The demo ships with three ports, twelve goods, one ship, a 12 t limit and a 12,000 cr goal. The offline edition includes all nine ports and three systems. Its equipment and ship purchases are available at the dock. The demo omits the additional systems and hull data at compile time.
- Blender 4.5.11 LTS ran headlessly. Exported a Kestrel, three port designs, an asteroid and two seeded materials. No third-party artwork or sound. Kept source outside the Pages root, committed the Vite demo and generated the full ZIP outside Git. The README covers both builds and owner setup.
- Eight unit tests passed. The first browser trade took the pilot from 1,400 to 2,588 cr, with 92 of 100 fuel left. Reloading restored Cinder Forge and the balance. The extracted full ZIP ran from disk with networking disabled and jumped to Delta Reach in Vela. The demo grep check found no commercial elements or outer-system data.
- Captured and visually inspected the production title, flight and trade views at 1280 × 800 in Chromium. Fixed a cropped wing, ring angle, wordmark contrast and a launch point that permitted immediate re-docking. All twelve rows and launch controls fit at that size.
- Next steps are live verification, hour-long bot trials, art and movement polish, phone checks and performance measurements. The two larger hulls currently reuse the starter mesh. High-resolution software WebGL is slow on this CPU-only host. The long watch-mode check is pending.

## 17 December · 13:41 · M2 — Recovered verification tools

- Resumed after a host restart. Verified the M1 commit and retained the interrupted balance and browser work. The game and demo assets are unchanged.
- Added a seeded one-hour run per edition with checks for positive bounded quotes, finite flight, stock limits, sale cadence, route variety, the goal and a ledger that charges even the last unrefilled fuel. Run `npm run balance -- 5` or `npm run --silent balance -- 5 --json`. One smoke seed reached the demo goal in 165 s, suggesting a short opening curve. The full pilot stayed in the starter ship.
- The browser harness compares each production response with the checked-in demo using SHA-256. It also records failed requests. The optional `CURL_TRANSPORT=1` retries live HTTPS requests on proxy-constrained hosts and never supplies local files.
- Type checking and all eight tests passed. Compared ten files from Vite preview with the checkout and inspected fresh title, flight and trade captures at 1280 × 800. Ship, station, twelve rows, order controls and launch are all visible. Next are the live Pages run and broader balance trials.

## 17 December · 13:44 · M3 — Live Pages verification

- Pages returned HTTP 200 for all ten game files. The HTML SHA-256 was `286f480961950a76666c98665985b350577fd1c13a20e39ffd30b4d0479e8eea`. Every response matched M1. Direct Chromium requests repeatedly hit the host proxy's `ERR_TUNNEL_CONNECTION_FAILED`. Using curl for HTTPS inside Chromium succeeded, including a fresh fetch on reload. There were no game console, page or resource errors.
- Inspected the live 1280 × 800 title, flight and trade screenshots, plus cruise and receipt views at 1024 × 720. The live journey docked, checked all three locked upgrades and the Solis-only map, loaded 8 t of Star silk, flew to Cinder Forge, sold and refuelled. Credits rose from 1,400 to 2,588. Pause stopped time, reload restored the account and reset worked in the disposable profile.
- Added `npm run journey -- live` and local preview instructions. After a complete sale the old good stays selected with a poor return estimate. Improve the next-route suggestion during the balance pass. Next up are the seeded trials and a real-time watch run.

## 17 December · 13:49 · M4 — Freight balance and route selection

- The initial 16 seeds per edition averaged 189 s to the demo goal. The full trader never fitted upgrades. With upgrades enabled and the old market, six seeds averaged 463,113 cr of net gains in an hour. Compared eight combinations of supply recovery, sensitivity and news strength.
- Reduced the rate response from 0.81% to about 0.44% per tonne, eased ordinary restocking, added extra deliveries for imbalances beyond 40 t and changed news to 85 s shocks of −29% to +47%. An early tuning trial missed the original five-minute warehouse recovery test by one tonne. The extra freight restored that test without weakening it. Charts respond as soon as a bulletin arrives.
- Both the route planner and the pilot consider the marginal return on each additional tonne. Pilots may still select their own quantity. A completed sale selects the next cargo or a new opportunity. The full trader fits equipment and exchanges hulls while reserving working capital.
- Ran `npm run --silent balance -- 64 --json` on the tuned build. Each seed covered one hour at 30 Hz. All 128 runs reached their goals, traded across every available port and reconciled credits, inventory, equipment and all fuel. No warehouse hit its upper limit. The longest temporary shortage was 29 s. A separate six-tonne circuit with 22 s at every dock also profited on all five test seeds.

| Metric over 64 seeded hours each | DEMO | FULL |
| --- | --- | --- |
| Completed sales per hour | 148–152 | 164–171 |
| Net gain after fuel, cr | 75,451–90,443 | 170,287–200,142 |
| Median first goal | 7 min 24 s | 40 min 28 s |
| Lowest bid to highest ask, cr/t | 17–606 | 17–603 |
| Longest gap between sales | 30 s | 33 s |
| News items per hour | 70–75 | 69–74 |
| Final equipment | Kestrel, 12 t | Atlas, all six fittings, 58 t |

- All 13 tests passed. Both editions built, the grep check passed and the demo was 2,508,963 bytes. Viewed the 1280 × 800 title, flight and trade screens again. The initial 7 t Star silk suggestion and the estimate fit beside all 12 rows. Next is the real-time hands-free run. Larger ships still need their own art.

## 17 December · 17:01 · M5 — Ten-minute hands-free watch run

- Took over the build from the earlier agent. Added `npm run watch -- local|live <seconds>`. It starts a pilot, returns to the title and chooses **Watch it play**, then reads every visible sale receipt from the DOM. Each receipt is checked against a seeded reference run of the same trader.
- Ran it locally against the committed demo in headless Chromium at 960 × 640, with software WebGL. Result: `Watch passed` after 676.7 s of real time and 615.9 s of simulated time. It recorded 26 sales, 26 loads and 26 departures, with no console errors. Every receipt matched the reference port, credits and net worth. All three ports were used and the longest gap between sales was 39.6 s. Net worth rose from 1,400 to 17,388 cr, and the player's own save was unchanged.
- Playwright's bundled browser is missing on this host. Use `CHROME=~/.cache/driftline/chrome-headless-shell-linux64/chrome-headless-shell`.
- Next is the expansion ordered on 17 December: ship interior, planet landing, points of interest, the story and the romance arc.

## 17 December · 17:35 · M6 — Walkable ship interior, crew NPC and first planet slice

- **Assets:** `blender/scenes.py` runs headless on Blender 4.0.2 and 4.5. It builds the Kestrel's cabin, three jointed crew figures (the pilot, Juno and a settler, each with hips, knees and shoulders), a 13-piece planet outpost kit and three space relics (a derelict, a distress buoy and an anomaly). Everything is vertex-painted and flat-shaded like the fleet kit. Added 650 kB of GLB in total.
- **Cabin:** Press **Cabin** or **C** from flight or a dock. You get a cutaway view of the Kestrel in which you walk with WASD, the arrow keys or the touch stick. The outside world is drawn behind the cabin from the ship's real position and attitude, so docked stations, flight and planet surfaces all show through the windscreen. There are six interactables: the helm (back to flight or lift off), the nav table (sector map or ascent), the comms desk (story calls or news), the bunk (rest and save), the cargo terminal (hold manifest) and the airlock. Autopilot keeps flying while you are aboard.
- **Crew NPC:** Juno Reyes, the ship's engineer, moves between the reactor, the galley and the windscreen. She walks over when she has something to say. Dialogue uses a panel in the existing UI style, with a portrait, numbered choices, Continue (Space) and Skip scene.
- **Planet slice:** Verdance is an Earth-like globe in Solis with a landing beacon. **Land** takes you to a valley. It has the parked Kestrel, a habitat dome, a greenhouse, a mast, lanterns and 70 instanced trees, bushes and boulders. Juno follows you around. Resource spots add goods to the hold at zero cost and regrow after 150 s. Mara's seed-case errand pays 600 cr. Lift off from the helm to any Solis port.
- **Points of interest:** There is a drifting hulk to salvage, a prism bloom to scan and a distress call to answer. Each pays goods or credits, sets a story flag and cools down for 240 s.
- **Story engine:** Scenes are data. Each one has a place key, story-flag prerequisites, optional net-worth or trip gates, romance and affection gates, and choices. Progress is saved inside the game save, and older saves gain defaults on restore. Chapter one is written, including Juno's first two romance scenes. The romance can be switched off in the pause menu, and every scene can be skipped.
- **Tests:** Eight new sim tests cover landing, liftoff, refuelling on the surface, zero-cost gathering, capacity and regrowth, a one-time errand, site payouts and cooldowns, chapter-one order with romance on and off, migrating and rejecting saves, cabin pathfinding to every station and clear spots on the surface. All 21 tests passed. The demo grep check is clean, and the demo is 3,168,347 bytes.
- **Screens checked:** `scripts/scenes.mjs` seeds saves through the real simulation. Checked eight captures at 1280 × 800 and 1100 × 700: the cabin while docked, Juno's line, her choices, the nav-table prompt, the Verdance surface, the cabin while landed, the Verdance approach with **Land** and the salvaged hulk with Juno's remark. There were no console errors. Ran `npm run --silent scenes`-style captures with `CHROME=…`.
- **Known issues:** In flight, the dialogue panel covers the speed and destination panels. Watch mode does not yet visit the new scenes. The surface camera is fixed to the north.

## 18 December · 01:02 · M7 — Tidewater and Emberfall

- Resumed the inherited work. Added two planets, three Blender figures, four outer sites, errands, chapters two and three and their optional Juno scenes. Map extents now include every beacon. Selecting a remote destination in range of a different port leaves the autopilot button accessible. Kept the new character meshes exclusive to FULL.
- Both builds passed, including the demo grep (3,170,207 bytes) and 23 tests. Autopilot reached all ten non-port destinations. Checked title, flight and trade at 1100 × 700 and six offline surface captures at 1024 × 680. All three planets loaded and walking worked without browser errors. The parked ship can obscure walkers behind it. Surface framing, ending choices, watch routing and the flight dialogue layout are next.
- The raw Vite module directory requires HTTP. Offline checks use the packaged inline HTML. For publication we pull with rebase in a sparse worktree under the ignored build directory, then apply the milestone and verify identical game trees before pushing. This keeps unrelated upstream page edits out of the working checkout.

## 18 December · 01:09 · M8 — Solstice and watch voyage

- The win screen points to the next story objective. Reaching the goal qualifies the pilot for Brask’s finale even if fuel costs reduce net worth later. The recovered vaults light a procession outside the bridge. The final conversation with Juno runs automatically after Brask. A romantic ending requires an affirmative Emberfall choice and trust of at least 60. Declining, skipping or switching romance off gives the crew ending. Both are skippable, mutually exclusive and saved. Re-entering a dock or landing save restores an unfinished arrival scene. Returning to a site on cooldown can advance the story without repeating its reward.
- The watch pilot flies toward Verdance, visits the cabin, talks to Juno and Brask, lands, walks out and takes off for Haven before running the same trade algorithm. Added a separate first-sale allowance for the opening voyage and checks for all three views. The ten-minute browser run is under way. Its first sale matched the reference after 92.7 simulated seconds.
- Both editions built with 25 passing tests and a clean demo grep. Visually checked title, flight, trade, approach, watch dialogue, landing and salvage. In flight the transmission now sits above both speed and destination. Tested both endings in Chromium from seeded late saves with networking off. Walked to comms, finished each branch and checked saved flags and screenshots.
- The original GitHub Pages URL now forwards to Cloudflare Pages under /space-trade/. Verified that the previous absolute /products/space-trade/ script URL there served HTML. Retained the requested GitHub path for preview and switched production assets to relative URLs for both mounts. The live browser harness now follows both hosts. Next are live re-verification, hull and movement polish, mobile, profiling and final acceptance.

## 18 December · 01:16 · M9 — Fleet, movement and touch

- Blender 4.5.11 exported two new hulls using the original drive mounts. Meridian has a split bow, teal nacelles and swept wings. Atlas has an elevated bridge and six ribbed cargo pods. Title, flight, cabin labels and the landing pad follow the current hull. The three original stations and Kestrel regenerated byte-for-byte.
- Lowered the surface camera, made its response independent of frame rate and faded the parked hull when it obscures the pilot. Added a local map and a path for Juno to follow around buildings. Moved the cabin control clear of credits on phones, wrapped the crew HUD and separated overlapping map targets. Disabled beacons had intercepted taps at Cinder Forge. Only flight now shows non-port beacons.
- All 25 tests passed. Both builds and demo grep passed. Inspected 1100 × 720 title, flight and trade, both new ships in orbit and all three landed hulls at 1152 × 720. At 390 × 844, Chromium touch emulation traded silk, gained 492 cr after fuel, reloaded and reset. Also tapped through Juno’s choices, used the stick aboard and ashore, navigated to Verdance, landed and reboarded.
- M8 live check passed through the GitHub and Cloudflare redirects, with curl HTTPS transport in Chromium. All 16 hashes matched, profit after fuel was 486 cr, reload restored 1,886 cr and no browser errors occurred. The M8 real-time watch test passed after 619.3 seconds (615.8 simulated), including cabin, dialogue and planet. All 23 sales matched the reference across three ports. Longest interval between sales was 27.0 seconds, net worth reached 15,242 cr, no errors and no changes to the pilot’s save.
- Next are software WebGL profiling and optimization, final release evidence and live acceptance.

## 18 December · 01:22 · M10 — Release candidate

- Batched twelve thruster lights into one draw, culled asteroids outside the view, stopped redrawing stationary dock backdrops and added adaptive resolution. Added `?capture=1` for a fixed pixel grid and antialiasing when recording. The DOM interface stays sharp at either setting. A camera ray now checks for a wing hiding the pilot on either side of the landing pad.
- Measured complete frames in Chromium with Mesa llvmpipe at 960 × 640. The first column used a 960 × 640 buffer. In the final tuning trial the automatic setting reduced the 3D buffer to 528 × 352 and disabled multisampling. Keeping multisampling with the same smaller buffer gave 6.17 fps in flight. Counts include the cabin’s exterior view. These are CPU-only results. There is no physical GPU on this host, so 60 fps on a midrange laptop remains unverified.

| Scene | Baseline fps | Tuned fps | Draws before | Draws after |
| --- | ---: | ---: | ---: | ---: |
| Title | 5.53 | 17.94 | 30 | 19 |
| Flight at Haven | 4.24 | 9.08 | 41 | 30 |
| Cabin | 4.74 | 16.35 | 39 | 39 |
| Verdance | 7.48 | 21.33 | 53 | 53 |

- Added a simulation campaign that starts at 1,400 cr, earns the goal, flies the actual destinations, restores in-progress errands, recovers the vaults and reaches the partnership ending. No injected credits or story flags. All 26 tests passed. Five more seeded hours per edition reached the goal every time. Demo net gains were 77,779–83,840 cr and FULL gains were 173,045–188,035 cr. FULL reached all nine ports and finished in Atlas on all five seeds.
- Production demo grep passed at 3,180,724 bytes. Rebuilt and integrity-tested the separate offline archive with updated controls and story instructions. Updated the README for the redirect, both editions, recording, controls, local checks and off-site distribution. Vite warns about the large FULL chunk because the offline game embeds every GLB. The archive stays outside Pages and Git.
- Inspected fresh 1280 × 800 title, flight and dock captures. The title hull and engine plumes fit, the flight instruments have clear space and the twelve trade rows, quantity and launch controls fit without scrolling. Next is the final public deployment check and review gallery.

## 18 December · 01:36 · M11 — Final acceptance

The release uses the M10 game files. This milestone adds offline browser checks, a [review gallery](../../space-trade/review/) and the results below. The gallery keeps the endings behind a spoiler disclosure.

1. **Public flight and trade passed.** Chromium followed the GitHub Pages URL to Cloudflare Pages. Because of the host proxy, curl fetched the live HTTPS responses for Chromium. SHA-256 matched the local production HTML and all 15 assets. No console or network errors. Docked at Haven, loaded 7 t of Star silk and sold at Cinder Forge. After fuel the balance rose from 1,400 to 1,886 cr.
2. **Economy passed.** Nine stations across three systems trade twelve goods. Tests cover local production, stock, marginal quotes, recovery and news. The M4 and M10 runs cover 138 simulated hours in total.
3. **Progression passed.** Tests cover equipment and hull changes. The disconnected ZIP check loaded checkpoints earned by the trader, bought a Meridian, jumped to Delta Reach and tested the qualifying sale. The win panel showed 121,227 cr against the 120,000 cr goal after 115 flights and 3,253 t sold.
4. **Edition boundaries passed.** The public map and shipyard enforce Solis, three ports, a 12 t hold and locked upgrades. FULL has all three systems and an operational shipyard. Ran `node scripts/publish.mjs` again. The asset checks and commerce and outer-content grep passed on 3,180,724 bytes of demo output.
5. **Saves passed.** Paused, resumed, reloaded at Cinder with 1,886 cr and reset the demo. FULL retained completion after reload. From two late-game checkpoints in the extracted ZIP, walked to comms and verified the saved partnership and romance-off endings. The M10 campaign test reaches the ending from a fresh game.
6. **Documentation passed.** The [README](README.md) covers both builds, controls, recording, upload of the downloadable ZIP, owner-set pricing and off-site payment setup. No storefront changes or pricing decisions were made.
7. **Hands-free mode passed.** The public demo ran unattended for 662.7 seconds (615.8 simulated) through the cabin, story and Verdance, then completed 23 deliveries across all three Solis ports. Every receipt matched the reference. The longest gap between sales was 50.7 seconds. Final net worth was 15,242 cr. No errors occurred and the original pilot save was unchanged after returning to the title.
8. **Art passed.** Blender generators and exports for all three hulls, station types, characters, environments and props are in source control. The three hulls can be compared on the title screen, in flight and on different planets in the gallery.
9. **Tests and visuals passed.** `npm run check` passed TypeScript and all 26 tests with no skips. Inspected title, flight and trade in production preview and on the live game, plus the cabin, conversation, salvage, approach, surface walks, outer planets, watch mode, goal and both endings. Flight dialogue leaves speed and destination visible. The touch gallery is from the M9 emulated phone pass.
10. **Download passed.** `space-trade/releases/Driftline-Full.zip` passed `unzip -t`. The extracted HTML matched the offline build and ran with browser networking disabled. The ZIP remains in the local checkout outside Git and Pages. SHA-256 is `5143310eda2c1e378d1566f79fa582b1f88684f275ae67ec4b520c7614ec6cec`.

Ready for the 18 December 13:02 UTC review. Physical phone behavior and the 60 fps laptop target remain unverified on this CPU-only host. See M9 and M10 for measurements. To preserve unrelated files in the original checkout, each milestone was integrated after `git pull --rebase origin main` in a sparse worktree limited to the two game directories. The local and upstream histories differ.
