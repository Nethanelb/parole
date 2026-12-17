# Manual test checklist (her Android phone)

Run this on her phone in Chrome before each release. Tick each line. When something is wrong, report it from the phone: parent area → **🐞 Report a problem** → pick the round → say what you saw (the 🎤 on the keyboard works) → Save, then Send when online (see the README, "How to report a problem"). Claude reads the reports with `pnpm reports`. About 45 minutes the first time.

Runs: **2026-12-17, all 8 sections passed** on her phone (4 rounds; problems and fixes in the table at the end).

App: https://nethanelb.github.io/parole/ · version is shown at the bottom of the parent area ("📱 This device" → "App version").

## 1. Install and first run (Wi-Fi on)

- [ ] Open https://nethanelb.github.io/parole/ in Chrome. Menu ⋮ → **Install app** (or "Add to Home screen" → Install).
- [ ] The home screen icon is the cream tile with a blue **P** and a pink **a**. The name under it is "Parole".
- [ ] Open it from the icon: a cream splash with the icon, then the app full screen (no Chrome address bar).
- [ ] First run: the audio download bar fills to the end (about 5 MB). Wait for it before going offline.
- [ ] Parent area → "📱 This device": "Storage kept by the browser: **yes**". (Chrome usually grants it to an installed app; if it says "no", note it: progress may be cleared when the phone is short of space.)
- [ ] The version line reads `0.1.0 (date, commit)`.
- [ ] **Before airplane mode:** "📱 This device" says **Sounds ready offline: N of N ✓**. If not, stay on Wi-Fi with Parole open until it does.
- [ ] Airplane mode on, then "📱 This device" → **🔊 Test sound**: it says "Played ✓" and you hear "Bravissima!". If it says "No sound: …", send Claude that line.

## 2. Parent area

- [ ] Home → "Per mamma e papà": holding the button for less than 3 s says to keep holding; holding 3 s shows a sum in words.
- [ ] A wrong answer to the sum gives a new sum; the right one opens the parent area (English).
- [ ] **🏫 What has her class done?**: tick the units her class has done and ⭐ this week's. Back on home, the games for those units show.
- [ ] **🧭 Her frontier and the class** (S22): lists what the class has done and what is solid for her. Tick 2 or more units she hasn't practised yet: the plan line says "consolidating … before anything new" (her games then show no new letters).
- [ ] **📓 Notebook words**: add one word from her notebook (with "She wrote" filled in). It shows under "In her practice", and comes up in her next word-game session (shown as text, no recorded voice: that is expected).
- [ ] **🔠 Letters**: CAPITALS is on by default; words in games show in capitals.
- [ ] The page says Parole is a practice aid, not a diagnosis.

## 3. Offline: every game

Turn on **airplane mode**, swipe the app away (force-close), then open it again from the icon.

- [ ] The app opens and home shows the games.
- [ ] Test mode on: all 13 games are on home, even at the vowels.

Some games only start at later stages. To play all 13, turn on **🧪 Test mode** in the parent area ("Prova" badge on home: nothing is saved): home then lists every game, and a game she hasn't reached yet plays at its own first stage. Turn test mode off afterwards (section 6).

For each game, play one whole session (about 6 rounds). Check: the prompt is spoken, 🔊 replays it, 🐢 says it slowly, a wrong answer gets a gentle hint and a retry (never red, never a cross), the session ends on "Bravissima!".

