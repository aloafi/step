# STEP MASTER

Practice site for the STEP English test: reading, grammar, listening and synonyms. Arabic interface, original English questions.

- `ingestion/` Python pipeline: reads word geometry from the PDFs and takes the answer key **only** from underlines.
- `seed/audit.json` extraction report: counts per model, items waiting for review, checks performed.
- `seed/bank.json.asc` the question bank, encrypted. The key lives in the database (`private.settings`).
- `public/pages/` source pages, encrypted; only admins receive the key.
- `supabase/migrations/` schema, row-level security and the functions the site calls.
- `src/` Next.js app.

## Rules the code enforces

- A question without one clear underline is stored as `NEEDS_REVIEW` with no answer (a database constraint).
- Exam answers never reach the browser before the exam is submitted.
- Re-importing never overwrites a question an admin has approved or rejected.
- AI explanations have their own column and are labelled on screen.

## Adding a file

```
python3 ingestion/extract_lines.py  SOURCE.pdf work/g.json
python3 ingestion/extract_tables.py figs SOURCE.pdf work/rfigs.json PAGES
python3 ingestion/parse_bank.py  work work/bank.pkl verbose
python3 ingestion/build_bank.py  work work/bank.pkl work/bank.json work/audit.json
```

Then load `bank.json` with `select private.load_bank(...)`.

Content compiled by [Free STEP Academy](https://t.me/stepacademy); rights stay with its authors.
