# Snippet 🟩

A friendly, offline coding tutor for children learning Python in **Minecraft Education**.

Snippet pairs a **Socratic chatbot** — it asks questions rather than handing over answers — with a
**Python editor** that understands MakeCode's Python dialect. When the code is ready, one button
copies it for pasting into the MakeCode Python editor in Minecraft Education.

The chatbot runs entirely on your own machine through [Ollama](https://ollama.com). Nothing is sent
to the internet, and no API key is needed.

---

## Why it isn't just "a Python editor with a chatbot"

Minecraft MakeCode Python is **not normal Python**. It's "Static Python", a subset with no
`import`, no classes, no `try`/`except`, no comprehensions and no f-strings. Instead it exposes
global objects — `agent`, `player`, `blocks`, `builder`, `gameplay`, `Math` — plus ALL_CAPS block
constants.

That breaks the two tools you'd normally reach for:

- **A general LLM** will suggest `import random` by reflex. Snippet's system prompt spells out the
  restrictions and the real API so it doesn't.
- **A stock Python linter** will happily accept `import random` and won't know that
  `agnet.move(FORWARD, 1)` is a typo. Snippet ships its own MakeCode-aware checker.

## Features

- **Socratic tutor** — asks one question at a time and never dumps a finished program. If a child
  says they're stuck, it switches to giving a small, explained fragment rather than asking again.
- **MakeCode-aware checker** — catches imports, unsupported syntax, API typos (`agnet` → `agent`),
  wrong argument counts, and missing colons, with messages written for a child.
- **Code suggestions** — code the tutor writes appears as a card you can *Add to my code* or
  *Replace everything*. It never overwrites work silently.
- **Snippet library** — save, reopen and delete your programs.
- **Any local model** — defaults to `gpt-oss:20b`, and any other model Ollama has is selectable.

New to this? **[Instructions.md](Instructions.md)** is a step-by-step setup guide written for
teachers, with no coding assumed.

## Download

Ready-built installers for **Windows** and **macOS** are on the
[Releases page](https://github.com/juedwards/snippet-minecraft-tutor/releases). Neither is
code-signed, so both operating systems warn on first launch — see
[Instructions.md](Instructions.md) for the one-time step to get past it.

You still need [Ollama](https://ollama.com) and a model; Instructions.md covers that too.

## Building from source

You need [Node.js](https://nodejs.org) 18+ and [Ollama](https://ollama.com).

```bash
ollama pull gpt-oss:20b     # or any model you prefer
npm install
npm run dev
```

To build installers locally:

```bash
npm run dist:mac     # .dmg + .zip (universal: Apple Silicon and Intel)
npm run dist:win     # .exe (NSIS)
npm run dist:linux   # AppImage
```

Releases are built by GitHub Actions on a tag push — Windows on a real Windows runner rather than
cross-compiled. See [`.github/workflows/release.yml`](.github/workflows/release.yml).

```bash
git tag v0.1.0 && git push origin v0.1.0
```

## Using it with Minecraft

1. Build something with the tutor's help.
2. Press **Copy for MakeCode**.
3. In Minecraft Education open **Code Builder → MakeCode → Python**.
4. Paste, then type your chat command (`go` by default) in the Minecraft chat.

## Tests

```bash
npm test        # offline: linter + parser, 48 tests
npm run test:live   # talks to your local Ollama; checks the tutor persona still holds
```

The offline suite's most important gate is `fixtures/` — twelve **real, working** MakeCode programs
from [MinecraftEducationPythonExamples](https://github.com/juedwards/MinecraftEducationPythonExamples).
They must lint with zero errors *and* zero warnings. Any rule that flags shipped, working code is
wrong, and the suite fails.

## How the checker is tuned

Our knowledge of MakeCode's exact API is incomplete, so the rules fail soft on purpose:

- A name that's a **near miss** for something known (`agnet`, `STON`, `moveto`) is almost certainly a
  typo — reported as an **error** with a suggestion.
- A name that resembles **nothing** we know is more likely a gap in our catalogue than a child's
  mistake — reported as a gentle **warning**.

A false error that blocks a child is worse than a missed warning.

Severities live in one place, `RULE_SEVERITY` in
[`src/renderer/src/lint/api-catalog.ts`](src/renderer/src/lint/api-catalog.ts), so any rule can be
downgraded or switched off in a single line as real behaviour is confirmed.

> Note: makecode.com/language lists `global` as unsupported, but the shipped `timer` example uses it
> and works. Snippet allows it. This is the kind of thing the fixture corpus exists to settle.

## Project layout

```
src/
  main/       Electron main — Ollama streaming, snippet/progress storage
  preload/    the narrow contextBridge API the UI is allowed to use
  renderer/
    lint/     tokenizer → parser → rules, driven by api-catalog.ts
    tutor/    the Socratic system prompt and code-block extraction
    components/
fixtures/     real MakeCode programs used as the linter's regression suite
```

Ollama is called from the **main** process, so there's no CORS setup and the HTTP surface stays out
of the web context.

## Credits

The app icon is the Minecraft slime block, © Mojang Studios / Microsoft. Minecraft and Minecraft
Education are trademarks of Mojang Studios. Snippet is an unofficial educational tool and is not
affiliated with or endorsed by Mojang Studios or Microsoft.
