/* ==========================================================================
   Web Editor – HTML, CSS & JavaScript im Browser schreiben und testen
   - Editor: Monaco (VS Code), Fallback auf Textfelder wenn das CDN fehlt
   - Vorschau läuft in einem abgeschotteten iframe (sandbox ohne same-origin)
   - Konsole fängt console.* und Fehler aus der Vorschau ab
   ========================================================================== */

const MONACO_BASE = "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2";
const STORAGE_KEY = "web-editor-files-v1";
const PREFS_KEY = "web-editor-prefs-v1";
const LAYOUT_KEY = "web-editor-layout-v1";
const LEGACY_KEY = "javascript-console-code-v1"; // alte JavaScript Console

const FILES = {
  html: { label: "HTML", lang: "html", name: "index.html" },
  css: { label: "CSS", lang: "css", name: "style.css" },
  js: { label: "JavaScript", lang: "javascript", name: "script.js" },
};

const $ = (s) => document.querySelector(s);
const preview = $("#preview");
const output = $("#consoleOutput");
const countLabel = $("#consoleCount");
const runStatus = $("#runStatus");
const cursorStatus = $("#cursorStatus");
const langStatus = $("#langStatus");
const autoRunBox = $("#autoRun");
const commandInput = $("#commandInput");

let activeFile = "html";
let messageCount = 0;
let saveTimer, runTimer;
let editor; // { get(file), set(file, value), show(file), format(), focus() }

/* ---------- Vorlagen ---------- */
const examples = {
  starter: {
    html: `<main>
  <h1>Hallo Web!</h1>
  <p>Bearbeite <code>index.html</code>, <code>style.css</code> und <code>script.js</code>.</p>
  <button id="btn">Klick mich</button>
</main>`,
    css: `body {
  font-family: system-ui, sans-serif;
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
  background: #0a0a0a;
  color: #fff;
}

h1 { color: #c12872; }

button {
  padding: 10px 18px;
  border: 0;
  border-radius: 999px;
  background: #c12872;
  color: #fff;
  font: inherit;
  cursor: pointer;
}`,
    js: `const btn = document.querySelector("#btn");
let klicks = 0;

btn.addEventListener("click", () => {
  klicks++;
  btn.textContent = \`Geklickt: \${klicks}×\`;
  console.log("Klick", { klicks });
});`,
  },

  card: {
    html: `<article class="card">
  <div class="avatar">l.h.</div>
  <h2>Luca Hindelang</h2>
  <p>Mechatronik · Digital Engineering</p>
  <a href="https://www.lucahindelang.com" target="_blank">Website besuchen →</a>
</article>`,
    css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f4f4f4;
  font-family: system-ui, sans-serif;
}

.card {
  width: 280px;
  padding: 28px;
  border-radius: 18px;
  background: #fff;
  text-align: center;
  box-shadow: 0 20px 40px -20px rgba(0, 0, 0, .35);
  transition: transform .3s;
}
.card:hover { transform: translateY(-6px); }

.avatar {
  width: 72px; height: 72px;
  margin: 0 auto 14px;
  display: grid; place-items: center;
  border-radius: 18px;
  background: #0a0a0a; color: #fff;
  font: 700 20px monospace;
}

h2 { margin: 0 0 4px; }
p  { margin: 0 0 18px; color: #777; }
a  { color: #c12872; font-weight: 600; text-decoration: none; }`,
    js: `console.info("Profilkarte geladen");`,
  },

  todo: {
    html: `<main class="todo">
  <h1>To-do</h1>
  <form id="form">
    <input id="input" placeholder="Neue Aufgabe …" autocomplete="off">
    <button>+</button>
  </form>
  <ul id="list"></ul>
</main>`,
    css: `body { font-family: system-ui, sans-serif; background: #0a0a0a; color: #fff; margin: 0; padding: 32px; }
.todo { max-width: 420px; margin: auto; }
h1 { margin-top: 0; }
form { display: flex; gap: 8px; }
input { flex: 1; padding: 10px 12px; border-radius: 10px; border: 1px solid #333; background: #151515; color: #fff; font: inherit; }
button { width: 44px; border: 0; border-radius: 10px; background: #c12872; color: #fff; font-size: 20px; cursor: pointer; }
ul { list-style: none; padding: 0; }
li { display: flex; justify-content: space-between; padding: 10px 12px; margin-top: 8px; background: #151515; border-radius: 10px; cursor: pointer; }
li.done { opacity: .45; text-decoration: line-through; }`,
    js: `const form = document.querySelector("#form");
const input = document.querySelector("#input");
const list = document.querySelector("#list");
const todos = [];

function render() {
  list.innerHTML = "";
  todos.forEach((todo, i) => {
    const li = document.createElement("li");
    li.textContent = todo.text;
    li.className = todo.done ? "done" : "";
    li.onclick = () => { todo.done = !todo.done; render(); };
    list.append(li);
  });
  console.log(\`\${todos.filter(t => !t.done).length} offen\`);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!input.value.trim()) return;
  todos.push({ text: input.value.trim(), done: false });
  input.value = "";
  render();
});`,
  },

  canvas: {
    html: `<canvas id="c"></canvas>`,
    css: `html, body { margin: 0; height: 100%; background: #0a0a0a; overflow: hidden; }
canvas { display: block; }`,
    js: `const canvas = document.querySelector("#c");
const ctx = canvas.getContext("2d");
const resize = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
addEventListener("resize", resize); resize();

const balls = Array.from({ length: 40 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  vx: (Math.random() - .5) * 3,
  vy: (Math.random() - .5) * 3,
  r: 4 + Math.random() * 10,
}));

function frame() {
  ctx.fillStyle = "rgba(10, 10, 10, .25)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const b of balls) {
    b.x += b.vx; b.y += b.vy;
    if (b.x < b.r || b.x > canvas.width - b.r) b.vx *= -1;
    if (b.y < b.r || b.y > canvas.height - b.r) b.vy *= -1;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = "#c12872";
    ctx.fill();
  }
  requestAnimationFrame(frame);
}
frame();
console.log(\`\${balls.length} Bälle animiert\`);`,
  },

  fetch: {
    html: `<h1>Async &amp; Fetch</h1>
<p id="status">Lade Daten …</p>
<pre id="out"></pre>`,
    css: `body { font-family: system-ui, sans-serif; padding: 24px; }
#status { color: #c12872; font-weight: 600; }
pre { background: #0a0a0a; color: #eee; padding: 14px; border-radius: 10px; white-space: pre-wrap; }`,
    js: `const warten = (ms) => new Promise((r) => setTimeout(r, ms));

async function laden() {
  const status = document.querySelector("#status");
  await warten(600); // simulierte Netzwerkverzögerung
  const daten = { sensor: "Temperatur", wert: 21.4, einheit: "°C", zeit: new Date().toLocaleTimeString() };
  status.textContent = "Fertig!";
  document.querySelector("#out").textContent = JSON.stringify(daten, null, 2);
  console.table(daten);
}

laden().catch((err) => console.error(err));`,
  },
};

/* ---------- Speichern / Laden ---------- */
function loadFiles() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.html === "string") return saved;
  } catch { /* ignorieren */ }
  const legacy = localStorage.getItem(LEGACY_KEY);
  if (legacy) return { html: "<!-- Übernommen aus der alten JavaScript Console -->\n", css: "", js: legacy };
  return { ...examples.starter };
}

