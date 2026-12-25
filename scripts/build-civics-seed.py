#!/usr/bin/env python3
"""Builds supabase/seed/civics.sql from the official USCIS documents.

    python3 scripts/build-civics-seed.py <folder> <YYYY-MM-DD>

The folder holds these files, downloaded from www.uscis.gov on the given date:

    q2025.pdf      /sites/default/files/document/questions-and-answers/2025-Civics-Test-128-Questions-and-Answers.pdf
    q2008.pdf      /sites/default/files/document/questions-and-answers/OoC_100_Questions_2008_Civics_Test_V1.pdf
    guide2025.pdf  /sites/default/files/document/brochures/USCIS-2025-Civics-Test-Study-Guide.pdf
    updates.html   /citizenship/testupdates

Nothing here is written by us: questions, answers and explanations are copied word for word.
Explanations are passages of the USCIS study guide "One Nation, One People" (M-1175), picked in
EXPLANATIONS by their first and last words; a passage that isn't in the guide stops the build.

Run it again when an officeholder changes, then run the new SQL file in Supabase.
Needs pdftotext (poppler) and PyMuPDF.
"""
import datetime
import html
import json
import re
import subprocess
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://www.uscis.gov"
SOURCES = {
    "2025": ("USCIS: 128 Civics Questions and Answers (2025 version)",
             SITE + "/sites/default/files/document/questions-and-answers/2025-Civics-Test-128-Questions-and-Answers.pdf"),
    "2008": ("USCIS: Civics Questions and Answers (2008 version)",
             SITE + "/sites/default/files/document/questions-and-answers/OoC_100_Questions_2008_Civics_Test_V1.pdf"),
}
GUIDE = ("USCIS: One Nation, One People, 2025 Civics Test Study Guide",
         SITE + "/sites/default/files/document/brochures/USCIS-2025-Civics-Test-Study-Guide.pdf")
SIZES = {"2025": 128, "2008": 100}
# Which ids in src/lib/exam/civics.ts belong to a version.
EXAM_ID = {"2025": "a0000000-0000-4000-8000-000000000002", "2008": "a0000000-0000-4000-8000-000000000003"}
TOPIC_BASE = {"2025": 100, "2008": 200}

# How many answers the officer asks for, where it is more than one. The number is a word in the
# question; "the two parts", "three branches" and the like are one answer on the official list.
NEED = re.compile(r"^(?:Name|What are|There were 13 original states\. Name) (two|three|five)\b(?! (?:parts|major|branches))")
COUNT = {"two": 2, "three": 3, "five": 5}

