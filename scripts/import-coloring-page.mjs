#!/usr/bin/env node
/**
 * Local CLI importer for open-source CC0 / Public Domain coloring pages.
 * Node built-ins only — never imported by the Next.js app runtime.
 *
 * Usage:
 *   node scripts/import-coloring-page.mjs \
 *     --url "https://openclipart.org/download/273397/rocket-coloring-page.svg" \
 *     --id "rocket-adventure" \
 *     --title-en "Space Rocket" \
 *     --title-fr "Fusée spatiale" \
 *     --category vehicles \
 *     --license CC0-1.0 \
 *     --author "Openclipart contributor" \
 *     --source-page "https://openclipart.org/detail/273397"
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public", "coloring");
const CATALOG_PATH = path.join(ROOT, "src", "features", "games", "coloring", "catalog.json");

const ALLOWED_HOSTS = new Set(["openclipart.org", "upload.wikimedia.org"]);
const ALLOWED_CATEGORIES = new Set(["animals", "fairytales", "vehicles", "nature"]);
const ALLOWED_LICENSES = new Set(["CC0-1.0", "PD"]);
const MAX_BYTES = 1_048_576; // 1 MB

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }
    args[key] = value;
    i++;
  }
  return args;
}

function assertValid(args) {
  const required = ["url", "id", "title-en", "title-fr", "category", "license", "author", "source-page"];
  for (const k of required) {
    if (!args[k] || !String(args[k]).trim()) {
      throw new Error(`Missing required argument --${k}`);
    }
  }
  if (!/^[a-z0-9-]{2,60}$/.test(args.id)) {
    throw new Error(`Invalid --id "${args.id}": use lowercase letters, digits, and hyphens (2–60 chars).`);
  }
  if (!ALLOWED_CATEGORIES.has(args.category)) {
    throw new Error(`Invalid --category "${args.category}". Allowed: ${Array.from(ALLOWED_CATEGORIES).join(", ")}`);
  }
  if (!ALLOWED_LICENSES.has(args.license)) {
    throw new Error(`Invalid --license "${args.license}". Allowed: CC0-1.0, PD`);
  }
  const parsedUrl = new URL(args.url);
  if (parsedUrl.protocol !== "https:" || !ALLOWED_HOSTS.has(parsedUrl.hostname)) {
    throw new Error(`URL host "${parsedUrl.hostname}" is not in the allow-list (${Array.from(ALLOWED_HOSTS).join(", ")}).`);
  }
  const sourcePage = new URL(args["source-page"]);
  if (sourcePage.protocol !== "https:") {
    throw new Error("--source-page must be an https URL.");
  }
}

function isPng(buf) {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

/**
 * Sanitize an SVG string so it cannot execute script, embed external resources,
 * or taint an HTML5 Canvas when drawn via <img>.
 */
