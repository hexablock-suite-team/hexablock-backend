#!/usr/bin/env python3
"""Clean Architecture import & test hygiene checker for HexaBlock Suite Backend (NestJS/TypeScript).

Enforces:
- ADR-0002: src/domain/** imports only intra-domain TypeScript files; zero @nestjs/*,
  ORM, Express, class-validator, or third-party packages; zero Math.random(), Date.now(),
  or no-arg new Date().
- AGENTS.md §1: src/application/** depends only inward (domain + application;
  zero @nestjs/*, ORM, Express, adapters, or infrastructure).
- AGENTS.md §1: src/adapters/** has zero imports from src/infrastructure/**.
- ADR-0004 & AGENTS.md §4: test/domain/** has zero @nestjs/testing or jest.fn/mock/spyOn,
  and all it() / test() names across test/** and src/**/*.spec.ts follow
  `should_<expected_result>_when_<condition>`.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

IMPORT_RE = re.compile(
    r"""(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?(['"])([^'"]+)\1"""
    r"""|require\s*\(\s*(['"])([^'"]+)\3\s*\)""",
    re.MULTILINE,
)

MATH_RANDOM_RE = re.compile(r"\bMath\.random\s*\(")
DATE_NOW_RE = re.compile(r"\bDate\.now\s*\(")
NEW_DATE_NO_ARG_RE = re.compile(r"\bnew\s+Date\s*\(\s*\)")

JEST_MOCK_CALL_RE = re.compile(r"\bjest\.(?:fn|mock|spyOn)\s*\(")

TEST_CALL_RE = re.compile(
    r"""\b(?:it|test)(?:\.(?:only|skip))?\s*\(\s*(['"`])([^'"`]+)\1""",
    re.MULTILINE,
)
TEST_NAME_RE = re.compile(r"^should_[a-z0-9_]+_when_[a-z0-9_]+$")

TS_TOKEN_RE = re.compile(
    r"""
    (?P<block_comment>/\*[\s\S]*?\*/)
    |(?P<line_comment>//[^\n]*)
    |(?P<template>`(?:\\.|[^`\\])*`)
    |(?P<sq>'(?:\\.|[^'\\\n])*')
    |(?P<dq>"(?:\\.|[^"\\\n])*")
    """,
    re.VERBOSE,
)

FORBIDDEN_APP_PACKAGES = (
    "@nestjs/",
    "typeorm",
    "prisma",
    "@prisma/",
    "pg",
    "sqlite3",
    "better-sqlite3",
    "express",
    "supertest",
    "class-validator",
    "class-transformer",
)


def strip_comments(source: str, *, blank_strings: bool = False) -> str:
    """Remove TS comments while preserving line numbers."""

    def _replace(match: re.Match[str]) -> str:
        text = match.group(0)
        kind = match.lastgroup
        if kind in ("block_comment", "line_comment"):
            return "\n" * text.count("\n")
        if blank_strings:
            return "\n" * text.count("\n")
        return text

    return TS_TOKEN_RE.sub(_replace, source)


def line_number_at(text: str, offset: int) -> int:
    return text.count("\n", 0, offset) + 1


def layer_of(path: Path, src_root: Path) -> str | None:
    try:
        rel = path.resolve().relative_to(src_root.resolve())
    except ValueError:
        return None
    if not rel.parts:
        return None
    return rel.parts[0]


def resolve_ts_import_layer(
    specifier: str, file_path: Path, src_root: Path
) -> tuple[str | None, bool]:
    """Return (target_layer, is_external_package) for an import specifier."""
    if specifier.startswith("."):
        target = (file_path.parent / specifier).resolve()
        return layer_of(target, src_root), False

    for layer in ("domain", "application", "adapters", "infrastructure"):
        if (
            specifier == f"@{layer}"
            or specifier.startswith(f"@{layer}/")
            or specifier == f"src/{layer}"
            or specifier.startswith(f"src/{layer}/")
        ):
            return layer, False

    return None, True


def iter_imports(no_comments: str) -> list[tuple[str, int]]:
    results: list[tuple[str, int]] = []
    for match in IMPORT_RE.finditer(no_comments):
        specifier = match.group(2) or match.group(4)
        if specifier:
            results.append((specifier, line_number_at(no_comments, match.start())))
    return results


def check_domain_file(file_path: Path, repo_root: Path, src_root: Path) -> list[str]:
    violations: list[str] = []
    rel_file = file_path.relative_to(repo_root).as_posix()
    raw = file_path.read_text(encoding="utf-8")
    no_comments = strip_comments(raw, blank_strings=False)
    code_only = strip_comments(raw, blank_strings=True)

    for specifier, line in iter_imports(no_comments):
        target_layer, is_external = resolve_ts_import_layer(
            specifier, file_path, src_root
        )
        if is_external:
            violations.append(
                f"{rel_file}:{line}: forbidden external import '{specifier}' in src/domain/ "
                "(ADR-0002 forbids @nestjs/*, ORMs, and third-party packages in domain)"
            )
        elif target_layer != "domain":
            violations.append(
                f"{rel_file}:{line}: import '{specifier}' escapes src/domain/ "
                f"(target layer: {target_layer or 'outside src/domain'}; ADR-0002)"
            )

    for match in MATH_RANDOM_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: Math.random() forbidden in src/domain/ (ADR-0002)"
        )

    for match in DATE_NOW_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: Date.now() forbidden in src/domain/ "
            "(inject IClock / timestamp parameter per ADR-0002)"
        )

    for match in NEW_DATE_NO_ARG_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: no-arg new Date() forbidden in src/domain/ "
            "(inject IClock / Date parameter per ADR-0002)"
        )

    return violations


