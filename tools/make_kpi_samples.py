#!/usr/bin/env python3
"""Creates the 24 SAMPLE "Monthly Performance Review" PDFs for the KPI & Dashboard page.

    python3 tools/make_kpi_samples.py            make the PDFs in CASS-KM/kpi/, then check them
    python3 tools/make_kpi_samples.py --verify   only check the PDFs that are already there

One PDF per tower per month, Jun to Nov 2026: co-2026-06.pdf, cp-2026-06.pdf, fa-2026-06.pdf, hr-2026-06.pdf, ...
EVERY number and text is made up. Every page carries "SAMPLE – DUMMY DATA" in red at the top right.
The text is real text (TrueType fonts embedded, no pictures of text), so it can be searched and read back with pypdf / pdftotext.
The files are reproducible: same script, same PDFs (fixed dates, no random numbers except fixed-seed ones for the aging chart and actions).

While drawing, the script measures every piece of text and stops with an error if two texts overlap, a text runs outside its tile or
off the page. Needs: matplotlib (to make), pypdf (to verify).
"""
import sys
import random
import datetime as dt
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Rectangle
from matplotlib.font_manager import FontProperties
from matplotlib.text import Text

OUT = Path(__file__).resolve().parents[1] / "CASS-KM" / "kpi"
YEAR = 2026
MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"]
MONTH_NUM = [6, 7, 8, 9, 10, 11]
FULL = {6: "June", 7: "July", 8: "August", 9: "September", 10: "October", 11: "November", 12: "December"}
STAMP = "SAMPLE – DUMMY DATA"

# colours: the site's palette (navy, blue, light blue, white) plus green / amber for the status words
NAVY, BLUE, SOFT, MUTED, LINE = "#0f2342", "#1a5dc8", "#e3edfb", "#55657f", "#d9e3f1"
OK, BAD, RED = "#1d7f55", "#9a6411", "#c62828"

plt.rcParams.update({
    "pdf.fonttype": 42,              # embed TrueType, so the text stays real, searchable text
    "font.family": "DejaVu Sans",
    "axes.unicode_minus": False,
    "figure.dpi": 100,
})

# ---------------------------------------------------------------------------------------------------------------------------------
# The made-up numbers. dir: "up" = higher is better, "down" = lower is better, None = just a volume. target: (">=" or "<=", number, decimals to print).
# Targets for CO are the ones given; the targets for the other towers were not given, so they are made up too.
# ---------------------------------------------------------------------------------------------------------------------------------
def K(name, phrase, vals, unit, dec, dirn, target):
    return dict(name=name, phrase=phrase, vals=vals, unit=unit, dec=dec, dir=dirn, target=target)

TOWERS = {
    "co": dict(code="CO", full="Customer Operations", kpis=[
        K("Billing creation accuracy", "billing creation accuracy", [95.2, 95.8, 96.0, 96.5, 97.9, 98.7], "%", 1, "up", (">=", 97, 0)),
        K("Order-to-invoice lead time", "order-to-invoice lead time", [3.1, 3.0, 2.9, 2.8, 2.6, 2.4], " days", 1, "down", ("<=", 3.0, 1)),
        K("Invoices issued on time", "invoices issued on time", [92.5, 93.0, 93.8, 94.2, 95.4, 96.1], "%", 1, "up", (">=", 95, 0)),
        K("Credit notes processed", "credit notes processed", [29, 31, 30, 33, 37, 41], "", 0, None, None)]),
    "cp": dict(code="C&P", full="Contract & Procurement", kpis=[
        K("PO cycle time", "PO cycle time", [6.8, 6.5, 6.1, 5.9, 5.6, 5.2], " days", 1, "down", ("<=", 6.0, 1)),
        K("Spend under contract", "spend under contract", [71, 73, 74, 76, 78, 80], "%", 0, "up", (">=", 75, 0)),
        K("Savings achieved", "savings achieved", [1.2, 0.9, 1.5, 1.1, 1.8, 2.1], " bn IDR", 1, "up", (">=", 1.5, 1)),
        K("Supplier on-time delivery", "supplier on-time delivery", [88.0, 89.5, 90.2, 91.0, 92.4, 93.1], "%", 1, "up", (">=", 92, 0))]),
    "fa": dict(code="F&A", full="Finance & Accounting", kpis=[
        K("Invoices processed", "invoices processed", [11240, 11560, 11870, 12050, 11905, 12480], "", 0, "up", (">=", 12000, 0)),
        K("Days to close", "days to close", [7.0, 7.0, 6.0, 6.0, 6.0, 5.0], " days", 1, "down", ("<=", 6.0, 1)),
        K("Payment accuracy", "payment accuracy", [98.1, 98.3, 98.5, 98.6, 98.9, 99.2], "%", 1, "up", (">=", 99.0, 1))]),
    "hr": dict(code="HR", full="Human Resources", kpis=[
        K("Time to hire", "time to hire", [45, 44, 42, 41, 39, 38], " days", 0, "down", ("<=", 40, 0)),
        K("Offer acceptance rate", "offer acceptance rate", [82.4, 83.1, 84.0, 85.2, 86.0, 87.5], "%", 1, "up", (">=", 85, 0)),
        K("Monthly attrition", "monthly attrition", [1.8, 1.5, 1.4, 1.6, 1.3, 1.2], "%", 1, "down", ("<=", 1.5, 1)),
        K("Training hours per employee", "training hours per employee", [4.2, 4.5, 4.1, 4.8, 5.0, 5.3], " hours", 1, "up", (">=", 5.0, 1))]),
}

