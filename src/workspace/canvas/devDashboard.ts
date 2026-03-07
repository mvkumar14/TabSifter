import { DB_STORES } from '../db/index'

interface DashEvent {
  time: string
  message: string
}

export class DevDashboard {
  private panel: HTMLElement
  private eventLog: DashEvent[] = []
  private db: IDBDatabase | null = null
  private visible = false
  // Persists the filename across refresh() calls so edits survive log events
  private exportFilename = DevDashboard.defaultFilename()

  private static defaultFilename(): string {
    return `tab-sifter-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`
  }

  constructor() {
    this.panel = document.createElement('div')
    this.panel.style.cssText = `
      position: fixed; top: 0; right: 0; bottom: 0;
      width: 300px; background: rgba(10,10,10,0.92);
      color: #ccc; font-family: monospace; font-size: 11px;
      padding: 12px; overflow-y: auto; z-index: 100;
      border-left: 1px solid #222; display: none;
    `
    document.body.appendChild(this.panel)
  }

  attach(db: IDBDatabase) {
    this.db = db
    this.refresh()
  }

  log(message: string) {
    const time = new Date().toTimeString().slice(0, 8)
    this.eventLog.unshift({ time, message })
    if (this.eventLog.length > 20) this.eventLog.pop()
    if (this.visible) this.refresh()
  }

  toggle() {
    this.visible = !this.visible
    this.panel.style.display = this.visible ? 'block' : 'none'
    if (this.visible) this.refresh()
  }

  private async refresh() {
    if (!this.db) return
    const counts: Record<string, number> = {}

    await Promise.all(
      [...DB_STORES].map(
        store =>
          new Promise<void>((resolve) => {
            const req = this.db!.transaction(store, 'readonly')
              .objectStore(store).count()
            req.onsuccess = () => { counts[store] = req.result; resolve() }
            req.onerror = () => { counts[store] = -1; resolve() }
          })
      )
    )

    const storeRows = [...DB_STORES]
      .map(s => `<tr><td style="color:#888">${s}</td><td>${counts[s]}</td></tr>`)
      .join('')

    const eventRows = this.eventLog
      .slice(0, 8)
      .map(e => `<tr><td style="color:#555">[${e.time}]</td><td>${e.message}</td></tr>`)
      .join('')

    this.panel.innerHTML = `
      <div style="color:#4a9eff;font-size:13px;margin-bottom:8px">DEV DASHBOARD</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px">
        <tr><td style="color:#888">session</td><td id="dash-session">—</td></tr>
        ${storeRows}
      </table>
      <div style="color:#4a9eff;margin-bottom:4px">LAST EVENTS</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:16px">${eventRows}</table>

      <div style="color:#4a9eff;margin-bottom:6px">EXPORT</div>
      <div style="margin-bottom:4px;color:#888;font-size:10px">Filename</div>
      <input id="dash-filename" type="text" value="${this.exportFilename}"
        style="width:100%;box-sizing:border-box;background:#111;border:1px solid #333;
               color:#ccc;font-family:monospace;font-size:10px;padding:4px 6px;
               border-radius:3px;outline:none;margin-bottom:4px" />
      <div style="color:#444;font-size:10px;margin-bottom:8px">
        Default: DB Backups\\${this.exportFilename}<br>
        <span style="color:#333">(browser sandbox: use Save As dialog to pick exact folder)</span>
      </div>
      <button id="dash-export" style="
        width:100%;padding:6px 0;background:#1a1a2e;border:1px solid #4a9eff;
        color:#4a9eff;font-family:monospace;font-size:11px;cursor:pointer;
        border-radius:3px;
      ">⬇ Export DB to JSON</button>
    `

    // Preserve edits to the filename across refreshes
    const filenameInput = document.getElementById('dash-filename') as HTMLInputElement
    filenameInput?.addEventListener('input', (e) => {
      this.exportFilename = (e.target as HTMLInputElement).value
    })

    document.getElementById('dash-export')?.addEventListener('click', () => this.exportDB())
  }

  private async exportDB() {
    if (!this.db) return
    const btn = document.getElementById('dash-export')
    if (btn) btn.textContent = 'exporting...'

    const snapshot: Record<string, unknown[]> = {}

    await Promise.all(
      [...DB_STORES].map(
        store =>
          new Promise<void>((resolve) => {
            const req = this.db!.transaction(store, 'readonly')
              .objectStore(store).getAll()
            req.onsuccess = () => { snapshot[store] = req.result; resolve() }
            req.onerror = () => { snapshot[store] = []; resolve() }
          })
      )
    )

    const filenameInput = document.getElementById('dash-filename') as HTMLInputElement
    const filename = filenameInput?.value.trim() || DevDashboard.defaultFilename()
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), ...snapshot }, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)

    await browser.downloads.download({
      url,
      filename: `DB Backups/${filename}`,
      saveAs: true,
    })

    URL.revokeObjectURL(url)
    if (btn) btn.textContent = '⬇ Export DB to JSON'
  }
}
