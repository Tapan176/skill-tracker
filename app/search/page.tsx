import { SearchUI } from "./SearchUI";

export const metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <div className="container narrow">
      <h1>Search</h1>
      <SearchUI />
    </div>
  );
}
