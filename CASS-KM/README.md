# CASS Knowledge Centre

The CASS Knowledge Centre is an internal website for CASS (Chandra Asri Sentral Solusi). It helps people find knowledge content by service taxonomy, function and process step. The content itself (SOPs, desktop procedures, videos) lives in Microsoft Loop and SharePoint. This site is the map on top of it: you find what you need here, then click through to the Loop page or file.

**Who can change what:** readers can only browse, search, filter and open content. Every label, status and person on the site is set by KM admins in `admin.html`. A reader's browser only remembers personal conveniences: what they opened, their company filter, the "Start here" box and Academy progress.

## What each file does

| File | What it is |
|---|---|
| `index.html` | The Knowledge Centre: the service taxonomy (a drill-down list), service pages, process maps and search. |
| `glossary.html` | The Glossary: all acronyms and terms on one separate page, with a tower filter, search and an A to Z jump. |
| `km-nav.css` | The white tab bar at the top of every reader page (shared by all pages). |
| `km-maps.js` | Helper functions for process maps (`window.KMMaps`), loaded by every reader page and by `admin.html`. They only read and check the maps; they draw nothing. See “Process maps” below. |
| `lib/xlsx.full.min.js`, `lib/xlsx.LICENSE.txt` | SheetJS (version 0.18.5, Apache-2.0 licence). Admin only: reads and writes Excel files for the process map setup and the Excel template. Loaded the first time it is needed. Keep the `lib` folder next to `admin.html`; there is no CDN. The file is the stock SheetJS build with its raw control characters and U+FFFD placeholders written as `\xNN` and `\ufffd` escapes, so that it is plain text and can be published like any other file; it behaves the same. |
| `km-data.js` | **All the content**: settings, the service taxonomy with its L3 functions, people, service page details, knowledge items, glossary, search synonyms, Academy content and the change log. Every page reads this one file. |
| `new-joiner-academy.html` | The New Joiner Academy: pick a tower, then follow its 12-week pathway with a progress circle per week and checkpoint tests. |
| `academy-week.html` | One week of the Academy (`academy-week.html?week=3&tower=customer-operations`): its goals and materials, which you open and mark as finished. |
| `academy-test.html` | Every Academy test (`academy-test.html?test=cp1&tower=customer-operations`, also `cp2`, `cp3`, `final`). |
| `academy-data.js` | Shared Academy helper used by the three Academy pages: the progress rules, the week and checkpoint locks, and the progress circle. It holds no content. |
| `document.html` | Shows one uploaded document on the page (`document.html?item=<id>`): PDFs, images, text/CSV, video and audio. Opened from “View document” in the item panel. |
| `admin.html` | The admin page: individual logins, add, edit and delete content, approvals, versions, documents, people and roles, glossary, Academy, then publish. |
| `km-accounts.js` | The admin accounts (names, usernames, account type, towers, roles and password hashes). **Only `admin.html` loads it**; reader pages never do. |
| `documents/` | Uploaded documents, written here when an admin publishes. Created automatically on the first publish with a document. |
| `people.html` | The People directory: a card per person (tower filter and search), and a profile with the person's email, the services they own or are the expert for, and the areas whose content requests go to them. |
| `kpi.html` | The KPI & Dashboard page: browse dashboards and monthly KPI reports by tower, open them on the page (PDF, Excel or a Power BI mock-up), and search inside them. See “KPI & Dashboard” below. |
| `kpi/` | The monthly KPI report PDFs (`kpi/co-2026-11.pdf` and so on). **Sample files with made-up numbers.** Replace them with the real reports. |
| `dash/workbooks.js` | The sample Excel dashboards, one base64 string each (`window.KM_XLSX`), so the page works on hosts that cannot serve `.xlsx` files. Made by `tools/make_dashboard_samples.py`. |
| `lib/pdfjs/` | pdf.js 3.11.174 (legacy build, Apache-2.0): `pdf.min.js`, `pdf.worker.min.js` and its `LICENSE`. Draws the PDF reports on the KPI & Dashboard page. Keep the folder next to `kpi.html`. |
| `cass-logo.png` | The CASS logo (white, on a transparent background). It is shown on a dark badge in the welcome pop-up and the page guides. |
| `km-boot.js` | A small shared loader that every reader page loads right after `km-data.js`. It hands the content to the page. Every page always shows the published `km-data.js`: a draft left in someone's browser is never shown by itself. The only exception is **Preview on site** inside `admin.html`, which opens one tab that shows the admin's working draft with an orange bar and an **Exit preview** button. |
| `reference/co-playbook-process-maps.json` | The checked source of the 7 Customer Operations process maps, copied from the CO playbook. `km-data.js` was loaded from it. Keep it as the source record, like the taxonomy file. |
| `reference/service-taxonomy.json` | The source of the taxonomy (towers, processes, services) and the L3 functions. `km-data.js` was built from it. |
| `reference/glossary-seed.json` | The starting glossary (66 terms with tower tags). |
| `reference/academy-sample-questions.json` | The 51 sample test questions copied into the Academy. |
| `reference/views-endpoint-example.py` | An example view-counting service for IT (see Admin guide › Views). Not used by the site itself. |
| `reference/mockup/` | The approved clickable mockup that the site is built from. It is reference only and is not needed to run the site. |


## Open it on your own computer

1. Keep all the files together in one folder (`index.html`, `km-data.js` and `km-boot.js` must sit side by side).
2. Double-click `index.html`. It opens in Microsoft Edge or Chrome.

No installation, no internet connection and no special software are needed.

## Share it with others

Put the **whole folder** somewhere everyone can reach, for example a shared network drive, a SharePoint or Teams folder, or an internal web server.

- Some SharePoint document libraries download `.html` files instead of opening them. If that happens, ask IT for a supported option, for example an internal web server, Azure Static Web Apps or another approved static host. The site works on any of these without changes.
- You can share links that open a specific page. Copy the address bar, or use these patterns:
  - `.../index.html#l2-3.1.1` opens the 3.1.1 Credit Management page.
  - `.../index.html#l2-3.1.1/step-5` also selects process step 5.
  - `.../index.html#l2-3.3.1/fn-3.3.1.4` scrolls to the L3 function 3.3.1.4 and highlights it.
  - `.../index.html#item-lc-dtp` opens the detail panel of one knowledge item.
  - `.../glossary.html` opens the glossary; `.../glossary.html?term=LC` opens it at the term LC. (An old `index.html#glossary` link jumps to the glossary page.)
  - `.../index.html#search-letter%20of%20credit` runs a search.

## Update the content

Only admins change content, people, owners, statuses and labels. They do it in `admin.html` (see the Admin guide below). The admin page produces a new `km-data.js`. To publish, replace the old `km-data.js` in the shared folder with the new one. Readers see the change the next time they open or refresh the page (Ctrl+F5 forces a fresh copy).

Do not edit `km-data.js` by hand unless you know JSON well: one missing comma stops the site from loading. If the file is missing or broken, the page shows a message saying so.

## What is stored in each reader's browser

These are personal and stay in that person's browser only. They are never shared and never change the content for anyone else:

- which items you have opened (this drives the orange **New** badge, which comes back when an admin updates an item),
- your company filter (All, APS, ACE or AMS),
- whether you have seen the welcome pop-up and each page's guide (and when you were last active on the site),
- your New Joiner Academy progress and test results,
- which entries you opened today and the views you made (so the same entry is counted once a day, and the eye number updates straight away).

If the browser blocks storage, the site still works; it just will not remember these between visits.

## New Joiner Academy

A guided 12-week onboarding pathway for each **area** (L1) of each tower, for example Procurement › Commercial Operations (S2C). Open `new-joiner-academy.html`.

