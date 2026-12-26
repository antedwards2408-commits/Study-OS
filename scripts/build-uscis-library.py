#!/usr/bin/env python3
"""Builds src/lib/ai/uscis/library.json: what the tutor looks things up in.

Only official USCIS pages about Form N-400, word for word, cut into short passages.
Run it again when USCIS changes the form or the rules, then read the diff:

    python3 scripts/build-uscis-library.py [folder for the downloads]

Needs beautifulsoup4, lxml and pdftotext (poppler).
"""
import datetime, json, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

import bs4

SITE = "https://www.uscis.gov/"
OUT = os.path.join(os.path.dirname(__file__), "..", "src/lib/ai/uscis/library.json")
WORDS = 210  # about this many per passage

LEARN = "citizenship/learn-about-citizenship/"
PAGES = [
    "n-400",
    LEARN + "10-steps-to-naturalization",
    LEARN + "the-naturalization-interview-and-test",
    LEARN + "commonly-asked-questions-about-the-naturalization-process",
    LEARN + "naturalization-ceremonies",
    "citizenship/exceptions-and-accommodations",
]
# Volume 12, Citizenship and Naturalization. Left out: H (children who are citizens already) and
# L (taking citizenship away), which are not about applying.
MANUAL = {"a": 2, "b": 6, "c": 3, "d": 9, "e": 3, "f": 5, "g": 5, "i": 6, "j": 4, "k": 3}
INSTRUCTIONS = "sites/default/files/document/forms/n-400instr.pdf"
FORM = "sites/default/files/document/forms/n-400.pdf"


def clean(text):
    text = re.sub(r"\s+", " ", text.replace("\u200b", "")).strip()
    text = re.sub(r"\s*\[\s*\d+\s*\]", "", text)  # footnote marks
    return re.sub(r"\s+([.,;:)])", r"\1", re.sub(r"\(\s+", "(", text))


def fetch(folder, path):
    file = os.path.join(folder, path.replace("/", "_"))
    if not os.path.exists(file):
        subprocess.run(["curl", "-sfL", "--max-time", "60", "--retry", "3", "-o", file, SITE + path], check=True)
    return file


def passages(blocks):
    """(heading, paragraph) pairs, in order, to passages of about WORDS words that never mix headings."""
    out = []
    for heading, text in blocks:
        n = len(text.split())
        # A list belongs to the sentence before it, so an item may go a bit over.
        room = WORDS * (1.35 if text.startswith("- ") else 1)
        if out and out[-1][0] == heading and len(out[-1][1].split()) + n <= room:
            out[-1][1] += "\n" + text
        else:
            out.append([heading, text])
    # Too short to be worth a place on its own.
    return [(h, t) for h, t in out if len(t.split()) >= 8]


def from_html(file):
    page = bs4.BeautifulSoup(open(file, encoding="utf8"), "lxml")
    title = clean(page.find("h1").get_text(" "))
    main = page.find(id="guidance") or page.find("article") or page.find("main")
    for t in main.find_all(["script", "style", "nav", "sup", "form"]):
        t.decompose()
    path, blocks = {}, []
    for t in main.find_all(["h2", "h3", "h4", "h5", "button", "p", "li", "tr"]):
        # Taken with its parent.
        if t.find_parent(["li", "tr"]) or (t.name == "tr" and t.find("table")):
            continue
        # Only a link to another page.
        if t.name == "li" and t.a and clean(t.a.get_text(" ")) == clean(t.get_text(" ")):
            continue
        # Separators keep the items of a list inside a cell or an item apart.
        text = clean(t.get_text(" "))
        if t.name in ("li", "tr"):
            for inner in t.find_all("li"):
                inner.insert_before("; ")
            if t.name == "tr":
                text = " | ".join(c for c in (clean(c.get_text(" ")) for c in t.find_all(["td", "th"])) if c)
            else:
                text = clean(t.get_text(" "))
            text = re.sub(r"[;:]?\s*;\s*(?=;)|(?<=[:|])\s*;", "", text)
        if not text or text in ("Close All", "Open All", "Footnotes", "Content..."):
            continue
        if t.name in ("h2", "h3", "h4", "h5", "button"):
            level = 2 if t.name == "button" else int(t.name[1])
            if re.match(r"(Additional Resources|Footnotes|Related Links|Legal Authorities)", text):
                level, text = 2, "SKIP"
            path = {k: v for k, v in path.items() if k < level} | {level: text}
            continue
        if "SKIP" in path.values() or re.match(r"\[\^", text):
            continue
        blocks.append((" > ".join(path.values()), ("- " if t.name == "li" else "") + text))
    return title, passages(blocks)


def pdf_text(file, *options):
    text = subprocess.run(["pdftotext", *options, file, "-"], check=True, capture_output=True, text=True).stdout
    return re.sub(r"[\x00-\x08\x0b\x0e-\x1f]", "", text)


