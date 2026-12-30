#!/usr/bin/env python3
"""Build a classroom ZIP from a reviewed checkout, without walking the directory."""
import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "index.html", "README.md", "README.el.md", "docs/classroom.md", "docs/classroom.el.md",
    "docs/use-and-care.md", "docs/use-and-care.el.md",
    "LICENSE", "NOTICE", "LICENSES/Apache-2.0.txt",
    "src/style.css", "src/app.js", "src/classroom.js", "src/dictionary.js", "src/greek.js",
    "src/letters.js", "src/numbers.js", "src/random.js", "src/tournament.js",
    "data/projector-words-el.js", "data/projector-words-en.js",
    "data/proper-names-el.js", "data/proper-names-en.js",
    "data/words-el.js", "data/words-en.js", "data/MPL-1.1.txt",
    "data/LICENSE-words-el.txt", "data/LICENSE-words-en.txt",
    "data/source/el_GR.dic.gz", "data/source/hunspell-en_US-2026.02.25.zip",
    "data/source/hunspell-en_GB-ise-2026.02.25.zip",
    "data/source/README_el_GR.txt",
    "tools/build-wordlist.py", "tools/build-wordlist-en.py",
)


def contents(name):
    path = ROOT / name
    if path.resolve(strict=True) != path or not path.is_file():
        raise ValueError(f"Expected a regular file without symlinks: {name}")
    data = path.read_bytes()
    if name.startswith("README"):
        # The maintainer sections link to files that are deliberately excluded.
        before, rest = data.split(b"<!-- repository-only -->")
        _, after = rest.split(b"<!-- /repository-only -->")
        data = before + after.lstrip()
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="new ZIP path")
    destination = parser.parse_args().output
    buffer = BytesIO()
    with ZipFile(buffer, "w") as archive:
        for name in FILES:
            entry = ZipInfo(name)  # fixed timestamp, no host file metadata
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, contents(name), compress_type=ZIP_DEFLATED)
    with destination.open("xb") as output:
        output.write(buffer.getbuffer())
    print(f"Wrote {len(FILES)} files to {destination}")


if __name__ == "__main__":
    main()
