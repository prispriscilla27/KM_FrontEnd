# Browser tests

`bash tests/run-all.sh` runs every test against the site in `CASS-KM/`.

Needs Node, Python 3 and the `playwright` npm package (global or in `NODE_PATH`; Chromium must be installed for it).
The tests start a local web server on port 8790 (`KM_PORT` changes it) and do not modify any site file.

- `popups.test.js`: welcome pop-up, page guides (once per page, 12 hours, close, “?”), common questions (max 3), card styling, and the Super admin settings that control them.
- `people.test.js`: People directory, profile and email links, “Request this content” (goes to the right person), the colour palette, and the matching Admin settings.
- `academy.test.js`: the Academy progress timeline and the month dropdowns.
- `nav.test.js`: the top tab bar (with Admin login), the separate Glossary page, and the drill-down Service Taxonomy list.
- `maps-data.test.js`: the 7 CO process maps in km-data.js (text equal to the seed), the km-maps.js helpers, the validate() warnings, and admin keeping the new data.
- `maps-reader.test.js`: the process map on service pages: where maps appear, linked services, header, the drawing, moving around, RACI chips, step panel, deep links, search, glossary and the phone list.
- `maps-admin.test.js`: Admin › Process maps: the list, the editor, permissions for each account type, undo and redo, RACI, lanes and the role search box, approvals, versions and settings.
- `maps-create.test.js`: Admin › New map: the five-step setup, role search, checks, live preview, upload import (CSV with and without a header, text, Excel built in the test, PDF), the Excel template, export, “Upload a newer version”, and the reader’s “Source” line. Small input files are in `tests/fixtures/`.
- `maps-show-only.test.js`: denser map columns, the focused view from a linked service page, one “R/A” chip, “Title to be corrected” on map buttons (site and Admin), the collapsible “Business process maps” section, the “Show only” chips (pills, dividers, links, phone list), and a New map that is only kept once something is typed, uploaded or added.
- `send.test.js`: the Admin “Send to Claude to publish” button (database mocked), with and without the viewer.
- `smoke.test.js`: reader pages, search, service pages, Academy, phone width, Admin login and lock, items and versions, other Admin sections, publishing.
- `helpers.js`: shared code. By default the pop-ups are marked as seen so they do not cover the pages under test.