- [ ] Il suono della lettera
- [ ] Il treno delle sillabe
- [ ] Il robot parla
- [ ] Quale parola?
- [ ] Che lettera?
- [ ] Costruisci la parola
- [ ] Fai rima
- [ ] Batti le sillabe
- [ ] b d p q
- [ ] Dettato magico
- [ ] Una o due?
- [ ] Leggi e trova
- [ ] Separa le parole
- [ ] A wrong answer shows 👂 and a picture or syllables, never a sentence, and says the hint again on every miss.
- [ ] Batti le sillabe, the first time: a demo shows the claps, the right number glows; tapping it starts the game. It doesn't come back the next time.
- [ ] A word or letter you already played in one game is not shown as "Una parola nuova!" / "Una lettera nuova!" in another.
- [ ] In none of them did a robotic phone voice speak (that would be the browser's speech synthesis: the app should never use it). Every voice is one of the recorded Italian voices.
- [ ] "📱 This device" lists no missing sound clips (a notebook word without audio does not count).

## 4. Sounds and hints (since S18c and #26)

Still offline, test mode off, class stage at the vowels or M P L.

- [ ] **Letter syllables:** in Il suono della lettera, a consonant is said by its syllables ("pa … pe … pi"), vowels alone ("a"). On her phone they sound the same as on the listening page the parents used to pick the takes (R rolled, V not like F).
- [ ] Words and their syllables are said by Palmira or Isabella (the voice can change from one session to the next).
- [ ] Il robot parla says the word syllable by syllable ("ma … no"), then you pick the picture.
- [ ] **A miss on a letter:** in Il suono della lettera, tap a wrong letter on purpose. The hint says "Quasi! Ascolta ancora: come all'inizio di …" with a word. Miss the same letter in a later session: the hint names a different word.
- [ ] A right answer straight after a miss gets a star but isn't counted as learned yet (nothing to see for her; it shows in the parent card as not yet solid).
- [ ] **Sfida:** keep answering right in Il suono della lettera until the ⭐ "Sfida" comes up (5 rounds). At level 2 and up some Sfida rounds have no pictures. Passing it moves her on: the next letters are met with a "Una parola nuova!" / letter card.
- [ ] **Progress bars:** on home, each game has a green bar towards its Sfida (no numbers) and a line "Prossima tappa: …" with the number of new games. After a right answer the bar grows; after a mistake it never goes back down.
- [ ] **Parent card "📈 Next level"**: per game "x of y mastered (Sfida at n)", the stage after hers and the games it opens.
- [ ] **Parent card "🎯 How she is learning"** fills in: the letter you missed is under "Needs practice" and in "Next sessions focus on", the per-letter table shows the last answers, and the week-by-week table has this week.

## 5. Comfort and accessibility

- [ ] The calm corner ("Respiriamo insieme") opens from home in one tap, and from a session; "Torniamo a giocare" goes back.
- [ ] After 3 misses in a row in a session, the calm corner is offered.
- [ ] **Dark mode:** Android Settings → Display → Dark theme on. Reopen Parole: dark background, text and the pink vowels / blue consonants still easy to read. Turn it back off.
- [ ] **Reduced motion:** Android Settings → Accessibility → "Remove animations" on. Reopen Parole: no sliding or bouncing (shakes on a wrong answer and the calm-corner breathing circle are still or gentle). Turn it back off.
- [ ] Everything is easy to tap with a child's finger; nothing is too small or too close.
- [ ] Album (📒 "Il mio album"): words she met this session show as stickers; new ones say "Nuovo!".

## 6. Back to her real setup

- [ ] Turn **test mode off** (no "Prova" badge on home).
- [ ] Section 4 stored your answers as hers: "🧪 Trying the games yourself" → **Clear practice history…** → **Today** (only today's answers go; her album, unlocked step, stage, mix and notebook words stay). **Everything** starts her from zero. Either way, **Undo the last clear** puts them back.
- [ ] Tick her **real class units** (⭐ this week's).
- [ ] Airplane mode off.

## 7. She plays

- [ ] She plays one real session on her own, offline, and it ends on a win.

## 8. Update and progress kept (needs a new deploy)

Do this after the next change is merged (any PR; it deploys in about 6 minutes).

- [ ] Open the app online: the banner "C'è una versione nuova ✨" appears. Tap "Aggiorna": the app reloads.
- [ ] The version line in "📱 This device" shows the new date and commit.
- [ ] Her stars, album stickers, class units, notebook words and "Answers stored" count are all still there.
- [ ] "📱 This device" shows **Sounds ready offline: N of N ✓** (it can take a minute after an update). Then airplane mode on: a game still plays its sounds (found 2026-12-16: an update left the phone silent offline).
- [ ] Airplane mode again: the app still opens and plays (the update didn't break offline play).

## Problems found

Round 1 (2026-12-16, S19b). Status: **fixed** = in the app now, retest it; **takes** = new recordings for you to pick by ear first (all picked and applied on 2026-12-16).

| Section | Game / screen | What happened | Blocking? | Status |
|---|---|---|---|---|
| 3 | All games | No sound at all in airplane mode | yes | fixed (#31): open online once after the update and wait for the download bar |
| All | All games | Words and letters shown as "Una parola nuova!" again in other games, or after she had already played them | yes | fixed: an item she has met **or answered** is never new again; Il treno meets "pa" once, not twice; test mode remembers what you met until you turn it off |
| All | All games | Hints are sentences a dyslexic child can't read mid-game | yes | fixed: a miss shows 👂 and a picture or the syllables, and says it again; the sentence is only for screen readers |
| Ascolto | Il robot parla | PANE is said wrong | yes | fixed: your picked take |
| Ascolto | Fai rima | After picking "rana" it said "lana rana" | yes | fixed: it says only the word she picked |
| Ascolto | Batti le sillabe | A first-time player doesn't know what is asked | yes | fixed: the first time, a demo (🖐️ "ma … no", a 👏 per syllable, the 2 glows, she taps it) |
| Ascolto | Batti le sillabe | Moved on before the last syllable of a 3-syllable word | yes | fixed: every game now waits for the win sound to end |
| Ascolto | Batti le sillabe | Miss 1 said "pia pe", miss 2 said "papà" whole | yes | fixed: every miss says the syllables the same way; PAPÀ is your picked take |
| Ascolto | Il robot parla | APE sometimes sounds like "ate" | yes | fixed: your picked take |
| Lettere | Il suono della lettera | Sees P, hears "pa": doesn't match | yes | fixed (your design): every sound comes with a word, "pe … pera"; the meet card shows P with rows PA 👨 papà · PE 🍐 pera · PI 🍕 pizza |
| Lettere | Il suono della lettera | Consonants only with a e i, why not o u | no | fixed: your picked O/U takes (no TO: none was right); a row shows where a picture word exists |
| Lettere | Il suono della lettera | U example "uovo" doesn't start with the U sound | yes | fixed: also no "gelato" for G, "ciliegia" for C, "scivolo" for S |
| Lettere | b d p q | Shows the letter and asks for the same letter | yes | fixed: a picture and its word ("banana"), or "ba … banana" with no picture: which letter does it start with? |
| Lettere | b d p q | Q and B: no sound until chosen; P said wrong | yes | fixed: letter names ("bi", "cu") are gone from this game; it plays syllables and words |
| Sillabe | Costruisci la parola | A wrong syllable can't be taken off | yes | fixed: ⌫ takes the last one back |
| Frasi | Leggi e trova | 🐢 does nothing | yes | fixed: the 🐢 reads the sentence slower (also in Separa le parole) |
| 3 | All games | Round 2: still no sound offline; the word appeared instead, giving the answer away | yes | fixed: the app now checks for updates and downloads missing sounds whenever it comes back on screen or online (Android resumes it without reloading); a missing sound shows 🔇, never the word; the parent area shows "Sounds ready offline: N of N" |
| 3 | All games | Round 3: "Sounds ready offline: 866 of 866 ✓", version 04e9a64, still no sound offline | yes | **confirmed on her phone 2026-12-16**: "Test sound" played ✓ and the games have sound offline (clips play from the stored copy, PR #35) |
| 6 | Parent area | Round 4 (2026-12-17, sections 1–7 fine): "Clear practice history" put her back to zero in one go, with no way back | no | fixed: choose **Last hour**, **Today** or **Everything** (each shows how many answers); a partial clear keeps her album and unlocked step; **Undo the last clear** puts the answers and settings back |
