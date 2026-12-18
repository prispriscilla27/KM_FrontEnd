#!/usr/bin/env python3
"""Adds the top-level key "kpiFiles" to CASS-KM/km-data.js (28 entries: 24 Monthly Performance Reviews + 4 dashboards).

    python3 tools/add_kpifiles.py            build kpiFiles and write it into km-data.js, then check it
    python3 tools/add_kpifiles.py --check    only check what is in km-data.js now

What it reads:   CASS-KM/kpi/*.pdf (text of each page, with pypdf), CASS-KM/dash/workbooks.js (text of each sheet),
                 and the Power BI mockup data from tools/make_dashboard_samples.py.
What it writes:  ONE block, "kpiFiles", inserted as the FIRST key of window.KM_DATA, directly after the opening brace.
                 Nothing else in km-data.js is touched (not one existing line changes), so the change shows up as added lines only.
                 Running it again replaces that block, so it is safe to repeat.
Everything is made-up sample data.
"""
import datetime as dt
import json
import random
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True                       # no tools/__pycache__
sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_dashboard_samples as dash                # noqa: E402  (Excel text, Power BI data)
from pypdf import PdfReader                          # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "CASS-KM" / "km-data.js"
KPI = ROOT / "CASS-KM" / "kpi"
YEAR = 2026
MONTH_NUM = [6, 7, 8, 9, 10, 11]
MON = {6: "Jun", 7: "Jul", 8: "Aug", 9: "Sep", 10: "Oct", 11: "Nov"}
# series code, tower code, the label in the name, file prefix, format
SERIES = [("co", "1", "CO", "PDF"), ("cp", "2", "C&P", "PDF"), ("fa", "3", "F&A", "PowerPoint"), ("hr", "4", "HR", "PDF")]
RESTRICTED = {("hr", 6), ("hr", 7)}                  # HR Jun and Jul: no file, not searchable
OPEN, CLOSE = '  "kpiFiles": [', "\n  ],\n"


def upload_date(key, month):
    """A weekday in the first two weeks of the NEXT month (the review is uploaded after the month ends)."""
    rng = random.Random(f"kpi-upload-{key}-{month}")
    ny, nm = (YEAR, month + 1) if month < 12 else (YEAR + 1, 1)
    while True:
        d = dt.date(ny, nm, rng.randint(1, 14))
        if d.weekday() < 5:
            return d.isoformat()

def clean(text):
    """pypdf reads the kerned pair "Ta" as "T a" (so "Target" becomes "T arget"): join a lone capital T to the lowercase letters after it."""
    return re.sub(r"\bT (?=[a-z]{2,})", "T", (text or "").strip())

def reports():
    out = []
    for key, tower, label, fmt in SERIES:
        for m in MONTH_NUM:
            e = {"id": f"kpi-{key}-{YEAR}-{m:02d}", "kind": "mpr", "series": f"{key}-mpr", "tower": tower, "year": YEAR, "month": m,
                 "period": f"{MON[m]} {YEAR}", "name": f"{m:02d}. [{label}] Monthly Performance Review - {MON[m]} {YEAR}",
                 "updated": upload_date(key, m), "format": fmt}
            if (key, m) in RESTRICTED:
                e["restricted"] = True
                e["pages"] = []                      # restricted: the text must not be searchable either
            else:
                e["file"] = f"kpi/{key}-{YEAR}-{m:02d}.pdf"
                e["pages"] = [clean(p.extract_text()) for p in PdfReader(str(KPI / f"{key}-{YEAR}-{m:02d}.pdf")).pages]
            out.append(e)
    return out

def dashboards():
    books = dash.load_workbooks_js()
    out = []
    for key, tower, name, updated in ((dash.CO_KEY, "1", dash.CO_NAME, "2026-12-11"), (dash.CP_KEY, "2", dash.CP_NAME, "2026-12-15")):
        labels, texts = dash.sheet_pages(books[key])
        out.append({"id": "dash-" + Path(key).stem, "kind": "dashboard", "tower": tower, "name": name, "format": "Excel", "updated": updated,
                    "file": key, "pageLabels": labels, "pages": texts})
    for m in dash.pbi_models():
        out.append({"id": m["id"], "kind": "dashboard", "tower": m["tower"], "name": m["name"], "format": "Power BI", "refreshed": dash.REFRESHED,
                    "pbi": m["pbi"], "pageLabels": [p["name"] for p in m["pbi"]["pages"]], "pages": dash.pbi_text(m["name"], m["pbi"])})
    return out

