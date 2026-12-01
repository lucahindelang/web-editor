# Web Editor

HTML, CSS und JavaScript direkt im Browser schreiben und testen – wie ein kleines VS Code.

**Live:** https://www.lucahindelang.com/web-editor/

## Funktionen
- **VS-Code-Editor (Monaco)** mit Autovervollständigung, Fehlermarkierung, Multi-Cursor, Code-Faltung und Formatierung
- **Drei Dateien** als Tabs: `index.html`, `style.css`, `script.js`
- **Live-Vorschau** in einer abgeschotteten Sandbox, optional mit **Auto-Run** beim Tippen
- **Konsole** mit `console.log/info/warn/error/table`, Fehlermeldungen inkl. Zeilennummer und eigener Befehlseingabe
- **Vorlagen** (Starter, Profilkarte, To-do-Liste, Canvas-Animation, Async & Fetch)
- **Download** als einzelne `index.html` und Vorschau im neuen Tab
- Code und Layout werden **automatisch im Browser gespeichert** (localStorage)
- Mobil nutzbar: Editor, Vorschau und Konsole untereinander

## Tastenkürzel
| Kürzel | Aktion |
|---|---|
| `Strg + Enter` | Ausführen |
| `Strg + S` | Speichern & ausführen |
| `Umschalt + Alt + F` | Code formatieren |
| `Strg + D` | Nächstes Vorkommen mitauswählen |
| `Alt + Klick` | Weiterer Cursor |

## Hinweise
- Monaco wird von [jsDelivr](https://www.jsdelivr.com/) geladen. Ohne Verbindung startet automatisch ein einfacher Ersatz-Editor.
- Der Code läuft ausschließlich lokal im Browser; nichts wird an einen Server gesendet.
