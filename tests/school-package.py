"""Check the school ZIP against the offline page, documentation and licence files."""
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT / "tools/build-school-package.py"


def test_package():
    with tempfile.TemporaryDirectory() as temporary:
        output = Path(temporary) / "school.zip"
        command = [sys.executable, str(BUILDER), str(output)]
        subprocess.run(command, cwd=temporary, check=True)
        original = output.read_bytes()
        assert subprocess.run(command, capture_output=True).returncode != 0
        assert output.read_bytes() == original
        with zipfile.ZipFile(output) as package:
            assert package.testzip() is None
            expected = {
                "index.html", "LICENSE", "NOTICE", "LICENSES/Apache-2.0.txt",
                "README.md", "README.el.md", "docs/classroom.md", "docs/classroom.el.md",
                "docs/use-and-care.md", "docs/use-and-care.el.md",
                "data/LICENSE-words-el.txt", "data/LICENSE-words-en.txt", "data/MPL-1.1.txt",
                "data/source/el_GR.dic.gz", "data/source/hunspell-en_US-2026.02.25.zip",
                "data/source/hunspell-en_GB-ise-2026.02.25.zip",
                "data/source/README_el_GR.txt",
                "tools/build-wordlist.py", "tools/build-wordlist-en.py",
            }
            html = package.read("index.html").decode()
            assets = re.findall(r'(?:src|href)="([^"]+)"', html)
            assert all(re.fullmatch(r"(?:src|data)/[a-z-]+\.(?:js|css)", name) for name in assets)
            expected.update(assets)
            # Lazy dictionary assets are declared in the loader instead of
            # index.html. Verify that every concrete local script is shipped.
            lazy_assets = set(re.findall(r'"(data/[a-z-]+\.js)"', package.read("src/dictionary.js").decode()))
            assert lazy_assets == {
                f"data/{kind}-{lang}.js"
                for kind in ("words", "proper-names", "projector-words")
                for lang in ("el", "en")
            }
            assert not lazy_assets.intersection(assets), "dictionary assets must be lazy"
            expected.update(lazy_assets)
            assert sorted(package.namelist()) == sorted(expected)
            for name in expected:
                data = package.read(name)
                if not name.startswith("README"):
                    assert data == (ROOT / name).read_bytes(), name
                if name.endswith(".md"):
                    doc = data.decode()
                    assert "repository-only" not in doc and "knowledge/" not in doc
                    assert "επίσημη έκδοση" in doc or "official edition" in doc
                    for link in re.findall(r"\]\(([^)]+)\)", doc):
                        if not link.startswith("https://"):
                            target = (ROOT / name).parent / link
                            assert target.resolve().relative_to(ROOT).as_posix() in expected, link
    print("PASS school ZIP contents, relative links, notices and overwrite protection")


if __name__ == "__main__":
    test_package()
