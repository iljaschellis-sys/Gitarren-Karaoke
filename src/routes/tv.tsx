import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Browser } from "@/components/browser";
import { browseFilters, parseBrowseSearch, toBrowseSearch, type BrowseFilters } from "@/lib/catalog";

export const Route = createFileRoute("/tv")({
  validateSearch: (search) => parseBrowseSearch(search),
  component: TvHome,
});

function TvHome() {
  const filters = browseFilters(Route.useSearch());
  const navigate = useNavigate({ from: "/tv" });

  function onChange(next: BrowseFilters) {
    void navigate({ search: toBrowseSearch(next), replace: true });
  }

  return <Browser mode="tv" filters={filters} onChange={onChange} />;
}