// Is the live site serving the newest phone build of each app?
//
// The APKs are put inside a deployment at build time, so a new release reaches
// the site with the next build. The refresh workflow runs this every couple of
// hours and pushes an empty commit when the answer is yes-and-no: newest
// release published, site still on the old one. That commit is what triggers
// the build, so nothing has to be redeployed by hand.
//
// Exits 0 whether or not the site is stale; writes stale=1 to GITHUB_OUTPUT.

const { APPS, newest } = require("../lib/releases");

const SITE = process.env.SITE_URL || "https://elshamy-lovat.vercel.app";

function report(stale) {
  console.log(stale ? "stale: the site is behind the releases" : "up to date");
  if (process.env.GITHUB_OUTPUT) {
    require("fs").appendFileSync(process.env.GITHUB_OUTPUT, `stale=${stale ? 1 : 0}\n`);
  }
}

async function main() {
  let live;
  try {
    const res = await fetch(`${SITE}/sizes.json`, {
      headers: { "User-Agent": "elshamy-applications" }
    });
    if (!res.ok) throw new Error(`answered ${res.status}`);
    live = await res.json();
  } catch (err) {
    // A site that cannot be read is not a reason to start rebuilding it.
    console.log(`site unreadable (${err.message}), nothing to do`);
    report(false);
    return;
  }

  let stale = false;
  for (const app of APPS) {
    const asset = await newest(app);
    if (!asset) {
      console.log(`${app.key}: releases unreadable, leaving it alone`);
      continue;
    }
    const serving = (live[app.key] && live[app.key].version) || "nothing";
    console.log(`${app.key}: site ${serving} / newest ${asset.version}`);
    if (serving !== asset.version) stale = true;
  }
  report(stale);
}

main().catch((err) => {
  console.error(err);
  report(false);
});
