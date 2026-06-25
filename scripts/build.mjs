// Procesa TODOS los Excel de monitoreo (Meltwater) que estén en input/,
// los fusiona deduplicando por ID de documento (preserva histórico aunque
// cada export diario sea solo de ese día) y genera docs/data.json.
//
// Uso:  node scripts/build.mjs
// Cada día: deja el nuevo Excel en input/ y vuelve a correr este script.

import xlsx from "xlsx";
import fs from "fs";
import path from "path";

const INPUT_DIR = "input";
const OUT = "docs/data.json";

// --- helpers ---------------------------------------------------------------
function serialToDateTime(serial, hora) {
  if (typeof serial !== "number") return { iso: null, day: null };
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const base = new Date(ms);
  let h = 0, m = 0;
  if (typeof hora === "string" && /^\d{1,2}:\d{2}/.test(hora)) {
    [h, m] = hora.split(":").map(Number);
  }
  const dt = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), h, m));
  return { iso: dt.toISOString(), day: dt.toISOString().slice(0, 10) };
}

function normSentiment(t) {
  const s = String(t || "").toLowerCase().trim();
  if (["positive", "positivo", "positiva"].includes(s)) return "positivo";
  if (["negative", "negativo", "negativa"].includes(s)) return "negativo";
  if (["neutral", "neutro", "neutra"].includes(s)) return "neutral";
  return "sin clasificar";
}

function splitList(s) {
  return String(s || "")
    .split(/[;,]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

function num(v) {
  const n = typeof v === "number" ? v : parseFloat(String(v || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

// Heurística de relevancia: ¿la mención toca el caso DIPO/PAI/CNP?
const CORE = [
  "dipo", "pai", "programa de abastecimiento", "privatiz", "sinconapro",
  "operador logístico", "operadores logísticos", "cedi", "abastecimiento institucional",
  "correos de costa rica", "tercerización", "adjudicación", "contraloría",
];
function isRelevant(m) {
  const hay = (m.title + " " + m.intro + " " + m.keywords.join(" ")).toLowerCase();
  return CORE.some((k) => hay.includes(k));
}

// --- 1) leer y normalizar todos los Excel ---------------------------------
const files = fs
  .readdirSync(INPUT_DIR)
  .filter((f) => /\.(xlsx|xls)$/i.test(f) && !f.startsWith("~$"));

if (!files.length) {
  console.error("No hay archivos .xlsx en input/. Deja el export de monitoreo ahí y reintenta.");
  process.exit(1);
}

const byId = new Map();
let rawCount = 0;

for (const file of files) {
  const wb = xlsx.readFile(path.join(INPUT_DIR, file));
  const sheet = wb.SheetNames.includes("Export") ? "Export" : wb.SheetNames[0];
  const rows = xlsx.utils.sheet_to_json(wb.Sheets[sheet], { defval: null });
  for (const r of rows) {
    rawCount++;
    const { iso, day } = serialToDateTime(r["Fecha"], r["Hora"]);
    const id = String(r["Identificación del documento"] || r["URL"] || "").replace(/^"|"$/g, "");
    if (!id) continue;
    const m = {
      id,
      date: iso,
      day,
      url: r["URL"] || null,
      sourceName: r["Nombre de fuente"] || "—",
      domain: r["Dominio"] || "",
      mediaType: (r["Tipo de medio"] || "").toLowerCase(), // news / social
      sourceType: r["Tipo de fuente"] || "",
      contentType: r["Content Type"] || "",
      author: r["Nombre de autor"] || r["Handle de autor"] || null,
      title: r["Portada"] || "",
      intro: r["Introducción"] || "",
      keywords: splitList(r["Palabras claves"]),
      country: r["País"] || "",
      language: r["Idioma"] || "",
      sentiment: normSentiment(r["Tonalidad"]),
      reach: num(r["Alcance"]),
      vpe: num(r["VPE"]),
      engagement: num(r["Engagement"]) + num(r["Me gusta"]) + num(r["Compartidos"]) + num(r["Comentarios"]) + num(r["Reacciones"]),
      views: num(r["Vistas"]) || num(r["vistas estimadas"]),
    };
    m.relevant = isRelevant(m);
    byId.set(id, m); // dedup: el más reciente que se vea gana
  }
}

const all = [...byId.values()].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

// --- 2) agregados -----------------------------------------------------------
const sentiment = { positivo: 0, neutral: 0, negativo: 0, "sin clasificar": 0 };
const mediaCount = {};
const sourceMap = new Map();
const dayMap = new Map();
const themeMap = new Map();

for (const m of all) {
  sentiment[m.sentiment] = (sentiment[m.sentiment] || 0) + 1;
  mediaCount[m.mediaType || "otro"] = (mediaCount[m.mediaType || "otro"] || 0) + 1;
  const s = sourceMap.get(m.sourceName) || { name: m.sourceName, count: 0, reach: 0 };
  s.count++; s.reach += m.reach; sourceMap.set(m.sourceName, s);
  if (m.day) dayMap.set(m.day, (dayMap.get(m.day) || 0) + 1);
  for (const k of m.keywords) themeMap.set(k, (themeMap.get(k) || 0) + 1);
}

const data = {
  meta: {
    lastRunAt: new Date().toISOString(),
    sourceFiles: files,
    rawRows: rawCount,
  },
  kpis: {
    totalMentions: all.length,
    totalReach: all.reduce((a, m) => a + m.reach, 0),
    totalVPE: Math.round(all.reduce((a, m) => a + m.vpe, 0)),
    uniqueSources: sourceMap.size,
    relevant: all.filter((m) => m.relevant).length,
  },
  sentiment,
  byMedia: mediaCount,
  topSources: [...sourceMap.values()].sort((a, b) => b.count - a.count || b.reach - a.reach).slice(0, 12),
  timeline: [...dayMap.entries()].map(([day, count]) => ({ day, count })).sort((a, b) => a.day.localeCompare(b.day)),
  themes: [...themeMap.entries()].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n).slice(0, 20),
  mentions: all,
};

fs.mkdirSync("docs", { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(data, null, 2));
console.log(`OK · ${all.length} menciones únicas (de ${rawCount} filas en ${files.length} archivo(s)) → ${OUT}`);
console.log(`   Tonalidad:`, sentiment);
console.log(`   Alcance total: ${data.kpis.totalReach.toLocaleString("es-CR")} · VPE: $${data.kpis.totalVPE.toLocaleString("es-CR")}`);
