# STEP MASTER

Practice site for the STEP English test: reading, grammar, listening and synonyms. Arabic interface, original English questions.

- `ingestion/` Python pipeline: reads word geometry from the PDFs and takes the answer key **only** from underlines.
- `seed/audit.json` extraction report: counts per model, items waiting for review, checks performed.
- `seed/bank.json.asc` the question bank, encrypted. The key lives in the database (`private.settings`).
- `public/pages/` source pages, encrypted; only admins receive the key.
- `supabase/migrations/` schema, row-level security and the functions the site calls.
- `src/` Next.js app.

- `seed/corrections.tar.asc` hand corrections made page by page (encrypted, same key).
- `ingestion/verify_bank.py` finds every finished question on its page again and re-reads the underline from rendered pixels.

## Rules the code enforces

- The answer is the one the source marks. A question the source leaves unmarked is stored as `NEEDS_REVIEW` with no answer (a database constraint).
- An answer the source prints without an underline, or asks readers to double-check, carries a note that students see.
- Exam answers never reach the browser before the exam is submitted.
- Re-importing never overwrites a question an admin has approved or rejected.
- AI explanations have their own column and are labelled on screen.

## Read aloud

`src/lib/voice.ts` reads questions, options, passages and words. The voice built into the device is free and always available. Every section uses the ElevenLabs voice "Mike" through `/api/say` when the Vercel project has the environment variable `ELEVENLABS_API_KEY` (redeploy after adding it). A sentence is generated the first time someone plays it, then kept. If the service fails or runs out of credit, the device voice takes over. The route accepts ids only (`l03-q001.A`, `r44-p02.3-1`, `v001.w`), never free text. `VOICE_SECTIONS` (default `lgrv`: listening, grammar, reading, words) limits which sections spend credit; for example `lv`. The whole site is about 700,000 characters (measured price: about 0.2 credit each, so roughly 145,000 credits), listening and words about 46,000 characters. `VOICE_MODEL` (default `eleven_v4_turbo`) sets the voice model; Flash v2.5 takes over if it is refused. Questions and passages carry a mood tag such as `[curious]`; options and single words never do, so the voice cannot hint at an answer. The answer line of open questions always uses the device voice, so no address reveals an answer.

## Adding a file

```
python3 ingestion/extract_lines.py  SOURCE.pdf work/g.json
python3 ingestion/extract_tables.py figs SOURCE.pdf work/rfigs.json PAGES
python3 ingestion/parse_bank.py  work work/bank.pkl verbose
python3 ingestion/build_bank.py  work work/bank.pkl work/bank.json work/audit.json
```

Then load `bank.json` with `select private.load_bank(...)`.

