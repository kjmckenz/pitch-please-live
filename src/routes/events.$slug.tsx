import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, MapPin } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDeviceKey } from "@/lib/device";
import { formatEventDate } from "@/lib/format";
import {
  fetchEvent,
  submitAudienceRegistration,
  submitPitcherRegistration,
} from "@/lib/public.functions";
import { pitcherRegistrationSchema, STAGE_LABELS, STAGES, type Stage } from "@/lib/schemas";

const eventQuery = (slug: string) =>
  queryOptions({
    queryKey: ["event", slug],
    queryFn: async () => {
      const event = await fetchEvent({ data: { slug } });
      if (!event) throw notFound();
      return event;
    },
  });

export const Route = createFileRoute("/events/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(eventQuery(params.slug)),
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — Pitch Live` : "Event — Pitch Live";
    const description = loaderData
      ? `Register to pitch or to join the audience: ${formatEventDate(loaderData.startsAt, loaderData.endsAt)}.`
      : "Register to pitch or to join the audience.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: EventPage,
  notFoundComponent: () => <Message title="Event not found" text="Check the link you were sent." />,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <Message title="This event didn’t load" text={error instanceof Error ? error.message : "Please reload the page."} />
  ),
});

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p className="mt-3 text-muted-foreground">{text}</p>
      <Link to="/" className="mt-6 inline-block text-primary underline">
        See all events
      </Link>
    </div>
  );
}

function EventPage() {
  const { slug } = Route.useParams();
  const { data: event } = useSuspenseQuery(eventQuery(slug));
  const [role, setRole] = useState<"pitcher" | "audience">("audience");

  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: "var(--spotlight)" }}>
      <header className="mx-auto max-w-6xl px-5 py-5">
        <Brand />
      </header>
      <main className="mx-auto grid max-w-6xl gap-10 px-5 pt-6 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{event.title}</h1>
          <ul className="mt-5 space-y-2 text-muted-foreground">
            <li className="flex items-start gap-2">
              <CalendarDays className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
              {formatEventDate(event.startsAt, event.endsAt)}
            </li>
            {event.location && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                {event.location}
              </li>
            )}
          </ul>
          {event.description && (
            <p className="mt-5 whitespace-pre-line text-muted-foreground">{event.description}</p>
          )}
          {event.lumaUrl && (
            <a
              href={event.lumaUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-block text-primary underline"
            >
              Event page on Luma
            </a>
          )}
        </div>

        <section className="rounded-3xl border border-border bg-card p-5 sm:p-7">
          <h2 className="text-2xl font-bold">Register</h2>
          {!event.registrationOpen ? (
            <p className="mt-3 text-muted-foreground">
              Registration is not open yet. Check back closer to the event.
            </p>
          ) : (
            <>
              <div
                className="mt-4 grid grid-cols-2 gap-2"
                role="group"
                aria-label="I am joining as"
              >
                <Button
                  type="button"
                  variant={role === "audience" ? "default" : "secondary"}
                  aria-pressed={role === "audience"}
                  onClick={() => setRole("audience")}
                >
                  I’m in the audience
                </Button>
                <Button
                  type="button"
                  variant={role === "pitcher" ? "default" : "secondary"}
                  aria-pressed={role === "pitcher"}
                  onClick={() => setRole("pitcher")}
                >
                  I’m pitching
                </Button>
              </div>
              {role === "audience" ? (
                <AudienceRegistration slug={slug} />
              ) : (
                <PitcherRegistration slug={slug} spotsLeft={event.pitchSpotsLeft} />
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function AudienceRegistration({ slug }: { slug: string }) {
  const register = useServerFn(submitAudienceRegistration);
  const mutation = useMutation({
    mutationFn: () => register({ data: { slug, deviceKey: getDeviceKey() } }),
  });
  if (mutation.data?.ok) {
    return (
      <p role="status" className="mt-5 font-medium text-success">
        You’re in. At the event, scan the QR code on the screen to send feedback during each pitch.
      </p>
    );
  }
  return (
    <div className="mt-5">
      <p className="text-sm text-muted-foreground">
        Audience members stay anonymous: no name or email is asked for. During each live pitch you
        scan one QR code and answer three short questions.
      </p>
      {(mutation.isError || mutation.data?.ok === false) && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          Registration didn’t go through. Please try again.
        </p>
      )}
      <Button
        size="lg"
        className="mt-4"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        Register as audience
      </Button>
    </div>
  );
}

const REASONS: Record<string, string> = {
  closed: "Registration for this event is closed.",
  already_submitted:
    "This email has already submitted a pitch for this event. One pitch per person.",
  event_full: "All pitch spots for this event are taken. You can still join as audience.",
  not_found: "This event no longer exists.",
};

function PitcherRegistration({ slug, spotsLeft }: { slug: string; spotsLeft: number }) {
  const queryClient = useQueryClient();
  const register = useServerFn(submitPitcherRegistration);
  const [values, setValues] = useState({
    name: "",
    email: "",
    title: "",
    summary: "",
    problem: "",
    solution: "",
    feedbackWanted: "",
    link: "",
  });
  const [stage, setStage] = useState<Stage>("idea");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: register,
    onSuccess: (result) => {
      if (!result.ok) setError(REASONS[result.reason] ?? "Registration didn’t go through.");
      void queryClient.invalidateQueries({ queryKey: ["event", slug] });
    },
    onError: () => setError("Registration didn’t go through. Please try again."),
  });

  function set(key: keyof typeof values) {
    return (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = pitcherRegistrationSchema.safeParse({ slug, stage, ...values });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    setError(null);
    mutation.mutate({ data: parsed.data });
  }

  if (mutation.data?.ok) {
    const link = `${window.location.origin}/pitcher/${mutation.data.token}`;
    return (
      <div role="status" className="mt-5 space-y-3">
        <p className="font-medium text-success">
          Your pitch is in. The host will review it before the event.
        </p>
        <p className="text-sm text-muted-foreground">
          Save this private link. Open it on your phone or laptop when you present to see the
          audience’s notes as they arrive:
        </p>
        <p className="break-all rounded-xl border border-border bg-background p-3 text-sm">
          <a href={link} className="text-primary underline">
            {link}
          </a>
        </p>
      </div>
    );
  }

  if (spotsLeft === 0) {
    return (
      <p className="mt-5 text-muted-foreground">
        All pitch spots for this event are taken. You can still join as audience.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <p className="text-sm text-muted-foreground">
        {spotsLeft} pitch {spotsLeft === 1 ? "spot" : "spots"} left. One pitch per person.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Your name" value={values.name} onChange={set("name")} max={100} />
        <Field
          id="email"
          label="Email"
          type="email"
          value={values.email}
          onChange={set("email")}
          max={255}
        />
      </div>
      <Field
        id="title"
        label="Pitch title"
        value={values.title}
        onChange={set("title")}
        max={120}
      />
      <Field
        id="summary"
        label="One-line summary"
        value={values.summary}
        onChange={set("summary")}
        max={200}
      />
      <Area
        id="problem"
        label="What problem are you solving?"
        value={values.problem}
        onChange={set("problem")}
      />
      <Area
        id="solution"
        label="What is your solution?"
        value={values.solution}
        onChange={set("solution")}
      />
      <div className="space-y-1.5">
        <Label htmlFor="stage">Stage</Label>
        <select
          id="stage"
          value={stage}
          onChange={(event) => {
            const next = STAGES.find((item) => item === event.target.value);
            if (next) setStage(next);
          }}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          {STAGES.map((item) => (
            <option key={item} value={item}>
              {STAGE_LABELS[item]}
            </option>
          ))}
        </select>
      </div>
      <Area
        id="feedbackWanted"
        label="What feedback would help you most? (optional)"
        value={values.feedbackWanted}
        onChange={set("feedbackWanted")}
        optional
        max={300}
      />
      <Field
        id="link"
        label="Link to a deck or website (optional)"
        type="url"
        value={values.link}
        onChange={set("link")}
        max={300}
        optional
      />
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={mutation.isPending}>
        Submit my pitch
      </Button>
    </form>
  );
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  max?: number;
  type?: string;
  optional?: boolean;
}

function Field({ id, label, value, onChange, max, type, optional }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type ?? "text"}
        required={optional !== true}
        maxLength={max ?? 200}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

function Area({ id, label, value, onChange, max, optional }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={3}
        required={optional !== true}
        maxLength={max ?? 600}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
