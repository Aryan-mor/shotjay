import { Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import type { SourceSummary } from "@/features/library/source-summary";
import { PageHeader } from "@/layout/page-header";
import { loadCommand, showProblem } from "@/lib/commands";
import { formatLength } from "@/lib/format";
import { FILMS } from "@/sections";
import type { CommandOutput } from "@packages/core/commands";
import { Button } from "@packages/ui/components/button";
import type { Film, PersonName, Song } from "./film-types";
import { FilmView } from "./film-view";

interface FilmsPageProps {
  /** The chosen one. */
  film: Film | undefined;
  films: CommandOutput<"films.list">;
  hasDirector: boolean;
  names: readonly PersonName[];
  songs: readonly Song[];
  sources: readonly SourceSummary[];
}

export const FilmsPage = ({ film, films, ...parts }: FilmsPageProps) => {
  const navigate = useNavigate();
  const create = async (): Promise<void> => {
    const id = await loadCommand("films.create", {
      genre: "wedding",
      name: `Film ${films.length + 1}`,
      seconds: 60,
      usesYouTube: true,
    });
    await navigate({ search: { id }, to: FILMS.path });
  };
  return (
    <>
      <PageHeader summary={FILMS.summary} title={FILMS.title}>
        <Button
          onClick={() => {
            create().catch(showProblem);
          }}
        >
          <Plus />
          New film
        </Button>
      </PageHeader>
      {films.length === 0 ? <p className="text-muted-foreground">No films yet.</p> : null}
      <nav aria-label="Films" className="mb-6 flex flex-wrap gap-2">
        {films.map(({ id, name, seconds }) => (
          <Button asChild key={id} variant={id === film?.id ? "default" : "outline"}>
            <Link search={{ id }} to={FILMS.path}>
              <bdi>{name}</bdi>
              <span className="text-xs opacity-70">{formatLength(seconds * 1000)}</span>
            </Link>
          </Button>
        ))}
      </nav>
      {/* Another film gets fresh fields and messages. */}
      {film ? <FilmView film={film} key={film.id} {...parts} /> : null}
    </>
  );
};
