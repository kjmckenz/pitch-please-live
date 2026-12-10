# PitchPlease

Create a tool that connects to my Supabase DB (I already connected my Supabase and that's what I want to use) that is used live during pitching events. Example event (Luma, registration not live yet, and I can't integrate with Luma since it's not a Pro account): https://luma.com/o2u0cnf5

The tool would collect the event details, and there may be two different types of registrants: people pitching and people attending as audience members. The registration to participate (as either a pitch participant or audience member) would be part of this app. The people pitching can present 1 pitch per event, but can attend many events. The people pitching, after registering on Luma as a pitch participant, would need to provide high level info on their pitch (suggest some key fields to enter as an MVP). The pitchers should not be anonymous, only the audience members.

The host (myself) would need to be able to set a max number of pitch submissions per event, and the tool would need to make sure that no person has submitted more than 1 pitch per event. Once the pitches have been reviewed/approved, the host control panel shows the running order, with Go live and End buttons for each pitch and a full-screen QR code for whichever pitch is live. Use one QR per event for now: as the pitches go live, the QR directs the feedback to the live pitch. The QR is what the audience scans to submit their feedback.

The audience registrants can submit anonymous feedback for each of the people pitching LIVE during their pitch, which is presented to the pitcher on the spot to give them the opportunity to action on it (or not). Audience registrants can attend many events and submit many feedback submissions for many pitches, as long as the pitch is LIVE.

The audience feedback form that opens after they scan the QR for the live pitch shows a 1-page screen with some specific short answer questions or suggestions that support the person pitching. Examples:
- What have you learned?
- What do you want more information about?
- What can benefit from additional clarity?
Feel free to generate some similar questions that could be added to the rotation, and make sure they are set up as short answer questions so that the audience isn't staring at their phones the whole time. The screen shows "Pitch closed" once the pitch ends (when the host Ends the pitch).

The pitcher live screen needs its own link that refreshes every few seconds to support the pitcher as they are pitching live.

A filter for offensive words should be implemented, and an audience member who tries to submit an offensive word should be prompted to update their feedback. Once they have been prompted to update their feedback to omit offensive words 3 times, they should be blocked from submitting further feedback until the next person pitching is live. There should still be the option for an event host to hide a submission if it is deemed inappropriate. Negative sentiment feedback should also be flagged, e.g. "Why do you even think this is a good idea?", "This is such a waste of time.", "You should be ashamed of yourself." Flagged items go to a moderation queue where the host or a moderator can thumbs up or thumbs down the submission to determine whether or not the pitcher sees it on their screen.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://pitch-please-live.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ec78b5b1-dd9b-4a2d-a3c0-537da4069171).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