# (page, first words, last words, 2025 numbers, 2008 numbers). No last words: the first words are
# the whole passage.
EXPLANATIONS = [
    (15, "The sixth section of the Constitution says", "must follow the Constitution.", [2], [1]),
    (8, "The Constitution sets up the government and enshrines the basic rights of the American People.", None, [3], [2]),
    (9, "The Preamble also says that under", "local, state, and U.S. governments.", [4], []),
    (9, "The idea of self-government is in", "“We the people”.", [], [3]),
    (15, "A change to the Constitution is called an amendment. The Founders", "to be able to make changes to the Constitution.", [], [4]),
    (15, "For an amendment to be added", "to be added to the Constitution.", [5], []),
    (16, "The first 10 amendments to the Constitution are called", "living in the United States.", [6], [5]),
    (16, "There are 27 amendments to the Constitution. Some", "elections in the United States.", [7, 63], [7, 48]),
    (74, "The Declaration of Independence highlights the importance", "their own freedom.", [8], []),
    (49, "Another word for “Declaration” is", "“statement of freedom.”", [9], []),
    (49, "The Declaration of Independence announced our", "July 4th.", [], [8]),
    (49, "In the Declaration of Independence, Thomas Jefferson wrote", "the pursuit of happiness.", [11, 87], [9]),
    (63, "The economic system in the United States is", "make money.", [12], [11]),
    (15, "In the United States, we support", "Constitution and the rule of law.", [13], [12]),
    (12, "During the Constitutional Convention, the Founders were afraid", "from becoming too powerful.", [15], [14]),
    (10, "The three branches of government are called", "the Judicial Branch.", [16], [13]),
    (24, "The President of the United States is in charge of the Executive Branch.", None, [17], [15]),
    (22, "The Constitution says that Congress makes federal laws.", "in the United States must follow.", [18], [16]),
    (18, "They came to an agreement to have two parts", "Representatives and the Senate.", [19], [17]),
    (64, "On December 8, President Roosevelt announced", "under the Constitution.", [20], []),
    (20, "There are 100 U.S. Senators in the Senate.", "all the people of a state.", [21, 31], [18, 24]),
    (20, "U.S. Senators are elected for six years.", "that they represent.", [22], [19]),
    (20, "To find the name of your U.S. Senators, please visit: senate.gov.", None, [23], [20]),
    (19, "The 435 voting members of the House", "to serve as a representative in the House of Representatives.", [24], [21]),
    (20, "Members of the House of Representatives are elected every two years.", None, [25], [22]),
    (18, "States that have more people have more representatives", "two U.S. Senators.", [27], []),
    (18, "When the Constitutional Convention started", "Representatives and the Senate.", [28], []),
    (20, "To find the name of your Representative for your congressional district please visit: house.gov.", None, [29], [23]),
    (20, "The leader of the House of Representatives is called", "speaker.gov.", [30], [47]),
    (19, "Each state is divided into congressional districts.", "to serve as a representative in the House of Representatives.", [33, 34], []),
    (19, "Some states have more representatives in the House", "people have more representatives in the House of Representatives.", [35], [25]),
    (26, "U.S. citizens vote for President in November", "elected for four years.", [36], [26, 27]),
    (64, "Franklin Roosevelt was the longest-serving", "only be elected President two times.", [37], []),
    (26, "To find the name of the President of the United States now, please visit: whitehouse.gov.", None, [38], [28]),
    (27, "To find the name of the Vice President of the United States now, please visit: whitehouse.gov.", None, [39], [29]),
    (27, "The Constitution says that if the President can no longer", "the Vice President becomes the President.", [40], [30]),
    (27, "If both the President and the Vice President", "becomes President.", [], [31]),
    (22, "If the President agrees with the bill", "override the veto.", [41, 43, 44], [33, 34]),
    (26, "The President of the United States is the Commander in Chief", "serving in U.S. military.", [42], [32]),
    (29, "The President nominates someone", "to become a federal judge.", [45], []),
    (24, "The other parts of the Executive Branch are", "in the federal government.", [46], []),
    (25, "A “cabinet” is another word", "advises the President.", [47], [35]),
    (24, "The people who lead the Executive Departments", "the Secretary of Homeland Security.", [48], [36]),
    (29, "The parts of the Judicial Branch are", "highest court in the United States.", [50], []),
    (31, "One of the important roles of the Judicial Branch", "follows the Constitution.", [51], [37]),
    (31, "There are no other courts in the United States", "highest court in the United States.", [52], [38]),
    (31, "There are nine justices on the Supreme Court.", "vote on the decision.", [53], [39]),
    (31, "A majority means that more than half", "to have a majority.", [54], []),
    (29, "The Founders wanted federal judges to make decisions", "not elected to office.", [56], []),
    (31, "The Chief Justice serves as a leader", "voting on each case.", [57], [40]),
    (13, "For example, under the Constitution, the federal government", "use for money in the United States.", [58], [41]),
    (14, "For example, state governments have the power", "adult education programs.", [59], [42]),
    (14, "Under the Constitution, powers not delegated", "or to the people.", [60], []),
    (14, "Each of the 50 states has a governor.", "usa.gov/state-governor.", [61], [43]),
    (35, "In the United States, voting in federal elections is", "and the President.", [64], [49, 50]),
    (34, "One right or freedom in the First Amendment is", "without fear of going to jail.", [65], [6, 51]),
    (34, "Another right or freedom in the First Amendment is", "not practice a religion.", [], [10]),
    (71, "We show loyalty to the flag", "over our heart.", [66], [52]),
    (36, "When applicants for naturalization take", "loyalty to the United States.", [67], [53]),
    (36, "Naturalization is one way that", "set by Congress.", [68], []),
    (34, "People can use their Freedom of Speech", "an issue or policy.", [69], [55]),
    (26, "In the United States, serving in the U.S. Armed Forces is", "serving in the U.S. Armed Forces.", [70], []),
    (35, "For example, it is the law that everyone", "April 15.", [71], [56]),
    (35, "Currently, U.S. citizens 18 and older can vote in federal elections.", None, [], [54]),
    (35, "All men who are U.S. citizens or legal residents", "Selective Service.", [], [57]),
    (26, "Today, there are two major political parties", "the Republican Party.", [], [45]),
    (26, "When a person runs for President", "by a political party.", [], [46]),
    (44, "Many colonists who settled in Jamestown", "gold and silver.", [73], [58]),
    (46, "In 1620, a group of English colonists", "religious freedom.", [73], [58]),
    (43, "Native Americans lived in North and South America for", "form of government.", [74], [59]),
    (45, "Other European countries that had colonies took", "taken to North and South America.", [75], [60]),
    (47, "In 1775, the colonists went to war", "the United States of America.", [76], []),
    (48, "Many colonists began to protest", "govern themselves.", [77], [61]),
    (74, "Thomas Jefferson wrote the Declaration", "July 4, 1776.", [78, 79], [62, 63]),
    (50, "The United States stopped fighting", "signed a treaty in 1783.", [80], []),
    (38, "When the U.S. first became a country", "East Coast of the United States.", [81], [64]),
    (52, "The Constitution was written in 1787.", "adopted in 1776.", [82], [66]),
    (52, "In 1787, leaders from all the 13", "at the Constitutional Convention.", [], [65]),
    (52, "James Madison, Alexander Hamilton, and John Jay wrote", "across the United States.", [83, 84, 88, 89], [67]),
    (34, "All of the writers of the Federalist Papers", "“Publius”.", [83], [67]),
    (50, "Benjamin Franklin was a Founder who", "Great Britain in 1783.", [85], [68]),
    (53, "When the new government was created, George Washington", "“Father of Our Country”.", [86], [69, 70]),
    (54, "In 1803, the United States purchased", "fighting in Europe.", [90], [71]),
    (56, "In 1846, the U.S. went to war", "United States in the 1800s.", [91], [72]),
    (59, "The Civil War was fought between", "1861 – 1865.", [92], [73]),
    (59, "One problem that led to the Civil War was", "slavery legal in the whole country.", [], [74]),
    (60, "The North won the Civil War", "political reasons.", [93], []),
    (60, "Abraham Lincoln led the United States", "in most Southern states.", [94], [75]),
    (60, "During the Civil War, Abraham Lincoln signed", "after the Civil War was over.", [95], [76]),
    (61, "On December 6, 1865, the 13th", "illegal in the United States.", [96], []),
    (59, "Susan B. Anthony is another person", "vote in the United States.", [99], [77]),
    (63, "World War I is one war fought", "1917 – 1918.", [100], [78]),
    (63, "Woodrow Wilson was President during", "1913 – 1921.", [], [79]),
    (63, "The Great Depression had terrible effects", "homes and their money.", [103], []),
    (64, "Franklin Roosevelt was President during two", "World War II.", [105], [80]),
    (64, "On December 7, 1941, Japan attacked", "voted to declare war.", [106], []),
    (64, "During World War II, the U.S. fought", "fought against Japan, Germany, and Italy.", [], [81]),
    (65, "In 1953, Dwight Eisenhower became", "general in World War II.", [107], [82]),
    (65, "Russia controlled many nearby countries.", "in the Cold War.", [108], []),
    (65, "During the Cold War, the main concern", "from becoming communist.", [109, 110, 111], [83]),
    (66, "Soon after World War II ended", "to vote based on their race.", [112], [84]),
    (66, "For example, Martin Luther King, Jr., fought", "to have civil rights.", [113], [85]),
    (67, "On September 11, 2001, terrorists attacked", "Shanksville, Pennsylvania.", [115], [86]),
    (55, "Native Americans are also called American Indians.", "tribes in the United States.", [117], [87]),
    (65, "In 1969, the U.S. became", "on the moon.", [118], []),
    (41, "There are also many rivers", "states in the West.", [], [88]),
    (40, "The ocean on the West Coast of the United States is called the Pacific Ocean.", None, [], [89]),
    (40, "The ocean on the East Coast of the United States is called the Atlantic Ocean.", None, [], [90]),
    (38, "The U.S. also has five territories.", "is not a state.", [], [91]),
    (40, "The country that borders the U.S. to the north", "that border Canada.", [], [92]),
    (56, "Today, the states of California, Arizona", "all border Mexico.", [], [93]),
    (41, "Washington, D.C., is named after", "by the federal government.", [119], [94]),
    (69, "The Statue of Liberty is in New York Harbor", "visit the Statue of Liberty.", [120], [95]),
    (71, "The flag has 13 red and white stripes.", "13 original colonies.", [121], [96]),
    (38, "Today, the U.S. has 50 states.", "one star for each state.", [122], [97]),
    (72, "“Spangled” refers to the stars", "during the War of 1812.", [123], [98]),
    (74, "Independence Day, or the Fourth of July", "birth of the nation.", [125], [99]),
    (72, "National holidays are sometimes called", "by the President.", [126], [100]),
    (73, "Memorial Day honors men and women", "last Monday in May.", [127], []),
    (75, "Veterans Day is a national holiday when", "service of the United States.", [128], []),
]


