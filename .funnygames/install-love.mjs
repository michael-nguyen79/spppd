import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  appendFile,
  chmod,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

// Native LÖVE only generates the sound cache and runs headless upstream tests.
// The shipped browser engine is love.js 11.4.1 from site/package-lock.json.
const releases = JSON.parse(
  await readFile(new URL("love-releases.json", import.meta.url), "utf8"),
);
const target = releases[`${process.platform}-${process.arch}`];
if (!target)
  throw new Error(
    `Unsupported native LÖVE platform: ${process.platform}-${process.arch}`,
  );
if (!process.argv[2])
  throw new Error(
    "Usage: node .funnygames/install-love.mjs <installation-directory>",
  );
const destination = path.resolve(process.argv[2]);
await mkdir(destination, { recursive: true });
const response = await fetch(target.url, {
  signal: AbortSignal.timeout(120000),
});
if (!response.ok) throw new Error(`LÖVE download failed: ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
if (createHash("sha256").update(bytes).digest("hex") !== target.sha256)
  throw new Error("LÖVE archive checksum mismatch");
const archive = path.join(
  destination,
  process.platform === "darwin" ? "love.zip" : "love.AppImage",
);
await writeFile(archive, bytes);
let love;
if (process.platform === "darwin") {
  await rm(path.join(destination, "love.app"), {
    recursive: true,
    force: true,
  });
  execFileSync("unzip", ["-q", archive, "-d", destination]);
  love = path.join(destination, "love.app/Contents/MacOS/love");
} else {
  await chmod(archive, 0o755);
  await rm(path.join(destination, "squashfs-root"), {
    recursive: true,
    force: true,
  });
  execFileSync(archive, ["--appimage-extract"], {
    cwd: destination,
    stdio: "ignore",
  });
  love = path.join(destination, "squashfs-root/AppRun");
}
const version = execFileSync(love, ["--version"], { encoding: "utf8" }).trim();
if (!version.startsWith(`LOVE ${releases.version} `))
  throw new Error(`Unexpected LÖVE: ${version}`);
if (process.env.GITHUB_ENV)
  await appendFile(process.env.GITHUB_ENV, `LOVE_BIN=${love}\n`);
console.log(love);