function currentFiles() {
  return { html: editor.get("html"), css: editor.get("css"), js: editor.get("js") };
}

function scheduleSave(file) {
  document.querySelector(`.file-tab[data-file="${file}"]`)?.classList.add("dirty");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentFiles()));
    document.querySelectorAll(".file-tab.dirty").forEach((t) => t.classList.remove("dirty"));
  }, 400);
  if (autoRunBox.checked) {
    clearTimeout(runTimer);
    runTimer = setTimeout(runCode, 700);
  }
}

/* ---------- Dokument für die Vorschau bauen ---------- */
const BRIDGE = `(()=>{
const clean=v=>{if(v===undefined)return{__type:'undefined'};if(typeof v==='function')return v.toString();if(v instanceof Error)return v.name+': '+v.message;if(v instanceof Node)return v.outerHTML?v.outerHTML.slice(0,300):String(v);try{return JSON.parse(JSON.stringify(v))}catch{return String(v)}};
const send=(type,args)=>parent.postMessage({source:'web-editor',type,args:args.map(clean)},'*');
['log','info','warn','error','debug'].forEach(t=>{const o=console[t];console[t]=(...a)=>{send(t==='debug'?'log':t,a);o&&o.apply(console,a)}});
console.table=v=>send('log',[v]);console.clear=()=>send('clear',[]);
const JS_START=__JS_START__,JS_LINES=__JS_LINES__;
const where=(l,c)=>{if(!l)return'';const s=l-JS_START+1;return s>=1&&s<=JS_LINES?' (script.js:'+s+':'+c+')':' (index.html:'+l+':'+c+')'};
addEventListener('error',e=>{if(e.message)send('error',[e.message+where(e.lineno,e.colno)])});
addEventListener('unhandledrejection',e=>send('error',['Unbehandeltes Promise: '+(e.reason&&e.reason.message||e.reason)]));
addEventListener('message',e=>{if(!e.data||e.data.source!=='web-editor-command')return;try{const r=(0,eval)(e.data.command);Promise.resolve(r).then(v=>send('result',[v])).catch(err=>send('error',[err.name+': '+err.message]))}catch(err){send('error',[err.name+': '+err.message])}});
addEventListener('load',()=>send('done',[]));
})();`;