def from_instructions(file):
    text = pdf_text(file, "-layout")
    edition = re.search(r"Form N-400 Instructions (\S+)", text).group(1)
    lines = [l for l in text.replace("\f", "\n").split("\n") if not re.search(r"Form N-400 Instructions .*Page \d+ of", l)]
    # The table of contents names the headings.
    contents = [re.sub(r"_{2,}.*", "", l).strip() for l in lines if re.search(r"_{2,}\s*\d+$", l)]
    start = max(i for i, l in enumerate(lines) if re.search(r"_{2,}\s*\d+$", l)) + 1
    norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
    names = {norm(c): c for c in contents if c != "The Applicant"}
    # Takes two lines in the table of contents too.
    preparer = "Part 15. Contact Information, Certification, and Signature of the Person Preparing this Application, if Other Than The Applicant"
    names[norm(preparer)] = preparer
    main, sub, blocks, para = "", "", [], []

    def flush():
        joined = clean(" ".join(para))
        if joined:
            blocks.append((" > ".join(x for x in (main, sub) if x), joined))
        para.clear()

    body = lines[start:]
    for i, l in enumerate(body):
        s = l.strip()
        # A long heading takes two lines.
        if i + 1 < len(body) and norm(s) and norm(s + body[i + 1]) in names:
            body[i + 1] = l + " " + body[i + 1].strip()
            continue
        if norm(s) in names:
            flush()
            name = names[norm(s)]
            if name.startswith("Part ") or l.startswith((" What", " List", " Early")) or name in ("Where to File?", "Address Change", "Processing Information", "Penalties") or "Notice" in name or "Act" in name or "General Instructions" in name:
                main, sub = name, ""
            else:
                sub = name
            continue
        if not s:
            flush()
            continue
        if re.match(r"(\d+\.|[A-Z]\.|\([A-Z0-9]\)|•|Item Numbers? )", s):
            flush()
        para.append(s)
    flush()
    keep = [b for b in blocks if not re.search(r"Privacy|Paperwork", b[0])]
    return f"Instructions for Form N-400 (edition {edition})", passages(keep)


def from_form(file):
    text = pdf_text(file, "-layout")
    edition = re.search(r"Form N-400\s+Edition\s+(\S+)", text)
    part, blocks, para = "", [], []

    def flush():
        joined = re.sub(r"\s*(Yes No|\(mm/dd/yyyy\))+", "", clean(" ".join(para)))
        if part and (len(joined.split()) >= 4 or re.match(r"\d+\.[a-z]?\.? ?[A-Z].*\?", joined)):
            blocks.append((part, joined))
        para.clear()

    for l in text.replace("\f", "\n").split("\n"):
        s = re.sub(r"\s{3,}", "  ", l.strip())
        s = re.sub(r"\s+A-\s*$|\b(Yes|No)\b(?=\s*$)|\s{2}Yes\s{1,}No$", "", s).strip()
        head = re.match(r"(Part \d+\. .+?)(\s*\(continued\).*|\s{2,}.*)?$", s)
        if head and not re.search(r"skip to|space provided", s):
            flush()
            part = head.group(1).split(" (Select only")[0]
            continue
        if not s or re.search(r"Form N-400.*Page \d+ of|^For USCIS|^[►▶]|^A-$", s):
            continue
        if re.match(r"(\d+\.|[a-z]\.)", s):
            flush()
        para.append(s)
    flush()
    return f"Form N-400, Application for Naturalization (edition {edition.group(1) if edition else '?'})", passages(blocks)


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
    os.makedirs(folder, exist_ok=True)
    manual = [(p, c) for p, n in MANUAL.items() for c in range(1, n + 1)]
    manual_path = lambda p, c: f"policy-manual/volume-12-part-{p}-chapter-{c}"
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(lambda p: fetch(folder, p), [*PAGES, INSTRUCTIONS, FORM, *[manual_path(*m) for m in manual]]))

    sources, rows = [], []

    def add(path, name, found):
        assert found, path
        sources.append({"name": name, "url": SITE + path})
        rows.extend({"s": len(sources) - 1, "h": h, "t": t} for h, t in found)

    add(FORM, *from_form(fetch(folder, FORM)))
    add(INSTRUCTIONS, *from_instructions(fetch(folder, INSTRUCTIONS)))
    for path in PAGES:
        add(path, *from_html(fetch(folder, path)))
    for p, c in manual:
        title, found = from_html(fetch(folder, manual_path(p, c)))
        add(manual_path(p, c), f"USCIS Policy Manual, Volume 12, Part {p.upper()}, {title.replace(' - ', ': ', 1)}", found)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf8") as f:
        f.write('{"read":"%s",\n"sources":[\n' % datetime.date.today().isoformat())
        f.write(",\n".join(json.dumps(s, ensure_ascii=False) for s in sources))
        f.write('\n],\n"passages":[\n')
        f.write(",\n".join(json.dumps(r, ensure_ascii=False) for r in rows))
        f.write("\n]}\n")
    print(len(sources), "sources,", len(rows), "passages,", sum(len(r["t"].split()) for r in rows), "words,", os.path.getsize(OUT) // 1024, "KB")


main()
