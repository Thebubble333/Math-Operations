# Handover for Gemini: set up the MathFlow results Sheet

*Paste this whole message to Gemini. Attach (or paste after it) the file
`teacher/apps-script/Code.gs`.*

---

Hi Gemini. Please help me set up a Google Sheet that collects results from my
maths practice website, MathFlow. The website and the code are already
written. I need you to guide me through the Google side, one step at a time,
and to check each step worked before we move on.

## What this is

Students sign in on MathFlow with a 6-character student code and a
5-character class code. When they finish a round, the site sends the results
to a Google Apps Script web app attached to this Sheet. The script checks the
codes and adds a row. A script on my own computer downloads the rows later.

The Sheet must never contain student names, only codes. The names stay on my
computer.

## The code

The attached `Code.gs` is the whole Apps Script. Please use it **exactly as
it is**:

- Don't rewrite it, shorten it, "improve" it or add to it. My website and my
  computer's scripts depend on its exact behaviour.
- If you think something in it is wrong, tell me what and why, but don't
  change it.

## Steps (please walk me through these one at a time)

1. **Create the Sheet.** Make a new, blank Google Sheet called
   **MathFlow results** in my Drive. You may be able to create it for me. If
   not, tell me how.
2. **Open Apps Script.** In the Sheet, go to *Extensions > Apps Script*.
   Delete the sample `myFunction` code, paste in all of `Code.gs`, and save
   (the disk icon, or Ctrl+S). Rename the project to **MathFlow class link**.
3. **Run setup.** In the function dropdown at the top of the editor, choose
   `setup`, then click **Run**.
   - Google will ask me to authorise it. Walk me through this: *Review
     permissions*, choose my account, then possibly *Advanced > Go to MathFlow
     class link (unsafe)*, then *Allow*.
   - The "unsafe" warning appears because I wrote the script myself rather
     than Google reviewing it. That's expected.
   - I must click Allow myself. Please don't try to approve anything on my
     behalf.
4. **Check the tabs.** Reload the Sheet. Please check that it now has four
   tabs with these header rows:
   - **Students**: Code, Class, Active, Added
   - **Class codes**: Class code, Class, Starts, Ends, Note
   - **Joins**: Id, Received, Student code, Class, Class code
   - **Submissions**: Id, Received, Student code, Class, Class code, Page,
     Page title, Level, Round type, Correct, Attempts, Accuracy %, Pace,
     Pace unit, Seconds, Best streak, Questions done, Started, Finished,
     Things to watch, Submission id, App version

   A **MathFlow** menu should also appear in the menu bar. If the tabs or the
   menu are missing, help me work out why before going on.
5. **Get the download key.** Use *MathFlow > Set up / show the download key*.
   It shows a long secret key. **Don't ask me to paste the key into this
   chat, and don't repeat it.** I'll copy it straight into a file on my
   computer (`class-data\config.json`).
6. **Deploy the web app.** In Apps Script, go to *Deploy > New deployment*,
   click the gear icon, and choose **Web app**.
   - Description: `MathFlow v1`
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click Deploy and copy the **Web app URL** (it ends in `/exec`).
   - If "Anyone" isn't offered (only "Anyone within [school]"), stop and tell
     me. It means my school blocks it, and I need to decide what to do.
     Please don't choose a different option to get around it.
7. **Test the web app.** Open the Web app URL in a new browser tab. It should
   show `{"ok":true,"service":"MathFlow class link"}`. If it shows a Google
   sign-in or an error page instead, help me fix the deployment.
8. **Try a class code.** Use *MathFlow > Start a class code…*. Leave the class
   blank and enter 5 minutes. A 5-character code should pop up, and a new
   row should appear in **Class codes**. Then use *MathFlow > Close all open
   class codes now*.

## When we're done, please give me a short checklist of

- [ ] the Sheet's name and link
- [ ] the Web app URL (this is fine to share: it isn't secret)
- [ ] confirmation that the download key was copied to my computer. Don't
      write the key itself.

I'll give the Web app URL to Claude, which will connect the website to it.

## Things to leave alone

- Don't put student names anywhere in this Sheet.
- Don't edit the **Id** column, or the **Joins** and **Submissions** tabs, by
  hand. My download script relies on the Ids.
- Don't rename the four tabs or their header rows.
- If I change `Code.gs` later, the URL must stay the same. Redeploy with
  *Deploy > Manage deployments > (pencil) Edit > Version: New version*, not
  *New deployment*.