function buildDocument(files, withBridge) {
  const safeJs = files.js.replace(/<\/script/gi, "<\\/script");
  const safeCss = files.css.replace(/<\/style/gi, "<\\/style");
  const headInject =
    (withBridge ? `<script>${BRIDGE}<\/script>\n` : "") + `<style>\n${safeCss}\n</style>\n`;
  const bodyInject = `<script data-user-js>\n${safeJs}\n<\/script>\n`;

  let html = files.html;
  const isFullDoc = /<html[\s>]/i.test(html);
  if (!isFullDoc) {
    html = `<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Web Editor</title>\n</head>\n<body>\n${html}\n</body>\n</html>`;
  }
  html = /<head[^>]*>/i.test(html)
    ? html.replace(/<head[^>]*>/i, (m) => `${m}\n${headInject}`)
    : html.replace(/<html[^>]*>/i, (m) => `${m}\n<head>${headInject}</head>`);
  html = /<\/body>/i.test(html)
    ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${bodyInject}</body>`)
    : html + bodyInject;

  // Zeilennummern im Fehlerfall auf script.js umrechnen
  if (withBridge) {
    const marker = html.indexOf("<script data-user-js>");
    const jsStart = html.slice(0, marker).split("\n").length + 1; // erste Zeile nach dem <script>-Tag
    html = html
      .replace("__JS_START__", String(jsStart))
      .replace("__JS_LINES__", String(files.js.split("\n").length));
  }
  return html;
}

/* ---------- Ausführen & Konsole ---------- */
function runCode() {
  clearTimeout(runTimer);
  clearConsole();
  setStatus("Wird ausgeführt …", "");
  preview.srcdoc = buildDocument(currentFiles(), true);
}

function setStatus(text, cls) {
  runStatus.textContent = text;
  runStatus.className = `run-status ${cls}`;
}

function clearConsole() {
  messageCount = 0;
  output.innerHTML = '<div class="console-empty">Noch keine Ausgabe.</div>';
  countLabel.textContent = "0 Ausgaben";
}

function formatValue(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
}

function addConsole(type, values) {
  output.querySelector(".console-empty")?.remove();
  const row = document.createElement("div");
  row.className = `console-row ${type}`;
  const icons = { error: "×", warn: "!", info: "i", result: "‹", log: "›", input: "»" };
  const icon = document.createElement("span");
  icon.className = "icon";
  icon.textContent = icons[type] || "›";
  const text = document.createElement("span");
  text.textContent = values.map(formatValue).join(" ");
  row.append(icon, text);
  output.append(row);
  messageCount += 1;
  countLabel.textContent = `${messageCount} ${messageCount === 1 ? "Ausgabe" : "Ausgaben"}`;
  output.scrollTop = output.scrollHeight;
}

window.addEventListener("message", (event) => {
  if (event.source !== preview.contentWindow || event.data?.source !== "web-editor") return;
  const { type } = event.data;
  const values = (event.data.args || []).map((v) => (v?.__type === "undefined" ? undefined : v));
  if (type === "done") {
    if (!runStatus.classList.contains("error")) setStatus("Erfolgreich ausgeführt", "ok");
  } else if (type === "clear") {
    clearConsole();
  } else {
    addConsole(type, values);
    if (type === "error") setStatus("Fehler aufgetreten", "error");
  }
});

/* ---------- Tabs ---------- */
function showFile(file) {
  activeFile = file;
  document.querySelectorAll(".file-tab").forEach((t) => {
    const on = t.dataset.file === file;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", String(on));
  });
  langStatus.textContent = `${FILES[file].label} · UTF-8 · automatisch gespeichert`;
  editor.show(file);
  editor.focus();
}

/* ---------- Editor: Monaco ---------- */
function initMonaco(files) {
  return new Promise((resolve, reject) => {
    if (typeof require === "undefined" || !require.config) return reject(new Error("Loader fehlt"));
    const timeout = setTimeout(() => reject(new Error("Zeitüberschreitung")), 12000);

    // Web-Worker von einem fremden CDN brauchen einen kleinen Proxy
    window.MonacoEnvironment = {
      getWorkerUrl: () =>
        `data:text/javascript;charset=utf-8,${encodeURIComponent(
          `self.MonacoEnvironment={baseUrl:'${MONACO_BASE}/min/'};importScripts('${MONACO_BASE}/min/vs/base/worker/workerMain.js');`
        )}`,
    };
    require.config({ paths: { vs: `${MONACO_BASE}/min/vs` } });
    require(["vs/editor/editor.main"], () => {
      clearTimeout(timeout);
      const m = window.monaco;

      m.editor.defineTheme("lh-dark", {
        base: "vs-dark",
        inherit: true,
        rules: [
          { token: "keyword", foreground: "ff6fb1" },
          { token: "tag", foreground: "ff6fb1" },
          { token: "attribute.name", foreground: "8fd3ff" },
          { token: "string", foreground: "a7e07f" },
          { token: "number", foreground: "ffcf7a" },
          { token: "comment", foreground: "6d6d6d", fontStyle: "italic" },
        ],
        colors: {
          "editor.background": "#0a0a0a",
          "editor.lineHighlightBackground": "#151515",
          "editorCursor.foreground": "#ff5baa",
          "editor.selectionBackground": "#c1287255",
          "editorLineNumber.foreground": "#555555",
          "editorLineNumber.activeForeground": "#e0559a",
          "editorIndentGuide.background1": "#1f1f1f",
          "editorGutter.background": "#0d0d0d",
        },
      });

      const models = {};
      const viewStates = {};
      for (const [key, f] of Object.entries(FILES)) {
        models[key] = m.editor.createModel(files[key] ?? "", f.lang, m.Uri.parse(`file:///${f.name}`));
        models[key].onDidChangeContent(() => scheduleSave(key));
      }

      const host = $("#editorHost");
      host.innerHTML = "";
      const ed = m.editor.create(host, {
        model: models.html,
        theme: "lh-dark",
        automaticLayout: true,
        fontFamily: 'Consolas, "Cascadia Code", "JetBrains Mono", monospace',
        fontSize: 13.5,
        lineHeight: 21,
        tabSize: 2,
        minimap: { enabled: true, scale: 1, renderCharacters: false },
        scrollBeyondLastLine: false,
        smoothScrolling: true,
        cursorSmoothCaretAnimation: "on",
        cursorBlinking: "smooth",
        bracketPairColorization: { enabled: true },
        guides: { bracketPairs: true, indentation: true },
        linkedEditing: true, // HTML-Tags gemeinsam umbenennen
        formatOnPaste: true,
        fixedOverflowWidgets: true,
        padding: { top: 12 },
      });

      ed.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Enter, runCode);
      ed.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => { scheduleSave(activeFile); runCode(); });
      ed.onDidChangeCursorPosition((e) => {
        cursorStatus.textContent = `Zeile ${e.position.lineNumber}, Spalte ${e.position.column}`;
      });

      resolve({
        get: (file) => models[file].getValue(),
        set: (file, value) => models[file].setValue(value),
        show: (file) => {
          const current = Object.keys(models).find((k) => models[k] === ed.getModel());
          if (current) viewStates[current] = ed.saveViewState();
          ed.setModel(models[file]);
          if (viewStates[file]) ed.restoreViewState(viewStates[file]);
        },
        format: () => ed.getAction("editor.action.formatDocument")?.run(),
        focus: () => ed.focus(),
      });
    }, reject);
  });
}