def squash(text: str) -> str:
    """One line of plain text: no soft hyphens, control characters or double spaces."""
    return re.sub(r"\s+", " ", re.sub(r"[\u00ad\x00-\x08\x0e-\x1f]", "", text)).strip()


def parse_list(pdf: Path, version: str) -> list[dict]:
    text = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], check=True, capture_output=True, text=True).stdout
    questions: list[dict] = []
    topic = 0
    target = None  # what a line without a number or bullet continues
    for raw in text.splitlines():
        line = squash(raw)
        if not line or "uscis.gov/citizenship" in line and re.match(r"^\d+ of \d+ ", line):
            continue
        if re.search(r"www\.uscis\.gov$", line) or line.startswith(("* If you are 65", "may study just the questions")):
            continue
        if re.match(r"^[A-C]: ", line):
            topic, target = topic + 1, None
            continue
        if re.fullmatch(r"[A-Z ]+", line):
            target = None
            continue
        number = re.match(r"^(\d+)\. (.+)$", line)
        bullet = re.match(r"^[•▪] (.+)$", line)
        if number and topic and int(number[1]) == len(questions) + 1:
            questions.append({"number": int(number[1]), "topic": topic, "stem": number[2], "answers": [], "extra": ""})
            target = "stem"
        elif bullet and questions:
            questions[-1]["answers"].append(bullet[1])
            target = "answer"
        elif line.startswith(("[", "For a complete list")) and questions:
            questions[-1]["extra"] = line
            target = "extra"
        elif target == "stem":
            questions[-1]["stem"] += " " + line
        elif target == "answer":
            questions[-1]["answers"][-1] += " " + line
        elif target == "extra":
            questions[-1]["extra"] += " " + line
    for q in questions:
        q["senior"] = q["stem"].endswith("*")
        q["stem"] = q["stem"].rstrip("* ")
    if len(questions) != SIZES[version] or any(not q["answers"] for q in questions):
        sys.exit(f"{pdf.name}: expected {SIZES[version]} questions with answers, got {len(questions)}")
    return questions


