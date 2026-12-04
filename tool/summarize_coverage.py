#!/usr/bin/env python3
"""Informational line-coverage summary for HexaBlock Suite Backend (ADR-0004, ADR-0005).

Reads LCOV coverage (`coverage/lcov.info`) produced by Jest (`npm run test:cov`)
and prints a Markdown summary table grouped by 5-Zone Modular Hexagonal bounded context & zone.

Always exits 0: coverage is informational with no hard percentage gate.
"""

from __future__ import annotations

import sys
from collections import defaultdict
from pathlib import Path


def normalize_src_path(source: str) -> str | None:
    normalized = source.replace("\\", "/")
    if normalized.startswith("src/"):
        return normalized
    marker = "/src/"
    idx = normalized.find(marker)
    if idx != -1:
        return "src/" + normalized[idx + len(marker) :]
    return None


def layer_bucket(src_path: str) -> str:
    parts = src_path.split("/")
    if len(parts) >= 4 and parts[0] == "src" and parts[1] == "shared":
        if parts[2] in {"core", "ports", "infrastructure"} and len(parts) >= 5:
            return f"src/shared/{parts[2]}/{parts[3]}"
        return f"src/shared/{parts[2]}"
    if len(parts) >= 5 and parts[0] == "src" and parts[1] == "modules":
        ctx = parts[2]
        if parts[3] in {"core", "ports", "infrastructure"} and len(parts) >= 6:
            return f"src/modules/{ctx}/{parts[3]}/{parts[4]}"
        return f"src/modules/{ctx}"
    return "src (root)"


def collect_lcov_coverage(
    coverage_dir: Path, file_hits: dict[str, dict[int, int]]
) -> None:
    lcov_file = coverage_dir / "lcov.info"
    if not lcov_file.is_file():
        return
    current: str | None = None
    for raw_line in lcov_file.read_text(encoding="utf-8").splitlines():
        if raw_line.startswith("SF:"):
            source = raw_line[3:].strip()
            current = normalize_src_path(source)
        elif raw_line.startswith("DA:") and current is not None:
            parts = raw_line[3:].split(",")
            if len(parts) >= 2:
                try:
                    line_no = int(parts[0])
                    count = int(parts[1])
                except ValueError:
                    continue
                per_line = file_hits[current]
                per_line[line_no] = max(per_line.get(line_no, 0), count)
        elif raw_line == "end_of_record":
            current = None


def main() -> int:
    coverage_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("coverage")

    file_hits: dict[str, dict[int, int]] = defaultdict(dict)
    if coverage_dir.is_dir():
        collect_lcov_coverage(coverage_dir, file_hits)

    print("### Informational Line Coverage (ADR-0004 / ADR-0005 — no hard gate)")
    print()

    if not file_hits:
        print("_No coverage data collected for `src/`._")
        return 0

    buckets: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0])  # files, hit, total
    for src_path, lines in file_hits.items():
        bucket = buckets[layer_bucket(src_path)]
        bucket[0] += 1
        bucket[1] += sum(1 for c in lines.values() if c > 0)
        bucket[2] += len(lines)

    print("| Bounded Context / Zone | Files | Lines Hit | Lines Found | Coverage |")
    print("|---|---:|---:|---:|---:|")

    total_files = 0
    total_hit = 0
    total_found = 0
    for layer in sorted(buckets):
        files_n, hit, found = buckets[layer]
        total_files += files_n
        total_hit += hit
        total_found += found
        pct = (hit / found * 100.0) if found else 0.0
        print(f"| `{layer}` | {files_n} | {hit} | {found} | {pct:.1f}% |")

    total_pct = (total_hit / total_found * 100.0) if total_found else 0.0
    print(
        f"| **Total** | **{total_files}** | **{total_hit}** | **{total_found}** | **{total_pct:.1f}%** |"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
