# Content Factory OS — Control Room

Living flowchart, **zero-AI** control plane. Buka `index.html` (atau GitHub Pages) — jalan offline.

- `graph/embedded.js` = sumber data graf runtime; `graph/v*.json` + `schemas/contracts.json` dihasilkan darinya.
- `assets/diff.js` = diff struktural antar versi · `assets/codegen.js` = codegen workflow n8n.
- Topologi dikunci: ubah graf lewat PR (version bump), bukan drag-and-drop.
- Belum: backend Postgres, webhook n8n nyata, migration plan, drift checker.

## Provider (slot)
Sub-node bisa punya `slot` + `provider`. Manifest di `providers/registry.js` (+ `providers/*.json`). Slot non-AI menolak provider AI; provider custom berstatus `pending-review` sampai di-merge via PR.

## Backend (Fase 1)
`docker compose up` → Postgres 16 + pgvector + API (`:8080`). Skema: `server/sql/001_init.sql`.
Aturan ditegakkan di server: validasi graf, bump semver sesuai migration plan, 2 approval (bukan pembuat), satu versi aktif, versi non-draft immutable (trigger), audit log append-only `model_calls = 0`.
Auth saat ini STUB header (`x-user-id`, `x-role`) — ganti Better Auth + RBAC. Tes logika: `npm test`.
`npm run seed` memuat graph/v*.json (versi terakhir aktif). UI: tombol ☁ Server → hubungkan, kirim draft, approve/activate/rollback, muat versi dari server. Set `ALLOW_ORIGIN` ke origin UI di luar dev.

## Run via n8n
Browser → API `/runs` → n8n webhook `/webhook/cf/<stage>` (header `x-cf-secret`). n8n melapor ke `callback_url` dengan `x-run-token` sekali pakai; run yang tak melapor sampai deadline ditandai `failed (timeout)`.
Env: `N8N_BASE_URL`, `N8N_SHARED_SECRET`, `PUBLIC_API_URL`. Di n8n buat credential Header Auth (`x-cf-secret`) dan pasang ke node Trigger hasil codegen. Peran `operator`/`admin` boleh menjalankan run. SQL baru: `server/sql/002_runs.sql` (DB lama: jalankan manual).

## Auth & RBAC
Login `POST /auth/login` → token Bearer (HS256, 8 jam); password scrypt; rate limit 5 percobaan/15 menit; user dicek aktif di DB tiap request (nonaktifkan user = token langsung mati). Peran: author (buat draft), reviewer (approve), operator (run), admin (aktivasi, rollback, kelola user). Semua endpoint kecuali login & callback run butuh login.
Bootstrap admin: `PASSWORD='min-12-karakter' DATABASE_URL=… npm run create-user -- admin@contoh.id admin`. Wajib `JWT_SECRET` ≥32 karakter. `AUTH_STUB=1` hanya dev. SQL: `server/sql/003_users.sql`. Pemakaian HTTPS wajib di produksi.

## Kontrak payload
`schemas/*.v*.json` (subset JSON Schema) + `schemas/fixtures/*.json` (contoh valid & invalid). Ditegakkan di: UI (edge → **Uji kontrak**), `validateGraph` (schema_ref harus ada), `/runs` (input vs edge masuk) dan callback run (output vs edge keluar; tak sesuai → run `failed`). Ubah skema → `npm run embed` → `npm test`. `Contracts.compat()` mendeteksi perubahan breaking.

## Feedback loop (Fase 3 — sisi control plane)
n8n (execution plane) mengirim: `POST /metrics` (kontrak post_metrics.v1), `POST /memory` (hipotesis + embedding opsional + `embedding_model`), `POST /memory/search` (kueri vektor, cosine via pgvector). Control plane hanya menyimpan, mengagregasi (ER, outlier IQR) dan menyajikan — tanpa memanggil model. Hipotesis harus di-promote reviewer/admin (bukan pembuatnya) sebelum masuk `GET /feedback/brief` (kontrak feedback_brief.v2), yang hanya terisi bila flag `feedback_loop_enabled` ON (default OFF). Embedding tanpa dimensi tetap; konsistensi dijaga per `embedding_model`. SQL: `server/sql/004_feedback.sql`. UI: tombol 📈 Insight.

## Uji end-to-end
```
docker compose up -d                      # db + api + n8n-sim
DATABASE_URL=postgres://postgres:dev@localhost:5432/factory npm run seed
PASSWORD='min-12-karakter' DATABASE_URL=… npm run create-user -- admin@contoh.id admin
E2E_ADMIN_EMAIL=admin@contoh.id E2E_ADMIN_PASSWORD='min-12-karakter' npm run e2e
```
`n8n-sim` meniru protokol webhook/callback (SIM_FAIL / SIM_BAD untuk simulasi gagal / output melanggar kontrak). Itu BUKAN n8n nyata: workflow hasil codegen masih perlu diuji di instance n8n sungguhan (impor, credential Header Auth, expression `$('Trigger')…`). E2E membuat user & versi — pakai DB scratch.
