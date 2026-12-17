# Old-address redirect set — PREPPED, DO NOT PUBLISH YET

For cutover day (see ~/workspace/host-migration-2026-12-17/PLAN.md, step 5), when GitHub
Pages stops serving the storefront and the old address
https://prateekpannu12.github.io/products/ becomes a bare redirect only — no forms, no
content, no commerce.

Each file here mirrors a live page path and forwards to the same path on the new host.
Before publishing:
1. Replace every `{{NEW_BASE}}` with the real Cloudflare address, e.g.
   `https://forever-ai.pages.dev/` (must end with `/`; the old site lived under
   `/products/`, the new one is served from the root of its address — if the chosen
   project URL includes a path prefix, include it in NEW_BASE).
2. Copy this folder's contents over the Pages source (docs/) so ONLY these stubs are
   served, and confirm a quiz URL and the root both forward correctly.
3. The game demo and the Imaginal Act app stubs are included (space-trade/, imaginal-act-app/).
