# Mario AI — web interface review package

## What Mario AI is

Mario AI is a Windows desktop assistant that runs entirely on the owner's own PC. One local
engine does several jobs: a chat with an LLM, a searchable index of the machine's files with
OCR, face detection and grouping over a photo library, notes and long-term memory, background
tasks, and an approval gate that stops anything destructive until the owner confirms it.

The interface is Arabic, right-to-left, and built for one person's daily use.

This package is the **web front end**: a second face of the same engine, served as one static
page by a local FastAPI app (default port 8790). It opens on the PC with no login, and on the
phone over the home Wi-Fi after entering a token once.

Everything in `shots/` comes from a demo copy running on invented data: sample names, sample
counts, generated placeholder pictures. **No personal data is included anywhere in this
package** — no photos, no real names, no file paths, no tokens.

## Files

```
index.html              the whole page: header, seven tabs, detail panels
app.js                  the page logic, plain JavaScript, no framework, no build step
styles.css              the MARIO-AI theme: brand tokens, dark palette, RTL
manifest.webmanifest    installable on a phone home screen (standalone, RTL)
mock.js                 demo mode: answers every request locally with invented data
icons/                  the product's app icons and horizontal logo
shots/                  one screenshot per tab, taken from the demo
REVIEW.md               this file
```

To run the demo locally: serve this folder with any static server
(`python -m http.server 8791`) and open it. `index.html` loads `mock.js` before `app.js`, so
every request is answered from memory and no backend is contacted.

## The seven tabs

| Tab | What it is for |
| --- | --- |
| **Chat** | Talk to the engine. A conversation list on top (open, new, delete), the message thread, and a composer. When a request needs permission the reply says so and points to Approvals. |
| **Files** | The local index. Search box plus filters (type, date range), the list of indexed files with size and path, per-file details and extracted text, a per-file OCR action, duplicate detection, and a folder manager (add or remove an indexed folder, cancel a running scan). |
| **Faces** | The photo library by person. Top: a compact list of people with photo counts and instant search; opening a person shows their photos in a grid with a rename action. Below: unnamed groups, biggest first, each with a name action, a skip action, and two checkboxes so two groups can be merged; a filter box narrows the list. Any photo can be ticked, and the selection bar assigns the picked photos to one person. Galleries load sixty photos at a time. |
| **Memory** | The memory index: a search over stored context, and notes (add, edit, delete). |
| **Tasks** | Background work: what is running, queued, failed or done, with cancel and retry, plus a form to create a task from the registered kinds. |
| **Approvals** | The safety gate: what waits for a yes/no, the permanent grants with a revoke action, and the recent execution log. |
| **Settings** | Version and active model, emergency stop and resume, the temporary-open control with a live countdown, the visitor list (address, browser, first and last visit), model health check, extensions, and the raw status. |

Navigation is shared by every tab: a permanent **Home** button in the header, a breadcrumb
with a **Back** button on any detail view (a person, a group, a file), and the browser's own
back button works because each detail view is a history entry. Tabs are linkable: `/#faces`.

## What works

- All seven tabs load real data from the API and render it; empty states explain themselves
  in Arabic instead of showing a blank panel.
- The faces workflow is complete: list people, search, open a person, rename, pick photos,
  assign them to someone, name a group, skip a group, merge two groups, take one photo out of
  a group, delete a photo to the Recycle Bin, and page through large galleries.
- The files workflow covers search with filters, folder management, duplicates, per-file
  details and per-file OCR.
- Chat keeps a conversation history and can retry a failed turn.
- Access: no token on the machine itself; one token on the phone, remembered afterwards; a
  temporary-open window (15 minutes to 4 hours) that the server closes by itself.
- Long lists stay responsive: the groups list loads in pages and draws sixty rows at a time,
  so a few thousand groups scroll smoothly.

## What is missing

- Attaching a file or a photo from the chat box: the browser cannot hand the server a local
  path, so this needs an upload endpoint that does not exist yet.
- Previewing a PDF or a video inside the page.
- Push notifications on the phone (the page is served over plain HTTP on the local network).
- Editing documents or spreadsheets from the page.

## Where a UI/UX opinion would help most

1. **Density versus touch.** The lists are deliberately compact so a few thousand rows fit and
   scroll. On a phone the same rows are tapped with a thumb. Is the compact row right for
   both, or should the phone get a roomier variant?
2. **The faces page carries two jobs** — people, and unnamed groups — stacked in one scroll.
   Does that read clearly, or should the unnamed groups move behind a toggle or a second tab?
3. **The selection bar** (tick photos, then assign them to a person) is the least obvious
   interaction on the page. Is there a clearer way to teach it in one line of Arabic?
4. **Breadcrumb plus Home plus the browser's back button** is three ways back. Is one of them
   redundant?
5. **The temporary-open control** puts a security decision in Settings next to a countdown and
   a visitor list. Is that the right home for it, and is the wording clear enough that it is
   obviously temporary?
6. **Arabic RTL with LTR numbers, paths and English file names** inside the same rows: where
   does the mixed direction hurt readability most?
