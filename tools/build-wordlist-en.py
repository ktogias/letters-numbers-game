#!/usr/bin/env python3
"""Generate the English game dictionary from SCOWLv2 en_US Hunspell data.

Inputs: Fedora hunspell-en-US-0.20260225-3.fc45, /usr/share/hunspell/en_US.{dic,aff}.
The input digests are recorded in the output. Expand the simple prefix/suffix
rules and their permitted cross products in this pinned affix file. Keep only
lowercase ASCII letter forms, length 2–10, and exclude NOSUGGEST-flagged
stems and their expansions. Remove explicitly reviewed abbreviation-only
forms (the source lacks a dedicated abbreviation flag) and Roman numerals. Verify generated forms against Hunspell
1.7.6. No claim is made that the resulting list excludes all adult vocabulary
or contains every English word; a presenter remains the judge.
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

DEFAULT = Path("/usr/share/hunspell/en_US.dic")
OUTPUT = Path(__file__).resolve().parent.parent / "data" / "words-en.js"
DIC_SHA = "36efe178f2cc05648a3c2746c1b202d2d09d3f7fa52dba124be92b97ca21b704"
AFF_SHA = "9355d1788c8196b9fc5a3a15905008aa2cf5a697b5da562e158e48e7b9980a00"

# Explicitly reviewed lowercase abbreviations/initialisms in the pinned source.
# This is not exhaustive and must not remove ordinary homographs such as "id",
# "ad", "corps", "fig", "min" or "ref". The judge resolves other ambiguities
# and can approve an independently valid form missing from this list.
ABBREVIATION_ONLY = frozenset("""
    abbr abbrev abbrevs adj adv asap aka approx assn assoc avg bldg blvd
    cf dept etc excl govt incl intl kph ltd misc mph mtn natl oz pg pp
    qty resp rpm tsp tbsp univ vs wk yr yrs
""".split())

HUNSPELL_VERSION = "1.7.6"

# The source lists lowercase Roman numerals. Keep only the reviewed forms that
# are also words: "div", "mi", "mix" and the Greek letter "xi".
ROMAN_NUMERAL = re.compile(r"m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})")
NUMERAL_WORDS = frozenset({"div", "mi", "mix", "xi"})


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(dic: Path, aff: Path):
    # This intentionally supports the pinned format, not arbitrary Hunspell grammar.
    if sha(dic) != DIC_SHA or sha(aff) != AFF_SHA:
        raise ValueError("Unexpected SCOWL source; review affix semantics and update pins")
    rules = {}
    for line in aff.read_text(encoding="utf-8").splitlines():
        p = line.split()
        if p and p[0] in ("PFX", "SFX"):
            kind, flag = p[:2]
            if len(p) == 4:
                rules[flag] = (kind, p[2] == "Y", [])
            elif len(p) == 5:
                strip, add, condition = p[2:]
                rules[flag][2].append((strip if strip != "0" else "", add if add != "0" else "", condition))
            else:
                raise ValueError(f"Unknown affix rule: {line}")

    def forms(word, flag):
        kind, _, entries = rules[flag]
        for strip, add, condition in entries:
            if kind == "PFX":
                if word.startswith(strip) and re.match(condition, word):
                    yield add + word[len(strip):]
            elif word.endswith(strip) and re.search(condition + "$", word):
                yield (word[:-len(strip)] if strip else word) + add

    def expansions(word, flags):
        result = {word}
        prefixes = [f for f in flags if f in rules and rules[f][0] == "PFX"]
        suffixes = [f for f in flags if f in rules and rules[f][0] == "SFX"]
        for flag in prefixes + suffixes:
            result.update(forms(word, flag))
        for p in prefixes:
            for s in suffixes:
                if rules[p][1] and rules[s][1]:
                    # Cross only flags that the original stem carries and whose
                    # rules explicitly permit crossing; recheck every candidate.
                    for suffix in forms(word, s):
                        result.update(forms(suffix, p))
                    for prefix in forms(word, p):
                        result.update(forms(prefix, s))
        return result

    words, excluded = set(), set()
    for line in dic.read_text(encoding="utf-8").splitlines()[1:]:
        word, _, flags = line.partition("/")
        if not re.fullmatch(r"[a-z]+", word) or "c" in flags:  # c is ONLYINCOMPOUND
            continue
        target = excluded if "!" in flags else words
        target.update(expansions(word, flags))
    version = subprocess.run(["hunspell", "-v"], text=True, capture_output=True, check=True).stdout
    if f"Hunspell {HUNSPELL_VERSION})" not in version:
        raise ValueError(f"Hunspell {HUNSPELL_VERSION} is required, found: {version.splitlines()[0]}")
    candidates = sorted(w for w in words - excluded - ABBREVIATION_ONLY if re.fullmatch(r"[a-z]{2,10}", w)
                        and (w in NUMERAL_WORDS or not ROMAN_NUMERAL.fullmatch(w)))
    check = subprocess.run(
        ["hunspell", "-d", str(dic.with_suffix("")), "-l"],
        input="\n".join(candidates) + "\n", text=True, capture_output=True, check=True,
    )
    if check.stderr.strip():
        raise ValueError(check.stderr)
    invalid = set(check.stdout.splitlines())
    return sorted(w.upper() for w in candidates if w not in invalid)


def main():
    dic = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else OUTPUT
    words = build(dic, dic.with_suffix(".aff"))
    payload = json.dumps("\n".join(words))
    output.write_text(f"""/*
 * English game word list (generated, do not edit).
 * Modified SCOWLv2 / en_US Hunspell dictionary, Copyright 2000-2026 by Kevin Atkinson.
 * Affix file Copyright 1993, Geoff Kuenning. See LICENSE-words-en.txt.
 * Fedora hunspell-en-US-0.20260225-3.fc45; dic SHA-256 {DIC_SHA},
 * aff SHA-256 {AFF_SHA}. {len(words)} normalized forms; lengths 2..10.
 * Explicit abbreviation-only exclusions: see ABBREVIATION_ONLY in the generator.
 * Roman numerals are excluded unless listed in NUMERAL_WORDS there.
 * Reproduce with tools/build-wordlist-en.py and the pinned inputs, Hunspell 1.7.6.
 */
(function (root) {{
  "use strict";
  const words = {payload};
  if (typeof module === "object" && module.exports) {{
    module.exports = words;
  }} else {{
    root.LNG = root.LNG || {{}};
    root.LNG.wordsEn = words;
  }}
}})(typeof self !== "undefined" ? self : this);
""", encoding="utf-8")
    print(f"wrote {len(words)} words to {output}")


if __name__ == "__main__":
    main()
