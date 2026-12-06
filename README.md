# learnbook

My personal learning roadmaps: topic trees, full-text search and flashcard revision, built from Markdown files that any AI can write.

## Add content

1. Copy [`CONTENT_SPEC.md`](CONTENT_SPEC.md) into any AI chat and add your request at the bottom, for example: *Teach me Docker networking for roadmap `docker`, parent `docker-basics`, split into 3 topics.*
2. Save each file the AI returns at the path it gives (`content/<roadmap>/<topic>.md`). On github.com: open the folder, **Add file → Create new file**, paste, commit.
3. Vercel rebuilds and deploys. If a file breaks the format, the build fails with the file name and the problem, and the previous version stays live.

## Develop

```bash
npm ci
npm run dev        # http://localhost:3000 (search works only after a build)
npm run validate   # check content/ against the spec
npm run build      # validate + static export to out/ + Pagefind search index
npm start          # serve out/
```

## How it works

- Next.js (App Router, TypeScript) with `output: "export"`: the whole site is static HTML in `out/`.
- `lib/schema.ts` defines the frontmatter (zod) and the required sections; keep it in sync with `CONTENT_SPEC.md`.
- `lib/content.ts` loads, validates and renders content (remark/rehype, `[[wiki-links]]`).
- Search: [Pagefind](https://pagefind.app), indexed after the build, runs in the browser.
- Progress marks (learning / learned / revisit) are stored in the browser's localStorage.
- The site sends `noindex` and `robots.txt` disallows crawling. It is public to anyone with the link.