ACTION_POOL = [
    ("Clear invoices that are older than 60 days", "AP Team Lead"),
    ("Review exceptions from the three-way match", "AP Team"),
    ("Reconcile vendor statements for the top 20 suppliers", "GL Accountant"),
    ("Update the month-end close checklist", "Finance Controller"),
    ("Agree the payment run calendar with Treasury", "Treasury Analyst"),
    ("Follow up on overdue customer balances", "AR Team"),
    ("Test the new bank file format", "Treasury Analyst"),
    ("Review accrual entries above the threshold", "GL Accountant"),
]


# ---------------------------------------------------------------------------------------------------------------------------------
# small helpers
# ---------------------------------------------------------------------------------------------------------------------------------
def fmt_num(v, dec):
    return f"{v:,.{dec}f}"

def fmt(k, v):
    return fmt_num(v, k["dec"]) + k["unit"]

def target_text(k):
    if not k["target"]:
        return "Target: none (volume only)"
    op, n, dec = k["target"]
    sign = "≥" if op == ">=" else "≤"
    return f"Target: {sign} {fmt_num(n, dec)}{k['unit']}"

def met(k, v):
    """True / False against the target, None if the KPI has no target."""
    if not k["target"]:
        return None
    op, n, _ = k["target"]
    return v >= n if op == ">=" else v <= n

def cap(phrase):
    return phrase if phrase[:2].isupper() else phrase[0].upper() + phrase[1:]

def move_sentence(k, m, first=True):
    """One sentence about how a KPI moved, written from its numbers."""
    cur = k["vals"][m]
    now, mname = fmt(k, cur), FULL[MONTH_NUM[m]]
    tgt = ""
    if k["target"]:
        tgt = (f", meeting the target ({target_text(k)[8:]})" if met(k, cur) else f", still short of the target ({target_text(k)[8:]})")
    if m == 0:
        return f"{cap(k['phrase']) if first else k['phrase']} stood at {now} in {mname}{tgt}."
    prev = k["vals"][m - 1]
    before = fmt(k, prev)
    if round(cur, k["dec"]) == round(prev, k["dec"]):
        verb, body = "stayed at", now
    else:
        better = None if not k["dir"] else ((cur > prev) == (k["dir"] == "up"))
        word = ("rose" if cur > prev else "fell") if better is None else ("improved" if better else "slipped")
        verb, body = word + " from", f"{before} to {now}"
    return f"{cap(k['phrase']) if first else k['phrase']} {verb} {body}{tgt}."

def summary_bullets(kpis, m):
    """3 bullets: the first KPI, the second KPI, then everything else in one sentence."""
    b1, b2 = move_sentence(kpis[0], m), move_sentence(kpis[1], m)
    rest = kpis[2:]
    parts = [move_sentence(k, m, first=(i == 0)).rstrip(".") for i, k in enumerate(rest)]
    b3 = (parts[0] + ", and " + parts[1] + ".") if len(parts) == 2 else (parts[0] + ".")
    if len(parts) == 1:
        done = sum(1 for k in kpis if met(k, k["vals"][m]) is True)
        have = sum(1 for k in kpis if k["target"])
        b3 += f" {done} of {have} KPIs met their target in {FULL[MONTH_NUM[m]]}."
    return [b1, b2, b3]


