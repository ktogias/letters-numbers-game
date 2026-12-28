#!/usr/bin/env python3
"""Generate the English game dictionary from SCOWLv2 en_US and en_GB-ise Hunspell data.

Inputs: the bundled SCOWL 2026.02.25 standard en_US and en_GB-ise releases.
An alternate pinned en_US release ZIP or extracted en_US.dic and output path
may be passed as before; the pinned British sibling remains a default input.
The input digests are recorded in the output. Expand the simple prefix/suffix
rules and their permitted cross products in each pinned affix file. Keep only
lowercase ASCII letter forms, length 2–10, and exclude NOSUGGEST-flagged
stems and their expansions from either source. Remove explicitly reviewed
abbreviation-only forms (the sources lack a dedicated abbreviation flag) and
Roman numerals. Verify each generated form against its source in Hunspell 1.7.6
and take the sorted union. No claim is made that the resulting list excludes all adult vocabulary
or contains every English word; a presenter remains the judge.
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
DEFAULT = DATA / "source" / "hunspell-en_US-2026.02.25.zip"
DEFAULT_GB = DATA / "source" / "hunspell-en_GB-ise-2026.02.25.zip"
OUTPUT = DATA / "words-en.js"
ZIP_SHA = "ac8e73310e951d88c52c2cf2ba54ceaca34f8486a81630ac8a75dc5f931179f9"
DIC_SHA = "ab012ae86ce4b46b60db5b150869288de9c4a87bc747911764e582125b1b961e"
AFF_SHA = "526e1dc32d1c0e8806dd72809c017b5546f2104b08b9424a4c47311aca526cca"
GB_ZIP_SHA = "d6fbb91ae7824c52fb02f74d7bc2cd9092f130faec60f42326a59437fa7247a3"
GB_DIC_SHA = "4fdb00d235ac2f0634f455f757ba15036261f1557e1b693ac264ee42dbd7c7eb"
GB_AFF_SHA = "e5478627cc7413a2874134b518c9a3dc667a8886414c72ed47eea65185bd3a88"

# Explicitly reviewed lowercase abbreviations/initialisms in the pinned source.
# This is not exhaustive and must not remove ordinary homographs such as "id",
# "ad", "corps", "fig", "min" or "ref". The judge resolves other ambiguities
# and can approve an independently valid form missing from this list.
ABBREVIATION_ONLY = frozenset("""
    abbr abbrev abbrevs adj adv asap aka approx assn assoc avg bldg blvd
    cf dept etc excl govt incl intl kph ltd misc mph mtn natl oz pg pp
    qty resp rpm tsp tbsp univ vs wk yr yrs
    bpm vhf ssh hdqrs kg bps cpd cpl cwt db dbl dds dpt fps ftp ftps fwd
    hgt hp hr hrs jct km kph lbw mg mfg mfr mfrs mgr mpg mtg pct pkg pkt ppm ppr pvt
    prev qts rcpt rps shpt sqq std tbs tnpk twp vlf wpm
""".split())

HUNSPELL_VERSION = "1.7.6"

# The source lists lowercase Roman numerals. Keep only the reviewed forms that
# are also words: "div", "mi", "mix" and the Greek letter "xi".
ROMAN_NUMERAL = re.compile(r"m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})")
NUMERAL_WORDS = frozenset({"div", "mi", "mix", "xi"})


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(dic: Path, aff: Path, dic_sha: str, aff_sha: str):
    # This intentionally supports the pinned format, not arbitrary Hunspell grammar.
    if sha(dic) != dic_sha or sha(aff) != aff_sha:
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
    # Keep excluded forms for the cross-source safety filter: an unflagged
    # spelling in one source must not undo the other source's NOSUGGEST flag.
    return {w for w in candidates if w not in invalid}, excluded


def build_source(source, name, zip_sha, dic_sha, aff_sha):
    if source.suffix == ".zip":
        if sha(source) != zip_sha:
            raise ValueError(f"Unexpected SCOWL {name} release archive")
        with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(source) as archive:
            for ext in ("dic", "aff"):
                filename = f"{name}.{ext}"
                (Path(tmp) / filename).write_bytes(archive.read(filename))
            return build(Path(tmp) / f"{name}.dic", Path(tmp) / f"{name}.aff", dic_sha, aff_sha)
    return build(source, source.with_suffix(".aff"), dic_sha, aff_sha)


def main():
    us_source = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else OUTPUT
    gb_source = Path(sys.argv[3]) if len(sys.argv) > 3 else DEFAULT_GB
    us_words, us_excluded = build_source(us_source, "en_US", ZIP_SHA, DIC_SHA, AFF_SHA)
    gb_words, gb_excluded = build_source(gb_source, "en_GB-ise", GB_ZIP_SHA, GB_DIC_SHA, GB_AFF_SHA)
    words = sorted(w.upper() for w in (us_words | gb_words) - us_excluded - gb_excluded)
    payload = json.dumps("\n".join(words))
    output.write_text(f"""/*
 * English game word list (generated, do not edit).
 * Modified SCOWLv2 / en_US and en_GB-ise Hunspell dictionaries,
 * Copyright 2000-2026 by Kevin Atkinson.
 * Affix file Copyright 1993, Geoff Kuenning. See LICENSE-words-en.txt.
 * SCOWL en_US 2026.02.25; dic SHA-256 {DIC_SHA},
 * aff SHA-256 {AFF_SHA}.
 * SCOWL en_GB-ise 2026.02.25; dic SHA-256 {GB_DIC_SHA},
 * aff SHA-256 {GB_AFF_SHA}.
 * Release ZIP SHA-256 en_US: {ZIP_SHA}, en_GB-ise: {GB_ZIP_SHA}.
 * {len(words)} normalized forms; lengths 2..10.
 * Union of validated forms; NOSUGGEST flags in either source exclude the form.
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
