import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { releaseContext, adaptShell } from "./build-lib.mjs";

const sha = "a".repeat(40);
const releaseId = `${sha}-2345-1`;
const env = {
  GAME_RELEASE_ID: releaseId,
  GAME_BASE_PATH: `/releases/${releaseId}/`,
};

test("release context accepts a full checked-out revision and exact paired path", () => {
  assert.deepEqual(releaseContext(env, sha), {
    releaseId,
    basePath: env.GAME_BASE_PATH,
  });
});

test("release context rejects incomplete, mismatched, and unsafe identities before building", () => {
  for (const invalid of [
    {},
    { GAME_RELEASE_ID: releaseId },
    { GAME_BASE_PATH: env.GAME_BASE_PATH },
    { ...env, GAME_RELEASE_ID: `${sha.slice(0, 12)}-2345-1` },
    { ...env, GAME_RELEASE_ID: `${sha}-0-1` },
    { ...env, GAME_RELEASE_ID: `${sha}-2345-0` },
    { ...env, GAME_RELEASE_ID: `${sha}-2345-1/other` },
    {
      GAME_RELEASE_ID: `${releaseId}\n`,
      GAME_BASE_PATH: `/releases/${releaseId}\n/`,
    },
    { ...env, GAME_BASE_PATH: `/releases/${releaseId}` },
    { ...env, GAME_BASE_PATH: "/releases/another/" },
    { ...env, GAME_BASE_PATH: `https://other.test/releases/${releaseId}/` },
  ])
    assert.throws(() => releaseContext(invalid, sha));
  assert.throws(() => releaseContext(env, "b".repeat(40)), /checked-out/);
});

test("standalone shell resolves every upstream runtime asset under its immutable release", async () => {
  const [html, script, css] = await Promise.all([
    readFile(new URL("../web/itch.html", import.meta.url), "utf8"),
    readFile(new URL("../web/play.js", import.meta.url), "utf8"),
    readFile(new URL("../web/play.css", import.meta.url), "utf8"),
  ]);
  const shell = adaptShell(
    { html, script, css },
    releaseContext(env, sha),
    "4.1.0",
  );
  const documentUrl = new URL(
    `${env.GAME_BASE_PATH}index.html`,
    "https://spppd.test",
  );
  for (const match of shell.html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (match[1].startsWith("data:")) continue;
    assert.equal(
      new URL(match[1], documentUrl).pathname.startsWith(env.GAME_BASE_PATH),
      true,
    );
  }
  assert.match(shell.script, /load\("game\.js"\)/);
  assert.match(shell.script, /load\("love\.js"/);
  assert.match(shell.css, /url\('PressStart2P\.woff2'\)/);
  assert.match(shell.html, /Version 4\.1\.0/);
  assert.match(shell.html, /licenses\.html/);
  assert.match(shell.html, new RegExp(releaseId));
  assert.doesNotMatch(
    shell.html + shell.script + shell.css,
    /(?:src|href)="\/|load\("\/|url\('\//,
  );
});

test("shell adaptation fails closed if upstream paths change", () => {
  assert.throws(
    () =>
      adaptShell(
        { html: "VERSION", script: "", css: "" },
        releaseContext(env, sha),
        "4.1.0",
      ),
    /upstream/,
  );
});
