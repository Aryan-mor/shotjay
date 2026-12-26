import { Link } from "@tanstack/react-router";
import type { SourceSummary } from "@/features/library/source-summary";
import { ModelCard, type ModelState } from "@/features/models/model-card";
import { SEARCH_MODEL_TEXT } from "@/features/models/search-model-text";
import { PlannedCard } from "@/features/planned/planned-card";
import { PageHeader } from "@/layout/page-header";
import { formatCount } from "@/lib/format";
import { INDEXING, SEARCH } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import { FilterBar } from "./filter-bar";
import { isSearch, type MomentFilter } from "./moment-filter";
import { MomentGrid } from "./moment-grid";
import { PictureButton, PictureDrop } from "./picture-search";
import { SearchBox } from "./search-box";
import { SearchChips } from "./search-chips";
import { SearchInField } from "./search-in-field";
import { useFoundMoments, usePreparedSearch } from "./use-moments";

interface SearchPageProps {
  /** Everything that fits the filter, without the search. */
  count: CommandOutput<"moments.count">;
  filter: MomentFilter;
  model: ModelState;
  names: CommandOutput<"people.names">;
  sources: readonly SourceSummary[];
}

const NothingFound = ({ sources }: Pick<SearchPageProps, "sources">) => {
  const hasStarted = sources.some(({ isStarted }) => isStarted);
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">
        {hasStarted
          ? "No moment fits. Try something else above, or wait until more files are done."
          : "Shotjay has not looked through your footage yet."}
      </p>
      {hasStarted ? null : (
        <Button asChild>
          <Link to={INDEXING.path}>See how long it takes</Link>
        </Button>
      )}
    </div>
  );
};

const describeCount = (found: number | undefined, wasSearched: boolean): string => {
  if (found === undefined) {
    return "Looking…";
  }
  return wasSearched ? `The best ${formatCount(found, "moment")}` : formatCount(found, "moment");
};

export const SearchPage = ({ count, filter, model, names, sources }: SearchPageProps) => {
  const hasModel = model.status === "ready";
  usePreparedSearch(hasModel);
  const { found, reload } = useFoundMoments(filter, count.total, hasModel);
  const size = found?.ids.length;
  const wasSearched = isSearch(filter);
  const isOld = !wasSearched && size !== undefined && size > 0 && size !== count.total;
  const byLooks = filter.like !== undefined || filter.picture !== undefined;
  return (
    <PictureDrop filter={filter}>
      <PageHeader summary={SEARCH.summary} title={SEARCH.title} />
      <div className="mb-4 flex flex-wrap items-start gap-3">
        <div className="min-w-64 max-w-3xl flex-1">
          <SearchBox filter={filter} />
        </div>
        <PictureButton filter={filter} />
      </div>
      {byLooks ? null : <SearchInField filter={filter} />}
      <SearchChips
        filter={filter}
        moods={found?.moods ?? []}
        named={found?.named ?? []}
        names={names}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterBar filter={filter} names={names} sources={sources} />
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {isOld ? (
            <Button onClick={reload} size="sm" variant="outline">
              Show what is new
            </Button>
          ) : null}
          <span aria-live="polite">{describeCount(size, wasSearched)}</span>
        </div>
      </div>
      {count.undated > 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">
          Left out because they have no date: {formatCount(count.undated, "file")}.
        </p>
      ) : null}
      <div className="mb-4 max-w-4xl empty:hidden">
        <ModelCard model={model} text={SEARCH_MODEL_TEXT} />
      </div>
      {found && found.ids.length > 0 ? <MomentGrid found={found} key={found.key} /> : null}
      {size === 0 ? <NothingFound sources={sources} /> : null}
      <div className="mt-8">
        <PlannedCard plans={SEARCH.plans} title="Not built yet. This page will also let you:" />
      </div>
    </PictureDrop>
  );
};
