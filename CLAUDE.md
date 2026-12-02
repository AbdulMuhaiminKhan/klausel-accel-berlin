## Approach
- Read existing files before writing. Don't re-read unless changed.
- Thorough in reasoning, concise in output.
- Skip files over 100KB unless required.
- No sycophantic openers or closing fluff.
- No emojis or em-dashes.
- Do not guess APIs, versions, flags, commit SHAs, or package names. Verify by reading code or docs before asserting.

(Approach rules from github.com/drona23/claude-token-efficient, MIT.)

## Project
- Klausel: Next.js app that flags likely invalid clauses in German rental, job and subscription contracts. Read README.md and DESIGN.md first.
- Every AI feature runs on Nemotron 3.5 Super VL via Nebius Token Factory (`lib/llm.ts`). Keep it that way; other models are benchmark baselines only.
- Keys live in `.env.local`, never in code, commits or chat.
- Benchmark: `npx tsx scripts/eval.ts <configs>`; sanity check: `npx tsx scripts/selftest.ts` (must stay F1 1).
- Commit as Abdul Muhaimin Khan <AbdulMuhaiminKhan@users.noreply.github.com>.
