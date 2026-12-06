#!/usr/bin/env python3
"""MVP verification script for ai-micro-tools-jp (stdlib only).

FLAT-LAYOUT variant for the GitHub repo (henachokoo/ai-micro-tools-jp):
the repo root holds index.html / style.css / app.js directly (no web/
subdirectory, no products/ directory). The note pack lives in Drive, not
in the repo, so it is not checked here; Muse verifies it locally with the
full script in ~/Projects/ai_monetization_mvp/tests/verify_mvp.py.
"""

from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT  # flat repo layout: web files live at the repo root
ALLOWED_CTA_URL = "https://note.com/henachokoo/n/n4bab19c9d0ff"


class AssetReferenceParser(HTMLParser):
    """Collect stylesheet hrefs, script srcs, and anchor hrefs from HTML."""

    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []
        self.scripts: list[str] = []
        self.anchors: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = dict(attrs)
        if tag == "link":
            rel = (attr_map.get("rel") or "").lower()
            href = attr_map.get("href")
            if href and ("stylesheet" in rel or href.endswith(".css")):
                self.links.append(href)
        elif tag == "script":
            src = attr_map.get("src")
            if src:
                self.scripts.append(src)
        elif tag == "a":
            href = attr_map.get("href")
            if href is not None:
                self.anchors.append(href)


def fail(message: str) -> int:
    print(f"[FAIL] {message}", file=sys.stderr)
    return 1


def check_web_files() -> list[str]:
    errors: list[str] = []
    index_path = WEB_DIR / "index.html"
    css_path = WEB_DIR / "style.css"
    js_path = WEB_DIR / "app.js"

    for path in (index_path, css_path, js_path):
        if not path.is_file():
            errors.append(f"Missing required web file: {path.relative_to(ROOT)}")
        elif path.stat().st_size == 0:
            errors.append(f"Web file is empty: {path.relative_to(ROOT)}")

    if errors:
        return errors

    html_text = index_path.read_text(encoding="utf-8")
    parser = AssetReferenceParser()
    parser.feed(html_text)

    def resolves_to_file(ref: str, expected_name: str) -> bool:
        if re.match(r"^(https?:)?//", ref, re.IGNORECASE):
            return False
        cleaned = ref.split("?", 1)[0].split("#", 1)[0]
        target = (WEB_DIR / cleaned).resolve()
        return target == (WEB_DIR / expected_name).resolve() and target.is_file()

    if not any(resolves_to_file(href, "style.css") for href in parser.links):
        errors.append("index.html does not reference existing style.css via relative path.")

    if not any(resolves_to_file(src, "app.js") for src in parser.scripts):
        errors.append("index.html does not reference existing app.js via relative path.")

    for href in parser.links:
        if re.match(r"^(https?:)?//", href, re.IGNORECASE):
            errors.append(f"External link href disallowed in index.html: {href}")
    for src in parser.scripts:
        if re.match(r"^(https?:)?//", src, re.IGNORECASE):
            errors.append(f"External script src disallowed in index.html: {src}")

    if ALLOWED_CTA_URL not in parser.anchors:
        errors.append(f"index.html CTA link must use href '{ALLOWED_CTA_URL}'.")

    # Scan only the three web files for external network calls, unexpected
    # external URLs, or API key patterns. (Do NOT scan the whole repo tree:
    # tests/verify_mvp.py itself contains the allowed CTA URL by design.)
    network_patterns = [
        (re.compile(r"\bfetch\s*\(\s*['\"`]https?://", re.IGNORECASE), "fetch() to http(s) URL"),
        (re.compile(r"\bXMLHttpRequest\b", re.IGNORECASE), "XMLHttpRequest usage"),
        (re.compile(r"\bnew\s+WebSocket\s*\(\s*['\"`]wss?://", re.IGNORECASE), "WebSocket to external URL"),
        (re.compile(r"@import\s+url\s*\(\s*['\"]?(https?:)?//", re.IGNORECASE), "external CSS @import"),
    ]
    api_key_patterns = [
        (re.compile(r"\bsk-[A-Za-z0-9]{16,}\b"), "OpenAI-style secret key pattern"),
        (re.compile(r"\bAIza[0-9A-Za-z\-_]{20,}\b"), "Google API key pattern"),
        (re.compile(r"\b(OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|API_KEY)\b"), "API key identifier"),
        (re.compile(r"Authorization\s*:\s*['\"]?Bearer\b", re.IGNORECASE), "Bearer authorization header"),
    ]

    for file_path in (index_path, css_path, js_path):
        content = file_path.read_text(encoding="utf-8", errors="replace")
        rel_path = file_path.relative_to(ROOT)

        for pattern, desc in network_patterns + api_key_patterns:
            if pattern.search(content):
                errors.append(f"Disallowed pattern ({desc}) found in {rel_path}")

        for url_match in re.finditer(r"https?://[^\s\"'<>]+", content, re.IGNORECASE):
            found_url = url_match.group(0)
            if found_url != ALLOWED_CTA_URL:
                errors.append(f"Unexpected http(s) URL ({found_url}) found in {rel_path}")

    return errors


def main() -> int:
    errors = []
    errors.extend(check_web_files())
    # Note pack (products/note_pack_draft.md) is not in this repo; it lives
    # in Drive and is verified by Muse locally. No check here by design.

    if errors:
        for err in errors:
            fail(err)
        return 1

    print("[PASS] index.html, style.css, app.js verified (flat layout, offline-only, no external APIs).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