class Page:
    """One PDF page drawn in inches (origin bottom left), with a measured layout check."""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.fig = plt.figure(figsize=(w, h))
        self.fig.patch.set_facecolor("white")
        self.ax = self.fig.add_axes([0, 0, 1, 1])
        self.ax.set_xlim(0, w)
        self.ax.set_ylim(0, h)
        self.ax.axis("off")
        self.groups = []       # [(rect, [text, ...])]: texts that must stay inside their tile
        self.r = self.fig.canvas.get_renderer()

    def text(self, x, y, s, size=11, weight="normal", color=NAVY, ha="left", va="baseline", **kw):
        return self.ax.text(x, y, s, fontsize=size, fontweight=weight, color=color, ha=ha, va=va, **kw)

    def rect(self, x, y, w, h, fc, ec="none", lw=0):
        self.ax.add_patch(Rectangle((x, y), w, h, facecolor=fc, edgecolor=ec, linewidth=lw))

    def width_in(self, s, size, weight="normal"):
        wpx, _, _ = self.r.get_text_width_height_descent(s, FontProperties(size=size, weight=weight, family="DejaVu Sans"), False)
        return wpx / self.fig.dpi

    def wrap(self, s, size, max_in, weight="normal"):
        lines, cur = [], ""
        raw, words, glue = s.split(), [], False
        for w in raw:                      # keep "≥ 1.5 bn IDR)" (sign, number and unit) together on one line
            if glue:
                words[-1] += " " + w
            else:
                words.append(w)
            glue = (w[-1:] in "≥≤") or (glue and w[-1:] not in ").,")
        for word in words:
            test = (cur + " " + word).strip()
            if self.width_in(test, size, weight) * 1.03 <= max_in or not cur:
                cur = test
            else:
                lines.append(cur)
                cur = word
        if cur:
            lines.append(cur)
        return lines

    def stamp(self):
        self.text(self.w - 0.5 if self.w < 10 else self.w - 0.6, self.h - 0.42, STAMP, size=11 if self.w < 10 else 13, weight="bold", color=RED, ha="right")

    def footer(self, left, n, total):
        y = 0.42
        self.ax.plot([0.6, self.w - 0.6], [y + 0.2, y + 0.2], color=LINE, lw=0.8)
        self.text(0.6, y, left, size=8.5, color=MUTED)
        self.text(self.w - 0.6, y, f"Page {n} of {total}", size=8.5, color=MUTED, ha="right")

    def first_baseline(self, y_top, size):
        """y of the first line's baseline for a text whose top is at y_top (how matplotlib lays out top-aligned text)."""
        _, h, d = self.r.get_text_width_height_descent("lp", FontProperties(size=size, family="DejaVu Sans"), False)
        return y_top - (h - d) / self.fig.dpi

    def bullets(self, x, y_top, items, size, width, gap):
        """Bullet list; returns the y of the bottom. Each bullet is one text with hanging indent."""
        y = y_top
        lead = 0.26 if size < 14 else 0.34
        for s in items:
            lines = self.wrap(s, size, width - lead)
            self.text(x, self.first_baseline(y, size), "•", size=size)
            self.text(x + lead, y, "\n".join(lines), size=size, va="top", linespacing=1.35)
            y -= len(lines) * size * 1.35 / 72 + gap
        return y

    # ---- layout audit ----------------------------------------------------------------------------------------------------------
    def visible_texts(self):
        self.fig.canvas.draw()
        ticklab = set()
        out = []
        for a in self.fig.axes:
            for axis, lim in ((a.xaxis, a.get_xlim()), (a.yaxis, a.get_ylim())):
                lo, hi = sorted(lim)
                for t in axis.get_major_ticks():
                    ticklab.update([t.label1, t.label2])
                    if lo - 1e-9 <= t.get_loc() <= hi + 1e-9 and t.label1.get_visible() and t.label1.get_text():
                        out.append(t.label1)
        for t in self.fig.findobj(Text):
            if t in ticklab or not t.get_visible() or not t.get_text().strip():
                continue
            out.append(t)
        return out

    def audit(self, name):
        texts = self.visible_texts()
        boxes = [(t, t.get_window_extent(self.r)) for t in texts]
        problems, dpi = [], self.fig.dpi
        for t, b in boxes:
            if b.x0 < 0.2 * dpi or b.y0 < 0.2 * dpi or b.x1 > (self.w - 0.2) * dpi or b.y1 > (self.h - 0.2) * dpi:
                problems.append(f"{name}: text near or beyond the page edge: {t.get_text()[:40]!r}")
        for i in range(len(boxes)):
            for j in range(i + 1, len(boxes)):
                a, b = boxes[i][1], boxes[j][1]
                if a.x0 + 1 < b.x1 and b.x0 + 1 < a.x1 and a.y0 + 1 < b.y1 and b.y0 + 1 < a.y1:
                    problems.append(f"{name}: overlap {boxes[i][0].get_text()[:30]!r} / {boxes[j][0].get_text()[:30]!r}")
        for (x, y, w, h), items in self.groups:
            for t in items:
                b = t.get_window_extent(self.r)
                if b.x0 < x * dpi - 1 or b.x1 > (x + w) * dpi + 1 or b.y0 < y * dpi - 1 or b.y1 > (y + h) * dpi + 1:
                    problems.append(f"{name}: text runs out of its tile: {t.get_text()[:40]!r}")
        return problems


