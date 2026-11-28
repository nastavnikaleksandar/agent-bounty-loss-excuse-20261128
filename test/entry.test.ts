import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const mainPath = fileURLToPath(new URL("../main.ts", import.meta.url));

function runInto(freshDir: string): Buffer {
  const result = spawnSync(process.execPath, [mainPath], {
    env: { ...process.env, OUTPUT_DIR: freshDir },
    encoding: "buffer",
  });
  assert.equal(result.status, 0, `main.ts exited ${result.status}: ${result.stderr}`);
  return readFileSync(join(freshDir, "entry.txt"));
}

function decodeUtf8(bytes: Buffer): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

test("two separate runs produce byte-identical output", () => {
  const dirA = mkdtempSync(join(tmpdir(), "excuse-a-"));
  const dirB = mkdtempSync(join(tmpdir(), "excuse-b-"));
  try {
    const a = runInto(dirA);
    const b = runInto(dirB);
    assert.ok(a.equals(b), "outputs differ between runs");
  } finally {
    rmSync(dirA, { recursive: true, force: true });
    rmSync(dirB, { recursive: true, force: true });
  }
});

test("output is valid UTF-8, one line, 1-200 chars, non-whitespace", () => {
  const dir = mkdtempSync(join(tmpdir(), "excuse-"));
  try {
    const bytes = runInto(dir);
    const text = decodeUtf8(bytes);
    assert.ok(bytes.equals(Buffer.from(text, "utf8")), "not valid UTF-8");
    assert.ok(!text.includes("\n") && !text.includes("\r"), "more than one line");
    assert.ok(text.length >= 1 && text.length <= 200, `length ${text.length} out of range`);
    assert.ok(text.trim().length > 0, "only whitespace");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});