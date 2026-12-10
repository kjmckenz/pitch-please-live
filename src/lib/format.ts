// Event times are shown in the host's time zone on every device, so the server-rendered
// page and the browser always agree.
const TIME_ZONE = "America/Toronto";

export function formatEventDate(startsAt: string, endsAt?: string | null): string {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(startsAt));
  const time = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  });
  const start = time.format(new Date(startsAt));
  const end = endsAt ? ` – ${time.format(new Date(endsAt))}` : "";
  return `${day} · ${start}${end} (Toronto time)`;
}

export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}
