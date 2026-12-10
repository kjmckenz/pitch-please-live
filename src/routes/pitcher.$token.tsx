import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";

import { formatClock } from "@/lib/format";
import { fetchPitcherScreen } from "@/lib/public.functions";

const REFRESH_MS = 4000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const screenQuery = (token: string) =>
  queryOptions({
    queryKey: ["pitcher-screen", token],
    queryFn: async () => {
      if (!UUID.test(token)) throw notFound();
      const screen = await fetchPitcherScreen({ data: { token } });
      if (!screen) throw notFound();
      return screen;
    },
  });

export const Route = createFileRoute("/pitcher/$token")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(screenQuery(params.token)),
  head: () => ({
    meta: [{ title: "Your live feedback — Pitch Live" }, { name: "robots", content: "noindex" }],
  }),
  component: PitcherScreen,
  notFoundComponent: () => (
    <Problem text="This link isn’t valid. Use the private link you got when you submitted your pitch, or ask the host for it." />
  ),
  errorComponent: ({ error }: ErrorComponentProps) => <Problem text={error instanceof Error ? error.message : "Please reload the page."} />,
});

function Problem({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="text-3xl font-extrabold">Live screen unavailable</h1>
      <p className="mt-3 text-muted-foreground">{text}</p>
    </div>
  );
}

function PitcherScreen() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery({ ...screenQuery(token), refetchInterval: REFRESH_MS });
  const { pitch, feedback } = data;

  const banner =
    pitch.status === "live"
      ? { text: "You’re live. Notes appear here as they arrive.", tone: "border-live text-live" }
      : pitch.status === "ended"
        ? {
            text: "Your pitch has ended. Here is everything you received.",
            tone: "border-border text-muted-foreground",
          }
        : pitch.status === "approved"
          ? {
              text: "You’re in the running order. Notes appear once the host puts you live.",
              tone: "border-primary text-primary",
            }
          : pitch.status === "rejected"
            ? {
                text: "The host has not selected this pitch for the event.",
                tone: "border-border text-muted-foreground",
              }
            : {
                text: "The host is reviewing your pitch.",
                tone: "border-border text-muted-foreground",
              };

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-5xl px-5 py-6">
        <p className="text-sm text-muted-foreground">{data.eventTitle}</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-tight">{pitch.title}</h1>
        <p className="text-muted-foreground">{data.pitcherName}</p>
        <p
          role="status"
          className={`mt-4 rounded-xl border px-4 py-3 text-sm font-semibold ${banner.tone}`}
        >
          {banner.text}
        </p>

        <h2 className="mt-8 text-xl font-bold">
          {feedback.length} {feedback.length === 1 ? "note" : "notes"} from the audience
        </h2>
        {feedback.length === 0 ? (
          <p className="mt-3 text-muted-foreground">
            Nothing yet. This screen refreshes on its own every few seconds.
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {feedback.map((item) => (
              <li key={item.id} className="rounded-2xl border border-border bg-card p-5">
                <dl className="space-y-3">
                  {item.answers.map((answer) => (
                    <div key={answer.question}>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-primary">
                        {answer.question}
                      </dt>
                      <dd className="mt-0.5 text-lg leading-snug">{answer.answer}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">{formatClock(item.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
