# Snippet — Setup Guide for Teachers

This guide walks you through installing **Snippet** on a Windows PC or a Mac. No coding
experience is needed. Set aside about **30 minutes** for the first machine, mostly waiting for
downloads.

Everything runs **on the computer itself**. Nothing a pupil types is sent over the internet, and
there is no account to create, no API key, and no per-pupil cost.

---

## Contents

1. [What Snippet is](#1-what-snippet-is)
2. [Before you start](#2-before-you-start)
3. [Step 1 — Install Ollama (the tutor's brain)](#3-step-1--install-ollama-the-tutors-brain)
4. [Step 2 — Download a model](#4-step-2--download-a-model)
5. [Step 3 — Install Snippet](#5-step-3--install-snippet)
6. [Step 4 — First run checklist](#6-step-4--first-run-checklist)
7. [Using Snippet with Minecraft Education](#7-using-snippet-with-minecraft-education)
8. [Troubleshooting](#8-troubleshooting)
9. [Notes for classroom and IT](#9-notes-for-classroom-and-it)

---

## 1. What Snippet is

Snippet is a coding tutor for children learning Python in **Minecraft Education**.

The window has three parts:

| Part | What it does |
| --- | --- |
| **My code** (left) | Programs the pupil has saved. Click one to reopen it, or **+ New** to start again. |
| **Your Python code** (middle) | Where the child writes code. It is checked as they type, with mistakes explained in plain language. |
| **Tutor** (right) | A chatbot that **asks questions** rather than giving answers, so the child works things out. |

When the code is ready, one button copies it for pasting into Minecraft Education.

**Text too small?** The **A− / A+** buttons above the editor change the code text size, or press
**Ctrl** (**Cmd** on Mac) together with **+** or **−**. Click the number between them, or press
**Ctrl/Cmd** and **0**, to go back to normal. The size is remembered for next time — useful for
pupils with visual needs, or when projecting to a whiteboard.

Two pieces of software are needed, and this guide installs both:

- **Ollama** — runs the tutor's AI model on the computer.
- **Snippet** — the app itself.

---

## 2. Before you start

**You will need:**

- Minecraft Education, already installed and working.
- An administrator account on the computer (to install software).
- An internet connection **for setup only**. Once installed, Snippet works fully offline.

**Check the computer is powerful enough.** This is the most important step — the AI model runs
locally, so the machine's memory (RAM) decides which model you can use.

| Computer RAM | Recommended model | Download size | Rating shown in Snippet |
| --- | --- | --- | --- |
| **16 GB or more** | `gpt-oss:20b` | ~13 GB | **Best answers** — Snippet's default |
| **12–16 GB** | `phi4` | ~9 GB | **Very good** |
| **8–12 GB** | `gemma3:4b` | ~3 GB | **Basic — makes mistakes** |
| **Under 8 GB** | `gemma3:1b` | ~0.8 GB | **Very basic — often wrong** |

**Bigger models give better answers.** Snippet shows a rating next to every model in the
**Model** dropdown so you can see this at a glance. A small model still works, but it will more
often give a wrong answer or suggest Python that Minecraft cannot run — pupils will lean on the
code checker more. Choose the largest model the machine can comfortably manage.

**To check your RAM:**

- **Windows** — press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Esc</kbd> to open Task Manager, click
  **Performance**, then **Memory**. The total is shown top-right.
- **Mac** — click the  menu → **About This Mac**. Look for **Memory**.

You will also need **free disk space** of roughly double the model's download size.

> **Tip:** Try a smaller model first. You can download more later and switch between them inside
> Snippet using the **Model** dropdown — no reinstall needed. Snippet lists the strongest model
> first and preselects it.

---

## 3. Step 1 — Install Ollama (the tutor's brain)

Ollama is free and open source. It runs the AI model on the computer.

### On Windows

1. Go to **<https://ollama.com/download>** and click **Download for Windows**.
2. Run the downloaded `OllamaSetup.exe`.
3. Click through the installer. It does not ask any questions.
4. When it finishes, Ollama starts automatically and runs quietly in the background. You will see
   a small llama icon in the system tray (bottom-right, possibly under the **^** arrow).

### On Mac

1. Go to **<https://ollama.com/download>** and click **Download for macOS**.
2. Open the downloaded `Ollama.dmg`.
3. Drag the **Ollama** icon into your **Applications** folder.
4. Open **Applications** and double-click **Ollama**. If macOS warns that it was downloaded from
   the internet, click **Open**.
5. Ollama now runs in the background. You will see a llama icon in the menu bar at the top of the
   screen.

> Ollama must be **running** whenever a pupil uses the tutor. On both platforms it normally starts
> itself when the computer starts.

---

## 4. Step 2 — Download a model

A "model" is the AI itself. You download it once, then it works offline forever.

You will use the **command line** for this one step. It is just typing one line.

### Open the command line

- **Windows** — press the <kbd>Windows</kbd> key, type `powershell`, press <kbd>Enter</kbd>.
- **Mac** — press <kbd>Cmd</kbd>+<kbd>Space</kbd>, type `terminal`, press <kbd>Enter</kbd>.

### Type the command

Pick the line matching the model you chose in [section 2](#2-before-you-start), type it, and press
<kbd>Enter</kbd>:

```
ollama pull gpt-oss:20b
```

```
ollama pull phi4
```

```
ollama pull gemma3:4b
```

```
ollama pull gemma3:1b
```

You will see a progress bar. **This is a large download** — on a school connection `gpt-oss:20b`
may take 20–60 minutes. You can leave it running.

When it finishes you will see `success`. You can close the window.

To check what is installed at any time, type:

```
ollama list
```

---

## 5. Step 3 — Install Snippet

There are two ways. **Option A is much easier** and is what most teachers should use.

### Option A — Download the installer (recommended)

1. Go to the **[Releases page](https://github.com/juedwards/snippet-minecraft-tutor/releases)**.
2. Under the newest release, open **Assets** and download the file for your computer:
   - **Windows** — `Snippet-x.y.z-windows-setup.exe`
   - **Mac** — `Snippet-x.y.z-mac.dmg`

**On Windows:** double-click the `.exe`. Windows will show a blue box saying *"Windows protected
your PC"* — click **More info**, then **Run anyway**. Then follow the installer.

**On Mac:** open the `.dmg` and drag **Snippet** into **Applications**. The first time you open it,
**right-click** (or Ctrl-click) the Snippet icon and choose **Open**, then click **Open** in the
dialog that appears. Double-clicking will *not* work the first time.

> **Why do both machines warn me?** The installers are not code-signed. Signing requires a paid
> developer account with Apple and with a certificate authority for Windows. The warning is about
> the missing signature, not about anything detected in the app. You only have to do the
> right-click-Open or Run-anyway step once per computer.

### Option B — Build it from the source code

Do this if you have the project folder but no installer.

**First install Node.js** (this provides the tools that build the app):

1. Go to **<https://nodejs.org>** and download the **LTS** version.
2. Run the installer and accept all the defaults.

**Then build Snippet.** Open PowerShell (Windows) or Terminal (Mac) and type these lines one at a
time, pressing <kbd>Enter</kbd> after each. Replace the folder path with wherever the `snip` folder
actually is:

```
cd path/to/snip
npm install
```

`npm install` takes a few minutes. Then either:

**To run it straight away** (simplest — good for trying it out):

```
npm run dev
```

Snippet opens. Leave the command window open while using it; closing it closes Snippet.

**Or to create an installer** you can copy to other machines:

```
npm run dist:win
```

```
npm run dist:mac
```

The finished installer appears in a new **`dist`** folder inside the project.

---

## 6. Step 4 — First run checklist

Open Snippet and check these four things:

- [ ] **No yellow warning bar** across the top. If you see *"I can't find Ollama on this
      computer"*, Ollama is not running — see [Troubleshooting](#8-troubleshooting).
- [ ] **The "Model" dropdown** (top-right) lists the model you downloaded, with a rating beside
      its name such as *Best answers* or *Basic — makes mistakes*.
- [ ] **Type a message** in the Tutor box on the right, e.g. *"How do I build a tower?"* and press
      **Send**. A reply should appear within a few seconds. The first message after starting the
      computer is always the slowest.
- [ ] **The reply is a question**, not a finished program. That is correct and deliberate — Snippet
      teaches by asking.

---

## 7. Using Snippet with Minecraft Education

The two apps are not connected. Code moves across by copy and paste, which works on every platform
Minecraft Education runs on.

1. In **Snippet**, the pupil writes their code with the tutor's help.
2. Check the **What the checker says** panel at the bottom. Green means ready.
3. Click **Copy for MakeCode**.
4. In **Minecraft Education**, open **Code Builder** (or press <kbd>C</kbd>) → **MakeCode**.
5. Create a new project and switch it to **Python** using the toggle at the top of the MakeCode
   window.
6. Select everything in the MakeCode editor and paste over it
   (<kbd>Ctrl</kbd>+<kbd>V</kbd>, or <kbd>Cmd</kbd>+<kbd>V</kbd> on Mac).
7. Back in the game, type the chat command into Minecraft's chat — usually **`go`** — and press
   <kbd>Enter</kbd>.

> **Why does the code need a chat command?** Minecraft needs to know *when* to run the program. The
> last line of every project — `player.on_chat("go", go)` — connects the code to the word `go`
> typed in chat. If a pupil's code does nothing, this line is the first thing to check.

---

## 8. Troubleshooting

**"I can't find Ollama on this computer"**

Ollama is not running.
- **Windows:** press the Windows key, type `Ollama`, press <kbd>Enter</kbd>.
- **Mac:** open **Applications** and double-click **Ollama**.

Then click **Retry** in Snippet's yellow bar.

**The "Model" dropdown is empty**

The model download did not complete. Repeat [Step 2](#4-step-2--download-a-model) and watch for
`success` at the end.

**The tutor is very slow, or the computer's fan runs loudly**

The model is too large for the machine. Download a smaller one and pick it from the **Model**
dropdown — but note its rating will be lower, so expect more mistakes:

```
ollama pull gemma3:1b
```

**The tutor keeps asking questions instead of helping**

That is by design, but it should give way. Have the pupil type **"I'm stuck"** or **"show me"** —
Snippet then gives a small piece of code with an explanation.

**The code works in Snippet but not in Minecraft**

Check three things, in order:
1. The MakeCode editor is set to **Python**, not Blocks or JavaScript.
2. The pupil typed the chat command (`go`) in Minecraft's chat.
3. The **old** code was fully selected and replaced, not pasted underneath.

**Snippet says a block name is wrong, but the pupil is sure it exists**

The checker shows this as an orange *"Have a look"* warning rather than a red error, precisely
because it does not know every Minecraft block. If the code works in Minecraft, the warning can be
ignored.

**Windows blocks the installer**

Click **More info** → **Run anyway**. This appears because the app is not code-signed, not because
anything is wrong with it.

---

## 9. Notes for classroom and IT

**Privacy.** Everything runs on the local machine. No pupil text is transmitted anywhere, nothing
is logged to a server, and no account is required. Snippet makes no network requests at all — it
only talks to Ollama on `127.0.0.1` (the computer itself).

**Works offline.** Once Ollama, a model, and Snippet are installed, no internet connection is
needed. This suits locked-down or filtered school networks.

**Per-machine install.** Each computer needs its own copy of Ollama and its own model download.
There is no server version. On a shared trolley of laptops, budget the download time accordingly —
or download the model once and image the machines.

**Disk space.** Ollama plus `gpt-oss:20b` uses roughly **15 GB** per machine. `gemma3:1b` uses
under **2 GB** and is a sensible choice for lower-spec or numerous devices.

**Where pupil work is saved.** Saved code lives in the pupil's own user profile:

- **Windows:** `%APPDATA%\Snippet`
- **Mac:** `~/Library/Application Support/Snippet`

It is not synced between machines, so pupils should use the same computer each lesson, or copy
their code out at the end of a session.

**Firewall.** Ollama listens on port **11434** on the local machine only. No inbound firewall rule
is required.

**Choosing a model for a whole class.** Consistency matters more than quality — pick one model that
runs comfortably on your *slowest* machine so every pupil gets a similar experience. If that forces
you down to a model rated *Basic* or *Very basic*, warn pupils that the tutor will sometimes be
wrong, and point them at the code checker as the thing to trust. The checker is not AI — it is a
fixed set of rules and it is right regardless of which model is selected.
