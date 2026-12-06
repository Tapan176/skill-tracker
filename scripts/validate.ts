import { loadContent } from "../lib/content";

const { roadmaps, errors, warnings } = loadContent();
const topicCount = roadmaps.reduce((n, r) => n + r.topics.size, 0);

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
console.log(`\n${roadmaps.length} roadmap(s), ${topicCount} topic(s), ${errors.length} error(s), ${warnings.length} warning(s)`);
if (errors.length) {
  console.error("\nFix the errors above. See CONTENT_SPEC.md for the format.");
  process.exit(1);
}
