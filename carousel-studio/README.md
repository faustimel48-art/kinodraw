# Bylunalistudio Creator OS

- **Content Strategy** (`/strategy`): pillars, AI plans, calendar, idea library and assistant. Every entry opens in one of the studios with its briefing filled in.
- **Hook & Ideas** (`/ideas`): ideas, hooks and angles, kept in a library.
- **Content Repurposing** (`/repurpose`): one original text, written anew as carousel, reel, stories, post, LinkedIn post and short texts, and passed on to the studios and the calendar.
- **Carousel Studio**: create Instagram carousels with AI, design them in a visual editor and export them as 1080 × 1350 px images.
- **Reel Studio** (`/reels`): from an idea to a reel ready to film: ideas, hooks, script, scenes, voiceover, text overlays, caption, checklist, and PDF and TXT exports.

A personal tool for one person: there are no accounts.

## Start

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
cd carousel-studio
npm install
npm run build
npm start          # http://localhost:3000
```

`npm run dev` starts it with live reload for development.

## Connect the AI

Without a key the app runs in a clearly marked **demo mode**: fixed sample texts that don't follow the topic.

1. Create a key in the [Claude Console](https://platform.claude.com). Usage is billed there.
2. Copy `.env.example` to `.env.local` and fill in `ANTHROPIC_API_KEY`.
3. Restart the app. Settings shows whether it is connected.

`ANTHROPIC_MODEL` selects another Claude model. The key is only read on the server.

## Put it online

Import the repository into Vercel, set the **root directory** to `carousel-studio`, and add the environment variables
`ANTHROPIC_API_KEY` and `APP_PASSWORD`. The browser then asks for the password (any user name). Without `APP_PASSWORD` the AI stays locked there.

## Where data is stored

Projects, content plans, uploads and the Brand Kit are stored in the browser (IndexedDB), per device and per address. Settings has a backup
download and restore, which is also how you move to another computer.

## Code

| Path | What |
|---|---|
| `lib/templates.ts` | The eight templates and how text flows into them |
| `lib/render.ts` | Draws slides. Editor, thumbnails and export share it, so they always match |
| `lib/editor.ts` | Editor state, undo, autosave |
| `lib/prompt.ts` | Instructions for the AI |
| `lib/ai.ts`, `app/api/` | Server side of the AI |
| `lib/demo.ts` | Demo mode texts |
| `lib/storage.ts` | Projects, uploads, backup |
| `components/editor/` | The editor's interface |
| `lib/strategy/tasks.ts` | What the planner's AI does: input, instructions and answer format, shared by website and phone |
| `lib/strategy/store.ts` | Pillars, strategies, calendar entries and ideas |
| `lib/strategy/handoff.ts` | Briefing from planner to studio, link and status back |
| `components/strategy/` | The Content Strategy planner |
| `lib/reel/tasks.ts` | Everything the AI does in Reel Studio: input, prompt, check and demo per task |
| `lib/reel/prompt.ts` | Reel instructions and positioning for the AI |
| `lib/reel/types.ts`, `text.ts` | A reel is a list of scenes; script, voiceover, overlays, checklist and exports are views of them |
| `lib/reel/pdf.ts` | Branded PDFs and text files |
| `components/reel/`, `app/reels/` | Reel Studio's interface |

## Hook & Ideas

The module under `/ideas`: ideas, hooks, ten angles on one topic, rewriting a hook, a library with collections, and an assistant.

| Path | What |
|---|---|
| `lib/hooks-ideas/tasks.ts` | Every AI task: request, instructions, answer. Website and phone app share it |
| `lib/hooks-ideas/store.ts` | Library (`hooklab`) and history (`hookruns`) |
| `lib/hooks-ideas/targets.ts`, `handoff.ts` | Where an idea can be sent, and how it fills that module's form |
| `components/hooks-ideas/` | The pages |

The app never claims that something is trending: themes are only what the user notes herself. `npm run build && npm run test:ideas` tests the module, with a local stand-in for the AI service.

## Content Repurposing

| Path | What |
|---|---|
| `lib/repurpose/formats.ts` | One description per output format. Prompts, answer schemas, editor, exports and hand-offs follow from it, so a new format is one entry here |
| `lib/repurpose/tasks.ts`, `prompt.ts` | The AI tasks: read the source, write a format, rewrite a part. Website and phone app share them |
| `lib/repurpose/store.ts` | Projects (`repurpose`), autosave, running AI work |
| `lib/repurpose/sources.ts` | Existing content as source. `/repurpose/new?from=<ref>` opens the form filled in, with `carousel:`, `reel:`, `idea:`, `entry:`, `strategy:` or `repurpose:` and the id |
| `lib/repurpose/handoff.ts` | Variation to Carousel Studio, Reel Studio and the calendar |
| `components/repurpose/`, `app/repurpose/` | The pages |

## Test

`tests/e2e.mjs` walks through the whole app in demo mode. It needs Playwright with Chromium: `npm i --no-save playwright && npx playwright install chromium`,
start the app without an API key, then `npm run test:e2e`. `npm run test:strategy`, `npm run test:reels` and `npm run test:repurpose` do the same for the other modules; the head of `tests/reels.mjs` says how to test the AI path without a key.

## Phone app

`phone/` builds the same app as one HTML file for a private page inside Claude: Claude writes the texts on the viewer's own account (no API key), and projects are kept in the page's database.

- `npm run build:phone` writes `phone-dist/index.html`. The page needs the capabilities `sample`, `db`, `assets` and `downloads`.
- `npm run test:phone` tests that file in an emulated phone with stand-ins for Claude.
- `lib/platform.ts` holds what differs on the website, `phone/platform.ts` the counterpart.
