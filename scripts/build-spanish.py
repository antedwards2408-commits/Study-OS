"""Builds src/lib/exam/spanish.json from the official Spanish text of the 100 civics questions.

  python3 scripts/build-spanish.py 100q_Spanish_2021_SPA.docx

The .docx is on uscis.gov ("100 Civics Questions and Answers (Spanish)"). USCIS has no Spanish
version of the 128 questions of the 2025 test. Where a 2025 question is the same as one on the
2008 list, its official Spanish text is used; every other question stays English only. Nothing
is translated here.
"""
import difflib
import html
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# 2025 questions worded almost like a 2008 one, but not asking exactly the same.
NOT_THE_SAME = {53, 65, 81, 126}
# Office holders and local questions: the names in the document can be out of date.
NAMES_CHANGE = {20, 23, 28, 29, 39, 40, 43, 44, 46, 47}
SAME = 0.84


def paragraphs(path):
    xml = zipfile.ZipFile(path).read("word/document.xml").decode()
    for p in re.findall(r"<w:p[ >].*?</w:p>", xml, re.S):
        text = html.unescape(re.sub("<[^>]+>", "", re.sub(r"<w:(tab|br)/>", " ", p)))
        level = re.search(r'<w:ilvl w:val="(\d+)"', p)
        yield (level and level[1]), re.sub(r"\s+", " ", text).strip()


def plain(text):
    return re.sub(r"[^a-z0-9 ]", "", text.lower().replace("u.s.", "united states")).split()


spanish = []
for level, text in paragraphs(sys.argv[1]):
    if level == "0" and text:
        spanish.append({"q": re.sub(r"[.]?\*$", "", text).strip(), "a": []})
    elif level == "1" and text and spanish:
        spanish[-1]["a"].append(text)
assert len(spanish) == 100, len(spanish)

seed = (ROOT / "supabase/seed/civics.sql").read_text()
rows = json.loads(re.search(r"\$civics\$(.*?)\$civics\$", seed, re.S)[1])
old = [r for r in rows if r["id"].startswith("e2008")]
new = [r for r in rows if r["id"].startswith("e2025")]
number = lambda r: int(r["id"][-12:])

out = {}
for row, text in zip(old, spanish):
    n = number(row)
    same_count = len(text["a"]) == len(row["answer"]["accepted"])
    out[row["id"]] = {"q": text["q"], "a": text["a"] if same_count and n not in NAMES_CHANGE else []}
for row in new:
    ratio = lambda r: difflib.SequenceMatcher(None, plain(r["stem"]), plain(row["stem"])).ratio()
    twin = max(old, key=ratio)
    if ratio(twin) < SAME or number(row) in NOT_THE_SAME:
        continue
    answers = lambda r: sorted(
        " ".join(w for w in plain(re.sub(r"\([^)]*\)", "", a)) if w not in ("the", "because")) for a in r["answer"]["accepted"]
    )
    match = answers(row) == answers(twin)
    out[row["id"]] = {"q": out[twin["id"]]["q"], "a": out[twin["id"]]["a"] if match else []}

target = ROOT / "src/lib/exam/spanish.json"
target.write_text(json.dumps(out, ensure_ascii=False, indent=0) + "\n")
print(len(out), "questions,", sum(1 for k in out if k.startswith("e2025")), "of the 2025 list,",
      sum(1 for k, v in out.items() if k.startswith("e2025") and v["a"]), "of them with answers")