/* ---------- Editor: Fallback (Textfelder) ---------- */
function initFallback(files) {
  const host = $("#editorHost");
  host.innerHTML = "";
  host.classList.add("fallback");
  const areas = {};
  for (const key of Object.keys(FILES)) {
    const ta = document.createElement("textarea");
    ta.spellcheck = false;
    ta.wrap = "off";
    ta.value = files[key] ?? "";
    ta.hidden = key !== "html";
    ta.setAttribute("aria-label", FILES[key].name);
    ta.addEventListener("input", () => scheduleSave(key));
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Tab") { e.preventDefault(); ta.setRangeText("  ", ta.selectionStart, ta.selectionEnd, "end"); scheduleSave(key); }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runCode(); }
    });
    const updateCursor = () => {
      const before = ta.value.slice(0, ta.selectionStart).split("\n");
      cursorStatus.textContent = `Zeile ${before.length}, Spalte ${before.at(-1).length + 1}`;
    };
    ta.addEventListener("keyup", updateCursor);
    ta.addEventListener("click", updateCursor);
    host.append(ta);
    areas[key] = ta;
  }
  addConsole("warn", ["VS-Code-Editor konnte nicht geladen werden (offline?) – einfacher Editor aktiv."]);
  $("#formatBtn").disabled = true;
  return {
    get: (file) => areas[file].value,
    set: (file, value) => { areas[file].value = value; },
    show: (file) => Object.entries(areas).forEach(([k, ta]) => (ta.hidden = k !== file)),
    format: () => {},
    focus: () => areas[activeFile].focus(),
  };
}

