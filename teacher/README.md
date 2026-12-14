# MathFlow class results

Students sign in with **their own code** and **today's class code**. Every round
they finish is then sent to a Google Sheet that you own, and a script copies
it into a folder on your computer. Names never leave your computer: the Sheet
only sees codes.

```
student's browser ──► your Google Sheet (free Apps Script) ──► Sync-Results.ps1 ──► class-data\results.csv
```

## Running the scripts

Use the `.cmd` files (`Add-Students.cmd`, `Start-ClassCode.cmd`, `Sync-Results.cmd`).
Windows blocks `.ps1` scripts by default. Each `.cmd` runs its script with
`-ExecutionPolicy Bypass` for that one run only, so no Windows setting is
changed.

## One-time setup (about 10 minutes)

1. **Make the Sheet.** Create a new Google Sheet (for example "MathFlow results").
   Use the Google account your school allows for student data.
2. **Add the script.** In the Sheet: *Extensions > Apps Script*. Delete what is
   there, paste in all of `apps-script/Code.gs`, and click Save.
3. **Run Set up.** Choose the `setup` function at the top and click *Run*.
   Google asks you to authorise it. This is your own script, so allow it.
   Back in the Sheet, reload the page. A **MathFlow** menu appears. Use
   *MathFlow > Set up / show the download key* and copy the key.
4. **Deploy it.** In Apps Script: *Deploy > New deployment > Web app*.
   - Execute as: **Me**
   - Who has access: **Anyone**. Students are not signed in to Google, so
     "Anyone" is needed. They still need valid codes to add anything.

   Copy the **Web app URL** (ends in `/exec`).
5. **Tell the site the address.** Paste the URL into `CLASS_LINK_URL` in
   `utils/classLink.ts`, then publish the site as usual. The small **Class**
   button then appears at the top right of the main menu.
6. **Tell your computer.** Run any script below once. It makes
   `C:\Data\Mathflow Website\class-data\config.json`. Paste the URL and the
   download key into it.

> If you change Code.gs later, use *Deploy > Manage deployments > Edit >
> Version: New version*, so the URL stays the same.

## Each term: student codes

```powershell
cd "C:\Data\Mathflow Website\Math-Operations-main\teacher"
.\Add-Students.cmd -Class 9A -NamesFile .\9A-names.txt
```

This command does three things:

- Makes a 6-character code for each name.
- Saves `class-data\roster.csv` (Name, Class, Code). This file stays on your computer.
- Sends only the codes to the Sheet.

It also writes `class-data\codes-9A.html`, a page of slips to print and hand
out. Running it again only adds new names. To turn a code off, untick it in
the Sheet's **Active** column (or type FALSE).

## Each lesson: a class code

Use either of these:

- In the Sheet: *MathFlow > Start a class code…*. Enter the class and the
  number of minutes.
- On your computer: `.\Start-ClassCode.cmd -Class 9A -Minutes 50`.

Write the 5-character code on the board. It works only from now until the end
time:

- New sign-ins stop at the end time.
- A round finished within 15 minutes after the end time still counts.
- A student's browser signs itself out once the code has finished.

To close every class code early, use *MathFlow > Close all open class codes now*.

If you leave the class blank, any student code can use the class code. If you
set a class, only that class's codes can use it.

### Locking a class code to one activity

You can lock a class code to one activity. Students who join see only that
activity, with a Start button. Every other page shows the activity again.
Only that activity's rounds are recorded: the Sheet refuses rounds from any
other page.

- In the Sheet: pick it from the **Activity** list in *Start a class code…*.
  Then choose the starting level (9 SEAL pages) and Fixed or Time rounds.
- On your computer:

  ```powershell
  .\Start-ClassCode.cmd -Class 9A -Activity polygon -Level 2 -RoundType Time
  ```

  `-Activity` takes the name, part of the name, or the id. If more than one
  activity matches, the script lists them. To see every activity, run
  `.\Start-ClassCode.cmd -List`.

Students can still change level inside the page, and level-ups are recorded.
A student can sign out of the class to use the rest of the site, but then
nothing more is sent. You can see who joined in `joins.csv`.

The activity list comes from the live site (`class-activities.json`), so new
pages appear in it once they are published. If the Sheet cannot load the list,
it says so and makes an open code instead. You can also type an activity id
into the **Activity** column of the Class codes tab by hand. The **Round type**
column takes Fixed or Time.

## Getting the results onto your computer

```powershell
.\Sync-Results.cmd
```

This adds new rows to the following files:

- `class-data\results.csv`: one row per round. It has the received time, the
  student's name and code, the class, the class code, the page, the level,
  Fixed or Time, correct, attempts, accuracy, pace, seconds, best streak,
  questions done, start and finish times, and "Things to watch".
- `class-data\joins.csv`: every sign-in, with its time.

It is safe to run as often as you like. To make it run automatically every
weekday at 4 pm, run this once:

```powershell
$a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -ExecutionPolicy Bypass -File "C:\Data\Mathflow Website\Math-Operations-main\teacher\Sync-Results.ps1"'
$t = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At 4pm
Register-ScheduledTask -TaskName 'MathFlow sync' -Action $a -Trigger $t
```

If Excel has `results.csv` open, the sync stops and asks you to close it.
Nothing is lost: it picks up from the same place next time.

## What students see

- A faint **Class** button at the top right of the main menu.
- They type their code once. It is remembered on that device. Then they type
  the class code, and it joins as soon as the last character goes in.
- One quiet line on each summary screen: "✓ Sent to your teacher".
- If the class code is locked to an activity, a screen with the activity's
  name, the level and round type, and a Start button, in place of the menus.
- With no internet, the line reads "Saved. It will send when you are back
  online." The round is sent on the next round or the next visit.

Rounds are sent from the summary screens of the main drills, every 9 SEAL
skill page, the congruence pages, ALT 5 Practice, Pronumerals on Both Sides
and Partial Fractions. These are also the activities a class code can be
locked to. ALT 5 rounds marked by the student (Paper mode) are not sent.
Pages without a round summary (the algebraic-fractions drafts and the
quadratic formula draft) send nothing.

## Security notes

- A student code works like a password. Someone who knows a classmate's code
  *and* the current class code could submit as them, but only while the class
  code is open.
- Wrong codes are limited: after 60 wrong student codes on one class code in
  10 minutes, that class code pauses for 10 minutes.
- Text from students is stored as plain text, so it can never run as a Sheet
  formula.
- The site's code is public, so the web app URL is visible. That is fine. Keep
  the **download key** private: it is only in `class-data\config.json` and
  the Sheet's script settings. Anyone with the key could download results
  (codes only, no names).

## Testing without Google

`npm run class:mock` runs Code.gs against a pretend Sheet on
http://localhost:8787 (`/__key` shows its key). `npm run test:class` runs the
checks. To point one browser at the pretend Sheet, run this in the console:
`localStorage.mfClassEndpoint = '"http://localhost:8787/"'`.
