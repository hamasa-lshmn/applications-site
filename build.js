// Builds the site and puts the three phone builds inside it.
//
// Each download button points at a file in this deployment, so a phone gets the
// APK in one request: no redirect to GitHub, no signed asset URL that expires
// mid-download. The files are fetched here at build time from the newest release
// that carries a phone build, so the size printed on the button is measured from
// the bytes that are actually served.

const fs = require("fs");
const path = require("path");
const { APPS, newest } = require("./lib/releases");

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

async function download(app) {
  const asset = (await newest(app)) || {
    url: app.pin,
    name: path.basename(app.pin),
    size: 0,
    version: ""
  };
  if (!asset.version) console.log(`${app.key}: using the pinned file ${app.pin}`);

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

  // The APKs are baked into this deployment, so a new release only reaches the
  // buttons after a rebuild. The page asks the deployment to check itself once
  // per visit; if it is behind, the function starts a deploy and the next visit
  // gets the new file. Injected here rather than written into index.html so the
  // page source stays the page source.
  const pageFile = path.join(OUT, "index.html");
  const page = fs.readFileSync(pageFile, "utf8");
  const trigger = [
    "<script>",
    "/* Ask the deployment whether it is serving the newest build of each app.",
    "   Fire and forget: a failure here must not affect the page. */",
    "if (window.fetch) fetch(\"/api/fresh\", {credentials: \"omit\"}).catch(function(){});",
    "</script>"
  ].join("\n");
  if (page.includes("</body>")) {
    fs.writeFileSync(pageFile, page.replace("</body>", trigger + "\n</body>"));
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