def tile(p, x, y, w, h, k, m, name_size, val_size, tgt_size):
    """A KPI tile: name, big value, target line (with the word Met / Not met, so colour is never the only signal)."""
    cur = k["vals"][m]
    state = met(k, cur)
    col = MUTED if state is None else (OK if state else BAD)
    p.rect(x, y, w, h, "white", LINE, 1)
    p.rect(x, y, 0.09, h, col)
    pad = 0.28
    lines = p.wrap(k["name"], name_size, w - pad - 0.2, "bold")
    t_name = p.text(x + pad, y + h - 0.22, "\n".join(lines), size=name_size, weight="bold", va="top", linespacing=1.25)
    t_val = p.text(x + pad, y + 0.62, fmt(k, cur), size=val_size, weight="bold", color=NAVY)
    t_tgt = p.text(x + pad, y + 0.2, target_text(k), size=tgt_size, color=MUTED)
    items = [t_name, t_val, t_tgt]
    if state is not None:
        items.append(p.text(x + w - 0.2, y + 0.2, "Met" if state else "Not met", size=tgt_size, weight="bold", color=col, ha="right"))
    p.groups.append(((x, y, w, h), items))


# ---------------------------------------------------------------------------------------------------------------------------------
# the three kinds of document
# ---------------------------------------------------------------------------------------------------------------------------------
def style_axes(ax, ylabel):
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    for s in ("left", "bottom"):
        ax.spines[s].set_color(LINE)
    ax.tick_params(colors=MUTED, labelsize=9)
    ax.set_ylabel(ylabel, color=MUTED, fontsize=9)
    ax.grid(axis="y", color=LINE, lw=0.7)
    ax.set_axisbelow(True)

def chart_axes(p, left, bottom, width, height):
    return p.fig.add_axes([left / p.w, bottom / p.h, width / p.w, height / p.h])

def trend_line(p, k, m, left, bottom, width, height):
    ax = chart_axes(p, left, bottom, width, height)
    xs, ys, n = list(range(m + 1)), k["vals"][:m + 1], m + 1
    allv = ys + ([k["target"][1]] if k["target"] else [])
    lo, hi = min(allv), max(allv)
    pad = (hi - lo) * 0.3 or max(abs(hi) * 0.05, 0.5)
    ax.plot(xs, ys, color=BLUE, lw=2.4, marker="o", ms=6, label="Actual")
    if k["target"]:
        ax.axhline(k["target"][1], color=MUTED, lw=1.4, ls="--", label=target_text(k).replace("Target: ", "Target "))
    for x, v in zip(xs, ys):
        ax.annotate(fmt_num(v, k["dec"]), (x, v), textcoords="offset points", xytext=(0, 9), ha="center", fontsize=9, color=NAVY, fontweight="bold",
                    bbox=dict(boxstyle="square,pad=0.15", fc="white", ec="none"), zorder=6)
    ax.set_xlim(-0.5, n - 0.5)
    ax.set_ylim(lo - pad, hi + pad * 1.6)
    ax.set_xticks(xs)
    ax.set_xticklabels(MONTHS[:n])
    style_axes(ax, k["unit"].strip() or "count")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.12), ncol=2, frameon=False, fontsize=9, labelcolor=NAVY)