- **Pick a tower, then an area.** The page always starts with the four tower cards, also after a reload. Towers with several areas (Procurement: 2, Finance & Accounting: 7) then show one card per area (L1); towers with one area (Customer Operations, Human Resources) go straight to their path. "← Back to areas" / "← Back to towers" go back a step. Each path page has a **Services in this area** dropdown that lists that area's L2 services with links to the Knowledge Centre. Links such as `new-joiner-academy.html#tower-procurement/2.2` open an area directly.
- **Weeks and progress circles.** Each week has a circle that fills as its materials are finished ("2/5"). Open a material (a Knowledge Centre page, or a placeholder for now), then mark it as finished. When every material is finished the circle turns green and the next week opens. Materials marked "To be added" are greyed and not counted; a week whose materials are all still to be added has a "Mark week as done" button instead.
- **Checkpoints.** Checkpoint 1 (weeks 1–4), Checkpoint 2 (weeks 5–8) and Checkpoint 3 (weeks 9–12) open after the weeks they cover; the Final checkpoint opens after week 12 and Checkpoint 3. Once a checkpoint is taken, the weeks it covers are locked and can no longer be changed (retakes are allowed). Questions are drawn at random from the question bank; the 51 questions now in place are samples, and the test format is still to be decided.
- **What admins can change** (in `admin.html`): the weeks, goals, materials, each learning path's linked Knowledge Centre pages, area descriptions, the tests, the questions, the pass mark (70%) and the switches `lockWeeksInOrder`, `lockAfterCheckpoint` and `requirePassToUnlockNextWeek`. Checkpoint tests are shared by all areas of a tower. Each area's path started as a copy of its tower's path, with its links pointing to that area's own L2 pages.
- **Saved on this device only.** Progress and test results stay in the joiner's own browser. They do not move to another computer or browser, and clearing the browser data removes them. This is a convenience, not security: anyone can still open any tower's pages from the Knowledge Centre itself, and could clear their browser storage to start again. Real access control comes from the Microsoft Loop and folder permissions. Progress is saved per area. Progress saved before areas existed is kept: the first time someone opens an area of their tower, it starts from their earlier tower progress.
- **Demo reset.** Add `?demo=1` to the address (`new-joiner-academy.html?demo=1`) to show a "Reset my progress" button for demos. It also clears test results, so do not share that link with real joiners.

## Admin guide

`admin.html` is where admins change the site. It has a built-in **How to use this page** guide with step-by-step help for every task below.

### Accounts and what each type can do

Everyone has their own login. There are three account types:

| Type | Who | Can do |
|---|---|---|
| **Super admin** | `AdminPE` (Process Excellence) | Everything in every tower: accounts, approvals, service pages, L3 functions, people, glossary, Academy, settings, publishing. |
| **Tower head** | Head of each tower | Items and service pages of their tower, **approving**, changing item owners, roles of their tower's people, publishing (by default) and merging changes files from their tower. |
| **Tower editor** | Other staff | Items of their own tower(s) only: add, edit, delete, Draft or In review. The owner of a new item is set to them. Everything else is view only. |

