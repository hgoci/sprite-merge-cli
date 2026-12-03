import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

export type IconSource = {
  name: string;
  viewBox: string;
  body: string;
};

export type SpriteOptions = {
  prefix: string;
  title: string;
};

export type CollectResult = {
  icons: IconSource[];
  skipped: string[];
};

const SVG_OPEN = /<svg\b([^>]*)>/i;
const SVG_CLOSE = /<\/svg\s*>/i;

function readAttribute(attrs: string, name: string): string | null {
  const pattern = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i");
  const match = pattern.exec(attrs);
  return match === null ? null : match[1].trim();
}

function deriveViewBox(attrs: string): string | null {
  const width = readAttribute(attrs, "width");
  const height = readAttribute(attrs, "height");
  if (width === null || height === null) return null;
  const w = Number.parseFloat(width);
  const h = Number.parseFloat(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  return `0 0 ${w} ${h}`;
}

export function normalizeName(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+/, "")
    .replace(/[-_]+$/, "");
  return cleaned.length > 0 ? cleaned : "icon";
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function parseIcon(fileName: string, source: string): IconSource {
  const open = SVG_OPEN.exec(source);
  const close = SVG_CLOSE.exec(source);
  if (open === null || close === null || close.index <= open.index) {
    throw new Error("missing <svg> element");
  }
  const attrs = open[1];
  const viewBox = readAttribute(attrs, "viewBox") ?? deriveViewBox(attrs);
  if (viewBox === null) {
    throw new Error("missing viewBox and no numeric width/height");
  }
  const body = source.slice(open.index + open[0].length, close.index).trim();
  if (body.length === 0) {
    throw new Error("empty icon body");
  }
  return {
    name: normalizeName(basename(fileName, extname(fileName))),
    viewBox,
    body,
  };
}

export function symbolId(icon: IconSource, prefix: string): string {
  return prefix.length > 0 ? `${prefix}-${icon.name}` : icon.name;
}

export function buildSymbol(icon: IconSource, prefix: string): string {
  return [
    `  <symbol id="${symbolId(icon, prefix)}" viewBox="${icon.viewBox}">`,
    `    ${icon.body}`,
    "  </symbol>",
  ].join("\n");
}

export function buildSprite(icons: IconSource[], options: SpriteOptions): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">',
  ];
  if (options.title.length > 0) {
    lines.push(`  <title>${escapeXml(options.title)}</title>`);
  }
  for (const icon of icons) {
    lines.push(buildSymbol(icon, options.prefix));
  }
  lines.push("</svg>", "");
  return lines.join("\n");
}

export function buildIndex(icons: IconSource[], prefix: string): string {
  const rows = icons.map(
    (icon) => `| ${icon.name} | ${symbolId(icon, prefix)} | ${icon.viewBox} |`,
  );
  return ["| icon | symbol id | viewBox |", "| --- | --- | --- |", ...rows, ""].join("\n");
}

export function collectIcons(dir: string): CollectResult {
  const icons: IconSource[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (!statSync(full).isFile()) continue;
    if (extname(entry).toLowerCase() !== ".svg") continue;
    try {
      const icon = parseIcon(entry, readFileSync(full, "utf8"));
      if (seen.has(icon.name)) {
        skipped.push(`${entry}: duplicate name "${icon.name}"`);
        continue;
      }
      seen.add(icon.name);
      icons.push(icon);
    } catch (error) {
      skipped.push(`${entry}: ${(error as Error).message}`);
    }
  }
  return { icons, skipped };
}
