import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Pitch Live" },
      { name: "description", content: "Set a new password for your Pitch Live host account." },
      { property: "og:title", content: "Choose a new password — Pitch Live" },
      {
        property: "og:description",
        content: "Set a new password for your Pitch Live host account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // The emailed link carries type=recovery; the session it creates lets us set a password.
    const fromLink = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setReady(fromLink || data.session !== null);
    });
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) setError(updateError.message);
    else await navigate({ to: "/host" });
  }

  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: "var(--spotlight)" }}>
      <header className="mx-auto max-w-6xl px-5 py-5">
        <Brand />
      </header>
      <main className="mx-auto max-w-md px-5 pt-10 pb-20">
        <h1 className="text-3xl font-extrabold">Choose a new password</h1>
        {ready === false ? (
          <p className="mt-4 text-muted-foreground">
            This link has expired or was already used. Ask for a new reset link from the sign-in
            page.
          </p>
        ) : (
          <form
            onSubmit={submit}
            className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6"
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy || ready === null}>
              Save password
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
