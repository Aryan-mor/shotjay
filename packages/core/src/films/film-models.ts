import type { FilmId } from "@packages/db/films/film-schema";
import { addFilmCost } from "@packages/db/films/query";
import { askModel } from "@packages/services/ask";
import type { Question } from "@packages/services/question";
import { needsModel, seesPictures, type ServiceJob } from "@packages/services/service-kinds";
import type { Choice, Service, Services } from "@packages/services/service-schema";
import type { CoreContext } from "../define-command";
import type { FilmWork } from "./film-jobs";
import { getFilm } from "./film-parts";

/** One model that works on one film, within the limit of the user. */
export interface FilmModel {
  ask: (question: Question) => Promise<string>;
  name: string;
  seesPictures: boolean;
}

const findService = ({ services }: Services, choice: Choice | null): Service | undefined => {
  const service = services.find(({ id }) => id === choice?.serviceId);
  return service && needsModel(service.kind) && !choice?.model ? undefined : service;
};

/** The models that the user chose. A job without one is missing. */
export const readFilmModels = async (
  context: Pick<CoreContext, "db" | "services">,
  filmId: FilmId,
  { signal }: Pick<FilmWork, "signal">,
): Promise<Partial<Record<ServiceJob, FilmModel>>> => {
  const settings = await context.services.read();
  const toModel = (choice: Choice | null): FilmModel | undefined => {
    const service = findService(settings, choice);
    if (!service) {
      return undefined;
    }
    const model = choice?.model ?? "";
    return {
      ask: async (question) => {
        const budget = settings.limit - getFilm(context, filmId).cost;
        const { cost, text } = await askModel({ budget, model, question, service, signal });
        addFilmCost(context.db, filmId, cost ?? 0);
        return text;
      },
      name: `${service.kind} ${model || service.name}`,
      seesPictures: seesPictures(service),
    };
  };
  const director = toModel(settings.director);
  const eyes = toModel(settings.eyes) ?? director;
  return { ...(director && { director }), ...(eyes?.seesPictures && { eyes }) };
};
