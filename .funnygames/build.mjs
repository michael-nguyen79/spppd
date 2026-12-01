import { execFileSync } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { adaptShell, releaseContext } from "./build-lib.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const sha = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: root,
  encoding: "utf8",
}).trim();
const context = releaseContext(process.env, sha);
const love = process.env.LOVE_BIN;
if (!love || !path.isAbsolute(love))
  throw new Error(
    "LOVE_BIN must be the absolute checksum-pinned native LÖVE 11.5 executable",
  );
const version = execFileSync(love, ["--version"], { encoding: "utf8" }).trim();
if (!version.startsWith("LOVE 11.5 "))
  throw new Error(`Expected native LÖVE 11.5; got ${version}`);

// Use the same source build as upstream. npm ci verifies the committed lockfile;
// package lifecycle scripts are unnecessary for love.js's checked-in runtime.
execFileSync("make", ["web", `LOVE=${love}`], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, NPM_CONFIG_IGNORE_SCRIPTS: "true" },
});
const runtime = path.join(root, "site/public/play");
const scratch = await mkdtemp(path.join(tmpdir(), "funnygames-spppd-"));
const output = path.join(scratch, "output");
try {
  await mkdir(path.join(output, "licenses"), { recursive: true });
  const files = ["game.js", "game.data", "love.js", "love.wasm", "bridge.js"];
  for (const name of files)
    await cp(path.join(runtime, name), path.join(output, name));
  const [html, script, css, config] = await Promise.all([
    readFile(path.join(root, "web/itch.html"), "utf8"),
    readFile(path.join(runtime, "play.js"), "utf8"),
    readFile(path.join(runtime, "play.css"), "utf8"),
    readFile(path.join(root, "src/config.lua"), "utf8"),
  ]);
  const gameVersion = config.match(/VERSION = "([0-9.]+)"/)?.[1];
  if (!gameVersion) throw new Error("Could not read upstream game version");
  const shell = adaptShell({ html, script, css }, context, gameVersion);
  await writeFile(path.join(output, "index.html"), shell.html);
  await writeFile(path.join(output, "play.js"), shell.script);
  await writeFile(path.join(output, "play.css"), shell.css);
  await cp(
    path.join(root, "site/public/fonts/PressStart2P.woff2"),
    path.join(output, "PressStart2P.woff2"),
  );
  const notices = {
    LICENSE: "PROJECT-GPL-3.0.txt",
    "README.md": "PROJECT-README.md",
    "assets/fonts/OFL.txt": "GAME-FONT-OFL.txt",
    "site/public/fonts/PressStart2P-OFL.txt": "WEB-FONT-OFL.txt",
    "site/node_modules/love.js/LICENSE": "LOVE-JS-MIT.txt",
    "src/lib/sfxr.lua": "SFXR-SOURCE.txt",
    "src/lib/json.lua": "JSON-SOURCE.txt",
    ".funnygames/licenses/LOVE-11.4.txt": "LOVE-11.4.txt",
  };
  for (const [source, name] of Object.entries(notices))
    await cp(path.join(root, source), path.join(output, "licenses", name));
  const repository = "https://github.com/michael-nguyen79/spppd";
  await writeFile(
    path.join(output, "licenses/SOURCE.txt"),
    `SPPPD ${gameVersion}\nCorresponding source: ${repository}/tree/${sha}\nComplete source archive: ${repository}/archive/${sha}.tar.gz\nBuild instructions: ${repository}/blob/${sha}/.funnygames/README.md\nBrowser engine: love.js 11.4.1, LÖVE 11.4, compatibility mode (no threads).\nThe game.data ZIP also contains the game's Lua source, assets, and license.\n`,
  );
  const licenses = (await readdir(path.join(output, "licenses"))).sort();
  await writeFile(
    path.join(output, "licenses.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SPPPD — Licenses and source</title><style>body{max-width:56rem;margin:3rem auto;padding:0 1rem;font:18px/1.5 system-ui}</style><h1>SPPPD</h1><p>Game, engine, libraries, and font notices. SOURCE.txt identifies the exact corresponding source.</p><ul>${licenses.map((name) => `<li><a href="licenses/${name}">${name}</a></li>`).join("")}</ul><p><a href="index.html">Return to game</a></p></html>`,
  );
  await rm(path.join(root, "dist"), { recursive: true, force: true });
  await rename(output, path.join(root, "dist"));
  console.log(`Built spppd at ${context.basePath}`);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
