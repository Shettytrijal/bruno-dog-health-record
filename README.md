# Bruno: a health record for dogs

Bruno is a small web app that helps dog owners keep one clear record of their dog's health. It tracks medicines and checks the timing before every dose, so owners don't double-dose or miss one. It reads prescriptions, vaccine cards and lab reports from a photo, and it lets an owner share a clean, read-only record with a vet through a private QR link.

I started it for my own dog's recovery after surgery. It is early-stage and about to go into a small test with a handful of dog owners. This repository holds a few self-contained pieces of it that are useful to read on their own. The full app is not published here.

> Bruno is not veterinary advice. It records what owners enter and what it reads from documents, and it never recommends doses or diagnoses.

## What is in this repository

| Folder | What it is |
|---|---|
| [`vet-view/`](vet-view) | The read-only page a vet sees after scanning the owner's QR code: medicines (current and past), vaccines, blood-test trends, every scanned report with its photo, which vets have seen the dog, and a timeline. Open `vet-view/index.html?demo=1` to see it with fictional sample data. No server needed. |
| [`breathing-analyser/`](breathing-analyser) | A small, dependency-free function that estimates a dog's resting breathing rate from the microphone's loudness envelope, and **refuses to answer** when it isn't sure. Includes 39 synthetic tests. |
| [`supabase/`](supabase) | The database setup: tables, row-level security so each user can only touch their own rows, and the two functions that let a vet open exactly one shared record by its secret token. |
| [`docs/`](docs) | Notes on the privacy design. |

![The vet view, shown with fictional sample data](docs/vet-view-demo.png)

## Design choices worth reading

- **Say "I can't tell" instead of guessing.** The breathing analyser returns a number only when two independent methods agree, and otherwise says why it failed (too short, too quiet, steady noise, panting, unclear). Dose timing is plain, predictable code, never a model.
- **Privacy by separate switches.** Cloud backup and anonymous usage sharing are two separate choices, both off by default. Nothing leaves the phone until the owner turns something on, and they can delete their cloud data at any time.
- **A vet link is a capability, not an account.** The owner creates a link with a random 144-bit token. It expires (7, 30 or 90 days), can be refreshed, and stops working the moment the owner stops sharing. The vet needs no app and no login.
- **Each person sees only their own rows.** Anonymous sign-in plus row-level security, so one tester can never read another's records.

## Honest status and limits

- The breathing analyser has been tested on synthetic signals only, not yet on real dogs. A real-world check is the next step, and I would not rely on it for any decision until that is done.
- The vet view and database setup have been exercised in automated tests and a hands-on check, not yet by real users at scale.
- There is no notification service yet, so Bruno cannot ring a reminder while the app is closed.

## Run the pieces

```bash
# breathing analyser tests (Node 18+, no dependencies)
cd breathing-analyser && node test.js

# vet view demo: just open the file in a browser
open vet-view/index.html?demo=1
```

To use the vet view with your own data, create a Supabase project, run `supabase/setup.sql` in the SQL editor, turn on anonymous sign-ins, and put your project URL and public key into the config line at the top of `vet-view/index.html`.

## Licence

No licence has been chosen yet. The code is published so it can be read and reviewed; all rights are reserved until a licence is added.