def block():
    body = json.dumps(reports() + dashboards(), indent=2, ensure_ascii=False)
    return OPEN + "\n" + "\n".join("  " + l for l in body.split("\n")[1:-1]) + CLOSE

def splice():
    t = DATA.read_text(encoding="utf-8")
    head = "window.KM_DATA = {\n"
    i = t.index(head) + len(head)
    if t[i:].startswith(OPEN):                       # run before: drop the old block, keep everything else
        j = t.index(CLOSE, i) + len(CLOSE)
        t = t[:i] + t[j:]
    DATA.write_text(t[:i] + block() + t[i:], encoding="utf-8")

def load():
    t = DATA.read_text(encoding="utf-8")
    return json.loads(t[t.index("{", t.index("window.KM_DATA")): t.rindex("}") + 1])

def check():
    bad = []
    D = load()
    K = D.get("kpiFiles")
    if not isinstance(K, list) or len(K) != 28:
        return [f"kpiFiles has {len(K) if isinstance(K, list) else K!r} entries, expected 28"]
    if len({e["id"] for e in K}) != 28:
        bad.append("ids are not unique")
    mpr = [e for e in K if e["kind"] == "mpr"]
    das = [e for e in K if e["kind"] == "dashboard"]
    if (len(mpr), len(das)) != (24, 4):
        bad.append(f"{len(mpr)} reports and {len(das)} dashboards")
    label = {"1": "CO", "2": "C&P", "3": "F&A", "4": "HR"}
    for e in mpr:
        key, m = e["series"][:2], e["month"]
        want = f"{m:02d}. [{label[e['tower']]}] Monthly Performance Review - {MON[m]} {YEAR}"
        if e["name"] != want or e["period"] != f"{MON[m]} {YEAR}" or e["id"] != f"kpi-{key}-{YEAR}-{m:02d}" or e["series"] != f"{key}-mpr":
            bad.append(f"{e['id']}: name / period / id / series")
        up = dt.date.fromisoformat(e["updated"])
        if not (up.year, up.month) == ((YEAR, m + 1)) or not 1 <= up.day <= 14:
            bad.append(f"{e['id']}: updated {e['updated']} is not in the first two weeks of the next month")
        if e["format"] != ("PowerPoint" if key == "fa" else "PDF"):
            bad.append(f"{e['id']}: format {e['format']}")
        if (key, m) in RESTRICTED:
            if e.get("restricted") is not True or "file" in e or e["pages"] != []:
                bad.append(f"{e['id']}: restricted entry is wrong")
        else:
            f = ROOT / "CASS-KM" / e["file"]
            n = len(PdfReader(str(f)).pages)
            if "restricted" in e or e["file"] != f"kpi/{key}-{YEAR}-{m:02d}.pdf" or len(e["pages"]) != n or not all("SAMPLE – DUMMY DATA" in p for p in e["pages"]):
                bad.append(f"{e['id']}: file / pages")
    if any(re.search(r"\bT [a-z]{2,}", p) for e in K for p in e["pages"]):
        bad.append("a page still has a split word such as 'T arget'")
    if sorted(e["series"] for e in mpr if True).count("hr-mpr") != 6:
        bad.append("series counts")
    names = [e["name"] for e in das]
    if names != [dash.CO_NAME, dash.CP_NAME, "[CO] Invoice Submission Dashboard", "[C&P] PO Process Monitoring"]:
        bad.append(f"dashboard names {names}")
    for e in das:
        if ("file" in e) == ("pbi" in e) or len(e["pages"]) != len(e["pageLabels"]) or not all(e["pages"]):
            bad.append(f"{e['id']}: file/pbi or pages")
        if e["format"] == "Excel" and ("updated" not in e or e["file"] not in dash.load_workbooks_js()):
            bad.append(f"{e['id']}: Excel entry")
        if e["format"] == "Power BI" and e.get("refreshed") != "2026-12-18":
            bad.append(f"{e['id']}: refreshed")
    return bad

if __name__ == "__main__":
    if "--check" not in sys.argv:
        splice()
        print(f"wrote kpiFiles into {DATA} ({DATA.stat().st_size / 1024:.0f} KB now)")
    bad = check()
    print("kpiFiles check: 28 entries (24 reports + 4 dashboards), names, dates, files, pages all fine" if not bad else "PROBLEMS:\n  " + "\n  ".join(bad))
    sys.exit(1 if bad else 0)
