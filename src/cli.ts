import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildIndex, buildSprite, collectIcons } from "./sprite.ts";

export type CliOptions = {
  inputDir: string;
  outFile: string;
  prefix: string;
  title: string;
  indexFile: string | null;
  dryRun: boolean;
  help: boolean;
};

export const USAGE = [
  "Usage: sprite <icons-dir> [options]",
  "",
  "Options:",
  "  --out <file>      sprite output path (default sprite.svg)",
  "  --index <file>    write the symbol index to a file",
  "  --prefix <text>   prefix for every symbol id (default icon)",
  "  --title <text>    optional <title> element in the sprite",
  "  --dry-run         print the sprite instead of writing it",
  "  --help            show this message",
].join("\n");

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    inputDir: "",
    outFile: "sprite.svg",
    prefix: "icon",
    title: "",
    indexFile: null,
    dryRun: false,
    help: false,
  };
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (arg === "--out" || arg === "--index" || arg === "--prefix" || arg === "--title") {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      i += 1;
      if (arg === "--out") options.outFile = value;
      else if (arg === "--index") options.indexFile = value;
      else if (arg === "--prefix") options.prefix = value;
      else options.title = value;
      continue;
    }
    if (arg.startsWith("-")) throw new Error(`unknown option ${arg}`);
    rest.push(arg);
  }
  if (rest.length > 1) throw new Error("only one icons directory is accepted");
  options.inputDir = rest[0] ?? "";
  if (!options.help && options.inputDir.length === 0) {
    throw new Error("icons directory is required");
  }
  return options;
}

export function run(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`sprite: ${(error as Error).message}\n`);
    process.stderr.write(`${USAGE}\n`);
    return 1;
  }
  if (options.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  const dir = resolve(options.inputDir);
  const { icons, skipped } = collectIcons(dir);
  for (const note of skipped) {
    process.stderr.write(`skip ${note}\n`);
  }
  if (icons.length === 0) {
    process.stderr.write(`sprite: no svg icons found in ${dir}\n`);
    return 2;
  }
  const sprite = buildSprite(icons, { prefix: options.prefix, title: options.title });
  if (options.dryRun) {
    process.stdout.write(sprite);
  } else {
    writeFileSync(resolve(options.outFile), sprite);
  }
  const index = buildIndex(icons, options.prefix);
  if (options.indexFile === null) {
    process.stdout.write(index);
  } else {
    writeFileSync(resolve(options.indexFile), index);
  }
  return 0;
}

if (import.meta.main) {
  process.exitCode = run(process.argv.slice(2));
}