def parse_updates(page: Path) -> dict[str, dict[int, list[str]]]:
    """Current officeholders: {version: {number: [answers]}}."""
    text = re.sub(r"<(script|style).*?</\1>", "", page.read_text(encoding="utf8"), flags=re.S)
    items = re.findall(r"<(h\d|p|li)\b[^>]*>(.*?)</\1>", text, flags=re.S)
    found: dict[str, dict[int, list[str]]] = {"2008": {}, "2025": {}}
    version = number = None
    for tag, inner in items:
        line = squash(html.unescape(re.sub(r"<[^>]+>", "", inner)))
        if re.match(r"^Civics Test \((2008|2025) ", line):
            version, number = re.search(r"2008|2025", line)[0], None
        elif version and (m := re.match(r"^(\d+)\. ", line)):
            number = int(m[1])
            found[version][number] = []
        elif version and number and tag == "li":
            found[version][number].append(line)
        elif line.startswith("Last Reviewed"):
            version = None
    return found


def explanations(guide: Path) -> dict[str, dict[int, list[tuple[int, str]]]]:
    pages = {}
    out: dict[str, dict[int, list[tuple[int, str]]]] = {"2025": {}, "2008": {}}
    with pymupdf.open(guide) as doc:
        for page, first, last, *numbers in EXPLANATIONS:
            if page not in pages:
                blocks = " ".join(b[4] for b in doc[page - 1].get_text("blocks") if b[6] == 0)
                blocks = squash(re.sub(r"[●○•❏]", " ", blocks))
                pages[page] = re.sub(r"(\w)- (\w)", r"\1-\2", blocks)
            text = pages[page]
            start = text.find(first)
            end = start + len(first) if last is None else text.find(last, start) + len(last or "")
            if start < 0 or end <= start or end - start > 1200:
                sys.exit(f"Study guide page {page}: passage not found: {first!r} ... {last!r}")
            for version, list_ in zip(("2025", "2008"), numbers):
                for n in list_:
                    out[version].setdefault(n, []).append((page, text[start:end]))
    return out