def trend_bars(p, k, m, left, bottom, width, height):
    ax = chart_axes(p, left, bottom, width, height)
    xs, ys, n = list(range(m + 1)), k["vals"][:m + 1], m + 1
    top = max(ys + ([k["target"][1]] if k["target"] else []))
    ax.bar(xs, ys, width=0.55, color=BLUE, label="Actual")
    if k["target"]:
        ax.axhline(k["target"][1], color=MUTED, lw=1.4, ls="--", label=target_text(k).replace("Target: ", "Target "))
    for x, v in zip(xs, ys):
        ax.annotate(fmt_num(v, k["dec"]), (x, 0), textcoords="offset points", xytext=(0, 7), ha="center", va="bottom", fontsize=10, color="white", fontweight="bold")
    ax.set_xlim(-0.5, n - 0.5)
    ax.set_ylim(0, top * 1.28)                   # bars always start at zero
    ax.set_xticks(xs)
    ax.set_xticklabels(MONTHS[:n])
    style_axes(ax, k["unit"].strip() or "count")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.12), ncol=2, frameon=False, fontsize=9, labelcolor=NAVY)

def portrait_review(tw, m):
    """CO, C&P and HR: A4 portrait, 2 pages."""
    kp = tw["kpis"]
    month = FULL[MONTH_NUM[m]]
    foot = f"Monthly Performance Review · {tw['full']} · {month} {YEAR}"
    # ---- page 1
    p = Page(8.27, 11.69)
    p.stamp()
    p.text(0.6, 10.78, f"Monthly Performance Review – {tw['full']}", size=16, weight="bold")
    p.text(0.6, 10.33, f"{month} {YEAR}", size=13, color=MUTED)
    p.ax.plot([0.6, 7.67], [10.1, 10.1], color=BLUE, lw=2)
    tw_w, th = 3.4, 1.95
    for i, k in enumerate(kp):
        col, row = i % 2, i // 2
        tile(p, 0.6 + col * (tw_w + 0.27), 7.9 - row * (th + 0.25), tw_w, th, k, m, name_size=11.5, val_size=30, tgt_size=10)
    y = 5.2
    p.text(0.6, y, "Summary", size=15, weight="bold", va="top")
    end = p.bullets(0.6, y - 0.5, summary_bullets(kp, m), 11.5, 7.0, 0.22)
    # a note box at the bottom
    p.rect(0.6, 1.0, 7.07, 0.95, SOFT)
    p.text(0.85, 1.75, "About this document", size=10, weight="bold", va="top")
    p.text(0.85, 1.5, "\n".join(p.wrap("A sample made to test the KPI & Dashboard page. All figures, targets and sentences are made up and do not describe CASS.", 9.5, 6.6)), size=9.5, color=MUTED, va="top", linespacing=1.3)
    p.footer(foot, 1, 2)
    pages = [p]
    # ---- page 2
    q = Page(8.27, 11.69)
    q.stamp()
    q.text(0.6, 10.78, "Trend – last six months", size=16, weight="bold")
    span = f"{MONTHS[0]} – {MONTHS[m]} {YEAR}" if m else f"{MONTHS[0]} {YEAR}"
    q.text(0.6, 10.33, f"{tw['full']} · {span}", size=13, color=MUTED)
    q.ax.plot([0.6, 7.67], [10.1, 10.1], color=BLUE, lw=2)
    q.text(0.6, 9.72, f"{kp[0]['name']} (line chart)", size=12.5, weight="bold", va="top")
    trend_line(q, kp[0], m, 1.15, 6.55, 6.3, 2.75)
    q.text(0.6, 5.2, f"{kp[1]['name']} (bar chart)", size=12.5, weight="bold", va="top")
    trend_bars(q, kp[1], m, 1.15, 2.05, 6.3, 2.75)
    q.footer(foot, 2, 2)
    pages.append(q)
    return pages

