const editor = document.querySelector("#codeEditor");
const lineNumbers = document.querySelector("#lineNumbers");
const preview = document.querySelector("#preview");
const output = document.querySelector("#consoleOutput");
const countLabel = document.querySelector("#consoleCount");
const runStatus = document.querySelector("#runStatus");
const cursorStatus = document.querySelector("#cursorStatus");
const dirtyMark = document.querySelector("#dirtyMark");
const commandInput = document.querySelector("#commandInput");
const storageKey = "javascript-console-code-v1";
const layoutStorageKey = "javascript-console-layout-v1";
let messageCount = 0;
let saveTimer;

const examples = {
  basics: `// Werte, Schleifen und Funktionen ausprobieren
const name = "JavaScript";
const zahlen = [4, 8, 15, 16, 23, 42];

function mittelwert(werte) {
  return werte.reduce((summe, wert) => summe + wert, 0) / werte.length;
}

console.log(\`Hallo, \${name}!\`);
console.table(zahlen.map((wert, index) => ({ index, wert, quadrat: wert ** 2 })));
console.info("Mittelwert:", mittelwert(zahlen));`,
  arrays: `const produkte = [
  { name: "Sensor", preis: 42.50, lagernd: true },
  { name: "Motor", preis: 128.90, lagernd: false },
  { name: "Steuerung", preis: 215.00, lagernd: true }
];

const verfuegbar = produkte
  .filter(produkt => produkt.lagernd)
  .map(produkt => ({ ...produkt, brutto: produkt.preis * 1.2 }));

console.table(verfuegbar);
console.log("Gesamt netto:", verfuegbar.reduce((summe, p) => summe + p.preis, 0));`,
  async: `const warten = ms => new Promise(resolve => setTimeout(resolve, ms));

async function demo() {
  console.info("Aufgabe gestartet …");
  await warten(800);
  const daten = { status: 200, nachricht: "Fertig!" };
  console.log("Antwort:", daten);
  document.body.innerHTML = \`<h2>\${daten.nachricht}</h2><p>Asynchroner Code wurde ausgeführt.</p>\`;
}

demo();`,
  dom: `document.body.innerHTML = \`
  <style>
    body { font-family: system-ui; padding: 24px; }
    button { padding: 10px 16px; background: #c12872; color: white; border: 0; border-radius: 4px; }
  </style>
  <h2>Interaktive Vorschau</h2>
  <p id="wert">Klicks: 0</p>
  <button id="button">Klicken</button>
\`;

let klicks = 0;
document.querySelector("#button").addEventListener("click", () => {
  klicks += 1;
  document.querySelector("#wert").textContent = \`Klicks: \${klicks}\`;
  console.log("Button geklickt", { klicks });
});`
};

function updateLines() {
  const amount = editor.value.split("\n").length;
  lineNumbers.textContent = Array.from({ length: amount }, (_, i) => i + 1).join("\n");
  lineNumbers.scrollTop = editor.scrollTop;
}

function updateCursor() {
  const before = editor.value.slice(0, editor.selectionStart).split("\n");
  cursorStatus.textContent = `Zeile ${before.length}, Spalte ${before.at(-1).length + 1}`;
}

function clearConsole() {
  messageCount = 0;
  output.innerHTML = '<div class="console-empty">Noch keine Ausgabe.</div>';
  countLabel.textContent = "0 Ausgaben";
}

function addConsole(type, values) {
  output.querySelector(".console-empty")?.remove();
  const row = document.createElement("div");
  row.className = `console-row ${type}`;
  const icons = { error: "×", warn: "!", info: "i", result: "‹", log: "›" };
  const icon = document.createElement("span");
  icon.className = "icon";
  icon.textContent = icons[type] || "›";
  const text = document.createElement("span");
  text.textContent = values.map(formatValue).join(" ");
  row.append(icon, text);
  output.appendChild(row);
  messageCount += 1;
  countLabel.textContent = `${messageCount} ${messageCount === 1 ? "Ausgabe" : "Ausgaben"}`;
  output.scrollTop = output.scrollHeight;
}

function formatValue(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  if (typeof value === "function") return value.toString();
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
}

