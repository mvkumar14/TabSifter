# Tab Sifter

A Firefox extension for reviewing and categorizing your open tabs, storing the results in a local database for personal habit analysis.

You work through your tabs one at a time on a visual workspace. Each tab is a node you can categorize, annotate, or flag as a task. Results are saved to IndexedDB and can be exported as JSON for offline analysis.

## Requirements

- Firefox (any channel)
- Node.js 18+ and npm

## Setup

```bash
git clone https://github.com/veerababu-m/tab-sifter.git
cd tab-sifter
npm install
npm run build
```

Then load into Firefox:

1. Open `about:debugging` in Firefox
2. Click **This Firefox**
3. Click **Load Temporary Add-on...**
4. Browse to the project folder and select `manifest.json`

The Tab Sifter icon will appear in your toolbar. Click it to open the workspace in a new tab.

> **Note:** Temporary add-ons are removed when Firefox restarts. Re-run "Load Temporary Add-on" after each restart, or see [Permanent Installation](#permanent-installation) below.

## Using the Workspace

The workspace shows one tab (node) at a time in the center. The timeline strip at the bottom tracks your progress across all open tabs.

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `c` | Categorize the current tab |
| `n` | Write a note about the current tab |
| `t` | Create a task from the current tab |
| `space` | Skip (come back later) |
| `z` | Undo last action |
| `tab` | Enter timeline mode |
| `←` / `→` | Navigate to previous / next tab |

**When categorizing (`c`):**

Keys map to compass positions on the wheel:

```
U=NW   I=N   O=NE
J=W          L=E
M=SW  ','=S  .=SE
```

Press a slot key to assign the tab to that category. The first time you use a slot you'll be prompted to name it. After that, the same key always goes to that category.

**Timeline strip:**
- Scroll with mouse wheel to pan left/right
- Click any dot to jump to that tab
- Arrow keys also navigate between tabs

### Exporting Your Data

Open the developer dashboard with the backtick key (`` ` ``). At the bottom of the panel, click **Export DB to JSON**. Firefox will prompt you to save the file.

The export is a JSON object with an `exportedAt` timestamp and one array per store:

```json
{
  "exportedAt": "2026-03-07T12:00:00.000Z",
  "urls": [...],
  "nodes": [...],
  "sessions": [...],
  "categories": [...],
  "pileAssignments": [...],
  "annotations": [...],
  "tasks": [...]
}
```

See [docs/usage.md](docs/usage.md) for a full description of the data schema.

## Permanent Installation

For persistent installation without re-loading after each restart, use Firefox Developer Edition or Nightly and set `xpinstall.signatures.required` to `false` in `about:config`, then load the extension via `about:addons` → Install Add-on From File, selecting the `manifest.json`. Alternatively, sign the extension through [addons.mozilla.org](https://addons.mozilla.org/developers/).

## Development

```bash
npm run dev        # build with watch mode (rebuilds on file changes)
npm run ext:run    # launch a separate Firefox instance with the extension loaded (requires web-ext)
npm test           # run unit tests
```
