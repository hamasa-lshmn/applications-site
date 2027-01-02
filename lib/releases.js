// The apps and how to find the newest release that carries a phone build.
//
// Two ways to ask GitHub, tried in order: the release list API names the asset
// and its size in one call but is rate limited for an unauthenticated machine;
// the releases feed needs no token and lists the tags newest first. Neither is
// trusted to be right about "newest" for long, so callers always run this at
// build time instead of baking a version in.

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
    match: /^(masader-arm64\.apk|masader-.+-arm64-v8a\.apk)$/i,
    pin: "https://github.com/hamasa-lshmn/masader/releases/download/v0.6.0/masader-arm64.apk"
  },
  {
    key: "damanak",
    file: "damanak-android.apk",
    repo: "hamasa-lshmn/damanak",
    match: /^damanak-.+-arm64\.apk$/i,
    pin: "https://github.com/hamasa-lshmn/damanak/releases/download/v0.4.0/damanak-v0.4.0-arm64.apk"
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

async function byFeed(app) {
  const feed = await text(`https://github.com/${app.repo}/releases.atom`);
  const tags = [...new Set([...feed.matchAll(/\/releases\/tag\/([^"?#]+)/g)].map((m) => m[1]))];
  for (const tag of tags) {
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

// The newest phone build, or null when GitHub cannot be read at all.
async function newest(app) {
  for (const source of [byApi, byFeed]) {
    try {
      return await source(app);
    } catch (err) {
      console.log(`${app.key}: ${source.name} failed (${err.message})`);
    }
  }
  return null;
}

module.exports = { APPS, newest };
