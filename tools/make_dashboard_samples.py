#!/usr/bin/env python3
"""Creates the SAMPLE dashboard files for the KPI & Dashboard page. EVERYTHING here is made up.

    python3 tools/make_dashboard_samples.py            write CASS-KM/dash/workbooks.js, then check it
    python3 tools/make_dashboard_samples.py --verify   only check the existing file

1. Two Excel workbooks (openpyxl), saved as base64 into ONE script, CASS-KM/dash/workbooks.js:
       window.KM_XLSX = { "dash/co-order-to-invoice-tracker.xlsx": "<base64>", "dash/cp-supplier-performance-tracker.xlsx": "<base64>" };
   (Some hosts cannot serve .xlsx files, so the page reads them from this script with lib/xlsx.full.min.js.)
2. Two Power BI dashboard mockups, kept as data (no file): pbi_models(). tools/add_kpifiles.py puts them into km-data.js.

The workbooks contain plain values (no formulas), so every reader, including SheetJS, sees the numbers. The files are reproducible:
fixed seeds, fixed dates inside the .xlsx, same script = same bytes.
"""
import base64
import datetime as dt
import io
import random
import sys
import zipfile
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "CASS-KM" / "dash" / "workbooks.js"
CO_KEY, CP_KEY = "dash/co-order-to-invoice-tracker.xlsx", "dash/cp-supplier-performance-tracker.xlsx"
CO_NAME, CP_NAME = "[CO] Order to Invoice Tracker", "[C&P] Supplier Performance Tracker"
STAMP = "SAMPLE – DUMMY DATA"
NAVY, RED = "0F2342", "C62828"
MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"]
DATE_FMT, PCT, VAR, DEC1, INT = "DD MMM YYYY", "0.0%", "+0.0%;-0.0%;0.0%", "0.0", "#,##0"


# ---------------------------------------------------------------------------------------------------------------------------------
# workbook helpers
# ---------------------------------------------------------------------------------------------------------------------------------
def add_bd(d, n):
    """d plus n working days (Mon-Fri)."""
    while n > 0:
        d += dt.timedelta(days=1)
        if d.weekday() < 5:
            n -= 1
    return d

def weekday_between(rng, a, b):
    while True:
        d = a + dt.timedelta(days=rng.randint(0, (b - a).days))
        if d.weekday() < 5:
            return d

def write_table(ws, header_row, headers, rows, formats, widths):
    """Dark navy header row, frozen under it; then the rows. formats: one number format (or None) per column."""
    for c, h in enumerate(headers, 1):
        cell = ws.cell(header_row, c, h)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", start_color=NAVY, end_color=NAVY)
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    ws.row_dimensions[header_row].height = 32
    for r, row in enumerate(rows, header_row + 1):
        for c, v in enumerate(row, 1):
            cell = ws.cell(r, c, v)
            if formats[c - 1] and v is not None:
                cell.number_format = formats[c - 1]
    for c, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(c)].width = w
    ws.freeze_panes = ws.cell(header_row + 1, 1)

def stamp(ws, text):
    ws["A1"] = text
    ws["A1"].font = Font(bold=True, color=RED, size=12)

