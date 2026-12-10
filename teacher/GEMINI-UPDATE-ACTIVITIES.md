# Handover for Gemini: update the MathFlow results Sheet (activity class codes)

*Paste this whole message to Gemini. Attach (or paste after it) the new file
`teacher/apps-script/Code.gs`.*

---

Hi Gemini. You helped me set up my MathFlow results Sheet and its Apps Script
web app. The script has a new version. Please walk me through replacing it,
one step at a time, and check each step worked before we move on.

## What changed

A class code can now be locked to one activity on the website. Students who
join go straight to that activity, and the script only records rounds from
it. The Sheet's *MathFlow > Start a class code…* now opens a small window with
an **Activity** list. The **Class codes** tab gets four new columns:
Activity, Activity name, Level and Round type.

## The code

As before, please use the attached `Code.gs` **exactly as it is**. Don't
rewrite it, shorten it or add to it. If you think something in it is wrong,
tell me what and why, but don't change it.

## Steps

1. **Open the script.** In the Sheet, go to *Extensions > Apps Script*.
2. **Replace the code.** In `Code.gs`, select everything and delete it. Paste
   in the whole new file. Save (Ctrl+S). There should be no red error line.
3. **Publish it as a new version of the same web app.** Go to
   *Deploy > Manage deployments*. Click the pencil (Edit) on the existing
   deployment. Under *Version*, choose **New version**. Keep "Execute as: Me"
   and "Who has access: Anyone". Click Deploy.
   - Don't use *New deployment*: that makes a new URL, and the website would
     stop reaching the Sheet.
   - The Web app URL must be the same as before. It ends in
     `...MumdJQbPQw/exec`.
4. **If Google asks me to authorise again**, I'll approve it myself. It is my
   own script, on my own account.
5. **Check the menu.** Reload the Sheet tab. Open *MathFlow > Start a class
   code…*. A window should appear with Class, Minutes open and Activity.
   - If the Activity list says it couldn't load, that's expected until the
     website update is published. The window still makes an open class code.
   - Make a test code with any class and 5 minutes. After that, the
     **Class codes** tab should show the four new column headings.
6. **Check the web app still answers.** Open the Web app URL in a browser tab.
   It should show `{"ok":true,"service":"MathFlow class link"}`.

## Things to leave alone

- The same rules as before: no student names in the Sheet. Don't edit the
  Id column or the Joins and Submissions tabs by hand. Don't rename the tabs.
- Don't ask for, show or repeat the download key. It hasn't changed, so
  there's nothing to copy this time.

## When we're done, please tell me

- [ ] the new version is deployed, and the Web app URL is unchanged
- [ ] the Start a class code window opens
- [ ] the Class codes tab has the new headings
