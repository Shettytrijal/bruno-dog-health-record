# Privacy design

Bruno handles information about a person's pet and, indirectly, about the person (names on prescriptions, a vet's name). These are the rules the app follows.

## Nothing leaves the phone by default
Records live in the phone's own storage. The app works with no account and no internet.

## Two separate, optional choices (both off by default)
1. **Back up my dog's records.** Profile, medicines, dose log, vaccines, blood-test values, vet questions, and the text read from documents. Document photos are included up to a size limit.
2. **Share anonymous usage.** Which screens and buttons are used, and error messages. No names, no dog details, no values.

They are never bundled. Feedback notes are only sent when the person taps Send. A vet link is only created when the person taps Create.

## Identity
Each phone gets an anonymous account (no email, no password). A short tester code is shown in Settings so a person can quote it in a survey without giving their name.

## Control
- Turn either switch off at any time.
- "Delete my cloud data" removes backups, usage events, feedback and shared links.
- Restore works on the same phone and browser.

## Vet links
A link carries a random 144-bit token. It expires after 7, 30 or 90 days, can be refreshed, and can be stopped by the owner, after which the old QR code no longer works. The vet page is read-only. Only a person holding the link can open it, so owners are told to share it only with their vet.

## Database
Row-level security limits every table to the signed-in user's own rows. The only data readable without signing in is one shared record, fetched through a function that needs its token and refuses expired tokens. See `supabase/setup.sql`.

## Known gaps
This is a small-test design, not a finished compliance programme: there is no formal privacy policy page yet, and anonymous sign-up is open to anyone who has the app link.
