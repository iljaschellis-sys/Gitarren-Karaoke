import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Browser } from "@/components/browser";
import { browseFilters, parseBrowseSearch, toBrowseSearch, type BrowseFilters } from "@/lib/catalog";
import { isFireTvWebView } from "@/lib/youtube";

export const Route = createFileRoute("/")({
  validateSearch: (search) => parseBrowseSearch(search),
  component: Home,
});

function Home() {
  const filters = browseFilters(Route.useSearch());
  const navigate = useNavigate({ from: "/" });
  const [fireTv, setFireTv] = useState(false);

  useEffect(() => {
    setFireTv(isFireTvWebView());
  }, []);

  function onChange(next: BrowseFilters) {
    void navigate({ search: toBrowseSearch(next), replace: true });
  }

  return <Browser mode={fireTv ? "tv" : "desk"} filters={filters} onChange={onChange} />;
}