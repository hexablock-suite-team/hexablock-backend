#!/usr/bin/env python3
"""5-Zone Modular Hexagonal Architecture & 3-Level Test Hygiene Checker (ADR-0002, ADR-0005, ADR-0007).

Enforces:
1. 5-Zone Modular Hexagonal directory structure (`src/shared/` + `src/modules/<ctx>/` + `main.ts`/`app.module.ts`).
2. 6-row 5-Zone import matrix:
   - `**/core/domain/**`: pure TypeScript only (intra-module `core/domain` + `shared/core/domain`);
     zero external/Node packages; zero `Math.random()`, `Date.now()`, or no-arg `new Date()`.
   - `**/ports/{in,out}/**`: pure TypeScript interfaces/types/tokens only (`core/domain` + `ports`).
   - `**/core/application/**`: pure TypeScript use cases & AOP decorators (`core` + `ports`);
     zero external packages; zero `Math.random()`, `Date.now()`, or no-arg `new Date()`.
   - `**/infrastructure/in/**`: driving adapters (`infrastructure/in`, `ports/in`, `core/domain`,
     `shared/{core/domain,ports,infrastructure/in}`); zero ORMs/DB drivers or concrete `core/application`.
   - `**/infrastructure/out/**`: driven adapters (`infrastructure/out`, `ports/out`, `core/domain`,
     `shared/{core/domain,ports,infrastructure/out}`); zero `infrastructure/in` or `core/application`.
   - `**/*.module.ts` & `src/main.ts`: composition roots; zero cross-module imports into another
     feature module's `core/`, `ports/`, or `infrastructure/`.
3. Zero `sqlite3`, `better-sqlite3`, or `jest-mock-extended` imports anywhere in `src/` or `test/`.
4. Test hygiene (`ADR-0004`, `ADR-0007`, `AGENTS.md` §4):
   - No legacy `test/adapters/` suite (consolidated into `test/integration/`).
   - Every `it(...)` / `test(...)` name matches `^should_[a-z0-9_]+_when_[a-z0-9_]+$`.
   - `test/domain/**`: zero `@nestjs/*` imports and zero `jest.fn` / `jest.spyOn` / `jest.mock`.
   - `test/application/**/*.spec.ts`: zero raw `jest.fn` / `jest.spyOn` / `jest.mock` (AOP spies live in `test/_support/api/*TestingApi.ts`).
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

GLOBALLY_FORBIDDEN_PACKAGES = (
    "sqlite3",
    "better-sqlite3",
    "jest-mock-extended",
)

FORBIDDEN_INFRA_IN_PACKAGES = (
    "typeorm",
    "@nestjs/typeorm",
    "pg",
    "prisma",
    "@prisma/",
    "bcryptjs",
    "sqlite3",
    "better-sqlite3",
    "jest-mock-extended",
)

FORBIDDEN_INFRA_OUT_PACKAGES = (
    "@nestjs/swagger",
    "supertest",
    "sqlite3",
    "better-sqlite3",
    "jest-mock-extended",
)

VALID_ZONES = {
    "core/domain",
    "core/application",
    "ports/in",
    "ports/out",
    "infrastructure/in",
    "infrastructure/out",
}

ALIAS_PREFIXES: tuple[tuple[str, str], ...] = (
    ("@shared/", "shared/"),
    ("@shared", "shared"),
    ("@modules/", "modules/"),
    ("@identity/", "modules/identity/"),
    ("@identity", "modules/identity"),
    ("@progress/", "modules/progress/"),
    ("@progress", "modules/progress"),
    ("@levels/", "modules/levels/"),
    ("@levels", "modules/levels"),
    ("src/", ""),
)

LEGACY_ALIASES = ("@domain", "@application", "@adapters", "@infrastructure")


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


def iter_imports(no_comments: str) -> list[tuple[str, int]]:
    results: list[tuple[str, int]] = []
    for match in IMPORT_RE.finditer(no_comments):
        specifier = match.group(2) or match.group(4)
        if specifier:
            results.append((specifier, line_number_at(no_comments, match.start())))
    return results


def is_test_file(path: Path) -> bool:
    return path.name.endswith(".spec.ts") or path.name.endswith(".test.ts")


def classify_src_path(path: Path, src_root: Path) -> tuple[str, str] | None:
    """Return `(module_name, zone)` for a resolved path under `src/`, or `None` if invalid."""
    try:
        rel = path.resolve().relative_to(src_root.resolve())
    except ValueError:
        return None

    parts = rel.parts
    if not parts:
        return None

    # Top-level bootstrap / root module
    if len(parts) == 1 and (parts[0] in {"main.ts", "main"} or parts[0].endswith(".module.ts") or parts[0].endswith(".module")):
        return ("root", "composition_root")

    if parts[0] == "shared":
        if parts[-1].endswith(".module.ts") or parts[-1].endswith(".module"):
            return ("shared", "composition_root")
        if len(parts) >= 3:
            candidate_zone = f"{parts[1]}/{parts[2]}"
            if candidate_zone in VALID_ZONES:
                return ("shared", candidate_zone)
        return None

    if parts[0] == "modules" and len(parts) >= 2:
        ctx = parts[1]
        if len(parts) >= 3 and (parts[-1].endswith(".module.ts") or parts[-1].endswith(".module")):
            return (ctx, "composition_root")
        if len(parts) >= 4:
            candidate_zone = f"{parts[2]}/{parts[3]}"
            if candidate_zone in VALID_ZONES:
                return (ctx, candidate_zone)
        return None

    return None


def resolve_candidate_ts_target(base_target: Path) -> Path:
    if base_target.is_file():
        return base_target
    with_ts = base_target.with_suffix(".ts")
    if with_ts.is_file():
        return with_ts
    index_ts = base_target / "index.ts"
    if index_ts.is_file():
        return index_ts
    return base_target


def resolve_import_target(
    specifier: str, file_path: Path, src_root: Path
) -> tuple[tuple[str, str] | None, bool, str | None]:
    """Return `(classified_target, is_external_package, resolution_error)`."""
    for legacy in LEGACY_ALIASES:
        if specifier == legacy or specifier.startswith(f"{legacy}/"):
            return None, False, f"legacy 4-layer path alias '{specifier}' is forbidden (ADR-0005)"

    if specifier.startswith("."):
        target = resolve_candidate_ts_target((file_path.parent / specifier).resolve())
        classified = classify_src_path(target, src_root)
        if classified is None:
            return None, False, f"relative import '{specifier}' resolves outside valid 5-zone layout"
        return classified, False, None

    for alias_prefix, mapped_rel in ALIAS_PREFIXES:
        if specifier == alias_prefix or (alias_prefix.endswith("/") and specifier.startswith(alias_prefix)):
            suffix = specifier[len(alias_prefix) :]
            target = resolve_candidate_ts_target((src_root / f"{mapped_rel}{suffix}").resolve())
            classified = classify_src_path(target, src_root)
            if classified is None:
                return None, False, f"aliased import '{specifier}' resolves outside valid 5-zone layout"
            return classified, False, None

    return None, True, None


def matches_pkg_prefix(specifier: str, prefixes: tuple[str, ...]) -> bool:
    for prefix in prefixes:
        if prefix.endswith("/"):
            if specifier.startswith(prefix) or specifier == prefix.rstrip("/"):
                return True
        elif specifier == prefix or specifier.startswith(f"{prefix}/"):
            return True
    return False


def check_no_nondeterminism(code_only: str, rel_file: str, zone_label: str) -> list[str]:
    violations: list[str] = []
    for match in MATH_RANDOM_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: Math.random() forbidden in {zone_label} (ADR-0002 / ADR-0005)"
        )
    for match in DATE_NOW_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: Date.now() forbidden in {zone_label}; inject IClock (ADR-0002 / ADR-0005)"
        )
    for match in NEW_DATE_NO_ARG_RE.finditer(code_only):
        line = line_number_at(code_only, match.start())
        violations.append(
            f"{rel_file}:{line}: no-arg new Date() forbidden in {zone_label}; inject IClock (ADR-0002 / ADR-0005)"
        )
    return violations


def is_internal_import_allowed(
    src_mod: str, src_zone: str, tgt_mod: str, tgt_zone: str
) -> tuple[bool, str]:
    if src_zone == "core/domain":
        if (tgt_mod == src_mod and tgt_zone == "core/domain") or (
            tgt_mod == "shared" and tgt_zone == "core/domain"
        ):
            return True, ""
        return (
            False,
            f"core/domain in '{src_mod}' may import only intra-module core/domain or shared/core/domain "
            f"(attempted '{tgt_mod}:{tgt_zone}'; ADR-0005)",
        )

    if src_zone in {"ports/in", "ports/out"}:
        allowed_port_targets = {"core/domain", "ports/in", "ports/out"}
        if (tgt_mod == src_mod and tgt_zone in allowed_port_targets) or (
            tgt_mod == "shared" and tgt_zone in allowed_port_targets
        ):
            return True, ""
        return (
            False,
            f"{src_zone} in '{src_mod}' may import only intra-module or shared core/domain and ports "
            f"(attempted '{tgt_mod}:{tgt_zone}'; ADR-0005)",
        )

    if src_zone == "core/application":
        allowed_app_targets = {"core/domain", "core/application", "ports/in", "ports/out"}
        if (tgt_mod == src_mod and tgt_zone in allowed_app_targets) or (
            tgt_mod == "shared" and tgt_zone in allowed_app_targets
        ):
            return True, ""
        return (
            False,
            f"core/application in '{src_mod}' may import only intra-module or shared core and ports "
            f"(attempted '{tgt_mod}:{tgt_zone}'; ADR-0005)",
        )

    if src_zone == "infrastructure/in":
        intra_allowed = {"infrastructure/in", "ports/in", "core/domain"}
        shared_allowed = {"core/domain", "ports/in", "ports/out", "infrastructure/in"}
        if (tgt_mod == src_mod and tgt_zone in intra_allowed) or (
            tgt_mod == "shared" and tgt_zone in shared_allowed
        ):
            return True, ""
        return (
            False,
            f"infrastructure/in in '{src_mod}' cannot import '{tgt_mod}:{tgt_zone}' "
            "(concrete core/application, infrastructure/out, and cross-module internals are forbidden; ADR-0005)",
        )

    if src_zone == "infrastructure/out":
        intra_allowed = {"infrastructure/out", "ports/out", "core/domain"}
        shared_allowed = {"core/domain", "ports/in", "ports/out", "infrastructure/out"}
        if (tgt_mod == src_mod and tgt_zone in intra_allowed) or (
            tgt_mod == "shared" and tgt_zone in shared_allowed
        ):
            return True, ""
        return (
            False,
            f"infrastructure/out in '{src_mod}' cannot import '{tgt_mod}:{tgt_zone}' "
            "(infrastructure/in, core/application, and cross-module internals are forbidden; ADR-0005)",
        )

    if src_zone == "composition_root":
        if src_mod == "shared":
            if tgt_mod == "shared":
                return True, ""
            return (
                False,
                f"shared composition root cannot depend on '{tgt_mod}:{tgt_zone}' (ADR-0005)",
            )
        if src_mod == "root":
            if tgt_mod in {"root", "shared"} or tgt_zone == "composition_root":
                return True, ""
            return (
                False,
                f"root composition file cannot reach directly into feature module internals '{tgt_mod}:{tgt_zone}'; "
                "import its *.module.ts instead (ADR-0005)",
            )
        # Feature module composition root (`identity`, `progress`, `levels`)
        if tgt_mod in {src_mod, "shared"} or tgt_zone == "composition_root":
            return True, ""
        return (
            False,
            f"feature module '{src_mod}' composition root cannot import '{tgt_mod}:{tgt_zone}' "
            "(cross-module core/ports/infrastructure imports are forbidden; ADR-0005)",
        )

    return False, f"unknown source zone '{src_zone}'"


def check_src_file(file_path: Path, repo_root: Path, src_root: Path) -> tuple[list[str], str]:
    violations: list[str] = []
    rel_file = file_path.relative_to(repo_root).as_posix()
    classified = classify_src_path(file_path, src_root)
    if classified is None:
        violations.append(
            f"{rel_file}:1: file lies outside the 5-zone Modular Hexagonal layout "
            "(expected src/shared/<zone>/..., src/modules/<ctx>/<zone>/..., *.module.ts, or src/main.ts; ADR-0005)"
        )
        return violations, "invalid"

    src_mod, src_zone = classified
    raw = file_path.read_text(encoding="utf-8")
    no_comments = strip_comments(raw, blank_strings=False)
    code_only = strip_comments(raw, blank_strings=True)

    if src_zone in {"core/domain", "core/application"}:
        violations.extend(check_no_nondeterminism(code_only, rel_file, f"{src_mod}:{src_zone}"))

    for specifier, line in iter_imports(no_comments):
        if matches_pkg_prefix(specifier, GLOBALLY_FORBIDDEN_PACKAGES):
            violations.append(
                f"{rel_file}:{line}: globally forbidden package '{specifier}' (ADR-0006 / ADR-0007)"
            )
            continue

        target_cls, is_external, err = resolve_import_target(specifier, file_path, src_root)
        if err is not None:
            violations.append(f"{rel_file}:{line}: {err}")
            continue

        if is_external:
            if src_zone in {"core/domain", "ports/in", "ports/out", "core/application"}:
                violations.append(
                    f"{rel_file}:{line}: external/Node package import '{specifier}' forbidden in "
                    f"{src_mod}:{src_zone} (ADR-0002 / ADR-0005)"
                )
            elif src_zone == "infrastructure/in" and matches_pkg_prefix(
                specifier, FORBIDDEN_INFRA_IN_PACKAGES
            ):
                violations.append(
                    f"{rel_file}:{line}: persistence/crypto package '{specifier}' forbidden in "
                    f"{src_mod}:infrastructure/in (ADR-0005)"
                )
            elif src_zone == "infrastructure/out" and matches_pkg_prefix(
                specifier, FORBIDDEN_INFRA_OUT_PACKAGES
            ):
                violations.append(
                    f"{rel_file}:{line}: HTTP/presentation package '{specifier}' forbidden in "
                    f"{src_mod}:infrastructure/out (ADR-0005)"
                )
        elif target_cls is not None:
            tgt_mod, tgt_zone = target_cls
            allowed, reason = is_internal_import_allowed(src_mod, src_zone, tgt_mod, tgt_zone)
            if not allowed:
                violations.append(f"{rel_file}:{line}: import '{specifier}' violated boundary — {reason}")

    return violations, src_zone


def check_test_file_hygiene(file_path: Path, repo_root: Path, test_root: Path) -> list[str]:
    violations: list[str] = []
    rel_file = file_path.relative_to(repo_root).as_posix()
    raw = file_path.read_text(encoding="utf-8")
    no_comments = strip_comments(raw, blank_strings=False)
    code_only = strip_comments(raw, blank_strings=True)

    try:
        rel_to_test = file_path.resolve().relative_to(test_root.resolve())
        suite = rel_to_test.parts[0] if rel_to_test.parts else ""
    except ValueError:
        suite = ""

    if suite == "adapters":
        violations.append(
            f"{rel_file}:1: legacy test/adapters/ suite is forbidden; consolidate into test/integration/ (ADR-0007)"
        )

    for specifier, line in iter_imports(no_comments):
        if matches_pkg_prefix(specifier, GLOBALLY_FORBIDDEN_PACKAGES):
            violations.append(
                f"{rel_file}:{line}: forbidden package '{specifier}' in tests (ADR-0006 / ADR-0007)"
            )
        for legacy in LEGACY_ALIASES:
            if specifier == legacy or specifier.startswith(f"{legacy}/"):
                violations.append(
                    f"{rel_file}:{line}: legacy 4-layer alias '{specifier}' forbidden (ADR-0005)"
                )
        if suite == "domain" and specifier.startswith("@nestjs/"):
            violations.append(
                f"{rel_file}:{line}: forbidden import '{specifier}' in test/domain/ "
                "(ADR-0004 requires pure TypeScript domain unit tests)"
            )

    if suite == "domain":
        for match in JEST_MOCK_CALL_RE.finditer(code_only):
            line = line_number_at(code_only, match.start())
            violations.append(
                f"{rel_file}:{line}: jest mock/spy call forbidden in test/domain/ "
                "(ADR-0004 forbids mocks in domain tests)"
            )

    if suite == "application" and is_test_file(file_path):
        for match in JEST_MOCK_CALL_RE.finditer(code_only):
            line = line_number_at(code_only, match.start())
            violations.append(
                f"{rel_file}:{line}: raw jest.fn/spyOn/mock forbidden inside test/application/*.spec.ts; "
                "encapsulate AOP port spies in test/_support/api/*TestingApi.ts (ADR-0007)"
            )

    if is_test_file(file_path):
        for match in TEST_CALL_RE.finditer(no_comments):
            name = match.group(2)
            line = line_number_at(no_comments, match.start())
            if not TEST_NAME_RE.match(name):
                violations.append(
                    f"{rel_file}:{line}: test name '{name}' does not match "
                    "'should_<expected_result>_when_<condition>' (AGENTS.md §4)"
                )

    return violations


def run_checks(repo_root: Path) -> tuple[list[str], dict[str, int]]:
    src_root = repo_root / "src"
    test_root = repo_root / "test"

    violations: list[str] = []
    counts: dict[str, int] = {
        "core/domain": 0,
        "ports": 0,
        "core/application": 0,
        "infrastructure/in": 0,
        "infrastructure/out": 0,
        "composition_root": 0,
        "test_files": 0,
        "spec_files": 0,
    }

    if src_root.is_dir():
        for path in sorted(src_root.rglob("*.ts")):
            if is_test_file(path):
                counts["spec_files"] += 1
                violations.extend(check_test_file_hygiene(path, repo_root, test_root))
                continue
            file_violations, zone = check_src_file(path, repo_root, src_root)
            violations.extend(file_violations)
            if zone in {"ports/in", "ports/out"}:
                counts["ports"] += 1
            elif zone in counts:
                counts[zone] += 1

    if test_root.is_dir():
        for path in sorted(test_root.rglob("*.ts")):
            counts["test_files"] += 1
            if is_test_file(path):
                counts["spec_files"] += 1
            violations.extend(check_test_file_hygiene(path, repo_root, test_root))

    return violations, counts


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Verify 5-Zone Modular Hexagonal Architecture boundaries and 3-level test hygiene."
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
        f"(core/domain: {counts['core/domain']}, "
        f"ports: {counts['ports']}, "
        f"core/application: {counts['core/application']}, "
        f"infra/in: {counts['infrastructure/in']}, "
        f"infra/out: {counts['infrastructure/out']}, "
        f"modules: {counts['composition_root']}, "
        f"specs: {counts['spec_files']})."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
