import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Maximize } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { fetchLiveState } from "@/lib/public.functions";

export const Route = createFileRoute("/qr/$slug")({
  head: () => ({
    meta: [{ title: "Scan to give feedback — Pitch Live" }, { name: "robots", content: "noindex" }],
  }),
  component: QrScreen,
});

function QrScreen() {
  const { slug } = Route.useParams();
  const [url, setUrl] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const loadState = useServerFn(fetchLiveState);
  const live = useQuery({
    queryKey: ["qr", slug],
    queryFn: () => loadState({ data: { slug } }),
    refetchInterval: 4000,
  });

  useEffect(() => {
    setUrl(`${window.location.origin}/live/${slug}`);
    const onChange = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [slug]);

  const state = live.data;
  const headline =
    state?.state === "live"
      ? state.pitch.title
      : state?.state === "closed"
        ? "Pitch closed"
        : state?.state === "not_found"
          ? "Event not found"
          : "Next pitch starting soon";
  const sub =
    state?.state === "live"
      ? `Live now · ${state.pitch.pitcherName}`
      : state?.state === "closed"
        ? "The next pitch appears on your phone automatically"
        : "Scan now so you’re ready";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-6 py-8 text-center">
      <div>
        <p
          className={`text-lg font-semibold ${state?.state === "live" ? "text-live" : "text-muted-foreground"}`}
        >
          {sub}
        </p>
        <h1 className="mt-1 text-4xl font-extrabold sm:text-5xl">{headline}</h1>
      </div>
      <div className="rounded-3xl bg-white p-5">
        {url ? (
          <QRCodeSVG
            value={url}
            level="M"
            marginSize={0}
            title="QR code for the audience feedback form"
            style={{ width: "min(58vh, 80vw)", height: "min(58vh, 80vw)" }}
          />
        ) : (
          <div style={{ width: "min(58vh, 80vw)", height: "min(58vh, 80vw)" }} />
        )}
      </div>
      <p className="text-2xl font-bold">Scan to send anonymous feedback</p>
      {url && <p className="break-all text-sm text-muted-foreground">{url}</p>}
      {!fullscreen && (
        <Button
          variant="secondary"
          onClick={() => void document.documentElement.requestFullscreen()}
        >
          <Maximize aria-hidden="true" /> Go full screen
        </Button>
      )}
    </div>
  );
}