def check_outer_layer_file(
    file_path: Path,
    repo_root: Path,
    src_root: Path,
    *,
    layer_name: str,
    allowed_internal_layers: set[str],
    forbidden_pkg_prefixes: tuple[str, ...],
    adr_ref: str,
) -> list[str]:
    violations: list[str] = []
    rel_file = file_path.relative_to(repo_root).as_posix()
    raw = file_path.read_text(encoding="utf-8")
    no_comments = strip_comments(raw, blank_strings=False)

    for specifier, line in iter_imports(no_comments):
        target_layer, is_external = resolve_ts_import_layer(
            specifier, file_path, src_root
        )
        if is_external:
            if any(
                specifier == prefix.rstrip("/") or specifier.startswith(prefix)
                for prefix in forbidden_pkg_prefixes
            ):
                violations.append(
                    f"{rel_file}:{line}: forbidden package import '{specifier}' "
                    f"in src/{layer_name}/ ({adr_ref})"
                )
        elif target_layer not in allowed_internal_layers:
            violations.append(
                f"{rel_file}:{line}: import '{specifier}' escapes allowed layers "
                f"{sorted(allowed_internal_layers)} from src/{layer_name}/ ({adr_ref})"
            )

    return violations


def check_domain_test_file(file_path: Path, repo_root: Path) -> list[str]:
    violations: list[str] = []
    rel_file = file_path.relative_to(repo_root).as_posix()
    raw = file_path.read_text(encoding="utf-8")
    no_comments = strip_comments(raw, blank_strings=False)
    code_only = strip_comments(raw, blank_strings=True)

    for specifier, line in iter_imports(no_comments):
        if specifier.startswith("@nestjs/"):
            violations.append(
                f"{rel_file}:{line}: forbidden import '{specifier}' in test/domain/ "
                "(ADR-0004 requires pure TypeScript domain unit tests)"
            )

    for match in JEST_MOCK_CALL_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: jest mock/spy call forbidden in test/domain/ "
            "(ADR-0004 forbids mocks in domain tests)"
        )

    return violations


