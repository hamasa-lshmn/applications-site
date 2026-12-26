// Resolves a download, and the real size of that download, to the newest release
// that carries a phone build. Nothing is baked in at deploy: publish a release
// and both the button and its size follow it.

const APPS = {
  awtar: {
    repo: "hamasa-lshmn/awtar",
    match: /^awtar-arm64-release\.apk$/i,
    fallback: {
      url: "https://github.com/hamasa-lshmn/awtar/releases/download/latest/awtar-arm64-release.apk",
      name: "awtar-arm64-release.apk",
      size: 19869441
    }
  },
  hikayat: {
    repo: "hamasa-lshmn/hikayat",
    match: /^hikayat-.+-arm64\.apk$/i,
    fallback: {
      url: "https://github.com/hamasa-lshmn/hikayat/releases/download/v0.1.2/hikayat-0.1.2-arm64.apk",
      name: "hikayat-0.1.2-arm64.apk",
      size: 21234134
    }
  },
  masader: {
    repo: "hamasa-lshmn/masader",
    match: /^masader-arm64\.apk$/i,
    fallback: {
      url: "https://github.com/hamasa-lshmn/masader/releases/download/v0.3.0/masader-arm64.apk",
      name: "masader-arm64.apk",
      size: 17589615
    }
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
      if (app.match.test(asset.name)) {
        return {
          url: asset.browser_download_url,
          name: asset.name,
          size: asset.size
        };
      }
    }
  }
  throw new Error("no matching asset");
}

module.exports = async function handler(req, res) {
  const key = String((req.query && req.query.app) || "").toLowerCase();

  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");

  if (key === "all") {
    const sizes = {};
    await Promise.all(
      Object.keys(APPS).map(async (name) => {
        try {
          const asset = await newestAsset(APPS[name]);
          sizes[name] = { name: asset.name, size: asset.size };
        } catch (err) {
          sizes[name] = { name: APPS[name].fallback.name, size: APPS[name].fallback.size };
        }
      })
    );
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.statusCode = 200;
    res.end(JSON.stringify(sizes));
    return;
  }

  const app = APPS[key];
  if (!app) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "unknown app" }));
    return;
  }

  let target = app.fallback.url;
  try {
    target = (await newestAsset(app)).url;
  } catch (err) {
    // The pinned release keeps the button working if GitHub cannot be asked.
  }

  res.statusCode = 302;
  res.setHeader("Location", target);
  res.end();
};
