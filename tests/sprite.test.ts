import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildIndex, buildSprite, collectIcons, normalizeName, parseIcon } from "../src/sprite.ts";
import { parseArgs } from "../src/cli.ts";

const CHECK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M2 8l4 4 8-8"/></svg>';
const SIZED =
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="24"><rect width="32" height="24"/></svg>';

test("reads viewBox from the svg tag", () => {
  const icon = parseIcon("check.svg", CHECK);
  assert.equal(icon.name, "check");
  assert.equal(icon.viewBox, "0 0 16 16");
  assert.match(icon.body, /^<path/);
});

test("derives viewBox from width and height", () => {
  const icon = parseIcon("Box Large.svg", SIZED);
  assert.equal(icon.viewBox, "0 0 32 24");
  assert.equal(icon.name, "box-large");
});

test("rejects markup without an svg element", () => {
  assert.throws(() => parseIcon("bad.svg", "<div>nope</div>"), /missing <svg>/);
});

test("rejects an empty icon body", () => {
  assert.throws(
    () => parseIcon("empty.svg", '<svg viewBox="0 0 8 8"></svg>'),
    /empty icon body/,
  );
});

test("normalizes messy file names", () => {
  assert.equal(normalizeName("Arrow Left"), "arrow-left");
  assert.equal(normalizeName("  "), "icon");
});

test("builds a sprite with prefixed symbol ids", () => {
  const sprite = buildSprite([parseIcon("check.svg", CHECK)], { prefix: "ui", title: "icons" });
  assert.match(sprite, /<symbol id="ui-check" viewBox="0 0 16 16">/);
  assert.match(sprite, /<title>icons<\/title>/);
});

test("builds a markdown index", () => {
  const index = buildIndex([parseIcon("check.svg", CHECK)], "ui");
  assert.match(index, /\| check \| ui-check \| 0 0 16 16 \|/);
});

test("collects icons and reports skipped files", () => {
  const dir = mkdtempSync(join(tmpdir(), "sprite-"));
  try {
    writeFileSync(join(dir, "check.svg"), CHECK);
    writeFileSync(join(dir, "notes.txt"), "not an icon");
    writeFileSync(join(dir, "broken.svg"), "<svg></svg>");
    const { icons, skipped } = collectIcons(dir);
    assert.deepEqual(
      icons.map((icon) => icon.name),
      ["check"],
    );
    assert.equal(skipped.length, 1);
    assert.match(skipped[0], /broken\.svg/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("keeps the first icon when names collide", () => {
  const dir = mkdtempSync(join(tmpdir(), "sprite-dup-"));
  try {
    writeFileSync(join(dir, "Star.svg"), CHECK);
    writeFileSync(join(dir, "star.svg"), SIZED);
    const { icons, skipped } = collectIcons(dir);
    assert.equal(icons.length, 1);
    assert.equal(icons[0].viewBox, "0 0 16 16");
    assert.equal(skipped.length, 1);
    assert.match(skipped[0], /duplicate name/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("parses cli defaults", () => {
  const options = parseArgs(["icons/"]);
  assert.equal(options.inputDir, "icons/");
  assert.equal(options.outFile, "sprite.svg");
  assert.equal(options.prefix, "icon");
  assert.equal(options.dryRun, false);
});

test("cli rejects unknown options", () => {
  assert.throws(() => parseArgs(["icons/", "--nope"]), /unknown option/);
});
