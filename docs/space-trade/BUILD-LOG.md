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

## 17 December · 17:20 · M5 — Ten-minute hands-free watch run

- Took over the build from the earlier agent. Added `npm run watch -- local|live <seconds>`. It starts a pilot, returns to the title and chooses **Watch it play**, then reads every visible sale receipt from the DOM. Each receipt is checked against a seeded reference run of the same trader.
- Ran it locally against the committed demo in headless Chromium at 960 × 640, with software WebGL. Result: `Watch passed` after 676.7 s of real time and 615.9 s of simulated time. It recorded 26 sales, 26 loads and 26 departures, with no console errors. Every receipt matched the reference port, credits and net worth. All three ports were used and the longest gap between sales was 39.6 s. Net worth rose from 1,400 to 17,388 cr, and the player's own save was unchanged.
- Playwright's bundled browser is missing on this host. Use `CHROME=~/.cache/driftline/chrome-headless-shell-linux64/chrome-headless-shell`.
- Next is the expansion ordered on 17 December: ship interior, planet landing, points of interest, the story and the romance arc.
