import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { showProblem } from "@/lib/commands";
import {
  isLocalKind,
  SERVICE_KINDS,
  SERVICE_TITLES,
  type ServiceKind,
} from "@packages/services/service-kinds";
import { Button } from "@packages/ui/components/button";
import { Input } from "@packages/ui/components/input";
import { Label } from "@packages/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@packages/ui/components/select";
import { Switch } from "@packages/ui/components/switch";
import type { ServiceDraft, ServiceSummary } from "../../../../shared/services";

interface ServiceFormProps {
  onClose: () => void;
  /** Undefined for a new one. */
  service: ServiceSummary | undefined;
}

interface TextFieldProps {
  hint?: string;
  id: string;
  label: string;
  onChange: (value: string) => void;
  type?: "password" | "text";
  value: string;
}

const TextField = ({ hint, id, label, onChange, type = "text", value }: TextFieldProps) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input
      autoComplete="off"
      dir="ltr"
      id={id}
      onChange={({ target }) => {
        onChange(target.value);
      }}
      type={type}
      value={value}
    />
    {hint ? <p className="max-w-[65ch] text-sm text-muted-foreground">{hint}</p> : null}
  </div>
);

const keyHint = (kind: ServiceKind, hasKey: boolean): string | undefined => {
  if (hasKey) {
    return "A key is saved. Leave this empty to keep it.";
  }
  return kind === "vertex"
    ? "Paste the whole content of the JSON key file of a service account. It also names the project."
    : undefined;
};

const NEW: ServiceDraft = {
  command: "",
  key: "",
  kind: "openrouter",
  name: SERVICE_TITLES.openrouter,
  seesPictures: false,
  url: "",
};

const toDraft = ({ hasKey: _hasKey, ...service }: ServiceSummary): ServiceDraft => ({
  ...service,
  key: "",
});

const KindField = ({
  kind,
  onChange,
}: {
  kind: ServiceKind;
  onChange: (kind: ServiceKind) => void;
}) => (
  <Select
    onValueChange={(value) => {
      const chosen = SERVICE_KINDS.find((one) => one === value);
      if (chosen) {
        onChange(chosen);
      }
    }}
    value={kind}
  >
    <SelectTrigger aria-label="Kind of service" className="min-w-56">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {SERVICE_KINDS.map((one) => (
        <SelectItem key={one} value={one}>
          {SERVICE_TITLES[one]}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export const ServiceForm = ({ onClose, service }: ServiceFormProps) => {
  const router = useRouter();
  const [draft, setDraft] = useState<ServiceDraft>(service ? toDraft(service) : NEW);
  const { command, key, kind, name, seesPictures, url } = draft;
  const change = (part: Partial<ServiceDraft>): void => {
    setDraft({ ...draft, ...part });
  };

  const save = async (): Promise<void> => {
    await window.shotjay.services.save(draft);
    onClose();
    await router.invalidate();
  };

  return (
    <form
      className="max-w-xl space-y-4 rounded-lg bg-card p-4 shadow-panel"
      onSubmit={(event) => {
        event.preventDefault();
        save().catch(showProblem);
      }}
    >
      <KindField
        kind={kind}
        onChange={(next) => {
          change({ kind: next, name: SERVICE_TITLES[next] });
        }}
      />
      <TextField
        id="service-name"
        label="Name"
        onChange={(value) => {
          change({ name: value });
        }}
        value={name}
      />
      {kind === "command" ? (
        <TextField
          hint="Shotjay runs it as you type it, with the question on its standard input, in an empty folder with the pictures. It has to print the answer. Look at the terms of your tool: some do not allow that another app uses your subscription."
          id="service-command"
          label="Command"
          onChange={(value) => {
            change({ command: value });
          }}
          value={command}
        />
      ) : null}
      {kind === "custom" ? (
        <TextField
          hint="An address in the style of OpenAI, such as http://127.0.0.1:8080/v1"
          id="service-url"
          label="Address"
          onChange={(value) => {
            change({ url: value });
          }}
          value={url}
        />
      ) : null}
      {kind === "command" || isLocalKind(kind) ? null : (
        <TextField
          hint={keyHint(kind, service?.hasKey ?? false)}
          id="service-key"
          label="Key"
          onChange={(value) => {
            change({ key: value });
          }}
          type="password"
          value={key}
        />
      )}
      {isLocalKind(kind) ? null : (
        <div className="flex items-start gap-3">
          <Switch
            checked={seesPictures}
            id="service-pictures"
            onCheckedChange={(checked) => {
              change({ seesPictures: checked });
            }}
          />
          <Label className="leading-normal font-normal" htmlFor="service-pictures">
            Send small pictures of my footage and films to it. Faces and the words in a film can be
            seen in them. Without this, it only gets your wish and words about the moments, without
            paths and names from the People page.
          </Label>
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit">Save</Button>
        <Button onClick={onClose} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  );
};