function sanitizeSvg(raw) {
  let svg = raw.trim();
  const svgStart = svg.indexOf("<svg");
  if (svgStart === -1) throw new Error("Input is not a valid SVG document.");
  svg = svg.slice(svgStart);

  // Strip dangerous / tainting elements
  svg = svg.replace(/<script\b[\s\S]*?<\/script>/gi, "");
  svg = svg.replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, "");
  svg = svg.replace(/<image\b[\s\S]*?(?:\/>|<\/image>)/gi, "");
  svg = svg.replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "");
  svg = svg.replace(/<style\b[\s\S]*?<\/style>/gi, (block) =>
    // Remove any url(...) external references inside inline <style>
    block.replace(/url\(\s*['"]?(?:https?:|\/\/|data:)[^)]*\)/gi, "none"),
  );

  // Strip inline event handlers (onload, onclick, etc.)
  svg = svg.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

  // Strip external href / xlink:href references (keep local #fragment refs)
  svg = svg.replace(/\s(?:xlink:)?href\s*=\s*(?:"(?:https?:|\/\/|data:)[^"]*"|'(?:https?:|\/\/|data:)[^']*')/gi, "");

  // Strip javascript: URLs anywhere
  svg = svg.replace(/javascript:/gi, "");

  // Ensure the root <svg> has a viewBox and preserves aspect ratio cleanly
  svg = svg.replace(/<svg\b([^>]*)>/i, (full, attrs) => {
    let nextAttrs = attrs;
    const hasViewBox = /\bviewBox\s*=/i.test(nextAttrs);
    if (!hasViewBox) {
      const wMatch = /\bwidth\s*=\s*["']([\d.]+)/i.exec(nextAttrs);
      const hMatch = /\bheight\s*=\s*["']([\d.]+)/i.exec(nextAttrs);
      const w = wMatch ? Number(wMatch[1]) : 800;
      const h = hMatch ? Number(hMatch[1]) : 600;
      nextAttrs += ` viewBox="0 0 ${w} ${h}"`;
    }
    if (!/\bpreserveAspectRatio\s*=/i.test(nextAttrs)) {
      nextAttrs += ` preserveAspectRatio="xMidYMid meet"`;
    }
    return `<svg${nextAttrs}>`;
  });

  return svg;
}

function loadCatalog() {
  if (!fs.existsSync(CATALOG_PATH)) return [];
  return JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
}

function saveCatalog(items) {
  fs.mkdirSync(path.dirname(CATALOG_PATH), { recursive: true });
  fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(items, null, 2)}\n`, "utf8");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  assertValid(args);

  let response;
  for (let attempt = 0; attempt < 4; attempt++) {
    response = await fetch(args.url, {
      headers: {
        "User-Agent": "MissionStarsColoringImporter/1.0 (https://github.com/mission-stars; educational kids coloring)",
      },
      redirect: "follow",
    });
    if (response.status !== 429) break;
    const retryAfter = Number(response.headers.get("retry-after")) || (attempt + 1) * 4;
    await new Promise((r) => setTimeout(r, retryAfter * 1000));
  }
  if (!response || !response.ok) {
    throw new Error(`HTTP ${response?.status ?? "unknown"} fetching ${args.url}`);
  }
  const finalUrl = new URL(response.url);
  if (!ALLOWED_HOSTS.has(finalUrl.hostname)) {
    throw new Error(`Redirected to disallowed host "${finalUrl.hostname}"`);
  }

  const arr = new Uint8Array(await response.arrayBuffer());
  if (arr.byteLength === 0 || arr.byteLength > MAX_BYTES) {
    throw new Error(`File size ${arr.byteLength} bytes exceeds allowed range (1..${MAX_BYTES}).`);
  }

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  let ext;
  let outputBuffer;
  if (isPng(arr)) {
    ext = "png";
    outputBuffer = Buffer.from(arr);
  } else {
    const text = Buffer.from(arr).toString("utf8");
    const clean = sanitizeSvg(text);
    ext = "svg";
    outputBuffer = Buffer.from(clean, "utf8");
  }

  const fileName = `${args.id}.${ext}`;
  const destPath = path.join(PUBLIC_DIR, fileName);
  fs.writeFileSync(destPath, outputBuffer);

  const catalog = loadCatalog();
  const entry = {
    id: args.id,
    titleEn: args["title-en"].trim(),
    titleFr: args["title-fr"].trim(),
    category: args.category,
    file: `/coloring/${fileName}`,
    sourcePage: args["source-page"].trim(),
    author: args.author.trim(),
    license: args.license,
  };

  const idx = catalog.findIndex((c) => c.id === entry.id);
  if (idx >= 0) catalog[idx] = entry;
  else catalog.push(entry);
  saveCatalog(catalog);

  console.log(`Imported ${entry.id} -> public/coloring/${fileName} (${outputBuffer.byteLength} bytes)`);
}

main().catch((err) => {
  console.error("Import failed:", err.message);
  process.exit(1);
});
