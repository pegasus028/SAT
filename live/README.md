# Live Vote

Live in-class voting game. Students vote on their phone or iPad; the teacher runs the lesson from a board page on the projector.

- Students: `https://pegasus028.github.io/SAT/live/`
- Board: `https://pegasus028.github.io/SAT/live/board.html` (add `?set=<id>` for another question set)

## Files
| File | What it is |
|---|---|
| `index.html` | Student app: sign in from the class list (or type a nickname), pick a column, vote |
| `board.html` | Projector board: Next/Back (arrow keys or Space), live vote counts with bars hidden until the reveal, column league, Sabotage swap, podium, music |
| `sets.js` | Question sets. Add a new set object to `LIVE_SETS` to reuse the app |
| `core.js` | Step sequence and scoring, shared by the board and the phones |
| `podium.css`, `podium.js` | Podium, confetti, crowd and original music loop, copied from the Investigative Reporter board |
| `qrcode.js` | qrcode-generator 1.4.4 (MIT, Kazuhiko Arase) for the join QR code |
| `config.js` | `window.API_URL` = the Apps Script `/exec` URL |
| `apps-script/Code.gs` | Backend. Script Properties only, no Sheet. The class list lives in a private `Roster.gs` in the Apps Script project, never in this repo |

## Flow of one item
intro (read) → vote: what does it literally say? (left/right) → reveal → vote: which fix? (A/B/C) → reveal. Music plays on the board while a vote is open. After the items: Sabotage (each student breaks the sentence one way, the board hands every student a classmate's sentence, she taps the mistake and names the routine), then the column podium.

## Scoring
Literal-meaning vote 5, fix 10 (bonus items 20), Sabotage: 5 for making one, 5 for tapping the right word, 5 for naming the routine. Columns are ranked by average points per student.

## Reset
Reset on the board deletes every student and vote and sends phones back to the waiting screen.

## Backend
Apps Script project "Live Vote backend" (id `1qTTLg-iyA_5JNB9fVjs3M6ta0VZp8fGJoczjxpUYmuXeq61Ktde_Qfoz`), one web-app deployment (Version 1, 9 Dec 2026), Execute as Me, access Anyone. To update: paste the new `Code.gs`, Save, Deploy → Manage deployments → pencil → New version (never New deployment, which changes the URL).

## Rounds and timer (9 Dec 2026)
- 16 rounds in `sets.js` (each has a `topic`). In the board lobby, tap a round to switch it on or off; "20-minute set" picks the list in `short`. The choice is saved in `state.pick` and the phones follow it. Rounds are renumbered on screen.
- Every vote (read, fix, sabotage make and find) has a 30-second timer. Next skips the time left; at 0 the phones lock and the board moves on.

## Individual play (9 Dec 2026)
- No groups: each student plays alone. Sign-in is only from the class list served by `Roster.gs` in the Apps Script project (`var ROSTER = [...]`, ending Guest#1, Guest#2, Guest#3). Never put the list in this repo. If the list is empty the phone shows "The class list did not load" with a Try again button.
- Board side panel: top 15 leaderboard. Podium: top 3 students, then places 4-15.

## Sabotage off, Solo practice (9 Dec 2026)
- Sabotage is switched off (`sabotageOff` in sets.js; rename to `sabotage` to bring it back).
- Solo practice: button on the sign-in screen, or link `index.html?solo`. All rounds in order, own pace, instant feedback and points, "Look again at" list at the end. Sends nothing to the backend and never appears on the board.

## 50 questions, random order (10 Dec 2026)
- sets.js holds 49 rounds + 1 bonus, each with a `cat` (Punctuation, Agreement, Modifiers, Apostrophes & more). New: p1-p14 punctuation (semicolon, colon, comma, full stop, no punctuation), a1-a10 tricky agreement, d1-d10 tricky dangling/misplaced modifiers. Blind-solved by an independent reviewer (p7, d2, d7 reworded).
- Board lobby: choose 6 / 10 / 16 / All rounds and which topics. When the teacher presses Next from the lobby, `LIVE.randomPick` draws that many rounds spread across the topics, in random order, bonus last, saved as `state.pick` (phones follow). Every play (after Reset) draws a new set.
- Solo practice plays all 50 in a new random order each time (bonus last).
