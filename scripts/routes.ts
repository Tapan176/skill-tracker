// After `next build`, list every exported page so the service worker can save them all for offline use.
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "out");
const routes: string[] = [];
const walk = (dir: string) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!["_next", "pagefind", "_not-found", "404"].includes(e.name)) walk(p);
    } else if (e.name === "index.html") {
      routes.push("/" + path.relative(OUT, dir).split(path.sep).filter(Boolean).map((s) => s + "/").join(""));
    }
  }
};
walk(OUT);
routes.sort();
fs.writeFileSync(path.join(OUT, "routes.json"), JSON.stringify(routes));
console.log(`routes.json: ${routes.length} pages`);