function runnerDocument(code) {
  const safeCode = code.replace(/<\/script/gi, "<\\/script");
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;margin:0;padding:22px;color:#171717}pre{white-space:pre-wrap}</style></head><body><script>
  const send=(type,args)=>parent.postMessage({source:'js-playground',type,args:args.map(value=>{if(value===undefined)return {__type:'undefined'};if(typeof value==='function')return value.toString();try{return JSON.parse(JSON.stringify(value))}catch{return String(value)}})},'*');
  ['log','info','warn','error'].forEach(type=>console[type]=(...args)=>send(type,args));
  console.table=(value)=>send('log',[value]);
  window.onerror=(message,source,line,column)=>{send('error',[message+' (Zeile '+line+', Spalte '+column+')']);return true};
  window.onunhandledrejection=event=>send('error',['Unbehandeltes Promise: '+(event.reason?.message||event.reason)]);
  try{${safeCode}\n;send('done',[])}catch(error){send('error',[error.name+': '+error.message+(error.stack?'\\n'+error.stack:'')])}
  <\/script></body></html>`;
}

function runCode() {
  clearConsole();
  runStatus.textContent = "Wird ausgeführt …";
  runStatus.className = "run-status";
  preview.srcdoc = runnerDocument(editor.value);
}

function setupResizers() {
  const workspace = document.querySelector(".workspace");
  const results = document.querySelector(".results");
  const vertical = document.querySelector("#verticalResizer");
  const horizontal = document.querySelector("#horizontalResizer");

  try {
    const layout = JSON.parse(localStorage.getItem(layoutStorageKey));
    if (layout?.editorWidth) workspace.style.setProperty("--editor-width", `${layout.editorWidth}%`);
    if (layout?.previewHeight) results.style.setProperty("--preview-height", `${layout.previewHeight}%`);
  } catch { /* Standardgrößen verwenden. */ }

  function saveLayout() {
    const editorWidth = parseFloat(workspace.style.getPropertyValue("--editor-width")) || 56;
    const previewHeight = parseFloat(results.style.getPropertyValue("--preview-height")) || 56;
    localStorage.setItem(layoutStorageKey, JSON.stringify({ editorWidth, previewHeight }));
  }

  function beginDrag(event, direction) {
    event.preventDefault();
    const handle = direction === "vertical" ? vertical : horizontal;
    handle.setPointerCapture(event.pointerId);
    handle.classList.add("dragging");
    document.body.classList.add(direction === "vertical" ? "resizing" : "resizing-horizontal");

    const move = moveEvent => {
      if (direction === "vertical") {
        const rect = workspace.getBoundingClientRect();
        const percent = ((moveEvent.clientX - rect.left) / rect.width) * 100;
        workspace.style.setProperty("--editor-width", `${Math.min(75, Math.max(25, percent))}%`);
      } else {
        const rect = results.getBoundingClientRect();
        const percent = ((moveEvent.clientY - rect.top) / rect.height) * 100;
        results.style.setProperty("--preview-height", `${Math.min(75, Math.max(25, percent))}%`);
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

  vertical.addEventListener("pointerdown", event => beginDrag(event, "vertical"));
  horizontal.addEventListener("pointerdown", event => beginDrag(event, "horizontal"));
}

window.addEventListener("message", event => {
  if (event.source !== preview.contentWindow || event.data?.source !== "js-playground") return;
  const values = (event.data.args || []).map(value => value?.__type === "undefined" ? undefined : value);
  if (event.data.type === "done") {
    runStatus.textContent = "Erfolgreich ausgeführt";
    runStatus.className = "run-status ok";
  } else {
    addConsole(event.data.type, values);
    if (event.data.type === "error") {
      runStatus.textContent = "Fehler aufgetreten";
      runStatus.className = "run-status error";
    }
  }
});

editor.addEventListener("input", () => {
  updateLines(); updateCursor(); dirtyMark.classList.add("visible");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { localStorage.setItem(storageKey, editor.value); dirtyMark.classList.remove("visible"); }, 350);
});
editor.addEventListener("scroll", updateLines);
editor.addEventListener("click", updateCursor);
editor.addEventListener("keyup", updateCursor);
editor.addEventListener("keydown", event => {
  if (event.key === "Tab") {
    event.preventDefault();
    const start = editor.selectionStart;
    editor.setRangeText("  ", start, editor.selectionEnd, "end");
    editor.dispatchEvent(new Event("input"));
  }
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); runCode(); }
});

document.querySelector("#runBtn").addEventListener("click", runCode);
document.querySelector("#clearBtn").addEventListener("click", clearConsole);
document.querySelector("#loadBtn").addEventListener("click", () => {
  editor.value = examples[document.querySelector("#exampleSelect").value];
  editor.dispatchEvent(new Event("input"));
  runCode();
});
document.querySelector("#commandForm").addEventListener("submit", event => {
  event.preventDefault();
  const command = commandInput.value.trim();
  if (!command) return;
  addConsole("log", [`› ${command}`]);
  preview.contentWindow.postMessage({ source: "js-playground-command", command }, "*");
  commandInput.value = "";
});

// Commands are evaluated inside the isolated preview, never in the application itself.
const originalRunner = runnerDocument;
runnerDocument = code => originalRunner(code).replace("window.onerror=", `window.addEventListener('message',event=>{if(event.data?.source!=='js-playground-command')return;try{const result=(0,eval)(event.data.command);Promise.resolve(result).then(value=>send('result',[value])).catch(error=>send('error',[error.name+': '+error.message]))}catch(error){send('error',[error.name+': '+error.message])}});window.onerror=`);

editor.value = localStorage.getItem(storageKey) || examples.basics;
setupResizers();
updateLines(); updateCursor(); runCode();