def to_bytes(wb):
    """Save, then rewrite the zip with a fixed timestamp so the same data always gives the same file."""
    wb.properties.creator = "CASS Knowledge Centre (sample data)"
    wb.properties.created = wb.properties.modified = dt.datetime(2026, 12, 1, 9, 0, 0)
    wb.properties.title = f"{STAMP}"
    buf = io.BytesIO()
    wb.save(buf)
    src = zipfile.ZipFile(io.BytesIO(buf.getvalue()))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for info in src.infolist():
            zi = zipfile.ZipInfo(info.filename, date_time=(2026, 12, 1, 9, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = info.external_attr
            z.writestr(zi, src.read(info.filename))
    return out.getvalue()


# ---------------------------------------------------------------------------------------------------------------------------------
# [CO] Order to Invoice Tracker
# ---------------------------------------------------------------------------------------------------------------------------------
def build_co():
    wb = Workbook()
    ws = wb.active
    ws.title = "Summary"
    stamp(ws, f"{STAMP} · {CO_NAME}")
    orders = [118, 124, 131, 129, 138, 142]
    invoiced = [112, 119, 127, 126, 136, 141]
    within3 = [69, 76, 86, 90, 104, 116]                 # invoices issued within 3 days of the order (count)
    lead = [3.1, 3.0, 2.9, 2.8, 2.6, 2.4]                # the same trend as the CO Monthly Performance Review
    acc = [0.952, 0.958, 0.960, 0.965, 0.979, 0.987]
    rows = [[f"{m} 2026", orders[i], invoiced[i], lead[i], within3[i], acc[i]] for i, m in enumerate(MONTHS)]
    write_table(ws, 3, ["Month", "Orders", "Invoiced", "Avg lead time (days)", "Invoiced within 3 days", "Billing creation accuracy"], rows,
                [None, INT, INT, DEC1, INT, PCT], [14, 11, 11, 20, 22, 26])

    ws2 = wb.create_sheet("Orders")
    rng = random.Random(2601)
    dates = sorted(weekday_between(rng, dt.date(2026, 6, 1), dt.date(2026, 11, 27)) for _ in range(40))
    customers = [f"Customer {c}" for c in "ABCDE"]
    companies = ["APS"] * 19 + ["ACE"] * 13 + ["AMS"] * 8
    rng.shuffle(companies)
    incoterms = ["EXW", "FCA", "FOB", "CIF", "DAP", "DDP"]
    no, rows = 10400, []
    for i, od in enumerate(dates):
        no += rng.randint(11, 97)
        gi = add_bd(od, rng.choice([0, 1, 1, 2]))
        inv = add_bd(gi, rng.choice([0, 0, 1, 1, 2]))
        lead_days, status = (inv - od).days, None
        status = "Invoiced" if lead_days <= 3 else "Invoiced late"
        if i >= 36:                                       # the newest orders are still open
            if i == 39:
                gi, inv, lead_days, status = None, None, None, "On hold"
            else:
                inv, lead_days, status = None, None, "Open"
        rows.append([f"SO-26{no:05d}", rng.choice(customers), companies[i], rng.choice(incoterms), od, gi, inv, lead_days, status])
    write_table(ws2, 1, ["Order no.", "Customer", "Company", "Incoterm", "Order date", "Goods issue", "Invoice date", "Lead time (days)", "Status"], rows,
                [None, None, None, None, DATE_FMT, DATE_FMT, DATE_FMT, INT, None], [14, 14, 11, 10, 14, 14, 14, 17, 15])
    ws2.auto_filter.ref = f"A1:I{len(rows) + 1}"
    return to_bytes(wb)


# ---------------------------------------------------------------------------------------------------------------------------------
# [C&P] Supplier Performance Tracker
# ---------------------------------------------------------------------------------------------------------------------------------
SUPPLIERS = [   # name, category, on-time %, quality pass %, price variance % (+ = dearer than contract)
    ("Supplier 01", "Raw materials", 98.5, 99.2, -0.8), ("Supplier 02", "Packaging", 96.0, 98.0, 0.5),
    ("Supplier 03", "Chemicals", 94.2, 97.1, 1.2), ("Supplier 04", "Logistics", 92.8, 96.4, 2.1),
    ("Supplier 05", "MRO", 91.0, 95.0, 1.8), ("Supplier 06", "IT services", 95.5, 93.8, 3.0),
    ("Supplier 07", "Raw materials", 89.4, 94.9, -1.5), ("Supplier 08", "Packaging", 93.1, 98.6, 0.0),
    ("Supplier 09", "Chemicals", 85.7, 92.1, 3.8), ("Supplier 10", "Logistics", 88.0, 90.5, 4.0),
    ("Supplier 11", "MRO", 82.3, 94.0, 2.6), ("Supplier 12", "IT services", 90.2, 96.8, -2.2)]

def score(otd, q, pv):
    """Score = 50% on-time + 30% quality + 20% price (100 minus 4 points per % away from the contract price)."""
    return round(0.5 * otd + 0.3 * q + 0.2 * (100 - 4 * abs(pv)), 1)

def rating(s):
    return "A" if s >= 95 else "B" if s >= 90 else "C"

def build_cp():
    wb = Workbook()
    ws = wb.active
    ws.title = "Scorecard"
    stamp(ws, f"{STAMP} · {CP_NAME}")
    rows = []
    for name, cat, otd, q, pv in SUPPLIERS:
        s = score(otd, q, pv)
        rows.append([name, cat, otd / 100, q / 100, pv / 100, s, rating(s)])
    write_table(ws, 3, ["Supplier", "Category", "On-time delivery", "Quality pass rate", "Price variance", "Score", "Rating"], rows,
                [None, None, PCT, PCT, VAR, DEC1, None], [14, 16, 17, 18, 15, 9, 9])

    ws2 = wb.create_sheet("Deliveries")
    rng = random.Random(2602)
    names = [s[0] for s in SUPPLIERS] * 3
    rng.shuffle(names)
    otd = {s[0]: s[2] for s in SUPPLIERS}
    cat = {s[0]: s[1] for s in SUPPLIERS}
    qty_range = {"Raw materials": (2000, 8000), "Packaging": (5000, 20000), "Chemicals": (500, 3000), "Logistics": (5, 40), "MRO": (20, 300), "IT services": (1, 12)}
    promised = sorted(weekday_between(rng, dt.date(2026, 10, 5), dt.date(2026, 11, 27)) for _ in range(36))
    no, rows = 10300, []
    for sup, pd in zip(names, promised):
        no += rng.randint(13, 89)
        late = rng.random() < (100 - otd[sup]) / 100 * 2.2
        delta = rng.randint(1, 9) if late else rng.choice([-2, -1, 0, 0, 0, 0])
        lo, hi = qty_range[cat[sup]]
        qty = rng.randint(lo, hi)
        accepted = qty - int(qty * rng.choice([0, 0, 0, 0.01, 0.02, 0.04]))
        rows.append([f"PO-26{no:05d}", sup, pd, pd + dt.timedelta(days=delta), max(0, delta), qty, accepted])
    write_table(ws2, 1, ["PO number", "Supplier", "Promised date", "Delivered date", "Days late", "Quantity", "Accepted"], rows,
                [None, None, DATE_FMT, DATE_FMT, INT, INT, INT], [14, 14, 15, 15, 11, 11, 11])
    ws2.auto_filter.ref = f"A1:G{len(rows) + 1}"
    return to_bytes(wb)


# ---------------------------------------------------------------------------------------------------------------------------------
# workbook -> searchable text (what a reader of the page can search): one string per sheet
# ---------------------------------------------------------------------------------------------------------------------------------
def show(cell):
    v, f = cell.value, cell.number_format
    if v is None:
        return ""
    if isinstance(v, (dt.datetime, dt.date)):
        return v.strftime("%d %b %Y")
    if isinstance(v, float) or isinstance(v, int):
        if f == PCT:
            return f"{v * 100:.1f}%"
        if f == VAR:
            return f"{v * 100:+.1f}%" if round(v * 100, 1) else "0.0%"
        if f == DEC1:
            return f"{v:.1f}"
        if f == INT:
            return f"{v:,}"
    return str(v)

def sheet_pages(xlsx_bytes):
    """([sheet names], [text of each sheet]): one line per row, cells joined by ' | ', empty cells left out."""
    wb = load_workbook(io.BytesIO(xlsx_bytes))
    names, texts = wb.sheetnames, []
    for ws in wb.worksheets:
        lines = [" | ".join(s for s in (show(c) for c in row) if s) for row in ws.iter_rows()]
        texts.append("\n".join(l for l in lines if l))
    return names, texts


# ---------------------------------------------------------------------------------------------------------------------------------
# Power BI mockups (data only). Company slicer: All / APS / ACE / AMS.
#   counts and sums: split by APS 0.48, ACE 0.32, AMS 0.20 (AMS takes the remainder, so the three always add up to All)
#   percentages: All + a small shift per company (weighted so the three average back to about All)
#   averages (days): All + a tiny shift per company
# Every visual stores its numbers for ALL FOUR slicer choices, so a page only has to pick one; tables and charts add up to the cards.
# ---------------------------------------------------------------------------------------------------------------------------------
COMPANIES = ["All", "APS", "ACE", "AMS"]
SCALE = {"APS": 0.48, "ACE": 0.32, "AMS": 0.20}
PCT_SHIFT = {"APS": 0.5, "ACE": -0.6, "AMS": -0.2}
AVG_SHIFT = {"APS": -0.1, "ACE": 0.1, "AMS": 0.0}
REFRESHED = "2026-12-18"
CHART_MONTHS = MONTHS

def rnd(x):
    return int(x + 0.5)

def split_count(v):
    a, c = rnd(v * SCALE["APS"]), rnd(v * SCALE["ACE"])
    return {"All": v, "APS": a, "ACE": c, "AMS": v - a - c}

def split_sum(v, dec=1):
    a, c = round(v * SCALE["APS"], dec), round(v * SCALE["ACE"], dec)
    return {"All": v, "APS": a, "ACE": c, "AMS": round(v - a - c, dec)}

def split_pct(v):
    return {"All": v, **{k: min(100.0, round(v + s, 1)) for k, s in PCT_SHIFT.items()}}

def split_avg(v):
    return {"All": v, **{k: round(v + s, 1) for k, s in AVG_SHIFT.items()}}

def split_series(vals, fn):
    per = [fn(v) for v in vals]
    return {c: [p[c] for p in per] for c in COMPANIES}

def apportion(cells, total):
    """Split `total` over cells in proportion to `cells` (largest remainder), so the result adds up to total exactly."""
    s = sum(cells)
    ideal = [c * total / s for c in cells]
    out = [int(x) for x in ideal]
    for i in sorted(range(len(cells)), key=lambda i: ideal[i] - out[i], reverse=True)[: total - sum(out)]:
        out[i] += 1
    return out

def split_cells(cells, totals):
    """cells: the 'All' value of each row. totals: the slicer total of each company (APS, ACE, AMS add up to sum(cells)).
    Returns {company: [value per row]} where every company column adds up to its total AND every row adds up to its All value."""
    comp = ["APS", "ACE", "AMS"]
    m = {c: apportion(cells, totals[c]) for c in comp}
    while True:
        diff = [cells[i] - sum(m[c][i] for c in comp) for i in range(len(cells))]
        up = [i for i, d in enumerate(diff) if d > 0]
        down = [i for i, d in enumerate(diff) if d < 0]
        if not up:
            break
        i, j = up[0], down[0]
        c = max(comp, key=lambda c: m[c][j])          # take one from row j, give one to row i, inside the same company
        m[c][j] -= 1
        m[c][i] += 1
    return {"All": list(cells), **m}

def fmt_val(kind, v):
    return {"int": f"{v:,}", "pct1": f"{v:.1f}%", "days1": f"{v:.1f} days", "idr_bn1": f"IDR {v:.1f} bn"}[kind]

def card(title, kind, values):
    return {"type": "card", "title": title, "format": kind, "values": values}

def chart(kind_of_chart, title, kind, cats, values):
    return {"type": kind_of_chart, "title": title, "format": kind, "categories": cats, "values": values}

def table(title, columns, labels, by_company):
    """columns: [(name, format or None)]; labels: the text cells of each row; by_company: {company: [[numbers of each row]]}."""
    return {"type": "table", "title": title, "columns": [{"name": n, **({"format": f} if f else {})} for n, f in columns],
            "rows": [{"label": labels[i], "values": {c: by_company[c][i] for c in COMPANIES}} for i in range(len(labels))]}

def pbi_co():
    inv_total, ontime_total, rej_total = 1284, 1215, 23
    inv_c, rej_c = split_count(inv_total), split_count(rej_total)
    pct_c = split_pct(94.6)
    on_c = {"All": ontime_total, "APS": rnd(inv_c["APS"] * pct_c["APS"] / 100), "ACE": rnd(inv_c["ACE"] * pct_c["ACE"] / 100)}
    on_c["AMS"] = ontime_total - on_c["APS"] - on_c["ACE"]
    cust = ["Customer A", "Customer B", "Customer C", "Customer D", "Customer E"]
    portal = ["Coupa", "Ariba", "Email", "Tungsten", "Customer portal"]
    inv, on, rej = [412, 318, 241, 187, 126], [392, 301, 226, 177, 119], [8, 6, 4, 3, 2]
    assert (sum(inv), sum(on), sum(rej)) == (inv_total, ontime_total, rej_total)
    mi, mo, mr = split_cells(inv, inv_c), split_cells(on, on_c), split_cells(rej, rej_c)
    rows = {c: [[mi[c][i], mo[c][i], mr[c][i]] for i in range(5)] for c in COMPANIES}
    reasons = ["Wrong PO number", "Missing documents", "Price mismatch", "Duplicate invoice"]
    reason_vals = split_cells([9, 6, 5, 3], rej_c)
    overview = {"name": "Overview", "visuals": [
        card("Invoices submitted", "int", inv_c), card("Submitted on time", "pct1", pct_c),
        card("Rejected by portal", "int", rej_c), card("Avg days to submit", "days1", split_avg(1.8)),
        chart("bar", "Invoices submitted by month", "int", CHART_MONTHS, split_series([1102, 1150, 1188, 1203, 1240, 1284], split_count)),
        chart("line", "Submitted on time (%)", "pct1", CHART_MONTHS, split_series([89.5, 90.8, 91.6, 92.9, 93.8, 94.6], split_pct))]}
    by_customer = {"name": "By customer", "visuals": [
        table("Invoice submission by customer", [("Customer", None), ("Portal", None), ("Invoices", "int"), ("On time", "int"), ("Rejected", "int")],
              [[cust[i], portal[i]] for i in range(5)], rows),
        chart("hbar", "Rejections by reason", "int", reasons, reason_vals)]}
    return {"slicer": slicer(), "pages": [overview, by_customer]}

def pbi_cp():
    open_c, due_c = split_count(312), split_count(18)
    buyers = [f"Buyer {i}" for i in range(1, 7)]
    open_po, cycle, past = [58, 64, 47, 52, 49, 42], [4.6, 5.8, 5.1, 5.9, 4.9, 5.0], [4, 5, 2, 3, 2, 2]
    assert (sum(open_po), sum(past)) == (312, 18)
    mo, mp = split_cells(open_po, open_c), split_cells(past, due_c)
    rows = {c: [[mo[c][i], split_avg(cycle[i])[c], mp[c][i]] for i in range(6)] for c in COMPANIES}
    cats = ["Raw materials", "Packaging", "Chemicals", "MRO", "Logistics"]
    overview = {"name": "Overview", "visuals": [
        card("Open POs", "int", open_c), card("Avg PO cycle time", "days1", split_avg(5.2)),
        card("POs past due", "int", due_c), card("Spend this month", "idr_bn1", split_sum(48.6)),
        chart("bar", "POs created by month", "int", CHART_MONTHS, split_series([620, 644, 661, 672, 690, 705], split_count)),
        chart("line", "PO cycle time (days)", "days1", CHART_MONTHS, split_series([6.8, 6.5, 6.1, 5.9, 5.6, 5.2], split_avg))]}
    by_buyer = {"name": "By buyer", "visuals": [
        table("PO process by buyer", [("Buyer", None), ("Open POs", "int"), ("Avg cycle time", "days1"), ("Past due", "int")], [[b] for b in buyers], rows),
        chart("hbar", "Past due POs by category", "int", cats, split_cells([6, 4, 3, 3, 2], due_c))]}
    return {"slicer": slicer(), "pages": [overview, by_buyer]}

def slicer():
    return {"name": "Company", "options": COMPANIES, "scale": SCALE, "percentShift": PCT_SHIFT, "averageShift": AVG_SHIFT}

def pbi_models():
    return [dict(id="dash-co-invoice-submission-dashboard", tower="1", name="[CO] Invoice Submission Dashboard", pbi=pbi_co()),
            dict(id="dash-cp-po-process-monitoring", tower="2", name="[C&P] PO Process Monitoring", pbi=pbi_cp())]

def pbi_text(name, pbi):
    """Searchable text of each report page (the numbers for 'All')."""
    out = []
    for page in pbi["pages"]:
        lines = [f"{name}", f"Page: {page['name']}", f"Last refreshed {dt.date.fromisoformat(REFRESHED).strftime('%d %b %Y')}", f"Company slicer: {', '.join(COMPANIES)}"]
        for v in page["visuals"]:
            if v["type"] == "card":
                lines.append(f"{v['title']}: {fmt_val(v['format'], v['values']['All'])}")
            elif v["type"] in ("bar", "line", "hbar"):
                lines.append(v["title"] + ": " + ", ".join(f"{c} {fmt_val(v['format'], x)}" for c, x in zip(v["categories"], v["values"]["All"])))
            else:
                lines.append(v["title"])
                lines.append(" | ".join(c["name"] for c in v["columns"]))
                for r in v["rows"]:
                    nums = [fmt_val(col.get("format", "int"), x) for col, x in zip(v["columns"][len(r["label"]):], r["values"]["All"])]
                    lines.append(" | ".join(r["label"] + nums))
        out.append("\n".join(lines))
    return out


# ---------------------------------------------------------------------------------------------------------------------------------
# build + check
# ---------------------------------------------------------------------------------------------------------------------------------
def make_workbooks_js():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    books = {CO_KEY: build_co(), CP_KEY: build_cp()}
    body = ",\n".join(f'  "{k}": "{base64.b64encode(v).decode()}"' for k, v in books.items())
    OUT.write_text("/* SAMPLE – DUMMY DATA. Two sample Excel workbooks (all numbers made up), one base64 string each, because some hosts cannot serve .xlsx files.\n"
                   "   The page reads them from here with lib/xlsx.full.min.js. Made by tools/make_dashboard_samples.py: do not edit by hand. */\n"
                   "window.KM_XLSX = {\n" + body + "\n};\n", encoding="utf-8")
    return books

def load_workbooks_js():
    import json
    t = OUT.read_text(encoding="utf-8")
    d = json.loads(t[t.index("{", t.index("window.KM_XLSX")): t.rindex("}") + 1])
    return {k: base64.b64decode(v) for k, v in d.items()}

def verify():
    bad = []
    books = load_workbooks_js()
    if sorted(books) != sorted([CO_KEY, CP_KEY]):
        bad.append(f"keys are {sorted(books)}")
    want = {CO_KEY: (["Summary", "Orders"], {"Summary": (3, 6), "Orders": (1, 40)}), CP_KEY: (["Scorecard", "Deliveries"], {"Scorecard": (3, 12), "Deliveries": (1, 36)})}
    for key, (sheets, shape) in want.items():
        wb = load_workbook(io.BytesIO(books[key]))
        if wb.sheetnames != sheets:
            bad.append(f"{key}: sheets {wb.sheetnames}")
        for ws in wb.worksheets:
            hr, n = shape[ws.title]
            if ws.max_row - hr != n:
                bad.append(f"{key} {ws.title}: {ws.max_row - hr} data rows, expected {n}")
            if ws.freeze_panes != f"A{hr + 1}":
                bad.append(f"{key} {ws.title}: frozen at {ws.freeze_panes}")
            for c in ws[hr]:
                if c.fill.start_color.rgb[-6:] != NAVY or not c.font.bold or c.font.color.rgb[-6:] != "FFFFFF":
                    bad.append(f"{key} {ws.title}: header cell {c.coordinate} not dark navy / white / bold")
            if hr == 3 and not str(ws["A1"].value).startswith(STAMP + " · "):
                bad.append(f"{key} {ws.title}: A1 is {ws['A1'].value!r}")
            if any(isinstance(c.value, str) and c.value.startswith("=") for row in ws.iter_rows() for c in row):
                bad.append(f"{key} {ws.title}: contains a formula")
    co = load_workbook(io.BytesIO(books[CO_KEY]))
    if co["Summary"]["A1"].value != f"{STAMP} · {CO_NAME}":
        bad.append("Summary A1 text differs")
    if [c.value for c in co["Summary"][3]] != ["Month", "Orders", "Invoiced", "Avg lead time (days)", "Invoiced within 3 days", "Billing creation accuracy"]:
        bad.append("Summary row 3 headers differ")
    if [c.value for c in co["Summary"]["A"][3:]] != [f"{m} 2026" for m in MONTHS]:
        bad.append("Summary months differ")
    if [c.value for c in co["Orders"][1]] != ["Order no.", "Customer", "Company", "Incoterm", "Order date", "Goods issue", "Invoice date", "Lead time (days)", "Status"]:
        bad.append("Orders headers differ")
    nos = [r[0].value for r in co["Orders"].iter_rows(min_row=2)]
    if len(set(nos)) != 40 or not all(len(n) == 10 and n.startswith("SO-26") for n in nos):
        bad.append("order numbers are not 40 unique SO-26xxxxx")
    for r in co["Orders"].iter_rows(min_row=2, values_only=True):
        no, cust, comp, inc, od, gi, inv, lead, st = r
        if cust not in [f"Customer {c}" for c in "ABCDE"] or comp not in ("APS", "ACE", "AMS"):
            bad.append(f"{no}: customer/company")
        if inv is not None and lead != (inv - od).days:
            bad.append(f"{no}: lead time does not match the dates")
        if (inv is None) != (lead is None) or (st in ("Invoiced", "Invoiced late")) != (inv is not None) or (st == "Invoiced late") != (lead is not None and lead > 3):
            bad.append(f"{no}: status does not match the dates")
        if inv and not (od <= gi <= inv):
            bad.append(f"{no}: dates out of order")
    cp = load_workbook(io.BytesIO(books[CP_KEY]))
    if [c.value for c in cp["Scorecard"][3]] != ["Supplier", "Category", "On-time delivery", "Quality pass rate", "Price variance", "Score", "Rating"]:
        bad.append("Scorecard headers differ")
    ratings = []
    for r in cp["Scorecard"].iter_rows(min_row=4, values_only=True):
        s = score(r[2] * 100, r[3] * 100, r[4] * 100)
        ratings.append(r[6])
        if abs(r[5] - s) > 0.05 or r[6] != rating(r[5]):
            bad.append(f"{r[0]}: score or rating")
    if sorted(set(ratings)) != ["A", "B", "C"]:
        bad.append(f"ratings are {sorted(set(ratings))}")
    if [c.value for c in cp["Deliveries"][1]] != ["PO number", "Supplier", "Promised date", "Delivered date", "Days late", "Quantity", "Accepted"]:
        bad.append("Deliveries headers differ")
    pos = [r[0].value for r in cp["Deliveries"].iter_rows(min_row=2)]
    sup = [r[1].value for r in cp["Deliveries"].iter_rows(min_row=2)]
    if len(set(pos)) != 36 or not all(p.startswith("PO-26") for p in pos) or sorted(set(sup)) != [f"Supplier {i:02d}" for i in range(1, 13)]:
        bad.append("PO numbers / suppliers wrong")
    for r in cp["Deliveries"].iter_rows(min_row=2, values_only=True):
        if r[4] != max(0, (r[3] - r[2]).days) or not (0 < r[6] <= r[5]):
            bad.append(f"{r[0]}: days late or accepted quantity")
    # Power BI: for every slicer choice, tables and charts add up to the cards; the three companies add up to All
    ties = {"[CO] Invoice Submission Dashboard": [("Invoices submitted", "table", "Invoices"), ("Rejected by portal", "table", "Rejected"), ("Rejected by portal", "hbar", "Rejections by reason"),
                                                  ("Invoices submitted", "bar", "Invoices submitted by month")],
            "[C&P] PO Process Monitoring": [("Open POs", "table", "Open POs"), ("POs past due", "table", "Past due"), ("POs past due", "hbar", "Past due POs by category")]}
    for m in pbi_models():
        vis = [v for p in m["pbi"]["pages"] for v in p["visuals"]]
        cards = {v["title"]: v["values"] for v in vis if v["type"] == "card"}
        for t, vals in cards.items():                                        # cards: counts / sums add up, percentages stay <= 100
            fmt = next(v["format"] for v in vis if v["type"] == "card" and v["title"] == t)
            if fmt in ("int", "idr_bn1") and abs(vals["All"] - sum(vals[c] for c in COMPANIES[1:])) > 1e-9:
                bad.append(f"{m['name']}: card {t}: companies do not add up to All")
            if fmt == "pct1" and max(vals.values()) > 100:
                bad.append(f"{m['name']}: card {t} above 100%")
        for v in vis:                                                        # charts of counts: rows add up across companies
            if v["type"] in ("bar", "hbar") and v["format"] == "int":
                for i in range(len(v["categories"])):
                    if v["values"]["All"][i] != sum(v["values"][c][i] for c in COMPANIES[1:]):
                        bad.append(f"{m['name']}: {v['title']} item {i}: companies do not add up to All")
            if v["type"] == "table":
                nlab = len(v["rows"][0]["label"])
                for k, col in enumerate(v["columns"][nlab:]):
                    if col.get("format") == "int":
                        for r in v["rows"]:
                            if r["values"]["All"][k] != sum(r["values"][c][k] for c in COMPANIES[1:]):
                                bad.append(f"{m['name']}: table {v['title']} {r['label']} {col['name']}: companies do not add up to All")
        for card_title, kind, target in ties[m["name"]]:                     # each table column / chart adds up to its card, for each of the 4 slicer choices
            for c in COMPANIES:
                if kind == "table":
                    v = next(v for v in vis if v["type"] == "table")
                    k = [col["name"] for col in v["columns"]].index(target) - len(v["rows"][0]["label"])
                    got = sum(r["values"][c][k] for r in v["rows"])
                elif kind == "hbar":
                    got = sum(next(v for v in vis if v["type"] == "hbar" and v["title"] == target)["values"][c])
                else:
                    got = next(v for v in vis if v["type"] == "bar" and v["title"] == target)["values"][c][-1]
                if got != cards[card_title][c]:
                    bad.append(f"{m['name']}: {target} adds up to {got} for {c}, but card {card_title} says {cards[card_title][c]}")
    return bad

if __name__ == "__main__":
    if "--verify" not in sys.argv:
        books = make_workbooks_js()
        print(f"wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB): " + ", ".join(f"{k} = {len(v) / 1024:.1f} KB" for k, v in books.items()))
    bad = verify()
    print("workbook and Power BI checks: all passed" if not bad else "PROBLEMS:\n  " + "\n  ".join(bad))
    sys.exit(1 if bad else 0)
