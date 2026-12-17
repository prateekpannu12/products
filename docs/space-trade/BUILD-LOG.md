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
