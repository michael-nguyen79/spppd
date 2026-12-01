# Immutable SPPPD browser release

This adapter builds the existing offline browser target from source with `make web`.
It copies only the playable `site/public/play` runtime into `dist`, adds the existing
standalone itch shell with relative asset URLs, and preserves licenses and exact
corresponding source links. It never builds or deploys the Astro site or relay.

Use Node.js 26, npm, make, zip/unzip, and native LÖVE 11.5. The installer verifies
the official archive's SHA-256 from `love-releases.json` before executing it. Linux
uses AppImage extraction so FUSE is unnecessary; macOS uses the universal app.

```sh
node .funnygames/install-love.mjs /tmp/spppd-love-11.5
export LOVE_BIN=/tmp/spppd-love-11.5/squashfs-root/AppRun
# macOS: export LOVE_BIN=/tmp/spppd-love-11.5/love.app/Contents/MacOS/love
node --test .funnygames/*.test.mjs
make test LOVE="$LOVE_BIN" SPPPD_TEST_SHARDS=2
export GAME_RELEASE_ID="$(git rev-parse HEAD)-1-1"
export GAME_BASE_PATH="/releases/$GAME_RELEASE_ID/"
node .funnygames/build.mjs
```

Both release variables are required. The identity must contain the checked-out
40-character lowercase Git SHA, a positive run ID, and a positive run attempt.
The base path must be exactly `/releases/<GAME_RELEASE_ID>/`. Invalid identities
fail before dependencies are installed or outputs are changed.

The web runtime is `love.js` **11.4.1 / LÖVE 11.4**, pinned with all transitive
dependencies and integrity hashes in `site/package-lock.json`. The adapter uses
`npm ci` without lifecycle scripts. Native LÖVE 11.5 runs the upstream headless
tests and renders the bundled sound cache; it is not shipped. `bin/web-build`
retains upstream compatibility mode (`-c`), so no threads, external CDN, API,
service worker, COOP, or COEP headers are needed.

The only changes to the upstream builder are portable Node.js string replacements
for its two GNU `sed -i` patches. The game source, save identity `spppd`, local
settings, records, controls, custom tracks, sound cache behavior, and the existing
FS.syncfs save bridge remain intact. love.js stores saves in IndexedDB mounted at
`/home/web_user/love/spppd`; that path does not include the release ID. A release
on the same game origin can therefore read the previous release's saves.

The track wire encoder canonicalizes rounded negative zero as positive zero.
LuaJIT reloads a saved `-0.00` Lua literal as positive zero; the previous encoder
then assigned a different fingerprint to the same saved road. This compatibility
fix changes fingerprints only where the old wire spelling contained `-0.00` or
`-0.0000`, without changing geometry, stored tracks, or the save schema. A focused
save/reload regression test runs with the preserved upstream suite.

`dist/game.data` is the packaged `.love` ZIP, including Lua source, assets, and
the GPL license. `licenses.html` links engine, font, library, and project notices
and an exact source archive for this revision. The engine notice is copied from
`love2d/love` tag `11.4` (`license.txt`); npm supplies the love.js MIT notice.

CI runs the upstream tests, builds once, packages the immutable artifact, and
smoke-tests that exact artifact inside the portal sandbox. Pull requests never
receive production credentials. A push to `master` passes that artifact to the
SHA-pinned shared `publish-game.yml`; production upload and verified readiness
are handled there.

## Browser verification

Use Chromium with WebGL/SwiftShader, a 1280×720 viewport, and an iframe sandboxed
with `allow-scripts allow-same-origin` and `allow="fullscreen; autoplay; gamepad"`.
Serve `dist` at its exact release prefix without special cross-origin headers.
The runtime requests only the relative `bridge.js`, `play.js`, `game.js`,
`game.data`, `love.js`, `love.wasm`, `play.css`, and `PressStart2P.woff2` files.

Wait for `#cover` to be hidden and `#canvas` to become visible, then allow the
upstream splash and loading coroutine to finish. Focus the canvas. The first
main-menu row is QUICK RACE; Enter starts a race directly. Hold W through the
start lights and press A/D or arrows to steer. Escape opens pause; Enter resumes.
All game menus and the race are rendered into `#canvas`, without DOM buttons.
There are no browser multiplayer calls: upstream disables unavailable network
features in this target. Avoid selecting external track/profile links during
offline verification.
