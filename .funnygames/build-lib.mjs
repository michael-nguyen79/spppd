export function releaseContext(env, sha) {
  const releaseId = env.GAME_RELEASE_ID;
  const basePath = env.GAME_BASE_PATH;
  if (!/^[a-f0-9]{40}$/.test(sha))
    throw new Error("Invalid checked-out source revision");
  if (!/^[a-f0-9]{40}-[1-9][0-9]*-[1-9][0-9]*$/.test(releaseId || ""))
    throw new Error(
      "GAME_RELEASE_ID must be a full SHA40-runid-attempt identity",
    );
  if (!releaseId.startsWith(`${sha}-`))
    throw new Error(
      "GAME_RELEASE_ID must match the checked-out source revision",
    );
  if (basePath !== `/releases/${releaseId}/`)
    throw new Error(
      "GAME_BASE_PATH must exactly pair with GAME_RELEASE_ID: /releases/<id>/",
    );
  return { releaseId, basePath };
}

export function adaptShell(
  { html, script, css },
  { releaseId, basePath },
  version,
) {
  if (
    !script.includes('load("/play/game.js")') ||
    !script.includes('load("/play/love.js",') ||
    !css.includes("url('/fonts/PressStart2P.woff2')") ||
    !html.includes("Version VERSION.")
  )
    throw new Error(
      "Unexpected upstream browser shell; review its asset paths",
    );
  // Keep love.js's FS and IndexedDB identity independent of the release URL.
  script = script.replaceAll('load("/play/', 'load("');
  css = css.replace(
    "url('/fonts/PressStart2P.woff2')",
    "url('PressStart2P.woff2')",
  );
  html = html
    .replace("Version VERSION.", `Version ${version}.`)
    .replace(
      "<title>SPPPD</title>",
      `<title>SPPPD</title>\n    <meta name="game-release-id" content="${releaseId}" />\n    <meta name="game-base-path" content="${basePath}" />\n    <link rel="icon" href="data:," />`,
    )
    .replace(
      "Online races need the downloaded game.",
      'Online races need the downloaded game.<br /><a href="licenses.html">Licenses and source</a>.',
    );
  if (/(?:src|href)="\/(?!\/)|load\("\/|url\(['"]?\//.test(html + script + css))
    throw new Error("Unexpected root-relative browser asset path");
  return { html, script, css };
}