- Everyone who is logged in can see every tower's items, the dashboard and the change log. Items of other towers show a lock and open read-only.
- **The Super admin account can be shared:** in Settings › Accounts › Edit, a Super admin links several people under **Linked people** (for example the whole Process Excellence team). They are all equal: there is no main person, so a new item added from this account starts with no owner and the team is suggested first; approvals and edits show the account name (“Approved by Process Excellence”). Each person can be linked to only one account.
- **Locked accounts:** 3 wrong passwords in total lock the account **in that browser** until a Super admin unlocks it. Super admins see lockouts from their own browser in the login pop-up and under the bell, with **Unlock** and **Lock on every computer**. In Settings › Accounts a Super admin can also **Lock** or **Unlock** any other account; this is saved in `km-accounts.js`, so it applies on every computer after publishing (an unlock reaches the person's browser once the new `km-accounts.js` is in the folder and they reload). Super admin accounts are only paused for 15 minutes, so nobody is left without a way in. Lockouts on other people's computers cannot reach you: there is no server.
- **Only AdminPE** creates, edits, disables and deletes accounts and resets passwords (Settings › Accounts). New accounts get a temporary password (shown once) and must set their own at the first login. For a demo, **Create sample accounts** makes four tower heads and four editors from the sample people. Delete the sample accounts before go-live.
- **Approving:** only AdminPE or the tower head of the item's tower can set an item (or a service page) to Approved. The item then shows “Approved by … on …” in the Knowledge Centre once it is published. If an editor later changes the content of an Approved item, it goes back to In review automatically.
- Tower heads (and AdminPE) see a **Waiting for approval** pop-up after logging in, and a bell in the top bar reopens it. Editors see a short note when their items were approved or sent back.
- **Roles** (Page owner, Ask the expert, Approved by, Item owner, Escalate to) are set on the **People directory** with **Edit roles**. They only decide who is suggested first in the people pickers; they never limit what someone can edit. “Approved by” is a label: approving needs a Tower head or Super admin account.

### Change an area's learning path (Academy)

1. Log in as AdminPE and open **Academy (pathway and tests)** in the menu.
2. Under **Weeks**, click **Edit week** on the week you want to change.
3. In **Knowledge Centre pages per learning path**, click the area's tab (for example **2.2 Commercial Operations (S2C)**). The number on a tab is how many pages that path has this week.
4. Add a page with **+ Add page** and **Pick Knowledge Centre link**, change a label, or remove a page. Only that area changes.
5. **Save**, then check it with the area's chip under **Preview as** (for example `2.2`), then publish.
6. Optional: under **Towers**, give an area a short description for its card (otherwise the card lists its services).

### Log in

1. Open `admin.html` from the same folder (or click **Admin login** in the top bar of any page).
2. Enter your username and password. The username is case-sensitive: type it exactly, capitals included (for example `AdminPE`). Usernames use 3 to 30 letters, numbers, dots, underscores or dashes.
3. After 5 wrong attempts in a row, login is blocked for 60 seconds. You are signed out after 30 minutes without activity, or when you click **Log out**. Your draft is kept.

**First login: username `AdminPE`, password `PE2026`.** Change it before go-live (it is easy to guess): **My account** (top bar) › Change password (at least 10 characters), then publish so `km-accounts.js` is updated. Passwords are stored only as salted SHA-256 hashes in `km-accounts.js`. Because that file sits in the shared folder, everyone should use a strong, unique password. **Forgot a password?** AdminPE resets it in Settings › Accounts. If AdminPE itself is locked out, restore `km-accounts.js` from a backup.

### Service pages and L3 functions

Tower heads edit their own tower's service pages (coverage, status, owners, review date, process steps); editors see them read-only. **Only AdminPE** adds, edits and removes **L3 functions** on a service page. If a function is still used by process steps or items, a replacement is chosen first. L0–L2 codes and names still come from the official taxonomy (Settings › Taxonomy import).

### Versions

Every item keeps a version history. When you save an edit you choose **Small update** (0.3 → 0.4), **Major update** (→ 1.0) or **No new version** (typo or label only) and say what changed (filled in for you). Only the changed fields are stored, so the file stays small. The **Versions** tab shows before → after for each change, with added and removed words highlighted, and lets you view, compare and restore an older version (restoring creates a new version). Status and owner changes are recorded without a new version number. Readers only see the current version number.

### Documents

Items can hold an uploaded document as well as (or instead of) a Loop link:

- Accepted: PDF, Word, PowerPoint, Excel, images, text/CSV, video, audio and other office files, up to **25 MB** (a warning shows above 10 MB). Programs and anything that can run in a browser (`.exe .bat .cmd .ps1 .vbs .msi .jar .dll .js .mjs .html .htm .svg .hta`) are blocked.
- PDFs, images, text/CSV, video and audio are shown on `document.html`. **Word, PowerPoint and Excel cannot be shown inside a plain web page** (that would need a converter or an outside service, which this site does not use). Add a **PDF copy for on-page viewing** (in Office: File › Save as › PDF). Without it, readers see “Preview is not available for this file type” and a Download button.
- **Allow download** is on by default; untick it for view-only documents.
- **Require access items cannot hold a document.** Ticking Require access removes the document; readers contact the owner instead.
- While you edit, uploaded files are kept in your browser (IndexedDB) and Preview shows them from there. They reach the folder when you publish.

### Publishing: the files and how they get to the folder

The site has no server, so publishing writes three things into the site folder: **`km-data.js`** (the content), **`km-accounts.js`** (only when accounts changed) and new files in **`documents/`**.

1. **Edit.** Changes go into a working draft in your own browser. The strip at the top shows how many are not published yet.
2. Click **Preview on site**: a new tab shows your unpublished changes (the search bar finds them too) with an orange bar. That tab refreshes by itself when you save again. The Knowledge Centre everywhere else, in your own browser too, keeps showing the published version until you publish.
3. **Publish…** then either:
   - **Publish to folder…** (Edge and Chrome): choose the site folder once; the page writes the files straight into it and lists any old files you can delete from `documents/`; or
   - **Download .zip**: extract it over the site folder (replace existing files). There are also buttons for km-data.js or km-accounts.js on their own.
4. Keep the previous `km-data.js` as a backup (for example `km-data_backup_YYYY-MM-DD.js`), open `index.html` and press Ctrl+F5 to check.

**Who can publish** (Settings, AdminPE): *AdminPE and tower heads only* (default) or *Every account*. Accounts that may not publish get **Send my changes** instead: a zip (`changes_{tower}_{username}_{date}.zip`) with only their own items, documents and log entries. They send it to their tower head, who uses **Merge changes file…**, reviews the table (changes for another tower or attempts to approve are rejected; items changed on both sides ask which version to keep), applies it and publishes. A tower head can only merge changes for their own tower. With *Every account*, only one person should publish at a time, and the next person imports the newest files first.

- **Send to Claude to publish (no download)** appears in the Publish dialog only when Admin is open inside the shared claude.ai link, signed in as the owner (or an Editor). It saves the exact files that Publish would produce into the page's private database (the `sync` documents; only the owner and Editors can read or write them). You then tell Claude in the chat to publish your admin changes, and Claude puts them on the shared link, so everyone sees them without downloading or replacing anything. Uploaded documents are too large for this route; use the zip or Publish to folder for those.
- **Import…** loads a published `km-data.js` or `km-accounts.js` as your working copy (for example when you continue after someone else published). Files where a Require access item holds a document are rejected.
- **Discard draft** throws away your unpublished changes.
- The change log keeps the newest 500 entries, records the account and tower of each change, and is shown per item in the Knowledge Centre detail panel.

### What service pages show (Super Admin)

**Admin › Settings › Service pages on the Knowledge Centre** (AdminPE / Super Admin only):

- **Page details:** show or hide Page owner, Approved by, Ask the expert and Last reviewed on every service page. The values stay saved and still show in Admin.
- **Knowledge categories:** a table with one row per service page and one column per category (Quick Reference Guide, SOP, Video, …). Ticked = shown. The **All service pages** row hides a category everywhere at once; **Hide categories with no entries yet** removes the empty “Not available yet” boxes on every page. Each row has **Show all**, **Hide all** and **Copy to process** (copies the row to every service in the same process). **Show everything** undoes it all.
- Hiding a category removes only its **box** from the service page. Its entries can still be found through search, Recently updated and item links. Process steps always show; a step with nothing left to show says so. Content coverage by tower still counts every entry.
- Like every change, it reaches readers when you publish.

### People directory and “Request this content”

- **People directory** (`people.html`, “People directory” in the top bar) lists everyone from Admin › People directory. Readers can filter by tower, search by name, role or service, and open a profile. The profile shows the email address (click it to open a new email to that person), phone, office and hours, an **Email** button, and the services the person owns or is the expert for. Cards show no email addresses. Avatars are all navy and the role chips share one light-blue tint; the tower is not shown as a coloured label (the tower filter at the top does that job).
- Each person has a **Tower** (Admin › People directory › Edit) that the tower filter uses. People without a tower appear under “Other teams”.
- **Request this content** (shown on a service page that has no content yet, under a one-line “No SOPs, guides or videos have been added for this service yet.”) goes to the profile of the person who receives requests for that area (L1). The profile's title names the exact service (for example “Request content for 3.3.1 Master Data Management”) and lists only the area that applies, even if the person looks after several. **Email** opens the visitor's email program with **To:**, subject and message filled in (nothing is sent until they press Send); if Outlook is the default email program, it opens in Outlook.
- **Admin › Settings › Who receives content requests** (Super admin only) chooses the person for each of the 11 areas. With nobody chosen, the button opens the People directory. There is no “copy the message” function.
- The email buttons use standard `mailto:` links, so they open whichever email program the visitor's computer uses.

### Academy progress timeline

The learning path shows a 12-week timeline: done weeks are ticked, the current week says **NOW**, and the checkpoint tests (CP 1, CP 2, CP 3 and Final) sit at the end of each month. Below it, **Month 1, 2 and 3 are dropdowns**. The month you are in is open and the others are closed, so a new joiner is not shown all the weeks at once. Each dropdown says its weeks and how many are done (for example “1 of 4 weeks done”, or “All done”). When a month is finished, the next one opens by itself. Each week keeps its progress ring (for example 2/4). On a phone the timeline scrolls sideways inside its box and brings the current week into view.

### CASS logo

The CASS logo (`cass-logo.png`, white on a transparent background) sits at the left of the navy header on every page, including Admin (with the word “Admin” next to it). It links to the Knowledge Centre home. It is about 46 px high on a computer and 36 px on a phone. Keep `cass-logo.png` in the same folder as the pages.

### Colours

The site uses four colours: **navy** (header, text), **blue** (buttons, links, the search area), **light blue** (soft backgrounds and highlights) and **white** (cards). Towers share the same calm blue (the tower name says which tower it is). Status colours (Approved, Draft, In review) and warning colours stay as they were because they carry meaning. The Admin page keeps its own tower colours because it is a working tool. Dark mode uses a navy version of the same scheme. The colours are defined once at the top of each page (`:root` in the `<style>` block), so they are easy to adjust.

### Welcome pop-up, page guides and common questions (Super Admin)

**Admin › Settings › Pop-ups and common questions** (AdminPE / Super admin only). Readers see changes after you publish.

- **Welcome pop-up.** Shown **every time** someone opens the Knowledge Centre home page, to everyone, whether or not they have visited before (not when they arrive through a link to a service page). Visitors close it with the × button (or the main button, Esc, or a click outside it); nothing is remembered, so it shows again on the next visit. Title, introduction, three steps and the button label can be edited, or the whole pop-up switched off. It replaces the old “Start here” box.
- **Page guides.** One sentence in a closable pop-up (× at the top right, or Esc) with the CASS logo. Pages: service page, search results, glossary, People directory, Academy (choose tower and area), Academy learning path, Academy week, Academy test and the document viewer. Each can be edited or switched off; an empty text means no guide.
  - A guide shows **once per page**. It can show again after a visitor has had **no activity on the site for 12 hours**.
  - The **“?”** button in the top bar shows the welcome (home) or the guide of the current page again; it is hidden when that guide is off.
  - **Preview ↗** links in Settings open the page with `?guide=show`, which shows the guide without it counting as seen.
- **Common questions.** Up to **3 per page**, shown at the bottom of: home, service pages, search results, glossary and the Academy. Each page has its own questions, a Show switch, and a Preview link. A question needs both a question and an answer to show. Text is shown as plain text.
- **Restore published wording** puts back what readers see today, for each of the three parts.
- All edits are logged in the change log, and a draft saved before these settings existed picks them up from the published file.

### Views (how often each entry is opened)

Every knowledge entry shows an eye with its number of views (overall) on the Knowledge Centre cards, in the detail panel and on the document page. Entries with no views show 0.

- **What counts as one view:** opening an entry, whether you open the detail panel, the document, or both. The same person opening the same entry again on the same day still counts once.
- **Admins are not counted** while they are logged in to `admin.html` in that browser (and for 30 minutes after their last action if they close the tab without logging out), or while they look at the admin draft.
- **Only numbers are collected:** the entry and the month. Not who, and not the time.

**Admin › Views** shows total views, views in a chosen month (with the change from the month before), how many entries were viewed, a bar chart of the last 12 months (all entries, or one entry with **Monthly chart**), and a table with the chosen month, the month before and the overall total for every entry. Filter by month and tower, search, sort by any column, and **Download CSV**. Click a bar to pick that month.

**How the numbers are collected.** The site has no server, so a browser can only count its own views. To get real totals across everyone:

1. IT sets up a small view-counting address on the company website. Each view arrives as a POST with the body `{"item":"<entry id>","month":"YYYY-MM"}` (sent as text/plain). The service adds 1 to that entry and month, and offers the totals as a CSV with the columns `item,month,views`. `reference/views-endpoint-example.py` is a working example IT can copy or rebuild in the intranet's own technology.
2. AdminPE enters that address in **Admin › Views › View-counting address** and publishes. From then on every reader's views are sent there.
3. Now and then (for example monthly), an admin downloads the CSV from the service and uses **Import view counts…**. Each entry and month in the file replaces the number held. Then **Publish** so readers see the new totals. The eye number readers see = the counts in the last published `km-data.js` + their own views since then.

Until step 2 is done the page is in **demo mode**: each browser only counts its own views, and Admin › Views shows the views made in that browser. **Fill with sample numbers** shows the page with made-up data (demo only; sample numbers are never published and can be cleared).

### Be honest about what this protects

**These permissions and the approval rule are a guardrail inside the admin page, not security.** This is a static site with no server: anyone who can write to the shared folder or edit the page code can bypass them, and uploaded documents are plain files that anyone who can open the site folder (or knows a file's path) can open. Real protection comes from **folder permissions** (only the people who publish should have write access; readers read-only) and from **Loop/SharePoint permissions** for restricted content, which belongs behind Require access, never in `documents/`. The browser also cannot write into a plain shared folder without the admin choosing it (Publish to folder) or extracting the zip; until then only the admin's own browser shows the changes.

## Decisions to revisit

- **How new joiners keep their Academy progress.** Today it stays in each joiner's browser. Decide whether joiners get an account (through Admin) or a separate login page, so progress follows them.
- **Lockout notifications.** Super admins only see lockouts that happened in their own browser. If IT provides a server address (for example the view-counting address), lockouts could be reported there too.

## Process maps

Business process maps are drawn from data. Readers can see them on service pages (see “Reading a map” below); editing them is in Admin › Process maps (see “Process maps in Admin” below). Everything a map shows comes from `km-data.js`, never from the HTML.

**Where it is stored.** Two new top-level blocks in `km-data.js`: `processMaps` (a list of maps) and `processMapSettings`. Admin publishes both with the rest of the data, and a draft saved before they existed picks them up from the published file.

**The 7 pilot maps** are the Customer Operations flows of the playbook “01_Playbook_Customer_Operations_Chemical_Operations_Introduction_V1.0.xlsx” (92 steps in all), loaded from `reference/co-playbook-process-maps.json`. Text is copied exactly as written in the playbook, typos included (“availiability”, “fornightly”, “Claim will be reject”). Never correct it in the data. If something is wrong, it is fixed in the playbook and the seed file, and then in the data. Every pilot map is **Draft** with RACI **Draft**, detail level 3, and its owner and approver are those of the 1.1.4 service page. Each map has a change-log entry (“Added process map … from the CO playbook (pilot)”, section Process maps, tower 1).

**In short.** *Readers:* open any service page; a “Business process maps” section shows every map that belongs to or passes through that service, as a swimlane from Start to End (a vertical list on a phone). Choose a step to see its details; share a link with `#map-<mapId>/<stepId>`. *Admins:* Admin › Process maps lists the maps, opens them in an editor with a live preview, and starts new ones with the five-step **New map** setup (from scratch, or from an Excel, CSV or text file). *Data:* everything lives in `processMaps` and `processMapSettings` in `km-data.js`. The sections below cover each part in detail: map fields, rules, detail levels, how the draft RACI was made, reading a map, deep links, who can do what in Admin, the New map setup, import rules and the Excel template.

### Map fields

| Field | Required | What it is |
|---|---|---|
| `id` | yes | Unique, for example `co-o2d-pipeline`. |
| `title` | yes | The title, shown as written (even when the playbook repeats a title; see `displayTitleNote`). |
| `tower` | yes | Tower code, `"1"` for Customer Operations. |
| `homeL2` | yes | The service page the map belongs to, for example `1.1.4`. |
| `laneOrder` | yes | Lanes (roles) from top to bottom, for example `["Account Manager", "Customer", "CSS"]`. |
| `steps` | yes, at least 1 | The steps (below). |
| `status` | no | `Draft`, `In review` or `Approved` (same values as service pages). |
| `raciStatus` | no | `Draft` or `Confirmed`. Stays Draft until a tower head or AdminPE confirms the RACI. |
| `detailLevel` | no | 0 to 4 (below). |
| `owner`, `approver` | no | People ids, as on service pages. |
| `lastReviewed`, `version` | no | Date and version of the map. |
| `sourceSections` | no | Where in the playbook it came from. |
| `sourceFile` | no | `{name, link}` of the source document. |
| `displayTitleNote`, `homeL2Note`, `mapNote`, `sequenceNote` | no | Notes about the map (a title to be corrected, a home service to confirm, a footnote from the playbook, how the order was read). |
| `phases` | no | Named column ranges, `[{name, fromCol, toCol}]`. |
| `noStartEnd` | no | `true` when the map has no start or end marker. |
| `endLabel` | no | Text for the end marker (for example `END`). |
| `edges` | no | Connections between steps (below). |

**Step fields.** Required: `id` (`step-N`, stable, and never reused after a step is deleted), `text`, `lane` (must be one of the map's `laneOrder`). Optional: `n` (display number), `type` (`step` or `decision`), `col` and `row` (position; `col` defaults to the step's position in the list and `row` to 0), `sub`, `meta` (labels and values), `notes` (list), `l3` (the step's L3 function code), `alsoL3` (a second L3 the notes relate to; it is information only and does not link a service), `condition` (for example “LC term only”), `branches` (for a decision: answer to text), `raci` (`{R, A, C, I}`, each a list of lanes or roles), `items` (ids of knowledge items linked to the step).

**Edges.** `{from, to, label?, route?}`. `from` and `to` are step ids, with `start` allowed as `from` and `end` as `to`. `label` is text on the line (for example `YES`). `route` can be `down-then-across`. **If a map has no `edges`**, its steps connect in order: start → step-1 → … → last step → end (a map with `noStartEnd` is connected between its steps only).

### Rules

- **`linkedL2` is never stored.** The services a map touches are worked out from the steps' `l3` codes (the first three parts of the code, so `1.1.4.2` is service `1.1.4`). Admins only ever tag L3 on steps. The playbook seed has a `linkedL2` list; the loader leaves it out and the tests check that the worked-out list matches it.
- **Detail levels:** 0 link only · 1 step list · 2 full flow with decisions · 3 annotated (notes, systems, documents) · 4 governed (RACI confirmed). The CO maps are level 3.
- **RACI is a draft.** `processMapSettings.raciRule` holds the text of how it was derived: R is the lane doing the step; A is the same role, except partner lanes are accountable to the role that manages them (Elite → CSS, Freight Forwarder → Elite, Haulier → Elite, Plant / terminal → Supply, Ship owner → Marine); C is a role the step is done “with”; I is any other role the step mentions. A few roles in the RACI lists are not lanes (Bank, Pricing Manager, “Insurance agent”); they are kept as written.
- **A step with no L3** is outside the CO services (Sales, partners, insurer).

### `processMapSettings`

- `laneAbbreviations`: short labels for RACI chips (for example Freight Forwarder → FF).
- `towerRoles`: the roles admins pick lanes from, per tower. Tower `"1"` lists every lane used in the CO maps, sorted (17).
- `newRoles`: roles that admins add later, for AdminPE to review. Empty for now.
- `raciRule`: the text above.

### Helpers (`km-maps.js`, `window.KMMaps`)

`render(container, map, options)` (draws one map; see below) · `getMap(id)` · `mapsForL2(code)` (maps whose home is that service first, then maps linked through their steps) · `l2Of(l3)` · `linkedL2(map)` · `edgesOf(map)` (applies the default rule) · `stepById(map, id)` · `runsByL2(map)` (consecutive columns grouped by service, for the colour bands: a column with a tagged and an untagged step takes the tagged one, and a column with no tagged step is “Outside CO”) · `validateMap(map, data)` (a list of problems, empty when fine). The helpers other than `render` only read data. Also available: `l2Name`, `l3Name`, `stepNumbers(map, l2)`, `formatSteps(numbers)` (“steps 22-24”, “steps 5, 6, 7, 14”), `glossify`, `raciChips`.

### Reading a map (service pages)

**The section opens and closes.** The heading is a button with a chevron: “Business process maps (5)” (the number of maps on that page). It is open every time a service page opens, including when you move from one service page to another. Closing it (click, Enter or Space) only lasts for the page you are on: it is not remembered, not stored, and a link to a map or a step always opens it. While closed, one line under the heading says “5 maps · <title of the map that would open>”. The same on a phone.

**Where maps appear.** A service page shows a “Business process maps” section for every map returned by `mapsForL2(code)`: the maps that belong to the service first, then the maps that pass through it. When there is more than one, one labelled **Map** dropdown at the top of the section lists each map title with its step count and switches between them (the address becomes `#l2-<code>/map-<mapId>`; it is a normal select, so keyboard and screen readers work, and picking a map starts at the whole journey). When the chosen map has `displayTitleNote`, a small “Title to be corrected” pill sits next to the dropdown (with the note as tooltip; also in the Admin map list), and the options say “title to be corrected”, so the two “Local (CPT Term)” maps can be told apart before opening one. With a single map there is no dropdown and the pill sits with the title. Services with no service-page record and no knowledge items (1.1.2, 1.1.6, 1.1.7, 1.1.9) show their maps, with the “Content not started” box and the request button underneath. Coverage values are not changed by maps, with one exception set by hand: 1.1.3 Capture & Monitor Orders is marked **Partial** (yellow dot) because process maps already cover it (`l2Pages["1.1.3"] = {coverage: "partial"}`; change it in Admin like any other service page). 3.1.1 keeps its existing simple process steps.

**Home service and linked services.** On the map's home service the map opens at Start. On a linked service the map opens in a **focused view**: when all of that service's steps fit the window at 80% or more, they are shown together (1.1.5 on the packed export CIP/CIF/CFR map shows steps 22, 23 and 24 with the End pill; 1.1.3 shows steps 2–5); when they do not (1.1.9 on the bulk vessel map: steps 5–7 and 14 are far apart), the map opens at 100% starting at the service's first step. The service's band is outlined, its steps highlighted and the other steps at about 55% (still connected, never hidden). There is no banner: the one view control and one status line below the map header say the rest (see “One view control”). Clicking the page's own chip shows only that part; clicking **Whole journey** goes back to this focused view.

**Map header.** The title exactly as stored (the “Title to be corrected” pill is next to the Map dropdown, or here when the page has only one map), the status, “RACI: Draft, to be confirmed” or “RACI: Confirmed”, “Detail level 3 of 4”, owner and approver (person buttons), “Note in playbook: …” (`mapNote`), and a “How this map was made” disclosure with the source sections, the sequence note and the home-service note.

**The drawing.** One continuous swimlane from Start to End:
- Lanes are rows in `laneOrder`, with the lane names pinned in a column on the left. Columns come from each step's `col`; row 1 sits under row 0 inside the same lane. Boxes are 136px wide and a column is only 22px wider (a wider gap appears only after a box whose outgoing arrow has a long label), so about 5–6 steps are in view at 1440px. Boxes and lanes grow to fit the text, which is shown exactly as stored (text stays 11–12px and is never cut off); a lane is only as tall as its tallest box needs. A long word such as “price/monthly/Quarterly” may break after a slash.
- A header row has one colour band per run of columns in the same service (“1.1.4 Fulfil Orders”, or “Outside CO”), with faint shading of the same colour behind those columns across all lanes. Each service always has the same colour (light and dark mode). A band too narrow for its full name shows just the service code (the full name stays in its tooltip). `phases` appear as a second, thinner header row.
- A step box has its number (top left), an amber dot when it has notes, the L3 code pill (top right, in the service colour; “Outside CO” when there is no L3), the text (in bold with the sub-text under it when there is a sub-text), and RACI chips. A dashed border means the step has a condition. A decision is a diamond.
- Arrows: same row = straight; same column = vertical; otherwise horizontal then vertical; `route: "down-then-across"` = vertical then horizontal. Labels (YES, NO, SURVEY DONE) sit near the start of the line. The drawing tries other routes before letting a line pass through a box; the tests check that none does on the 7 maps. The gap between columns widens when an arrow label is long.
- RACI chips show one chip per letter that has people (“C Cust”, “I Cust, Elite +3”) using `laneAbbreviations`: R blue, A purple, C amber, I grey, always with the letter. When the same role is both R and A on a step, the two chips become one indigo chip, “R/A CSS” (a role that is only R or only A keeps its own chip). The key and the phone list say the same. The **RACI on boxes** switch hides them. A key under the map lists only the short names used on that map.
- Glossary terms found as whole words in step text and notes get a dotted underline with the meaning on hover or tap. The words never change. All-capital terms match only in capitals (so “so” is not SO); a term such as CoA also matches COA; “GST / VAT” counts as two terms. A term needs a meaning in the glossary to be shown (RETA, DI and FD are not in the glossary yet; they will be underlined as soon as they are added).

**Moving around.** Drag to pan sideways, the ◀ ▶ buttons, or the arrow keys (Home and End too) when the map has focus. **Fit to screen** fits the map; **Actual size** goes back to 100% (text 11-12px). Clicking a step while zoomed out zooms in on it. An overview strip under the map has one segment per band in its colour and a frame for the visible part; click it to jump. Parts hidden by “Show only” are greyed out in the strip. Every step is a button, so Tab reaches it, and focusing a step scrolls it into view.

**One view control.** Inside “Business process maps”, from top to bottom: the **Map** dropdown, the map title with its status pills, owner and approver, then **one toolbar line**, **one status line**, the map, the key and the step panel. The toolbar line has the **View** chips on the left and the map tools on the right (◀ ▶, **Fit to screen**, **Actual size**, the **RACI on boxes** switch, and the **Expand** button at the far right, see “Expanded view”); it wraps onto a second line, tools right-aligned, when the window is too narrow for both. The old “Opened from … Show only … Show whole journey” banner, the “Showing … only” line and its link are gone, and the only control called “Whole journey” is the chip (the zoom buttons are “Fit to screen” and “Actual size”). The status line (`role=status`, `aria-live=polite`, one sentence) reads:
- home page, whole journey: “Whole journey · 24 steps”;
- linked page, whole journey: “Whole journey · steps 2–5 belong to 1.1.3 Capture & Monitor Orders (this page) and are highlighted”;
- a selection: “Showing steps 2–5 of 24”, with exact numbers when not one run (“Showing steps 5–7 and 14 of 14”).
On a linked page the chip of the page's own service carries a small “This page” tag (text, not only colour). Under 700px wide the chips show the code only (“1.1.3”); the name stays in the tooltip and the spoken label.

**Expanded view.** The **Expand** button (icon, aria-label “Expand the process map to full window”) at the far right of the toolbar opens the map in a full-window overlay on the same page. It is not the browser Fullscreen API and it does not navigate away.
- The overlay is `role="dialog"`, `aria-modal="true"`, labelled by the map title, fixed over the whole window (above the header and banner). Focus moves into it and stays inside (Tab and Shift+Tab cycle); **Esc** or the **×** button (“Close the expanded map”) closes it; the page behind cannot scroll.
- One compact top line (it wraps on narrow screens): the map title (cut with an ellipsis, full title as tooltip) with its status pill; the same **View** chips and map tools as on the page (scroll, Fit to screen, Actual size, RACI on boxes; from 1700px wide the chips also show the service names, below that the codes only, the names stay in the tooltip); **Open in new tab** (a plain link, `target="_blank" rel="noopener"`, to the same page and map with `/expanded`); and **Close**. Under it: the status line, the map using all the remaining width and height (it scrolls inside the overlay; the band header and lane names stay in view), the overview strip at the bottom, and the key.
- It opens on **Fit to screen** when the text would stay at least 11px (a zoom of 11/12 or more); otherwise on **Actual size**, centred on the selected step, or the first highlighted step on a linked page. Under 700px wide it shows the vertical step list, full screen, with the same chips.
- Clicking a step opens its panel: a **drawer on the right** (about 360px, with its own × button) from 1100px wide, a **bottom sheet** (at most half the height) on narrower screens. It shows exactly what the normal step panel shows, and stays closed until a step is clicked.
- Everything stays in step both ways: the chosen map, the View selection, the selected step and RACI on/off. When the overlay closes, the page's own map is updated to match, the page is back at the same scroll position and focus returns to the Expand button. The map is drawn once per open, not on every scroll.
- The link: `/expanded` is added at the end of the usual map links, for example `#l2-1.1.3/map-<mapId>/only-1.1.3/expanded` or `#map-<mapId>/<stepId>/expanded` (this one also opens that step's drawer). Opening such a link opens the service page with the map section open and the expanded view showing; closing removes `/expanded`. Developers: `KMMaps.render(el, map, {onExpand(ctl, button), fill: true, barHost: element})`; `onExpand` adds the button, `fill` makes the map fill its container and `barHost` draws the View chips and tools into another element (the Admin preview uses none of them, so it has no Expand button).

**Show only part of a map.** The View row is a row of toggle chips: **Whole journey** first, then one chip per service in that map's own bands, in journey order, with its code and name (and “Outside CO” when the map has steps with no service). The chips are built from `KMMaps.runsByL2(map)` (also `KMMaps.onlyChips(map)`), never from a fixed list: the packed export CIP/CIF/CFR map gets Outside CO, 1.1.3, 1.1.4, 1.1.5; the Local CPT map also gets 1.1.2 and 1.1.6; the bulk vessel map also gets 1.1.9. Pick one or more chips; **Whole journey** clears the selection (the default). With a selection:
- steps outside the chosen services are not drawn at all (not faded); lanes with nothing to show are hidden; the hidden columns close up; step numbers stay the original ones; only the chosen bands are shown; the overview strip greys out the rest;
- where the flow comes in from, or goes on to, a hidden step, a dashed pill with an arrow sits in the lane of the step it connects to: “‹ Step 1” before the first visible step, “Step 6 ›” after the last. Clicking a pill goes back to the whole journey with that step selected and in view;
- when the chosen steps are not next to each other (1.1.9 on the bulk vessel map: steps 5, 6, 7 and 14) the parts sit side by side with a thin dashed divider labelled “Steps 8–13 hidden” between them;
- the status line says what is shown: “Showing steps 2–5 of 24”;
- the step panel, RACI chips, notes and glossary underlines work as before on the visible steps. Choosing every chip is the same as Whole journey;
- on a phone the same chips sit above the list; the list shows only the chosen service sections, with “Steps 8–13 hidden” lines where parts are skipped.
The selection is part of the link: `#l2-<code>/map-<mapId>/only-<codes joined by +>`, for example `only-1.1.3` or `only-1.1.3+1.1.4` (`only-outside` is the Outside CO chip). Opening such a link restores the selection; a code the map does not have is ignored. Options for developers: `KMMaps.render(el, map, {only: ['1.1.3'], onOnly(list)})`, and `focusL2` is the service page the map was opened from (its chip gets the “This page” tag and the highlight), and `chips: false` hides the View row and the status line (the Admin preview does).

**Step panel** (below the map): the step number and text, lane, service and function with their full names, “Also relates to” (`alsoL3`), “Applies when” (`condition`), role description and Role / Job / Frequency (`sub`, `meta`), the answers of a decision, “Notes in playbook”, RACI with full role names, the glossary terms in the step, the linked knowledge items (a step's `items`, plus knowledge items whose new optional field `mapStep` is `"<mapId>/<stepId>"`), and **Copy link to this step**.

**Links.** `#l2-<code>/map-<mapId>/only-<codes>` opens a map with only those services shown (see above). `#map-<mapId>/<stepId>` opens the map's home service with that step selected and on screen; `#map-<mapId>` opens it at Start; `#l2-<code>/map-<mapId>` opens that map in the service view. Choosing a step on a home map updates the address to the `#map-…` form.

**Search.** Every map title (“Process map”) and every step (“Process step”, with the map title and service/function in the line under it) is searchable. A step result opens the map at that step and highlights it. For example “Booking Confirmation” finds packed export step 8.

**Phone width (under 700px).** The map becomes a vertical list: the service bands are section headings and each step is a card (number, lane, text, RACI chips, L3 pill, notes behind a “Notes” toggle). The step panel and the links are the same. Making the window wide again switches back to the swimlane.

### Process maps in Admin

**Menu item “Process maps”** (all accounts). Nobody sets permissions per map: the screen offers only what the account may do.

| Account | What it sees and can do |
|---|---|
| **Super admin (AdminPE)** | Every tower under “All towers”. Edit, create, delete, approve and confirm RACI for every map. The only account that changes the shared settings (roles per tower, short names, colours of services) and reviews new roles. |
| **Tower head** | Own tower under “Your tower”, other towers under “Other towers” with a lock (read only). Edit, create, delete, approve (“Approve and publish”, “Send back with a note”) and confirm RACI for maps of their own tower. Maps waiting for approval appear in the existing “Waiting for approval” pop-up and the bell. |
| **Tower editor** | Edit and create maps of their own tower as drafts, draft the RACI, and use **Send for approval**. Cannot approve, confirm RACI, delete or change settings. |
| **Any account, other tower** | Opens the map read only, with “You can view this map. <tower> admins edit it.” and **Suggest a change** (the content-request email to the map owner). Can view versions but not restore them. |

Publishing follows the existing “Who can publish” setting. Settings that only AdminPE can change are shown to everyone else as plain text marked “Set by AdminPE”, not as greyed-out controls.

**The list.** Each row has the map title, its tower and a plain status: “Live on the site”, “Your changes, not live yet”, “Waiting for <approver> to approve”, or “Sent back: <note>”. This maps onto the usual Draft / In review / Approved statuses and the unpublished-changes logic: a map that has not changed since it was published is “Live on the site” whatever its status label. **New map** opens an empty editor.

**The editor.** Tabs on top, a live preview of your working copy underneath (the whole journey, the selected step highlighted), and checks at the bottom.
- **Steps:** the step list and a form for the selected step: text (kept exactly as typed), lane, step or yes/no decision, next steps (a decision has “Yes goes to” and “No goes to”, where No can be End), L3 and “also relates to” (pickers of the tower's functions), condition, notes (one per line), role description, Role / Job / Frequency, linked knowledge items (the tower's items) and position (column and row, with move left and right). **Add step after**, **Move up**, **Move down** and **Delete step**. Deleting a step re-points the arrows that went into it to its next step. Step ids are never reused, even after a delete.
- **RACI:** steps × roles (the map's lanes plus any extra role). Click a box to cycle blank → R → A → C → I → “R and A” → blank, or press R, A, C or I on a focused box. **Confirm RACI** (tower head and AdminPE) sets RACI to Confirmed; any RACI change after that puts it back to Draft.
- **Lanes and roles:** the lane order (move up, move down, remove a lane that has no steps) and a search box to add a lane. Typing filters the tower's role list; the arrow keys and Enter pick; when nothing matches, “Add ‘<text>’ as a new role”. Anyone who can edit the map may add a new role. It is added to the tower's list for everyone and recorded in `processMapSettings.newRoles` (role, tower, who, when).
- **Map details:** title, home service, playbook note, source sections, an optional source file name and link, title note, owner, approver, last reviewed. The detail level is suggested from what the map has (1 step list, 2 with decisions, 3 with notes, 4 with confirmed RACI) and can be overridden.

**Checks** (always visible at the bottom): the `KMMaps.validateMap` problems in plain words plus: every step needs exactly one Accountable role; no two steps may sit in the same place. “Ready: every step has text, a lane and one Accountable” when all is well. Problems block **Send for approval**, **Approve and publish** and **Confirm RACI**, not saving.

**The main button fits the person.** Tower editor: **Send for approval** (status In review; the approver sees it under “Waiting for approval”). Tower head or AdminPE: **Approve and publish** (sets Approved with their name and today's date, then opens the Publish dialog); for an editor's waiting changes also **Send back with a note** (the map returns to Draft and the editor sees the note). Secondary buttons: **Preview on site**, **Discard my changes** (this map only, back to the live version), **Versions**, and (head and AdminPE) **Delete this map**. Editing an Approved map puts it back to Draft.

**Safety nets.**
- Every change is saved to the working draft at once (“Saved automatically 10:42”) and logged in the change log: one entry per saved change (for example “Step 6 text edited”), tower and section “Process maps”.
- **Undo** and **Redo** in the editor header, with the number of steps available, and Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z (they also work inside text boxes and always mean the editor's undo). They cover text, lanes, RACI clicks, moves, adds and deletes. Typing in one field counts as one undo step.
- **What changed** compares your working copy with the live version, step by step (text edited, lane moved, step added or deleted, RACI changed, L3 changed, arrows changed…). The approver sees the same list.
- **Versions:** when a changed map is published, the previous version is kept in the map (`version`, `versions`, newest five), and **Restore** puts a version back into the working copy as a Draft (it can be undone).

**Settings › Process map settings.** AdminPE edits the roles of each tower, the short names and the colour of each service, and reviews **New roles to review** with **Keep** or **Merge into <existing role>** (merging renames that lane and RACI role in every map). Everyone else sees the same information as plain text marked “Set by AdminPE”.

**New optional step fields** (written by the Excel import and shown in the step panel): `system` and `documents` (plain text).

**New optional map fields** written by the editor: `approvedBy`, `approvedByName`, `approvedAt`, `sentBack` (`{note, by, at}`), `raciConfirmed` (`{by, at}`), `extraRoles`, `detailAuto` (`false` when the detail level was set by hand), `stepSeq` (the highest step number ever used), `version` and `versions`. `processMapSettings.l2Colors` holds the colour chosen for a service.

### New map setup, upload and Excel (Admin)

**New map** opens a five-step setup with the live preview under it: 1 Basics, 2 Who is involved, 3 Steps, 4 RACI, 5 Review and publish. Back and Next move between steps; Next checks the current step and shows a short message if something is missing (1: name and home service; 2: at least one role; 3: at least one step, every step with text and a lane). Undo and Redo cover all five steps, and the draft is saved after every change (an unfinished new map can be opened again from the list and resumes at step 1). “Open the full editor instead” skips the setup.

- **Nothing is created until you do something.** Opening New map does not add a map, an unpublished change or a change-log entry. The draft is only kept once you type a name, upload a file or add a step. Leaving the setup (Back to the list, another screen) without doing any of these leaves nothing behind, and the number of maps does not change.
- **Basics.** “Start from scratch” or “Upload an existing workflow”, the map name, the tower (locked text for a tower editor or head; AdminPE picks it) and the home service (L2). The map also appears on other service pages by itself, from the L3 tagged on each step.
- **Who is involved.** The same role search box as the editor. The chosen roles are the lanes, in this order.
- **Steps.** Paste steps one per line (“Add these steps”) or add them one by one. Each step has text, lane, type (step or yes/no decision; a decision has “If No, go to”, and Yes goes to the next step) and L3. A lane is guessed from how the step starts (“CSS create …” gives CSS), and a step with no lane shows a red “Pick a lane”. “Start over” clears the steps and can be undone.
- **RACI.** Drafted with an A (and R) for whoever does each step. It can be skipped; the map keeps `raciStatus: "Draft"`.
- **Review and publish.** A plain summary, the checks, then “Send for approval” (editor) or “Approve and publish” (approver), and “Save as draft”.
- The preview is split into parts of six steps so that it stays readable as the map grows. Arrows between parts are not drawn in the preview (the site draws the whole map).

**Upload.** `.xlsx`, `.xls`, `.csv` and `.txt` are read in the browser (Excel and CSV with SheetJS from `lib/`). The header row is found in the first ten rows and columns are matched by name, ignoring case: Step / Step text / Process / Activity / Description (text); Lane / Role / Who / PIC / Owner / Responsible (lane); Step ID; Next step(s); Branch label; Decision; Notes; System; Documents; L3; R, A, C, I. Without a header row the first column is the step text and the second the lane. A text file is one step per line (list numbers and dashes are dropped). With no lane column, or an empty lane cell, the lane is guessed from how the step starts, using the tower’s role list and short names; otherwise the step is left for “Pick a lane”. A lane named in the file that is not on the tower list is kept and added as a new role for AdminPE to review. After reading, the page says “Drafted from <file>: N steps, M roles, K need a lane” with a “Review the steps” button.
- **PDFs and images are not read.** The page explains that this needs an AI reading service that IT would provide, offers the Excel template, and “See an example”, which loads the Customer Operations packed export map as a clearly labelled “DEMO DRAFT”. Visio (`.vsdx`) files are not read either.
- **Rules.** An upload is an **import, not an attachment**: there is no option to attach a file as the map, and the file never replaces the drawing. The original file name can be kept as `sourceFile`, and the reader page shows it as a small “Source: <file name>” line under the map (a link only if `sourceFile.link` is filled in; it never goes through `document.html`). Every imported step gets its own permanent step id (`step-N`, never reused). A newer version of a file updates the map; it does not replace it. A map cannot be sent for approval, approved or published unless it has at least one step with text and a lane; publishing leaves such a map out (it stays in the draft, and the Publish dialog says so).
- **Anything read by a future AI service must land as editable draft steps in this same import path, never be published directly.** It must go through the setup, be reviewed by a person and follow the normal approval, like any other upload.

**Excel template.** “Download Excel template” on the Process maps list gives a workbook with a “Steps” sheet (columns Step ID, Step text, Lane, Next step(s), Branch label, Decision, L3, Notes, System, Documents, R, A, C, I) holding four example rows from the packed export map exactly as written, and a “How to fill this in” sheet (only Step text and Lane are required).

**Export and newer version.** In the editor, “Download this map as Excel” writes the same columns with the Step IDs filled. “Upload a newer version” reads a file and shows “What would change” (steps added, text changed, lane moved, RACI changed when the file has R/A/C/I columns, steps removed, and changes to L3, notes, system and documents). Steps are matched by Step ID, or without one by exact text and then by position. The admin ticks the changes to accept; they are applied as one undoable change, step ids are kept so links never break, and arrows are not changed.

### Checks

`index.html` checks the maps when it loads and writes any problem to the browser console as a `[km-data]` warning (the same way as the other data). It warns about: a duplicate map id; a duplicate or badly formed step id (`step-N`); an edge that points to a step that does not exist; a step lane that is not in `laneOrder`; an L3 or alsoL3 code that is not in the taxonomy; an unknown home L2; a decision with no outgoing edge; a step with a RACI that does not have exactly one A; and missing required fields or unknown status, type or route values. The 7 pilot maps give no warnings.

### Open questions for CO

These come from reading the playbook Excel and are for Customer Operations to answer. Nothing below blocks the maps; each one is a placement or a reading that is shown as it stands.

- **Manage Pricing:** there is no pricing L2 in the CO taxonomy, so the map is placed under 1.1.2 for now.
- **Insurance Claim:** should it sit under 1.1.7.4 or 1.1.4.4?
- **Where 1.1.3 ends and 1.1.4 begins:** sales order creation is tagged 1.1.3.
- **Bulk vessel flow** sits under a repeated “Local (CPT Term)” title in the Excel, so two maps share one title (the bulk vessel map carries a “Title to be corrected” note).
- **Manage Pricing, the NO line:** the NO line from “AM Approves Price Discrepancy?” is not attached in the Excel; manual pricing ends at “CSS update price to GSAP Sales Contract or Sales Order”.
- **Step order** was taken from rows and arrows where the Excel has no connector lines.
- **All RACI is a draft** from the step wording (see `raciRule`), to be confirmed by CO.

## KPI & Dashboard

`kpi.html` is the fifth tab. It lists two kinds of file and opens them on the page, so nobody leaves the Knowledge Centre to read a report.

**All the files here are samples with made-up numbers** (every page says “SAMPLE – DUMMY DATA”). Replace them with the real files before launch. Real KPI reports are confidential.

### What the reader sees

- **Browse (left, above the viewer on a phone).** Level 1 chooses **Dashboards** or **KPI reports**, level 2 the tower (CO, C&P, F&A, HR), level 3 the files. **‹ Back** goes up one level. A search, Month or Year replaces Browse with the results, and **✕ Clear search** brings it back.
- **Dashboards.** *Excel*: a grid with the sheet tabs, sticky header row, **Download** (saves the `.xlsx`). *Power BI*: a mock-up drawn on the page (cards, bar, line and table visuals) with a **Company** slicer (All, APS, ACE, AMS) and page tabs. It is not a live Power BI report.
- **KPI reports.** The monthly performance review as a PDF, one series per tower. A **Period** drop-down picks the month (the newest says “(latest)”); an older month shows a yellow “earlier month” note. The PDF has zoom, **Fit width**, “Page x of y” and **Download**.
- **Restricted reports** (HR June and July in the samples) show a lock panel with a **Request access** button. The button is a placeholder for now: it only shows a message (“in CASS Connect this sends an access request to the file owner”) and sends nothing. They are found by name only, never by their text.
- **Links.** `kpi.html?report=<id>` opens one file, for example `kpi.html?report=kpi-co-2026-11` or `kpi.html?report=dash-co-order-to-invoice-tracker`.

### Search

One box above Browse, plus **Month** and **Year** filters (they apply to KPI reports; a dashboard drops out of a month or year search unless the search says dashboard, Excel or Power BI). Words it understands: a tower (`co`, `c&p`, `cp`, `f&a`, `fa`, `hr`, or its name), a month (`november`, `nov`, `sept`), a year (`2026`), `dashboard`, `excel`, `power bi`, `pbi`, `mpr`, and any other word found inside the files' text. Rules:

- Every word must be found. If no file has them all, files with some of them are shown, with a note saying so.
- Words match inside longer words; one- and two-letter words must be whole words. Numbers match whole numbers only (`41` does not find `1241`; `12480` finds `12,480`).
- A result shows where it was found (the page, sheet or visual) and a highlighted snippet; opening it jumps there.

### Where the data is

A new top-level key **`kpiFiles`** in `km-data.js` (28 sample entries). It is a list; every entry has `id`, `kind`, `tower` (`"1"` to `"4"`), `name`, `format`, plus:

| Kind | Fields |
|---|---|
| `"mpr"` (a KPI report) | `series` (`co-mpr`, `cp-mpr`, `fa-mpr`, `hr-mpr`), `year`, `month`, `period` (“Nov 2026”), `updated`, `file` (`kpi/co-2026-11.pdf`), `pages` (the text of each page, used only for search), and `restricted: true` for a locked report (no `file`, `pages` is empty). |
| `"dashboard"`, `format: "Excel"` | `file` (`dash/<name>.xlsx`, read from `dash/workbooks.js`), `updated`, `pageLabels` (sheet names) and `pages` (the text of each sheet, for search). |
| `"dashboard"`, `format: "Power BI"` | `refreshed`, `pbi` (the slicer, and the pages with their visuals and the numbers per company), `pageLabels`, `pages`. |

Report names read “11. [CO] Monthly Performance Review - Nov 2026” (two-digit month, tower in brackets), so the Period list sorts by month.

**Admin publishes `kpiFiles` with the rest of `km-data.js` and keeps it unchanged.** There is no Admin screen for it yet: the entries are made by the scripts below, and a draft saved before this page existed picks them up from the published file.

### Adding real files

1. Put the PDF in `kpi/` (use the name pattern `co-2026-12.pdf`) and add its entry to `kpiFiles`, with the page text in `pages`. For an Excel dashboard, add the `.xlsx` to `dash/workbooks.js` and an entry the same way.
2. `tools/add_kpifiles.py` builds and inserts `kpiFiles` for the sample set (it can be run again safely, and it joins words that the PDF text extraction split, such as “T arget”). `tools/make_kpi_samples.py` and `tools/make_dashboard_samples.py` make the sample PDFs and workbooks (they need Python 3 with matplotlib and openpyxl). Use them as a pattern, not for real data.
3. Remove the sample PDFs and entries you do not need, run `bash tests/run-all.sh` (the `kpi.test.js` checks name the sample files and counts, so update those too), and publish.

### Things to know

- Reading a PDF or Excel file needs nothing but the folder: pdf.js and SheetJS (`lib/xlsx.full.min.js`) are in `lib/`. No server and no internet are needed.
- The HR June and July sample PDFs are still in `kpi/` although both reports are marked restricted. Delete them if the real ones should not sit in the folder.
- A restricted report is only hidden by the page, like “Require access” items elsewhere (see “Be honest about what this protects”): keep real restricted files out of the shared folder.

## Tests

`tests/` (next to this folder, not inside it) holds the browser tests. Run them with `bash tests/run-all.sh` (needs Node, Python 3 and the `playwright` npm package). `maps-show-only.test.js` covers the denser map columns, the focused view, the “R/A” chip, the collapsible section, the View chips, status line and links, the Map dropdown, the Expanded view, and a New map that is only kept once something is typed. `maps-create.test.js` covers the New map setup, upload import, the Excel template, export and “Upload a newer version” (small input files are in `tests/fixtures/`). `maps-data.test.js` covers the process map data, the `km-maps.js` helpers and the console checks. `kpi.test.js` covers the KPI & Dashboard page (Browse, the PDF, Excel and Power BI viewers, restricted reports, search, light and dark mode, the phone layout) and that Admin Publish keeps `kpiFiles`. `popups.test.js` covers the welcome pop-up, page guides, common questions and card styling; `smoke.test.js` checks the reader pages, search, service pages, Academy, the main Admin flows and publishing. They start their own small web server and do not change any file of the site.

## Notes

- People, contact details and dates in this pilot are fictional samples (the `cass-example.co.id` email domain is deliberately fake). Admins replace them with real staff.
- The glossary tower tags are a first draft for the tower heads to confirm.

### Page headers

Every page starts the same way: a small blue label, then the big title. Home says “Find what you need”, the Academy “Your first 12 weeks”, the People directory “Who to ask”, and a week or test page “New Joiner Academy”. A service page shows “Service · <area name>” above its title (for example “Service · Order to Cash (O2C)”), and the Glossary, search results and document pages have their own short label. No extra description lines were added, because the pages were made shorter on purpose.

### Top tab bar

Under the dark logo bar, every reader page has a white tab bar: **Knowledge Centre, Glossary, New Joiner Academy, People directory, KPI & Dashboard**. The tab of the page you are on is underlined. **Admin login** stays at the right end of the same bar, with the “?” help button next to it. On a phone the tabs scroll sideways and Admin login stays in view. The bar's styles are in `km-nav.css`, so keep that file next to the pages.

### Service Taxonomy (drill-down list)

The box on the left of the Knowledge Centre shows one level at a time: the four towers, then the areas inside the tower you pick, then its services. **‹ Back** goes up one level. When you open a service page, the box shows the area that service belongs to, with the service highlighted. The filter box above the list searches all services at once. The coloured dots show Covered, Partial or Not started.

### Glossary

All glossary terms live on `glossary.html`, and nowhere else in the Knowledge Centre (the glossary box on the home page and the glossary view inside the Knowledge Centre were removed). The terms are still edited in Admin › Glossary. A glossary hit in the Knowledge Centre search opens the glossary page at that term.