def deck_review(tw, m):
    """F&A: a slide deck saved as PDF: landscape 16:9, 3 slides, 3 big tiles."""
    kp = tw["kpis"]
    month = FULL[MONTH_NUM[m]]
    nxt = FULL[MONTH_NUM[m] + 1]
    W, H = 13.333, 7.5
    foot = f"Monthly Performance Review · {tw['full']} · {month} {YEAR}"
    def slide(title, sub=None):
        s = Page(W, H)
        s.rect(0, H - 0.14, W, 0.14, BLUE)
        s.stamp()
        s.text(0.6, H - 0.95, title, size=26, weight="bold")
        if sub:
            s.text(0.6, H - 1.4, sub, size=15, color=MUTED)
        return s
    # ---- slide 1
    s1 = slide(f"Monthly Performance Review – {tw['full']}", f"{month} {YEAR}")
    tw_w, th, gap = 3.84, 2.5, 0.3
    for i, k in enumerate(kp):
        tile(s1, 0.6 + i * (tw_w + gap), 3.3, tw_w, th, k, m, name_size=15, val_size=40, tgt_size=12)
    s1.text(0.6, 2.95, "Summary", size=18, weight="bold", va="top")
    s1.bullets(0.6, 2.5, summary_bullets(kp, m), 13.5, 12.1, 0.12)
    s1.footer(foot, 1, 3)
    # ---- slide 2: accounts payable aging (made-up, repeatable for each month)
    rnd = random.Random(f"fa-aging-{m}")
    base = [round(3.2 + 0.25 * m + rnd.uniform(-0.3, 0.3), 1), round(1.9 + rnd.uniform(-0.3, 0.3), 1), round(0.9 + rnd.uniform(-0.2, 0.2), 1),
            round(0.5 - 0.03 * m + rnd.uniform(-0.1, 0.1), 1), round(0.3 - 0.02 * m + rnd.uniform(-0.05, 0.05), 1)]
    buckets = ["Not yet due", "1–30 days", "31–60 days", "61–90 days", "Over 90 days"]
    s2 = slide("Accounts payable – aging", f"{month} {YEAR} · amounts in bn IDR")
    ax = chart_axes(s2, 1.1, 1.3, 7.6, 4.1)
    ax.bar(range(5), base, width=0.55, color=BLUE)
    for x, v in enumerate(base):
        ax.annotate(f"{v:.1f}", (x, v), textcoords="offset points", xytext=(0, 4), ha="center", fontsize=11, color=NAVY, fontweight="bold")
    ax.set_xticks(range(5))
    ax.set_xticklabels(buckets)
    ax.set_xlim(-0.5, 4.5)
    ax.set_ylim(0, max(base) * 1.25)
    style_axes(ax, "bn IDR")
    ax.tick_params(labelsize=10.5)
    total, late = sum(base), sum(base[2:])
    s2.rect(9.3, 1.3, 3.45, 4.1, SOFT)
    s2.text(9.55, 5.15, "Key numbers", size=14, weight="bold", va="top")
    s2.text(9.55, 4.4, f"{total:.1f} bn IDR", size=26, weight="bold", va="top")
    s2.text(9.55, 3.85, "total payables", size=12, color=MUTED, va="top")
    s2.text(9.55, 3.15, f"{late / total * 100:.0f}%", size=26, weight="bold", va="top")
    s2.text(9.55, 2.6, "older than 30 days", size=12, color=MUTED, va="top")
    s2.footer(foot, 2, 3)
    # ---- slide 3: actions for next month
    s3 = slide(f"Actions for {nxt}", f"{tw['full']} · owners and due dates are made up")
    rnd = random.Random(f"fa-actions-{m}")
    acts = rnd.sample(ACTION_POOL, 5)
    cols = [(0.6, "Action"), (8.1, "Owner"), (10.9, "Due")]
    top, row_h = 5.55, 0.78
    s3.rect(0.6, top - 0.5, W - 1.2, 0.5, NAVY)
    for x, name in cols:
        s3.text(x + 0.2, top - 0.33, name, size=13, weight="bold", color="white")
    due_month = MONTH_NUM[m] + 1
    for r, (act, owner) in enumerate(acts):
        y = top - 0.5 - (r + 1) * row_h
        s3.rect(0.6, y, W - 1.2, row_h, SOFT if r % 2 == 0 else "white")
        s3.text(0.8, y + row_h / 2, act, size=13, va="center_baseline")
        s3.text(8.3, y + row_h / 2, owner, size=13, va="center_baseline")
        day = 4 + r * 4 + rnd.randint(0, 2)
        s3.text(11.1, y + row_h / 2, f"{day:02d} {nxt[:3]} {YEAR}", size=13, va="center_baseline")
    s3.footer(foot, 3, 3)
    return [s1, s2, s3]


