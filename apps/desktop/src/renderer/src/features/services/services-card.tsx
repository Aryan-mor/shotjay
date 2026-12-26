import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { showProblem } from "@/lib/commands";
import { DEFAULT_LIMIT, MOST_LIMIT, SERVICE_TITLES } from "@packages/services/service-kinds";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";
import { Label } from "@packages/ui/components/label";
import type { ServiceChoices, ServicesState, ServiceSummary } from "../../../../shared/services";
import { JobField } from "./job-field";
import { ServiceForm } from "./service-form";

type Change = (action: () => Promise<ServicesState>) => void;

const ServiceRow = ({
  change,
  onEdit,
  service: { id, kind, name },
}: {
  change: Change;
  onEdit: () => void;
  service: ServiceSummary;
}) => (
  <li className="flex items-center gap-2">
    <span className="min-w-0 flex-1 truncate text-sm">
      <bdi>{name}</bdi>
      <span className="text-muted-foreground"> · {SERVICE_TITLES[kind]}</span>
    </span>
    <Button onClick={onEdit} size="sm" variant="ghost">
      Change
    </Button>
    <Button
      aria-label={`Remove ${name}`}
      onClick={() => {
        change(() => window.shotjay.services.remove(id));
      }}
      size="sm"
      variant="ghost"
    >
      Remove
    </Button>
  </li>
);

/** The AI services of the user, and which one does what. */
export const ServicesCard = ({ state }: { state: ServicesState }) => {
  const router = useRouter();
  const [edited, setEdited] = useState<"new" | ServiceSummary>();
  const { director, eyes, limit, services } = state;

  const change: Change = (action) => {
    action()
      .then(() => router.invalidate())
      .catch(showProblem);
  };
  const choose = (choices: Partial<ServiceChoices>): void => {
    change(() => window.shotjay.services.choose({ director, eyes, limit, ...choices }));
  };

  return (
    <section className="max-w-3xl space-y-4">
      <div>
        <h2 className="mb-1.5 font-medium">Language models</h2>
        <p className="max-w-[65ch] text-sm text-muted-foreground">
          A model directs your films: it reads what Shotjay found and writes the plan. Everything
          else happens on this computer. Use a service with your own key, a model on this computer,
          or a command that you already have. Keys are encrypted for your user account.
        </p>
      </div>
      {services.length > 0 ? (
        <ul className="space-y-1">
          {services.map((service) => (
            <ServiceRow
              change={change}
              key={service.id}
              onEdit={() => {
                setEdited(service);
              }}
              service={service}
            />
          ))}
        </ul>
      ) : null}
      {edited ? (
        <ServiceForm
          key={edited === "new" ? edited : edited.id}
          onClose={() => {
            setEdited(undefined);
          }}
          service={edited === "new" ? undefined : edited}
        />
      ) : (
        <Button
          onClick={() => {
            setEdited("new");
          }}
          variant="outline"
        >
          Add a service
        </Button>
      )}
      {services.length > 0 ? (
        <div className="space-y-4">
          <JobField
            choice={director}
            explanation="Writes the plan of a film and checks the draft. Take the best model you have."
            onChange={(choice) => {
              choose({ director: choice });
            }}
            services={services}
            title="Director"
          />
          <JobField
            choice={eyes}
            explanation="Describes pictures for the director. A small, cheap model is enough. Without a choice, the director does it."
            onChange={(choice) => {
              choose({ eyes: choice });
            }}
            services={services}
            title="Eyes"
          />
          <div className="flex items-center gap-2">
            <Label htmlFor="film-limit">Limit for one film, in dollars</Label>
            <Input
              className="w-24"
              defaultValue={limit}
              id="film-limit"
              key={limit}
              max={MOST_LIMIT}
              min={0.01}
              onBlur={({ target }) => {
                const next = Number(target.value) || DEFAULT_LIMIT;
                if (next !== limit) {
                  choose({ limit: next });
                }
              }}
              step={0.01}
              type="number"
            />
          </div>
          <p className="max-w-[65ch] text-sm text-muted-foreground">
            Shotjay knows the prices of the large services and stops before a step that could go
            over your limit. It cannot know what a command or your own address costs.
          </p>
        </div>
      ) : null}
    </section>
  );
};
