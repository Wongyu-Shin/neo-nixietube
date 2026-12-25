"""Bench-scale models and fabrication files for the three public builds."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "web" / "workshop"
DATA = SITE / "app" / "data"
PUBLIC = SITE / "public"
PLANS = PUBLIC / "plans"
PHOTO = PUBLIC / "views"


def save(name, record):
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / f"{name}.json").write_text(
        json.dumps(record, separators=(",", ":"), allow_nan=False, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