# ---------------------------------------------------------------------------------------------------------------------------------
# build + verify
# ---------------------------------------------------------------------------------------------------------------------------------
def make_all():
    OUT.mkdir(parents=True, exist_ok=True)
    when = dt.datetime(2026, 12, 1, 9, 0, 0, tzinfo=dt.timezone.utc)
    problems, made = [], []
    for key, tw in TOWERS.items():
        for m in range(6):
            name = f"{key}-{YEAR}-{MONTH_NUM[m]:02d}.pdf"
            pages = deck_review(tw, m) if key == "fa" else portrait_review(tw, m)
            for i, pg in enumerate(pages, 1):
                problems += pg.audit(f"{name} p{i}")
            meta = {"Title": f"Monthly Performance Review – {tw['full']} – {FULL[MONTH_NUM[m]]} {YEAR} (SAMPLE)", "Author": "CASS Knowledge Centre (sample data)",
                    "Subject": "SAMPLE – DUMMY DATA. All numbers are made up.", "Keywords": "SAMPLE, DUMMY DATA, KPI", "CreationDate": when, "ModDate": when}
            with PdfPages(OUT / name, metadata=meta) as pdf:
                for pg in pages:
                    pdf.savefig(pg.fig)
                    plt.close(pg.fig)
            made.append(name)
    return made, problems

def verify():
    from pypdf import PdfReader
    bad, total_size = [], 0
    names = [f"{k}-{YEAR}-{n:02d}.pdf" for k in TOWERS for n in MONTH_NUM]
    for name in names:
        f = OUT / name
        if not f.exists():
            bad.append(f"{name}: missing")
            continue
        total_size += f.stat().st_size
        r = PdfReader(str(f))
        key, m = name[:2], MONTH_NUM.index(int(name[8:10]))
        tw = TOWERS[key]
        want_pages = 3 if key == "fa" else 2
        if len(r.pages) != want_pages:
            bad.append(f"{name}: {len(r.pages)} pages, expected {want_pages}")
        for i, page in enumerate(r.pages, 1):
            txt = page.extract_text() or ""
            if STAMP not in txt:
                bad.append(f"{name} p{i}: stamp text not found")
            if len(page.images):
                bad.append(f"{name} p{i}: contains a picture")
            if len(txt) < 60:
                bad.append(f"{name} p{i}: almost no text")
        t1 = r.pages[0].extract_text()
        if f"Monthly Performance Review – {tw['full']}" not in t1 or f"{FULL[MONTH_NUM[m]]} {YEAR}" not in t1:
            bad.append(f"{name}: title or month not found on page 1")
        for k in tw["kpis"]:
            if k["name"] not in t1 or fmt(k, k["vals"][m]) not in t1:
                bad.append(f"{name}: tile {k['name']!r} = {fmt(k, k['vals'][m])!r} not found as text")
        if key == "fa":
            if "Accounts payable – aging" not in r.pages[1].extract_text() or f"Actions for {FULL[MONTH_NUM[m] + 1]}" not in r.pages[2].extract_text():
                bad.append(f"{name}: page 2 or 3 heading missing")
        elif "Trend – last six months" not in r.pages[1].extract_text():
            bad.append(f"{name}: 'Trend – last six months' missing")
    return names, bad, total_size

if __name__ == "__main__":
    if "--verify" not in sys.argv:
        made, problems = make_all()
        print(f"made {len(made)} PDFs in {OUT}")
        if problems:
            print("LAYOUT PROBLEMS:")
            print("\n".join("  " + x for x in problems))
            sys.exit(1)
        print("layout check: no overlapping text, nothing outside its tile or off the page")
    names, bad, size = verify()
    print(f"verified {len(names)} PDFs ({size / 1024:.0f} KB in total): real text, red stamp on every page, titles, months and all tile values found" if not bad else "PROBLEMS:")
    for b in bad:
        print("  " + b)
    sys.exit(1 if bad else 0)
