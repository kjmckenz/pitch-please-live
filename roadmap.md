# Roadmap

Done
- Storage on Kerry's own Supabase (PitchPlease): events, registrations, pitches, feedback, warnings, roles, invites.
- Registration page per event (pitcher with pitch form, anonymous audience), 1 pitch per person, host maximum.
- Audience page behind the event QR: follows the live pitch, "Pitch closed" after End, offensive-word warnings (3 then paused until next pitch), negative notes held for review.
- Pitcher live screen on a private link, refreshing every 4 seconds.
- Full-screen QR screen per event.
- Host sign-in, events list, new/edit event, control panel (review, running order, Go live / End, moderation queue, hide/show), moderator invites.
- Pitcher screen as an iPad teleprompter: up to 3 AI prompts of at most 8 words, rewritten after 3 new notes or 20 seconds; thank-you screen after End.

Open
- The thank-you screen promises an email with summarized feedback after the event; that email is not built yet. Waits on Kerry deciding to set up sending email from the app.
- Host panel screens have not been checked in a browser while signed in (test sign-in is not available on a user-managed Supabase); the actions behind them were exercised directly. Waits on Kerry signing in and trying it.
- Kerry to confirm: pitchers register with name + email and a private link (no account). Maximum of 8 pitches on the Founder's Canvas event is a starting value.
- Ideas not built: AI prompts on the host panel (deferred by Kerry until panels are supported); email the pitcher their private link; AI-based tone check (today it is a phrase list).
