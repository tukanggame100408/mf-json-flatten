import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";

const IN_DIR = process.env.MAKEFUN_INPUT_DIR || "/input";
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(OUT_DIR, { recursive: true });

const SEP = ",";
const QUOTE = '"';

function cell(v: any): string {
  if (v === null) return "";
  if (typeof v === "string") return v;
  return JSON.stringify(v);
}

function needQuote(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 44 || c === 34 || c === 10 || c === 13) return true;
  }
  return false;
}

function csvField(s: string): string {
  if (!needQuote(s)) return s;
  return QUOTE + s.replaceAll(QUOTE, QUOTE + QUOTE) + QUOTE;
}

// Depth-first walk of one row: objects descend, everything else lands in the map.
function flattenRow(row: any, names: Set<string>): Map<string, string> {
  const m = new Map<string, string>();
  const stack: [any, string][] = [[row, ""]];
  while (stack.length) {
    const [obj, prefix] = stack.pop()!;
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      const name = prefix === "" ? k : prefix + "." + k;
      if (v !== null && typeof v === "object" && !Array.isArray(v)) {
        stack.push([v, name]);
      } else {
        names.add(name);
        m.set(name, cell(v));
      }
    }
  }
  return m;
}

function renderRow(m: Map<string, string>, cols: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    parts.push(csvField(m.get(c) ?? ""));
  }
  return parts.join(SEP);
}

for (const file of readdirSync(IN_DIR)) {
  if (!file.endsWith(".in")) continue;

  let parsed: any;
  try {
    parsed = JSON.parse(readFileSync(IN_DIR + "/" + file, "utf8"));
  } catch (err) {
    console.error("skip " + file + ": " + (err as Error).message);
    continue;
  }

  const rows: any[] = Array.isArray(parsed) ? parsed : [parsed];
  const names = new Set<string>();
  const tables: Map<string, string>[] = [];

  for (const row of rows) {
    if (row === null || typeof row !== "object" || Array.isArray(row)) {
      tables.push(new Map<string, string>());
      continue;
    }
    tables.push(flattenRow(row, names));
  }

  const cols = Array.from(names).sort();
  const out: string[] = [];
  for (let i = 0; i < cols.length; i++) out.push(csvField(cols[i]));
  const header = out.join(SEP);
  const lines: string[] = [header];
  for (const m of tables) lines.push(renderRow(m, cols));

  writeFileSync(OUT_DIR + "/" + file.slice(0, -3) + ".out", lines.join("\n") + "\n");
}
