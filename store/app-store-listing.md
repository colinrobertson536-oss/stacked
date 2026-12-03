# Stacked: App Store listing draft

Character limits are Apple's. Counts below are checked.

## App information

| Field | Value |
|---|---|
| App name (30) | Stacked: Book Tracker |
| Subtitle (30) | Your private reading shelf |
| Primary category | Books |
| Secondary category | Lifestyle |
| Price | Free |
| Age rating | 4+ (no objectionable content; books are looked up from Open Library, see note below) |
| Privacy policy URL | https://colinrobertson536-oss.github.io/stacked/privacy.html |
| Support URL | https://github.com/colinrobertson536-oss/stacked/issues |
| Marketing URL | https://github.com/colinrobertson536-oss/stacked |
| Copyright | 2026 Stacked |

## Promotional text (170, can be edited any time without review)

Build a bookshelf that feels like yours. Track what you read, keep your streak going, and save every quote. Private, no account, nothing to sign up for.

## Description (4000)

Stacked turns your reading life into a bookshelf you actually want to open.

Add the books you're reading, have read, or want to read, and watch them line up on a shelf of real-looking spines. Drag them into your own order, group them on custom shelves, and decorate the shelf to match your mood.

NO ACCOUNT. NO TRACKING.
Everything lives on your phone. There's nothing to sign up for, no ads, and no analytics. Your library, notes and quotes are yours alone. Save a backup file any time and restore it on another device.

ADD BOOKS IN SECONDS
- Search by title, author or ISBN
- Scan a barcode with your camera
- Paste a store link
- Import your public Goodreads shelf and keep it in sync, or bring in a CSV export

TRACK YOUR READING
- Mark books as Currently Reading, Read, Want to Read or DNF
- Rate books and log dates, pages and progress
- Time your reading sessions and build a daily streak
- Set a yearly goal and see how close you are

QUOTES YOU WANT TO KEEP
Type a favorite line, or point your camera at a printed page and Stacked pulls the text out for you. Browse and search every quote you've saved.

STATS THAT ARE FUN TO LOOK AT
See your pages, books per month, genres, top authors and streaks, with achievements for the milestones along the way.

DISCOVER YOUR NEXT BOOK
Get suggestions based on what you've already loved and skip what you're not interested in.

MAKE IT YOURS
Choose from five themes and a range of accent colors. Switch between spines and covers, change the shelf wall, add a garland or ribbons. Add your own milestone messages for finishing a book or hitting a streak.

A GENTLE DAILY NUDGE
Turn on a daily reading reminder at the time that suits you. It's scheduled on your phone and works offline.

Stacked is free and open source. Book data comes from Open Library.

## Keywords (100, comma-separated, no spaces after commas)

reading,books,shelf,library,tracker,journal,quotes,streak,tbr,bookshelf,isbn,barcode,reading list

## What's New (first version)

Welcome to Stacked! Build your shelf, track your reading and keep every quote.

## App Privacy ("nutrition label") answers

- Does the app collect data? **No.** Select "Data Not Collected".
- Tracking: **No.**
- Reason: all data stays on the device; the developer runs no server. Third-party lookups (Open Library, and Goodreads only if the user links a shelf) are direct requests from the device initiated by the user.

## App Review notes (paste into the Review Information box)

Stacked is a local-first reading tracker. There are no accounts, so no sign-in is required. All data is stored on the device.

To test: tap + on the Shelf tab and search for a book (for example "Piranesi") and add it. Profile has the daily reading reminder (notification permission is requested only when it's switched on). Scan barcode and the quote-photo button use the camera, requested only when tapped. Importing a Goodreads shelf needs a public Goodreads profile; a CSV export can be used instead.

## Screenshots (captured)

Six 6.9-inch iPhone screenshots (1320 x 2868, iPhone 17 Pro Max simulator, 9:41 status bar) are in `store/screenshots/`:
1. `01-shelf.png`: shelf with spines (hero)
2. `02-add.png`: add a book, search results
3. `03-book.png`: book detail with rating, progress and dates
4. `04-stats.png`: stats and yearly goal
5. `05-discover.png`: Discover, "Because you loved Dune"
6. `06-profile.png`: themes, accent colors and daily reminder

Known gaps: the shelf is sparse (6 books); there is no quotes screenshot. Both can be redone with more data.

## Things to check before submitting

- Name availability: confirm "Stacked: Book Tracker" is accepted in App Store Connect. Trademark search for "Stacked" is not done.
- "Goodreads" appears in the description as an import source. That is a factual use, but their trademark rules can lead Apple to ask. If asked, replace with "import from a reading-list shelf or CSV".
- Age rating questionnaire: answer "None" to everything except "Unrestricted web access" = No. Book search results come from Open Library, which can include adult titles; if Apple objects, raise the rating to 12+ or 17+.
- Content rights: Open Library data and covers, TVMaze and Wikipedia posters (the film/TV shelf) have attribution/licence terms. Keep the data-source note in the app and README.
- The guideline 4.2 risk (apps that are mostly a website) is reduced by the reminders, camera scanning and haptics, but is not zero. Native extras that would help further: a share extension and home-screen widgets.
