// Resolves a download to the newest release that carries a phone build, at request
// time. Nothing is baked in at deploy: publish a release and the button follows it.

const APPS = {
  awtar: {
    repo: "hamasa-lshmn/awtar",
    match: /^awtar-arm64-release\.apk$/i,
    fallback: "https://github.com/hamasa-lshmn/awtar/releases/download/latest/awtar-arm64-release.apk"
  },
  hikayat: {
    repo: "hamasa-lshmn/hikayat",
    match: /^hikayat-.+-arm64\.apk$/i,
    fallback: "https://github.com/hamasa-lshmn/hikayat/releases/download/v0.1.0/hikayat-0.1.0-arm64.apk"
  },
  masader: {
    repo: "hamasa-lshmn/masader",
    match: /^masader-arm64\.apk$/i,
    fallback: "https://github.com/hamasa-lshmn/masader/releases/download/v0.3.0/masader-arm64.apk"
  }
};

async function newestAsset(app) {
  const res = await fetch(
    `https://api.github.com/repos/${app.repo}/releases?per_page=15`,
    {
      headers: {
        "User-Agent": "elshamy-applications",
        Accept: "application/vnd.github+json"
      }
    }
  );
  if (!res.ok) throw new Error(`github ${res.status}`);
  const releases = await res.json();
  for (const release of releases) {
    if (release.draft) continue;
    for (const asset of release.assets || []) {
      if (app.match.test(asset.name)) return asset.browser_download_url;
    }
  }
  throw new Error("no matching asset");
}

module.exports = async function handler(req, res) {
  const key = String((req.query && req.query.app) || "").toLowerCase();
  const app = APPS[key];
  if (!app) {
    res.status(404).json({ error: "unknown app" });
    return;
  }

  let target = app.fallback;
  try {
    target = await newestAsset(app);
  } catch (err) {
    // The pinned release keeps the button working if GitHub cannot be asked.
  }

  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.statusCode = 302;
  res.setHeader("Location", target);
  res.end();
};
