import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Browser } from "@/components/browser";
import { browseFilters, parseBrowseSearch, toBrowseSearch, type BrowseFilters } from "@/lib/catalog";

export const Route = createFileRoute("/")({
  validateSearch: (search) => parseBrowseSearch(search),
  component: Home,
});

function Home() {
  const filters = browseFilters(Route.useSearch());
  const navigate = useNavigate({ from: "/" });

  function onChange(next: BrowseFilters) {
    void navigate({ search: toBrowseSearch(next), replace: true });
  }

  return <Browser mode="desk" filters={filters} onChange={onChange} />;
}