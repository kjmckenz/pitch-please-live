import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { eventFormSchema, type EventForm as EventFormValues } from "@/lib/schemas";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const EMPTY_EVENT: EventFormValues = {
  title: "",
  description: "",
  startsAt: "",
  endsAt: null,
  location: "",
  lumaUrl: "",
  maxPitches: 8,
  registrationOpen: false,
};

export function EventForm(props: {
  initial: EventFormValues;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: EventFormValues) => void;
}) {
  const [title, setTitle] = useState(props.initial.title);
  const [description, setDescription] = useState(props.initial.description);
  const [startsAt, setStartsAt] = useState(toLocalInput(props.initial.startsAt || null));
  const [endsAt, setEndsAt] = useState(toLocalInput(props.initial.endsAt));
  const [location, setLocation] = useState(props.initial.location);
  const [lumaUrl, setLumaUrl] = useState(props.initial.lumaUrl);
  const [maxPitches, setMaxPitches] = useState(String(props.initial.maxPitches));
  const [registrationOpen, setRegistrationOpen] = useState(props.initial.registrationOpen);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = eventFormSchema.safeParse({
      title,
      description,
      startsAt: fromLocalInput(startsAt) ?? "",
      endsAt: fromLocalInput(endsAt),
      location,
      lumaUrl,
      maxPitches: Number(maxPitches),
      registrationOpen,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    setError(null);
    props.onSubmit(parsed.data);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="event-title">Event title</Label>
        <Input
          id="event-title"
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="event-description">Description</Label>
        <Textarea
          id="event-description"
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="event-start">Starts</Label>
          <Input
            id="event-start"
            type="datetime-local"
            required
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="event-end">Ends (optional)</Label>
          <Input
            id="event-end"
            type="datetime-local"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="event-location">Location</Label>
        <Input
          id="event-location"
          maxLength={300}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="event-luma">Luma link (optional)</Label>
          <Input
            id="event-luma"
            type="url"
            placeholder="https://luma.com/..."
            maxLength={300}
            value={lumaUrl}
            onChange={(event) => setLumaUrl(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="event-max">Maximum pitches</Label>
          <Input
            id="event-max"
            type="number"
            min={1}
            max={100}
            required
            value={maxPitches}
            onChange={(event) => setMaxPitches(event.target.value)}
          />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Switch
          id="event-registration"
          checked={registrationOpen}
          onCheckedChange={setRegistrationOpen}
        />
        <Label htmlFor="event-registration">Registration is open</Label>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={props.pending}>
        {props.submitLabel}
      </Button>
    </form>
  );
}
