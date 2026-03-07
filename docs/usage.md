# Tab Sifter — Usage Guide

## Overview

Tab Sifter captures a snapshot of your open Firefox tabs and walks you through each one. For every tab you decide: categorize it, write a note, flag a task, or skip it. Everything is stored locally in IndexedDB and can be exported to JSON for analysis.

The goal is to build a longitudinal dataset of your browsing habits — what you were working on, what categories of content you gravitated toward, what you noted as worth following up — across weeks, months, and years.

---

## First Run on a New Machine

### 1. Clone and build

```bash
git clone https://github.com/veerababu-m/tab-sifter.git
cd tab-sifter
npm install
npm run build
```

This produces a `dist/` folder containing the compiled extension.

### 2. Load into Firefox

1. Navigate to `about:debugging` in the Firefox address bar
2. Click **This Firefox** in the left panel
3. Click **Load Temporary Add-on...**
4. Select `manifest.json` from the project root

The Tab Sifter icon (puzzle piece or custom icon) will appear in the Firefox toolbar.

> Temporary add-ons are cleared on browser restart. You will need to reload the add-on each session unless you install it permanently (see README).

### 3. Open the workspace

Click the Tab Sifter toolbar button. The workspace opens as a new tab. It immediately reads all your currently open tabs and populates the timeline.

---

## The Workspace

```
┌────────────────────────────────────────────────────┐
│                                                    │
│            [  Category Wheel  ]                    │
│                                                    │
│                 ┌──────────┐                       │
│                 │ Node Card│  ← current tab        │
│                 └──────────┘                       │
│                                                    │
│  ○──○──○──[○]──○──○──○──○  ← timeline strip       │
├────────────────────────────────────────────────────┤
│  [c] [n] [t] [z] [tab] [space]   ← shortcut bar   │
└────────────────────────────────────────────────────┘
```

**Node card** — shows the title and URL of the current tab.

**Category wheel** — the 8 compass positions around the ring correspond to keyboard slots. Assigned categories appear as colored circles.

**Timeline strip** — one dot per tab. Dark = not yet touched. Colored = categorized. Gray = skipped. The current dot has `[` `]` brackets.

**Shortcut bar** — context-sensitive hints at the bottom of the window.

---

## Workflow

### Categorizing a tab

Press `c` to enter categorize mode. The shortcut bar shows your 8 slots:

```
[u: NW]  [i: N]  [o: NE]
[j: W]           [l: E]
[m: SW]  [,: S]  [.: SE]
```

Press a slot key to assign. If the slot is new, you'll be prompted to name the category. From then on that key always assigns to that category. Press `Escape` to cancel.

### Writing a note

Press `n` to open a text overlay. Type your thought about the tab. Press `Enter` to save, `Escape` to cancel.

Notes are stored as `AnnotationEntity` records linked to the node. They let you record *why* a tab was interesting, what you were trying to do, or anything worth remembering when you analyze the data later.

### Creating a task

Press `t` to open a task overlay. Describe what needs to happen. Press `Enter` to save.

Tasks are stored as `TaskEntity` records with status `open`. They're associated with the specific tab node and session.

### Skipping

Press `space` to skip a tab. The dot turns gray. You can come back to it by clicking the dot or using arrow keys.

### Navigating

- `←` / `→` arrow keys move one tab at a time
- Click any dot on the timeline to jump directly
- Mouse wheel scrolls the timeline strip when hovering near it

### Undoing

Press `z` to undo the last categorization, restoring the node to its previous state.

---

## Exporting Data

Press the backtick key (`` ` ``) to toggle the developer dashboard. At the bottom, click **Export DB to JSON**.

Firefox opens a Save As dialog. The default filename is timestamped (`tab-sifter-YYYY-MM-DDTHH-MM-SS.json`). You can edit the filename in the dashboard input before clicking export.

---

## Data Schema

The exported JSON has this top-level shape:

```json
{
  "exportedAt": "<ISO timestamp>",
  "urls":            [...],
  "nodes":           [...],
  "sessions":        [...],
  "categories":      [...],
  "pileAssignments": [...],
  "annotations":     [...],
  "tasks":           [...],
  "tabSets":         [...],
  "changelogEvents": [...]
}
```

### `sessions`

One record per time you opened the workspace.

```json
{
  "id": "abc123",
  "startedAt": 1741344000000,
  "bakedAt": null
}
```

### `urls`

Deduplicated URL records. Multiple nodes can reference the same URL if you had the tab open across multiple sessions.

```json
{
  "id": "aGh0dHBzOi8",
  "href": "https://example.com/article",
  "domain": "example.com"
}
```

### `nodes`

One node per tab per session. The core record — everything else links back to this.

```json
{
  "id": "xyz789",
  "urlId": "aGh0dHBzOi8",
  "sessionId": "abc123",
  "windowId": 1,
  "tabId": 42,
  "title": "Example Article",
  "createdAt": 1741344001000
}
```

### `categories`

User-defined categories. Each has a name and a color (hex string).

```json
{
  "id": "cat1",
  "name": "Research",
  "color": "#4a9eff",
  "createdAt": 1741344005000,
  "mergedIntoId": null
}
```

### `pileAssignments`

The assignment of a node to a category. This is the primary output of a sifting session.

```json
{
  "id": "pa1",
  "nodeId": "xyz789",
  "categoryId": "cat1",
  "sessionId": "abc123",
  "createdAt": 1741344010000
}
```

### `annotations`

Notes and thoughts attached to a node.

```json
{
  "id": "ann1",
  "nodeId": "xyz789",
  "sessionId": "abc123",
  "type": "thought",
  "content": "Follow up on this for the Q2 planning doc",
  "createdAt": 1741344015000
}
```

### `tasks`

Tasks flagged from a tab, with status tracking.

```json
{
  "id": "task1",
  "nodeId": "xyz789",
  "sessionId": "abc123",
  "text": "Read and summarize this article",
  "status": "open",
  "estimatedMinutes": null,
  "expiresAt": null,
  "scheduledFor": null,
  "createdAt": 1741344020000
}
```

---

## Analysis Tips

All timestamps are Unix milliseconds. To convert in Python:

```python
from datetime import datetime
dt = datetime.fromtimestamp(node["createdAt"] / 1000)
```

A simple join to get categorized tabs for a session:

```python
import json

with open("tab-sifter-export.json") as f:
    data = json.load(f)

nodes = {n["id"]: n for n in data["nodes"]}
urls  = {u["id"]: u for u in data["urls"]}
cats  = {c["id"]: c for c in data["categories"]}

for pa in data["pileAssignments"]:
    node = nodes[pa["nodeId"]]
    url  = urls[node["urlId"]]
    cat  = cats[pa["categoryId"]]
    print(f"{cat['name']:20} {url['domain']:30} {node['title'][:60]}")
```

Category frequency across sessions:

```python
from collections import Counter

counts = Counter(
    cats[pa["categoryId"]]["name"]
    for pa in data["pileAssignments"]
    if pa["categoryId"] in cats
)
for name, n in counts.most_common():
    print(f"{n:4}  {name}")
```

---

## Notes on Data Persistence

IndexedDB is scoped to the browser profile. Data does **not** sync across machines or Firefox profiles. Export regularly to keep a portable record.

If you reinstall Firefox or create a new profile, previous data will not be present — this is why exporting to JSON matters. Keep exports somewhere durable (a folder, a sync drive, a git repo of your own data).
