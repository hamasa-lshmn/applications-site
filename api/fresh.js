// Is this deployment serving the newest phone build of each app?
//
// The APKs are baked into the deployment at build time, so a new release only
// reaches the buttons after a rebuild. The refresh workflow in this repo was
// meant to start that rebuild every half hour, and on 2026-12-26 GitHub never
// fired its schedule at all: four due runs, none started. So the page asks this
// function once per visit, and the function starts a deploy when the deployment
// is behind. Nothing here is trusted to be fast: a stale visit starts the build,
// the next visit gets the new file.
//
// The comparison is the same one the workflow uses (lib/releases.js), including
// the size check that catches Awtar, whose release tag is "latest" and whose file
// is replaced inside that tag.

const { APPS, newest } = require("../lib/releases");

const SITE = process.env.SITE_URL || "https://elshamy-lovat.vercel.app";

module.exports = async function handler(req, res) {
  // One check per five minutes per edge, so a burst of visits cannot start a
  // dozen builds at once.
  // No caching: this runs when a page opens or a release workflow calls it, both
  // of them rare, and a cached answer would swallow the one check that matters.
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");

  let live;
  try {
    const r = await fetch(`${SITE}/sizes.json`, {
      headers: { "User-Agent": "elshamy-applications" }
    });
    if (!r.ok) throw new Error(`sizes answered ${r.status}`);
    live = await r.json();
  } catch (err) {
    // Not being able to read the site is not a reason to start rebuilding it.
    return res.status(200).send(JSON.stringify({ checked: false, reason: err.message }));
  }

  const behind = [];
  for (const app of APPS) {
    const asset = await newest(app);
    if (!asset) continue;
    const served = live[app.key] || {};
    if ((served.version || "nothing") !== asset.version) behind.push(app.key);
    else if (asset.size && served.size !== asset.size) behind.push(app.key);
  }

  let triggered = false;
  if (behind.length && process.env.DEPLOY_HOOK) {
    try {
      const r = await fetch(process.env.DEPLOY_HOOK, { method: "POST" });
      triggered = r.ok;
    } catch (err) {
      return res.status(200).send(JSON.stringify({ checked: true, behind, triggered: false, error: err.message }));
    }
  }

  return res.status(200).send(JSON.stringify({ checked: true, behind, triggered }));
};
