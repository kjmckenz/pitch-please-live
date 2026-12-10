import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Host sign in — Pitch Live" },
      { name: "description", content: "Sign in to run your pitch event as host or moderator." },
      { property: "og:title", content: "Host sign in — Pitch Live" },
      {
        property: "og:description",
        content: "Sign in to run your pitch event as host or moderator.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/host", replace: true });
    });
  }, [navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const address = email.trim();
    try {
      if (mode === "sign-in") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: address,
          password,
        });
        if (signInError) setError(signInError.message);
        else await navigate({ to: "/host" });
      } else if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (signUpError) setError(signUpError.message);
        else if (data.session) await navigate({ to: "/host" });
        else setNotice("Check your email and click the confirmation link, then sign in here.");
      } else {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) setError(resetError.message);
        else setNotice("If that email has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  }

  const heading =
    mode === "sign-in"
      ? "Host sign in"
      : mode === "sign-up"
        ? "Create your account"
        : "Reset password";
  const action =
    mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : "Send reset link";

  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: "var(--spotlight)" }}>
      <header className="mx-auto max-w-6xl px-5 py-5">
        <Brand />
      </header>
      <main className="mx-auto max-w-md px-5 pt-10 pb-20">
        <h1 className="text-3xl font-extrabold">{heading}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          For the event host and moderators. Pitchers and audience members don’t need an account.
        </p>
        <form
          onSubmit={submit}
          className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-6"
        >
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                required
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm font-medium text-success">
              {notice}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {action}
          </Button>
        </form>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {mode !== "sign-in" && (
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setMode("sign-in")}
            >
              I already have an account
            </button>
          )}
          {mode !== "sign-up" && (
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setMode("sign-up")}
            >
              Create an account
            </button>
          )}
          {mode !== "forgot" && (
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setMode("forgot")}
            >
              Forgot password?
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
