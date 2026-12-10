import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { EMPTY_EVENT, EventForm } from "@/components/EventForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatEventDate } from "@/lib/format";
import {
  createHostEvent,
  getStaffEvents,
  getStaffInvites,
  getStaffSession,
  inviteStaff,
  removeStaff,
} from "@/lib/host.functions";

export const Route = createFileRoute("/_authenticated/host/")({
  head: () => ({
    meta: [{ title: "Host panel — Pitch Live" }, { name: "robots", content: "noindex" }],
  }),
  component: HostHome,
});

function HostHome() {
  const { userEmail } = Route.useRouteContext();
  const loadSession = useServerFn(getStaffSession);
  const session = useQuery({ queryKey: ["staff-session"], queryFn: () => loadSession() });

  if (session.isPending) {
    return <p className="mx-auto max-w-6xl px-5 py-10 text-muted-foreground">Loading…</p>;
  }
  if (session.isError) {
    return (
      <p role="alert" className="mx-auto max-w-6xl px-5 py-10 text-destructive">
        Your access couldn’t be checked. Reload the page to try again.
      </p>
    );
  }
  const roles = session.data.roles;
  if (roles.length === 0) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-12">
        <h1 className="text-3xl font-extrabold">No host access yet</h1>
        <p className="mt-3 text-muted-foreground">
          You’re signed in as {userEmail}, but this email hasn’t been invited as a host or
          moderator. Ask the event host to invite this exact address, then reload this page.
        </p>
      </main>
    );
  }
  const isHost = roles.includes("host");
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <Events isHost={isHost} />
      {isHost && <Team />}
    </main>
  );
}

function Events({ isHost }: { isHost: boolean }) {
  const queryClient = useQueryClient();
  const loadEvents = useServerFn(getStaffEvents);
  const create = useServerFn(createHostEvent);
  const [open, setOpen] = useState(false);
  const events = useQuery({ queryKey: ["staff-events"], queryFn: () => loadEvents() });
  const createEvent = useMutation({
    mutationFn: create,
    onSuccess: async () => {
      setOpen(false);
      toast.success("Event created");
      await queryClient.invalidateQueries({ queryKey: ["staff-events"] });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Your events</h1>
        {isHost && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>New event</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>New event</DialogTitle>
                <DialogDescription>
                  You can change any of this later, including the maximum number of pitches.
                </DialogDescription>
              </DialogHeader>
              <EventForm
                initial={EMPTY_EVENT}
                submitLabel="Create event"
                pending={createEvent.isPending}
                onSubmit={(values) => createEvent.mutate({ data: values })}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>

      {events.isPending ? (
        <p className="mt-6 text-muted-foreground">Loading events…</p>
      ) : events.isError ? (
        <p role="alert" className="mt-6 text-destructive">
          Events couldn’t be loaded. Reload the page to try again.
        </p>
      ) : events.data.length === 0 ? (
        <p className="mt-6 text-muted-foreground">No events yet. Create your first one.</p>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {events.data.map((event) => (
            <li key={event.id}>
              <Link
                to="/host/$eventId"
                params={{ eventId: event.id }}
                className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={event.registrationOpen ? "default" : "secondary"}>
                    {event.registrationOpen ? "Registration open" : "Registration closed"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Up to {event.maxPitches} pitches
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-bold leading-snug">{event.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {formatEventDate(event.startsAt, event.endsAt)}
                </p>
                <p className="mt-3 text-sm font-semibold text-primary">Open control panel →</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Team() {
  const queryClient = useQueryClient();
  const loadInvites = useServerFn(getStaffInvites);
  const invite = useServerFn(inviteStaff);
  const remove = useServerFn(removeStaff);
  const [email, setEmail] = useState("");
  const invites = useQuery({ queryKey: ["staff-invites"], queryFn: () => loadInvites() });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["staff-invites"] });
  const addInvite = useMutation({
    mutationFn: invite,
    onSuccess: async () => {
      setEmail("");
      toast.success("Moderator invited");
      await refresh();
    },
    onError: () => toast.error("Enter a valid email address."),
  });
  const removeInvite = useMutation({
    mutationFn: remove,
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    addInvite.mutate({ data: { email, role: "moderator" } });
  }

  return (
    <section className="mt-14 max-w-2xl">
      <h2 className="text-2xl font-bold">Moderators</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Moderators can review flagged feedback and hide notes. They create their own account with
        the email you invite here.
      </p>
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 grow space-y-1.5">
          <Label htmlFor="moderator-email">Moderator email</Label>
          <Input
            id="moderator-email"
            type="email"
            required
            maxLength={255}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={addInvite.isPending}>
          Invite
        </Button>
      </form>
      <ul className="mt-5 divide-y divide-border rounded-2xl border border-border bg-card">
        {(invites.data ?? []).map((item) => (
          <li
            key={item.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{item.email}</p>
              <p className="text-xs text-muted-foreground">
                {item.role === "host" ? "Host" : "Moderator"}
              </p>
            </div>
            {item.role === "moderator" && (
              <Button
                variant="secondary"
                size="sm"
                disabled={removeInvite.isPending}
                onClick={() => removeInvite.mutate({ data: { inviteId: item.id } })}
              >
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