def check_test_names(file_path: Path, repo_root: Path) -> list[str]:
    violations: list[str] = []
    rel_file = file_path.relative_to(repo_root).as_posix()
    raw = file_path.read_text(encoding="utf-8")
    no_comments = strip_comments(raw, blank_strings=False)

    for match in TEST_CALL_RE.finditer(no_comments):
        name = match.group(2)
        line = line_number_at(no_comments, match.start())
        if not TEST_NAME_RE.match(name):
            violations.append(
                f"{rel_file}:{line}: test name '{name}' does not match "
                "'should_<expected_result>_when_<condition>' (AGENTS.md §4)"
            )

    return violations


def is_test_file(path: Path) -> bool:
    return path.name.endswith(".spec.ts") or path.name.endswith(".test.ts")


def run_checks(repo_root: Path) -> tuple[list[str], dict[str, int]]:
    src_root = repo_root / "src"
    test_root = repo_root / "test"

    violations: list[str] = []
    counts = {
        "domain_files": 0,
        "application_files": 0,
        "adapters_files": 0,
        "domain_test_files": 0,
        "named_test_files": 0,
    }

    domain_dir = src_root / "domain"
    if domain_dir.is_dir():
        for path in sorted(domain_dir.rglob("*.ts")):
            if is_test_file(path):
                continue
            counts["domain_files"] += 1
            violations.extend(check_domain_file(path, repo_root, src_root))

    application_dir = src_root / "application"
    if application_dir.is_dir():
        for path in sorted(application_dir.rglob("*.ts")):
            if is_test_file(path):
                continue
            counts["application_files"] += 1
            violations.extend(
                check_outer_layer_file(
                    path,
                    repo_root,
                    src_root,
                    layer_name="application",
                    allowed_internal_layers={"domain", "application"},
                    forbidden_pkg_prefixes=FORBIDDEN_APP_PACKAGES,
                    adr_ref="ADR-0002 & AGENTS.md §1",
                )
            )

    adapters_dir = src_root / "adapters"
    if adapters_dir.is_dir():
        for path in sorted(adapters_dir.rglob("*.ts")):
            if is_test_file(path):
                continue
            counts["adapters_files"] += 1
            violations.extend(
                check_outer_layer_file(
                    path,
                    repo_root,
                    src_root,
                    layer_name="adapters",
                    allowed_internal_layers={"domain", "application", "adapters"},
                    forbidden_pkg_prefixes=(),
                    adr_ref="AGENTS.md §1",
                )
            )

    domain_test_dir = test_root / "domain"
    if domain_test_dir.is_dir():
        for path in sorted(domain_test_dir.rglob("*.ts")):
            counts["domain_test_files"] += 1
            violations.extend(check_domain_test_file(path, repo_root))

    seen_tests: set[Path] = set()
    for root in (test_root, src_root):
        if not root.is_dir():
            continue
        for pattern in ("*.spec.ts", "*.test.ts"):
            for path in sorted(root.rglob(pattern)):
                if path in seen_tests:
                    continue
                seen_tests.add(path)
                counts["named_test_files"] += 1
                violations.extend(check_test_names(path, repo_root))

    return violations, counts


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Verify Clean Architecture import boundaries and test hygiene (NestJS/TypeScript)."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parent.parent,
        help="Repository root directory (defaults to parent of tool/).",
    )
    args = parser.parse_args()
    repo_root = args.root.resolve()

    violations, counts = run_checks(repo_root)
    if violations:
        print("Architecture & test hygiene check FAILED:\n", file=sys.stderr)
        for item in violations:
            print(f"  - {item}", file=sys.stderr)
        print(f"\nFound {len(violations)} violation(s).", file=sys.stderr)
        return 1

    print(
        "Architecture & test hygiene check PASSED "
        f"(domain: {counts['domain_files']}, "
        f"application: {counts['application_files']}, "
        f"adapters: {counts['adapters_files']}, "
        f"domain tests: {counts['domain_test_files']}, "
        f"test suites checked: {counts['named_test_files']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
