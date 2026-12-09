# Two-minute demo script
**0:00–0:15** Landing. "Lost something? Let's find it." Point at live stats (real DB counts) and the editorial feed.
**0:15–0:40** Sign in as Ravi (finder). *I Found Something*: drop a wallet photo; Gemini drafts title/colours/brand. Edit one field, pin the place, add private proof (library card name, photo inside, cash). Submit: success animation and the agent timeline (Vision, Matching, Notification).
**0:40–1:05** Sign in as Asha (owner). Notification bell → match. Side-by-side comparison, animated 40/30/20/10 breakdown. Stress: "a ranking, not a probability".
**1:05–1:30** *This is mine. Verify.* Questions come from Ravi's private details. Answer correctly: verified. (Optionally answer vaguely to show human review.)
**1:30–1:50** Recovery: public meeting suggestions, private chat, generate the single-use code. As Ravi, enter it: celebration, both reports Recovered.
**1:50–2:00** Dashboard activity timeline + `/api/health` showing AI/storage mode. Close: "Similarity finds candidates; only the owner's answers unlock them."

# LinkedIn draft
Lost items rarely stay lost because nobody cares. They stay lost because nobody can safely connect the finder with the owner.

I built RETRACE, an AI-assisted lost & found platform, for the hackathon.
- Gemini reads item photos and drafts the report
- A weighted, explainable matcher (appearance 40, description 30, location 20, time 10) ranks candidates after indexed geo queries
- Ownership is verified with questions built from details only the finder wrote down. A similarity score never approves a claim
- A single-use, expiring code closes the handover
- Five agents run through an idempotent orchestrator with a persisted timeline in MongoDB, on one Cloud Run service

React, Express, MongoDB Atlas, Gemini, Cloudinary, Cloud Run.
Repo: <your-repo-url>.git · Demo: <your-cloud-run-url>
#hackathon #GoogleCloud #Gemini #MongoDB #React

# Final submission checklist
- [ ] `npm test`, `npm run lint`, `npm run build` all pass on your machine
- [ ] Secrets created in Secret Manager; none in git (`git log -p | grep -i api_key` is empty)
- [ ] Cloud Run deployed; `/api/health` returns `db: connected`, ai mode `gemini`, storage `cloudinary`
- [ ] `npm run seed` run against Atlas; demo logins work on the public URL
- [ ] Walk through the whole journey on the public URL (found → match → verify → handover)
- [ ] Repo public, single branch `main`, `git count-objects -vH` well under 10 MB
- [ ] Submission URL ends in `.git`
- [ ] Demo video/script rehearsed; LinkedIn post edited with real links
