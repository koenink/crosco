# Content Factory OS — Control Room

Living flowchart, **zero-AI** control plane. Buka `index.html` (atau GitHub Pages) — jalan offline.

- `graph/embedded.js` = sumber data graf runtime; `graph/v*.json` + `schemas/contracts.json` dihasilkan darinya.
- `assets/diff.js` = diff struktural antar versi · `assets/codegen.js` = codegen workflow n8n.
- Topologi dikunci: ubah graf lewat PR (version bump), bukan drag-and-drop.
- Belum: backend Postgres, webhook n8n nyata, migration plan, drift checker.

## Provider (slot)
Sub-node bisa punya `slot` + `provider`. Manifest di `providers/registry.js` (+ `providers/*.json`). Slot non-AI menolak provider AI; provider custom berstatus `pending-review` sampai di-merge via PR.
