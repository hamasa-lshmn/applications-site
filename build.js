// Builds the site and puts the three phone builds inside it.
//
// Each download button points at a file in this deployment, so a phone gets the
// APK in one request: no redirect to GitHub, no signed asset URL that expires
// mid-download. The files are fetched here at build time from the newest release
// that carries a phone build, so publishing a release still updates the site
// without editing it, and the size printed on the button is measured from the
// bytes that are actually served.

const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const OUT = path.join(ROOT, "out");

const STATIC_FILES = [
  "index.html",
  "style.css",
  "fonts.css",
  "robots.txt",
  "favicon.svg",
  "og.png"
];
const STATIC_DIRS = ["icons"];

// match: the phone build inside a release. pin: the last file known good, used
// only when GitHub cannot be read at all, so the button never points at nothing.
const APPS = [
  {
    key: "awtar",
    file: "awtar-android.apk",
    repo: "hamasa-lshmn/awtar",
    match: /^awtar-arm64-release\.apk$/i,
    pin: "https://github.com/hamasa-lshmn/awtar/releases/download/latest/awtar-arm64-release.apk"
  },
  {
    key: "hikayat",
    file: "hikayat-android.apk",
    repo: "hamasa-lshmn/hikayat",
    match: /^hikayat-.+-arm64\.apk$/i,
    pin: "https://github.com/hamasa-lshmn/hikayat/releases/download/v0.1.2/hikayat-0.1.2-arm64.apk"
  },
  {
    key: "masader",
    file: "masader-android.apk",
    repo: "hamasa-lshmn/masader",
    match: /^masader-arm64\.apk$/i,
    pin: "https://github.com/hamasa-lshmn/masader/releases/download/v0.6.0/masader-arm64.apk"
  }
];

async function text(url, accept) {
  const res = await fetch(url, {
    headers: { "User-Agent": "elshamy-applications", Accept: accept || "text/html" },
    redirect: "follow"
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}

// The release list API names the asset and its size in one call. It is the
// cleanest source, but an unauthenticated build machine can be rate limited.
async function byApi(app) {
  const body = await text(
    `https://api.github.com/repos/${app.repo}/releases?per_page=15`,
    "application/vnd.github+json"
  );
  for (const release of JSON.parse(body)) {
    if (release.draft) continue;
    for (const asset of release.assets || []) {
      if (app.match.test(asset.name)) {
        return {
          url: asset.browser_download_url,
          name: asset.name,
          size: asset.size,
          version: release.tag_name
        };
      }
    }
  }
  throw new Error("no release carries a phone build");
}

// No token, no rate limit: the releases feed gives the tags newest first, and
// the tag's asset list is plain HTML.
async function byFeed(app) {
  const feed = await text(`https://github.com/${app.repo}/releases.atom`);
  const tags = [...feed.matchAll(/\/releases\/tag\/([^"?#]+)/g)].map((m) => m[1]);
  for (const tag of [...new Set(tags)]) {
    const page = await text(
      `https://github.com/${app.repo}/releases/expanded_assets/${encodeURIComponent(tag)}`
    );
    const names = [...page.matchAll(/\/releases\/download\/[^/"]+\/([^"?#]+)/g)].map((m) =>
      decodeURIComponent(m[1])
    );
    const name = names.find((n) => app.match.test(n));
    if (name) {
      return {
        url: `https://github.com/${app.repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`,
        name,
        size: 0,
        version: tag
      };
    }
  }
  throw new Error("no release in the feed carries a phone build");
}

async function download(app) {
  let asset = null;
  for (const source of [byApi, byFeed]) {
    try {
      asset = await source(app);
      break;
    } catch (err) {
      console.log(`${app.key}: ${source.name} failed (${err.message})`);
    }
  }
  if (!asset) {
    console.log(`${app.key}: using the pinned file ${app.pin}`);
    asset = { url: app.pin, name: path.basename(app.pin), size: 0, version: "" };
  }

  const res = await fetch(asset.url, {
    headers: { "User-Agent": "elshamy-applications" },
    redirect: "follow"
  });
  if (!res.ok) throw new Error(`${app.key}: download answered ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());

  // An APK is a zip. Anything else is an error page or a cut connection, and
  // shipping it would hand a phone a file that will not install.
  if (bytes.length < 1024 * 1024 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(`${app.key}: ${bytes.length} bytes that are not an APK`);
  }
  if (asset.size && bytes.length !== asset.size) {
    throw new Error(`${app.key}: got ${bytes.length} of ${asset.size} bytes`);
  }

  fs.writeFileSync(path.join(OUT, app.file), bytes);
  console.log(`${app.key}: ${asset.name} ${bytes.length} bytes from ${asset.version || asset.url}`);
  return { name: asset.name, size: bytes.length, version: asset.version };
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  for (const file of STATIC_FILES) {
    fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
  }
  for (const dir of STATIC_DIRS) {
    fs.cpSync(path.join(ROOT, dir), path.join(OUT, dir), { recursive: true });
  }
  for (const file of fs.readdirSync(ROOT)) {
    if (file.endsWith(".woff2")) {
      fs.copyFileSync(path.join(ROOT, file), path.join(OUT, file));
    }
  }

  const sizes = {};
  for (const app of APPS) {
    sizes[app.key] = await download(app);
  }
  fs.writeFileSync(path.join(OUT, "sizes.json"), JSON.stringify(sizes));
  console.log(fs.readdirSync(OUT).sort().join(" "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
