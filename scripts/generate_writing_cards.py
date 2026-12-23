"""Draw the share cards of pages whose words are in this repository.

An essay with its own artwork is shared with it. An essay without, and each concept of
Book One, is shared with a card that carries its title, drawn by the same code that draws
them for writing released from the Studio (ADR-0066), so every shared link looks like one
publication. Run it after adding an essay without a cover, or renaming a concept:

    .venv/bin/python scripts/generate_writing_cards.py          # writes the cards
    .venv/bin/python scripts/generate_writing_cards.py --check   # fails if one is missing

Output: frontend/public/og/essays/<slug>.png, frontend/public/og/concepts/<id>.png
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
CARDS = FRONTEND / "public" / "og"
sys.path.insert(0, str(ROOT / "backend" / "orchestrator"))

from app.domains.academy.share_card import render  # noqa: E402

# The site's own readers of its essays and concepts, so a card cannot disagree with its page.
READ = """
import { readEssays } from "./scripts/essays.mjs";
import { DOCTRINE_CONCEPTS } from "./scripts/materialize-public-routes.mjs";
const essays = readEssays().filter((essay) => !essay.cover)
  .map(({ slug, title, summary, series }) => (
    { file: `essays/${slug}.png`, title, summary, series }));
const concepts = DOCTRINE_CONCEPTS.map(({ id, name, oneLine }) => (
  { file: `concepts/${id}.png`, title: name, summary: oneLine,
    series: "Digital Organism Theory" }));
process.stdout.write(JSON.stringify([...essays, ...concepts]));
"""


def pages() -> list[dict[str, str]]:
    result = subprocess.run(
        ["node", "--input-type=module", "-e", READ],
        cwd=FRONTEND, check=True, capture_output=True, text=True,
    )
    return json.loads(result.stdout)


def main() -> int:
    wanted = pages()
    if "--check" in sys.argv[1:]:
        missing = [page["file"] for page in wanted if not (CARDS / page["file"]).exists()]
        for file in missing:
            print(f"No share card: frontend/public/og/{file}")
        return 1 if missing else 0
    for page in wanted:
        card = render(
            title=page["title"], summary=page.get("summary") or "", series=page.get("series") or ""
        )
        if card is None:
            print(f"This title cannot be set: {page['title']}")
            return 1
        target = CARDS / page["file"]
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(card)
    print(f"Drew {len(wanted)} cards.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