def build(folder: Path, day: str) -> list[dict]:
    updates = parse_updates(folder / "updates.html")
    notes = explanations(folder / "guide2025.pdf")
    rows = []
    for version in ("2025", "2008"):
        for q in parse_list(folder / f"q{version}.pdf", version):
            n, accepted, note = q["number"], [], q["extra"].strip("[]")
            for answer in q["answers"]:
                aside = re.search(r"\s*\[(.+)\]$", answer)
                if aside:
                    answer, note = answer[: aside.start()], aside[1]
                if answer.startswith("Visit uscis.gov/citizenship/testupdates"):
                    accepted = updates[version].get(n) or sys.exit(f"{version} question {n}: no current answer")
                    note = f"This is the answer USCIS listed on {day}. It can change. {answer}"
                elif answer == "Answers will vary.":
                    note = f"{answer} {note}".strip()
                else:
                    accepted.append(answer)
            # "Also acceptable are New Jersey, near New York City, and on the Hudson (River)."
            if note.startswith("Also acceptable are "):
                also = note.removeprefix("Also acceptable are ").rstrip(".")
                accepted += [a.removeprefix("and ") for a in also.split(", ")]
                note = ""
            passages = notes[version].get(n, [])
            source = ""
            if passages:
                numbers = " and ".join(str(p) for p, _ in passages)
                label = "page" if len(passages) == 1 else "pages"
                source = f"\n\nFrom the USCIS study guide One Nation, One People, {label} {numbers}."
            need = NEED.match(q["stem"])
            rows.append({
                "id": f"e{version}000-0000-4000-8000-{n:012d}",
                "exam": EXAM_ID[version],
                "topic": f"c0000000-0000-4000-8000-{TOPIC_BASE[version] + q['topic']:012d}",
                "stem": q["stem"],
                "options": {"need": COUNT[need[1]] if need else 1},
                "answer": {"accepted": accepted, **({"note": note} if note else {})},
                "rationale": "\n\n".join(t for _, t in passages) + source,
                "refs": [{"title": t, "url": u} for t, u in ([SOURCES[version]] + ([GUIDE] if passages else []))],
                "senior": q["senior"],
            })
    return rows


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    date = datetime.date.fromisoformat(sys.argv[2])
    rows = build(Path(sys.argv[1]), f"{date:%B} {date.day}, {date.year}")
    for version in ("2025", "2008"):
        mine = [r for r in rows if r["id"].startswith(f"e{version}")]
        number = lambda r: int(r["id"][-12:])
        print(version, len(mine), "questions,", sum(bool(r["rationale"]) for r in mine), "with an explanation")
        print("  senior:", [number(r) for r in mine if r["senior"]])
        print("  local: ", [number(r) for r in mine if not r["answer"]["accepted"]])
        print("  need>1:", {number(r): r["options"]["need"] for r in mine if r["options"]["need"] > 1})
    body = ",\n".join(json.dumps({k: v for k, v in r.items() if k != "senior"}, ensure_ascii=False) for r in rows)
    assert "$civics$" not in body
    (ROOT / "supabase/seed/civics.sql").write_text(f"""-- The official civics test questions: 128 for the 2025 test and 100 for the 2008 test.
-- Questions, answers and explanations are copied word for word from U.S. Citizenship and
-- Immigration Services (USCIS) documents, downloaded from www.uscis.gov on {date}.
-- PassN400 is not affiliated with USCIS.
--
-- Run supabase/migrations/0008_civics.sql first, on its own. Safe to run more than once.
-- Made by scripts/build-civics-seed.py; don't edit by hand.

insert into public.questions
  (id, exam_id, category_id, type, stem, options, answer, rationale, "references", difficulty, discrimination, status)
select q.id, q.exam, q.topic, 'short_answer', q.stem, q.options, q.answer, q.rationale, q.refs, 0, 1, 'live'
from jsonb_to_recordset($civics$[
{body}
]$civics$::jsonb) as q(id uuid, exam uuid, topic uuid, stem text, options jsonb, answer jsonb, rationale text, refs jsonb)
on conflict (id) do update set
  exam_id = excluded.exam_id, category_id = excluded.category_id, type = excluded.type, stem = excluded.stem,
  options = excluded.options, answer = excluded.answer, rationale = excluded.rationale,
  "references" = excluded."references", status = excluded.status,
  -- Only counts as a new version when something a learner sees has changed.
  version = public.questions.version + (
    (public.questions.stem, public.questions.options, public.questions.answer, public.questions.rationale)
    is distinct from (excluded.stem, excluded.options, excluded.answer, excluded.rationale)
  )::int;
""", encoding="utf8")


if __name__ == "__main__":
    main()
