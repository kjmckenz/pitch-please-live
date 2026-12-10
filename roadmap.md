# Roadmap

Waiting on: Kerry's own Supabase being linked to this project (Settings → General → External Supabase). Lovable Cloud was declined.

Done
- Feedback rules with tests: offensive-word filter, 3 prompts then blocked per pitch, negative-tone flag, question rotation, 1 pitch per person, host max.
- Home page with the example event and a practice audience form.

Open (all need the linked Supabase)
- Tables: events, registrations (pitcher / audience), pitches, feedback, moderation, host and moderator roles.
- Host sign-in; host panel: create event (details, max pitches), approve pitches, running order, Go live / End, full-screen event QR.
- Registration page per event: pitcher (named) or audience (anonymous).
- Pitch form (MVP fields): pitch title, one-line summary, problem, solution, stage (idea / prototype / launched / revenue), what feedback they want most, optional link.
- Audience form at the event QR link: follows the live pitch, shows "Pitch closed" when ended, server-side check with the rules in src/lib/moderation.ts.
- Pitcher live screen with its own private link, refreshing every few seconds.
- Moderation queue: thumbs up / down on flagged notes; host can hide any note.
- Open question: do pitchers need accounts, or name + email with a private link (current assumption)?
