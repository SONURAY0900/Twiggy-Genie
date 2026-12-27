import { Search } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useState, useEffect } from "react";
export function SearchBar() {
  const { pathname } = useLocation(),
    go = useNavigate();
  const [params, set] = useSearchParams();
  const query = pathname === "/" ? (params.get("q") ?? "") : "";
  const [term, type] = useState(query);
  // Keep a new draft if a Home navigation finishes while the user types.
  useEffect(() => type(query), [query]);
  useEffect(() => {
    if (pathname !== "/" || term === query) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      next.delete("page");
      if (term) next.set("q", term);
      else next.delete("q");
      set(next, { replace: true });
    }, 280);
    return () => clearTimeout(t);
  }, [term, query, params, set, pathname]);
  return (
    <form
      className="marketSearch row"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (pathname !== "/") go("/?q=" + encodeURIComponent(term));
      }}
    >
      <Search size={20} />
      <input
        aria-label="Search"
        type="search"
        placeholder="Search restaurants or dishes"
        maxLength={100}
        value={term}
        onChange={(e) => type(e.target.value)}
      />
    </form>
  );
}
