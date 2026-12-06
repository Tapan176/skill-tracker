import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container narrow">
      <h1>Not here</h1>
      <p>
        That page doesn&apos;t exist (yet). <Link href="/">Back to roadmaps</Link> or <Link href="/search/">search</Link>.
      </p>
    </div>
  );
}