Content compiled by [Free STEP Academy](https://t.me/stepacademy); rights stay with its authors.

## Speed

Every page is built ahead of time and served from the nearest edge; mode and passage are read in the browser (`Play.tsx`), so opening a model needs no server. Student calls are plain form posts, which browsers send without a permission request first. `src/lib/api.ts` keeps the progress, open attempts, results and words of the tab in memory and refreshes them behind the page. In learning mode `peek` fetches the answer once an option is picked, so "check" shows at once while the answer is saved behind it; a failed save puts the question back. Exam mode never uses `peek`, and the database refuses it there.

## Word marks

`/api/say` asks the voice service for character times and sends the start of every word in the `X-Words` header (hundredths of a second). `src/lib/voice.ts` reports the word being said, `src/lib/trace.ts` moves a class that turns it green, and `places()` in `src/lib/spoken.ts` matches spoken words to the text on the page (a gap is said "blank"). Without times, words are spread by length; the device voice reports its own words where it can.

## Small extras

- Night mode: `Theme.tsx`; colours are overridden at the end of `globals.css`, and a line in the page head applies the choice before drawing.
- `/quick` (ten standalone grammar questions: up to five from the topics that go wrong, the rest one each from the topics least is known about, 0048), `/saved` and `/mistakes` share `Loose.tsx`.
- Reports from students appear in `/admin` under البلاغات. A student can report 30 a day, one per question.
- Progress belongs to the browser. "انقل تقدمك" makes a private link (`/#k=...`); whoever has it can use that progress.
- `/search` opens on the reading passages that came back in the most models (`top_passages`); the same count stands beside them in their models. It finds passages by name and questions by words (`public.search`, no answers returned); `?q=<question id>` opens a model at that question.
- `/repeated`: grammar and reading questions that appear in three models or more, most repeated first. Every question carries `n`, the number of models it appears in.
- Words of the day (`/vocab/today`): due reviews first (after 1, 3, 7, 14, 30 days by level), then new words, fifteen in all.
- The exam date and the daily goal are kept on the device, and with the account when there is one.
- A dropped connection loses nothing: answers, word ratings and saved questions that could not leave are written in `step-owed` and go out later (`sure`, `owe`, `repay` in `src/lib/api.ts`). The player keeps the answer on the screen and sends its own every few seconds; only a refusal by the server undoes one.
- A long press on the installed app's icon opens training, the challenge, today's words or the mock exam (`shortcuts` in `manifest.ts`).
- Search engines: `src/app/sitemap.ts` lists sections, models and passages with a text; `robots.ts` keeps `/api`, `/admin` and results out; every model and passage has its own title, description and canonical address, and the player points to its model.
- `/mock`: a timed mixed exam (70 or 21 questions, reading to grammar as 4 to 3; 90 or 27 with a listening part). `get_mock` keeps its question list on the attempt (`question_ids`), so it can be resumed. The listening part is passages with `heard` set (0060): whatever follows the grammar is played with its text covered, and the result counts it as Listening (`heardPart`). The small clock on the progress bar is where a steady reader would be by now (`src/lib/pace.ts`: 120 words a minute and 25 seconds of thought a question, stretched to the time of the paper); it turns orange when the answers fall more than two behind.
- `/vocab/texts`: the 240 words met in the most reading passages (`src/lib/textwords.ts`, each text counted once), with their meaning from `gloss.ts` (AI, marked) and a sentence of the passages. A known one is remembered on the device, a hard one joins the student's own words (`keep_word`) and comes back on its day. Their recordings are `t-<word>` in `/api/say`, which accepts only words of this list.
- `/ear`: listening practice. The source has no recordings, so reading passages of 25 seconds to 2:10 (`src/lib/ear.ts`, the same list as `passages.heard`) are read by the voice while every word stands as a bar that fills with green (`.hush`); the sentence that answers a question is uncovered with its answer, «النص» uncovers the rest. Any other passage can be covered the same way while it is being heard. It takes its turn as the second stop of the daily road (`Road.tsx`): grammar, reading, listening; on the last day before the exam and on the day itself the stop is the summary of the rules.
- A result can leave as a picture (`Share.tsx`, `src/lib/card.ts`): drawn on the device with a canvas, handed to the phone's share sheet or saved; nothing is uploaded.
- `/vocab/match`: sixty seconds of matching words to synonyms. Words that share a synonym never appear on one board. The best score is kept on the device.
- Three right answers in a row light the progress bar (`Track`). Sounds are made in the browser (`src/lib/sound.ts`) and can be turned off from the home page.

- `/daily`: ten grammar questions, the same for everybody that day (Riyadh), one attempt each. The first visitor fixes the set (`private.daily_sets`); the ranking appears once five others have finished.
- An option can be ruled out by dragging it sideways (`Choice`), and an exam question can be flagged for later.

- `/skills`: a honeycomb of 21 grammar topics and 5 kinds of reading questions. `private.q_skills` says what each question practises (by content fingerprint); the level of a skill is the last ten answers in it. `/train?s=<skill>` gives ten questions of one skill, past mistakes first; quick practice leans towards weak skills. The rule cards (`src/lib/skills.ts`) are written with AI and labelled so. `&r=<n>` narrows it to one rule of the topic (`private.q_skills.rule`, 0044, told by `src/lib/fit.ts` from the source's answer); in the skill map and in a result every rule opens its own questions.
- `/rules` (`Handbook.tsx`): every grammar rule on one page with its topics in a bar on top; a rule opens questions of its own. The same rules as the cards of the map (`src/lib/skills.ts`), written by AI and marked so.

- `public/sw.js` keeps code, pictures, recordings and the last copy of visited pages on the device. Raise `V` in it to drop everything kept. Endless animations use only `transform` and `opacity`, and the head script leaves out React's `animationiteration` listener, so they never wake the processor.

- `/vocab/spell`: hear a word and build it from its letters. `/medals`: nine medals with three metals each, counted by `get_medals`; what was already seen is remembered on the device.

- A mistake answered right once leaves the list, comes back once after three days (`again`), and closes with a second right answer (`private.open_mistakes`).

- `questions.clue` is the one sentence of the passage that holds the answer (0021, 0022, 0035): matched by a script or chosen by hand, then read one by one, and always a copy of the source. It is sent only with the answer. After a question is answered the passage turns to it; questions without a single clear sentence have none.
- `/find` ("أين الجواب؟"): five passages; the student taps the sentence that holds the answer, and only then sees the options (`get_hunt`, `Hunt`). Answers count like any other.
- Passages start a new line at the source's own paragraph numbers (`passageLines`), and the paragraph a question names lights up. Words of the Synonyms lists open inside passages (`Known`); a word that is mostly used in another sense there is left out.

- `questions.signs` marks the words that give a grammar question away ("since", "by", "If ... had"): rules per topic or chosen by hand, read one by one, not from the source (0024, 0029, 0033). When two long options part ways in a word or a comma, `differ` marks the place in both.
- A set of up to 12 questions ends with a second round: the missed ones come back until they are right, at most twice more. The first answer is the one that counts, and the result is closed before the round begins.
- The second stop of the road is grammar one day and reading the next; within three weeks of the exam a mock exam takes its place every few days (`pickTrain` in `Road`).
- Opening the site writes nothing (`private.student_seen`); a student row is made by the first answer, word or saved question.
- `/d/<code>` is the address of a duel that is sent around; chats show who is asking (`duel_card`) and `public/figures/duel.jpg`.
- `src/lib/fit.ts` tells which rule of a topic a question is about by reading the right answer inside the sentence; when it is not certain it says nothing. After a wrong answer the rule button is that rule, unless the chosen option stands in the same pattern.
- The Arabic meaning of a word comes from the source where it gives one (`meaning_ar`); the others were written by AI (`meaning_ai`, 0034) and carry a small "AI" mark.
- The word lists of the day stay on the device (`step-words`), so Synonyms opens at once and without a connection; the server's copy follows behind.
- Any hard word of a passage answers a tap with its Arabic meaning (`src/lib/gloss.ts`, about three thousand words, written by AI and marked so; loaded only with a passage). Words of the question on screen stay closed until it is answered, and nothing opens in an exam. A word can be kept with the sentence it stood in (`student_words`, 0038); kept words are cards under Synonyms until they were known three times in a row.
- "Which underlined word is incorrect?" questions also show what belongs there (`questions.fixed`, 0039, written by AI and marked so). For punctuation and capital letters the rule comes from the slip in the option that was chosen (`slip` in `fit.ts`).
- Words kept from passages are reviewed in their own deck and in the words of the day, which hold up to five places for new ones (`daily` in `Vocab.tsx`).
- A passage and its question stand side by side on a wide screen, one above the other on an upright tablet, and take turns behind two tabs on a phone (media queries in `globals.css`, `SMALL` in `Player.tsx`).
- Every grammar question has one short Arabic line that says why its answer is right (`ai_explanation`, 0042, `Why` in `bits.tsx`): shown at once after a wrong answer and in the review of a result, behind the bulb after a right one. Written by AI and marked so; capital-letter lines are built from the options themselves. The lines name the answers, so `seed/why.json.asc` is encrypted like the bank and loaded with `private.load_why`.
- The proof sentence has an Arabic translation behind a small button (`questions.gist`, 0043, `Gist` in `bits.tsx`), in the passage, in the sentence hunt and in the review of a result. Written by AI and marked so.
- «الترجمة» shows the source's own Arabic of a question; where the source has none (most of the listening and models 42 to 49) `questions.tr_ai` (0047) fills in, written by AI and marked. Word-meaning questions have a one-line meaning in `ai_explanation` instead (seed/why_reading.json.asc, loaded with 0045).
- `npm test` checks the rules that cut, count and compare texts.

## Accounts
- A visitor's progress sits behind a random key in the browser, as before. An account (`private.accounts`) points at that progress; every device that signs in gets its own key (`private.device_keys`), and what was done on the device before joins the account (`private.merge`).
- Opening an account goes to the `account` edge function (it checks, limits by address and creates the user in Supabase Auth); signing in goes straight to Supabase Auth, then `account_open`. The site is told nothing about passwords.
- Addresses are not verified yet, because the project has no email service. Such accounts carry `via: site` and can never be admins. Once a sender is set up under Authentication → SMTP, verification and "forgot password" can be added.
- The opening scene (`Welcome`, `src/lib/climb.ts`) is plain WebGL 2 with no library. It shows on the first visit to the home page (`step-in` on the device) and behind the student's button. A device that cannot keep up gets a smaller picture, then still pictures with the page's own fire on top; reduced motion gets the same. Without WebGL two pictures of the scene stand in (`public/figures/gate-*.webp`).
- The fire in the scene is a real volume; the method comes from THREE.Fire (MIT), credited in `public/licenses.txt`. The same scene shows every result (`Peak`) and the race of a duel.
- `/admin` → المستخدمون lists the accounts.

- `/duel`: the same questions for two friends behind a link (`private.duels`, `new_duel`, `get_duel`), then a race of two fires on the 3D stair (`Race`). It starts from ten fresh questions, or from a result ("تحدَّ صاحبك بنفس الأسئلة") with that result as the one to beat. Answers of the others show only after one's own run.
- The streak has a shield (`private.streak`): in a row of three days or more, one missed day in any seven freezes instead of breaking it.
- The listen button (`Dial`): a tap plays, pulling it right sets the speed (0.75 to 2). The pull shows itself on the first visits until it is tried once (`step-dial` on the device). The streak number stands inside the flame (`Flame n`).
- Silent paced reading (`lead` in `voice.ts`, the arrow button above a passage): a light walks over the words at 100 to 240 words a minute. It plays nothing and costs nothing.
- Today's road on the home page (`Road`): the daily challenge, ten practice answers, ten words, three old mistakes put right, then the flag of the exam day. Its numbers are `path` in `get_dashboard`.

## Recordings are paid for once
`/api/say/<clip>` first looks in the permanent store: the file `voice/<fingerprint>.mp3` in Supabase Storage and its row in `private.voice_clips`. The fingerprint comes from the text and its mood, so a sentence repeated across models is one recording, and an edited sentence gets a new one. Only a sentence never recorded before goes to ElevenLabs; `voice_claim` lets one request record it while the others wait for that recording.
Writing goes through the `voice` edge function (`supabase/functions/voice`), which accepts only the production deployment, proven by the identity Vercel signs for it (OIDC); there is no shared secret. If the store cannot be asked, the page uses the device voice and nothing is paid. To record everything again on purpose, raise `TAKE` in `src/lib/store.ts`.
