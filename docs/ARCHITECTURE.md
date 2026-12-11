# Arsitektur
Pipeline: Research → Planner → Production → QC → Human Gate → Publish → Feedback (↺ Research).
Control plane (kode ini) tidak memanggil LLM/embedding/platform API. Execution plane = n8n → Postiz.
Versioning: major=kontrak breaking, minor=node/edge baru, patch=guardrail/requirement/posisi.

## Keputusan arsitektur (ADR ringkas)
| # | Keputusan | Alasan | Konsekuensi |
|---|-----------|--------|-------------|
| 1 | Topologi terkunci, provider bisa diganti per slot | Fleksibel tanpa merusak kontrak | Ganti provider = patch bump |
| 2 | Kontrak I/O per slot + uji kontrak wajib untuk provider custom | Mencegah drift diam-diam | Custom butuh contoh respons valid |
| 3 | Hash SHA-256 graf kanonik + migration/rollback plan dari diff | Audit & pemulihan deterministik | Versi aktif immutable |
| 4 | Drift checker membandingkan codegen vs ekspor n8n | Runtime == blueprint | Parameter default n8n bisa memicu drift palsu |
| 5 | Control plane tanpa AI dan tanpa panggilan platform | Auditabilitas | Semua eksekusi lewat n8n → Postiz |

## Register risiko
- **Provider custom = eksekusi kode/data produksi** → status pending-review, uji kontrak, secret hanya via env.
- **Vendor lock-in LLM/TTS** → slot + provider lokal (⌂) sebagai cadangan.
- **Biaya tak terkendali** → guardrail timeout/retry per node; metrik biaya di Fase 3.
- **State di memori** → Fase 1 backend Postgres (graph_versions, graph_diffs, graph_migrations).