/* ---------- Resizer (aus der JavaScript Console übernommen) ---------- */
function setupResizers() {
  const workspace = $(".workspace");
  const results = $(".results");
  const vertical = $("#verticalResizer");
  const horizontal = $("#horizontalResizer");

  try {
    const layout = JSON.parse(localStorage.getItem(LAYOUT_KEY));
    if (layout?.editorWidth) workspace.style.setProperty("--editor-width", `${layout.editorWidth}%`);
    if (layout?.previewHeight) results.style.setProperty("--preview-height", `${layout.previewHeight}%`);
  } catch { /* Standardgrößen */ }

  const saveLayout = () => {
    const editorWidth = parseFloat(workspace.style.getPropertyValue("--editor-width")) || 56;
    const previewHeight = parseFloat(results.style.getPropertyValue("--preview-height")) || 62;
    localStorage.setItem(LAYOUT_KEY, JSON.stringify({ editorWidth, previewHeight }));
  };

  function beginDrag(event, direction) {
    event.preventDefault();
    const handle = direction === "vertical" ? vertical : horizontal;
    handle.setPointerCapture(event.pointerId);
    handle.classList.add("dragging");
    document.body.classList.add(direction === "vertical" ? "resizing" : "resizing-horizontal");
    const move = (e) => {
      if (direction === "vertical") {
        const r = workspace.getBoundingClientRect();
        workspace.style.setProperty("--editor-width", `${Math.min(78, Math.max(22, ((e.clientX - r.left) / r.width) * 100))}%`);
      } else {
        const r = results.getBoundingClientRect();
        results.style.setProperty("--preview-height", `${Math.min(85, Math.max(15, ((e.clientY - r.top) / r.height) * 100))}%`);
      }
    };
    const end = () => {
      handle.classList.remove("dragging");
      document.body.classList.remove("resizing", "resizing-horizontal");
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      saveLayout();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }
  vertical.addEventListener("pointerdown", (e) => beginDrag(e, "vertical"));
  horizontal.addEventListener("pointerdown", (e) => beginDrag(e, "horizontal"));
}

/* ---------- Bedienelemente ---------- */
function setupUi() {
  document.querySelectorAll(".file-tab").forEach((tab) =>
    tab.addEventListener("click", () => showFile(tab.dataset.file)));

  $("#runBtn").addEventListener("click", runCode);
  $("#clearBtn").addEventListener("click", clearConsole);
  $("#formatBtn").addEventListener("click", () => editor.format());

  $("#loadBtn").addEventListener("click", () => {
    const ex = examples[$("#exampleSelect").value];
    for (const key of Object.keys(FILES)) editor.set(key, ex[key]);
    showFile("html");
    runCode();
  });

  try {
    const prefs = JSON.parse(localStorage.getItem(PREFS_KEY));
    if (prefs && typeof prefs.autoRun === "boolean") autoRunBox.checked = prefs.autoRun;
  } catch { /* Standard */ }
  autoRunBox.addEventListener("change", () =>
    localStorage.setItem(PREFS_KEY, JSON.stringify({ autoRun: autoRunBox.checked })));

  $("#downloadBtn").addEventListener("click", () => {
    const blob = new Blob([buildDocument(currentFiles(), false)], { type: "text/html" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "index.html" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $("#openTabBtn").addEventListener("click", () => {
    const blob = new Blob([buildDocument(currentFiles(), false)], { type: "text/html" });
    window.open(URL.createObjectURL(blob), "_blank", "noopener");
  });

  $("#commandForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const command = commandInput.value.trim();
    if (!command) return;
    addConsole("input", [command]);
    preview.contentWindow.postMessage({ source: "web-editor-command", command }, "*");
    commandInput.value = "";
  });

  // Strg + Enter auch außerhalb des Editors
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.target !== commandInput) { e.preventDefault(); runCode(); }
  });
}

/* ---------- Start ---------- */
(async function start() {
  const files = loadFiles();
  setupResizers();
  try {
    editor = await initMonaco(files);
  } catch (err) {
    console.warn("Monaco nicht verfügbar:", err);
    editor = initFallback(files);
  }
  setupUi();
  showFile("html");
  runCode();
})();
