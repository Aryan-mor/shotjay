import { useEffect, useState } from "react";
import { showProblem } from "@/lib/commands";
import { needsModel } from "@packages/services/service-kinds";
import { Input } from "@packages/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@packages/ui/components/select";
import type { ServiceChoices, ServiceSummary } from "../../../../shared/services";

type Choice = ServiceChoices["director"];

interface JobFieldProps {
  choice: Choice;
  explanation: string;
  onChange: (choice: Choice) => void;
  services: readonly ServiceSummary[];
  title: string;
}

const NOBODY = "nobody";

const ModelField = ({
  choice,
  onChange,
  title,
}: {
  choice: NonNullable<Choice>;
  onChange: (model: string) => void;
  title: string;
}) => {
  const [models, setModels] = useState<string[]>([]);
  const { model, serviceId } = choice;
  useEffect(() => {
    let isOpen = true;
    window.shotjay.services
      .listModels(serviceId)
      .then((found) => {
        if (isOpen) {
          setModels(found);
        }
      })
      .catch(showProblem);
    return () => {
      isOpen = false;
    };
  }, [serviceId]);
  const listId = `models-of-${title}`;
  return (
    <>
      <Input
        aria-label={`Model of the ${title}`}
        className="max-w-80"
        defaultValue={model}
        key={`${serviceId} ${model}`}
        list={listId}
        onBlur={({ target }) => {
          if (target.value.trim() !== model) {
            onChange(target.value);
          }
        }}
        placeholder="Name of the model"
      />
      <datalist id={listId}>
        {models.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </>
  );
};

/** Which model does one job. */
export const JobField = ({ choice, explanation, onChange, services, title }: JobFieldProps) => {
  const service = services.find(({ id }) => id === choice?.serviceId);
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="max-w-[65ch] text-sm text-muted-foreground">{explanation}</p>
      <div className="flex flex-wrap gap-2">
        <Select
          onValueChange={(id) => {
            onChange(id === NOBODY ? null : { model: "", serviceId: id });
          }}
          value={service?.id ?? NOBODY}
        >
          <SelectTrigger aria-label={`Service of the ${title}`} className="min-w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NOBODY}>None</SelectItem>
            {services.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                <bdi>{name}</bdi>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {choice && service && needsModel(service.kind) ? (
          <ModelField
            choice={choice}
            onChange={(model) => {
              onChange({ ...choice, model });
            }}
            title={title}
          />
        ) : null}
      </div>
    </div>
  );
};
