# Arsitektur
Pipeline: Research → Planner → Production → QC → Human Gate → Publish → Feedback (↺ Research).
Control plane (kode ini) tidak memanggil LLM/embedding/platform API. Execution plane = n8n → Postiz.
Versioning: major=kontrak breaking, minor=node/edge baru, patch=guardrail/requirement/posisi.
