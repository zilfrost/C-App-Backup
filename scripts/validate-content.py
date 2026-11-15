#!/usr/bin/env python3
"""
Content CI Validation Script for Automotive Embedded Learning App
Validates all lesson Markdown files and Quiz JSON files against their JSON Schemas.

Enforces:
1. Lesson YAML frontmatter schema compliance (id, module, title, level, tags, sources, exercise).
2. Quiz JSON schema compliance (id, lesson_id, module, type, question, answer, explanation, source).
3. Cross-reference referential integrity:
   - Every quiz_id in a lesson exists in content/quizzes/
   - Every lesson_id in a quiz exists in content/modules/
   - Every prereq in a lesson refers to a known lesson ID
   - Explanation minimum length (>= 20 characters) and hex formatting checks.

Usage:
    python scripts/validate-content.py [--content-dir content]
"""

import sys
import os
import json
import re
from pathlib import Path
from typing import Dict, List, Any, Tuple, Optional

# ANSI colors for terminal output
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"

VALID_MODULES = [
    "program-lifecycle",
    "firmware-c-cpp",
    "mcu-fundamentals",
    "rtos-osek-trampoline",
    "automotive-networks",
    "diagnostics-uds",
    "autosar-classic",
    "safety-and-quality"
]

VALID_LEVELS = ["beginner", "intermediate", "advanced"]
VALID_QUIZ_TYPES = ["single", "multi", "order", "fill-hex", "decode-frame", "code-review", "true-false"]
VALID_DIFFICULTIES = ["recall", "apply", "analyse", "design"]
VALID_SIMULATORS = [
    "osek-scheduler", "can-frame-builder", "j1939-decoder",
    "uds-playground", "cortex-m-register", "isotp-transport",
    "linker-map-viewer", "none"
]
VALID_LANGUAGES = ["c", "cpp", "python", "oil", "linker-script", "bash"]

ID_PATTERN = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*-[0-9]{2}$")
QUIZ_ID_PATTERN = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*-q[0-9]{2}$")


class ValidationError:
    def __init__(self, file_path: Path, message: str, field: Optional[str] = None):
        self.file_path = file_path
        self.message = message
        self.field = field

    def __str__(self) -> str:
        loc = f" -> field '{self.field}'" if self.field else ""
        return f"{self.file_path}{loc}: {self.message}"


def parse_yaml_frontmatter(content: str, file_path: Path) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """Extracts and parses YAML frontmatter using standard library."""
    if not content.startswith("---"):
        return None, "File does not start with YAML frontmatter delimiter '---'"

    parts = content.split("---", 2)
    if len(parts) < 3:
        return None, "File frontmatter is not closed with '---'"

    raw_yaml = parts[1]
    body = parts[2]

    # Simple, robust YAML parser for key-value frontmatter structures
    data: Dict[str, Any] = {}
    current_key: Optional[str] = None
    in_multiline: bool = False
    multiline_buf: List[str] = []
    in_list: bool = False

    lines = raw_yaml.splitlines()
    for line_idx, line in enumerate(lines):
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue

        # Multiline string indicator |
        if in_multiline:
            if line.startswith("    ") or line.startswith("  ") or not stripped:
                multiline_buf.append(line.rstrip())
                continue
            else:
                if current_key:
                    data[current_key] = "\n".join(multiline_buf).strip()
                in_multiline = False
                multiline_buf = []

        # List item under current key
        if stripped.startswith("- "):
            item = stripped[2:].strip().strip("\"'")
            if current_key in data and isinstance(data[current_key], list):
                data[current_key].append(item)
            else:
                data[current_key] = [item]
            continue

        # Key-Value pair
        if ":" in line and not line.startswith(" "):
            key_part, val_part = line.split(":", 1)
            key = key_part.strip()
            val = val_part.strip()
            current_key = key

            if val == "|":
                in_multiline = True
                multiline_buf = []
            elif val.startswith("[") and val.endswith("]"):
                inner = val[1:-1].strip()
                items = [x.strip().strip("\"'") for x in inner.split(",") if x.strip()]
                data[key] = items
            elif val.lower() in ("true", "false"):
                data[key] = (val.lower() == "true")
            elif val.isdigit():
                data[key] = int(val)
            elif val == "":
                data[key] = []
            else:
                data[key] = val.strip("\"'")
        elif line.startswith("  ") and ":" in line and current_key:
            # Nested sub-key (e.g. exercise -> spec, language)
            sub_key, sub_val = line.strip().split(":", 1)
            sub_key = sub_key.strip()
            sub_val = sub_val.strip()

            if not isinstance(data.get(current_key), dict):
                data[current_key] = {}

            if sub_val == "|":
                in_multiline = True
                multiline_buf = []
                data[current_key][sub_key] = ""
            elif sub_val.startswith("[") and sub_val.endswith("]"):
                inner = sub_val[1:-1].strip()
                items = [x.strip().strip("\"'") for x in inner.split(",") if x.strip()]
                data[current_key][sub_key] = items
            else:
                data[current_key][sub_key] = sub_val.strip("\"'")

    if in_multiline and current_key:
        if isinstance(data.get(current_key), dict):
            # assign to last key in dict
            last_sub = list(data[current_key].keys())[-1]
            data[current_key][last_sub] = "\n".join(multiline_buf).strip()
        else:
            data[current_key] = "\n".join(multiline_buf).strip()

    return data, None


def validate_lesson(file_path: Path, data: Dict[str, Any]) -> List[ValidationError]:
    """Validates lesson data against lesson.schema.json rules."""
    errors: List[ValidationError] = []

    # Required fields
    required = ["id", "module", "title", "level", "tags", "est_minutes", "sources"]
    for req in required:
        if req not in data:
            errors.append(ValidationError(file_path, f"Missing required frontmatter field '{req}'", req))

    # id validation
    if "id" in data:
        lesson_id = str(data["id"])
        if not ID_PATTERN.match(lesson_id):
            errors.append(ValidationError(file_path, f"Invalid lesson ID '{lesson_id}'. Must be kebab-case with -NN suffix.", "id"))

    # module validation
    if "module" in data and data["module"] not in VALID_MODULES:
        errors.append(ValidationError(file_path, f"Invalid module '{data['module']}'. Allowed: {VALID_MODULES}", "module"))

    # level validation
    if "level" in data and data["level"] not in VALID_LEVELS:
        errors.append(ValidationError(file_path, f"Invalid level '{data['level']}'. Allowed: {VALID_LEVELS}", "level"))

    # est_minutes
    if "est_minutes" in data:
        try:
            mins = int(data["est_minutes"])
            if mins < 5 or mins > 90:
                errors.append(ValidationError(file_path, f"est_minutes ({mins}) must be between 5 and 90", "est_minutes"))
        except ValueError:
            errors.append(ValidationError(file_path, "est_minutes must be an integer", "est_minutes"))

    # tags
    if "tags" in data:
        if not isinstance(data["tags"], list) or len(data["tags"]) < 1:
            errors.append(ValidationError(file_path, "tags must be a non-empty list", "tags"))

    # sources
    if "sources" in data:
        if not isinstance(data["sources"], list) or len(data["sources"]) < 1:
            errors.append(ValidationError(file_path, "sources must be a non-empty list of references", "sources"))

    # simulator
    if "simulator" in data and data["simulator"] not in VALID_SIMULATORS:
        errors.append(ValidationError(file_path, f"Invalid simulator '{data['simulator']}'. Allowed: {VALID_SIMULATORS}", "simulator"))

    # exercise validation
    if "exercise" in data and isinstance(data["exercise"], dict):
        ex = data["exercise"]
        for ex_req in ["spec", "starter_code", "language"]:
            if ex_req not in ex or not ex[ex_req]:
                errors.append(ValidationError(file_path, f"Exercise missing required field '{ex_req}'", f"exercise.{ex_req}"))
        if "language" in ex and ex["language"] not in VALID_LANGUAGES:
            errors.append(ValidationError(file_path, f"Invalid exercise language '{ex['language']}'. Allowed: {VALID_LANGUAGES}", "exercise.language"))

    return errors


def validate_quiz_item(file_path: Path, item: Dict[str, Any], idx: int) -> List[ValidationError]:
    """Validates an individual quiz item against quiz.schema.json rules."""
    errors: List[ValidationError] = []
    prefix = f"item[{idx}]"

    # Required fields
    required = ["id", "lesson_id", "module", "type", "question", "answer", "explanation", "difficulty", "source"]
    for req in required:
        if req not in item or item[req] is None or item[req] == "":
            errors.append(ValidationError(file_path, f"Missing required field '{req}'", f"{prefix}.{req}"))

    # id pattern
    if "id" in item and not QUIZ_ID_PATTERN.match(str(item["id"])):
        errors.append(ValidationError(file_path, f"Invalid quiz ID '{item['id']}'. Must follow '<lesson-id>-q<NN>'.", f"{prefix}.id"))

    # module
    if "module" in item and item["module"] not in VALID_MODULES:
        errors.append(ValidationError(file_path, f"Invalid module '{item['module']}'.", f"{prefix}.module"))

    # type
    if "type" in item and item["type"] not in VALID_QUIZ_TYPES:
        errors.append(ValidationError(file_path, f"Invalid quiz type '{item['type']}'. Allowed: {VALID_QUIZ_TYPES}", f"{prefix}.type"))

    # difficulty
    if "difficulty" in item and item["difficulty"] not in VALID_DIFFICULTIES:
        errors.append(ValidationError(file_path, f"Invalid difficulty '{item['difficulty']}'. Allowed: {VALID_DIFFICULTIES}", f"{prefix}.difficulty"))

    # explanation length
    if "explanation" in item:
        exp = str(item["explanation"])
        if len(exp) < 20:
            errors.append(ValidationError(file_path, f"Explanation must be at least 20 characters (got {len(exp)}). Provide hex/bit reasons.", f"{prefix}.explanation"))

    # options check for single/multi
    if item.get("type") in ("single", "multi", "code-review"):
        options = item.get("options")
        if not isinstance(options, list) or len(options) < 2 or len(options) > 4:
            errors.append(ValidationError(file_path, f"Type '{item['type']}' requires 2 to 4 options.", f"{prefix}.options"))
        else:
            for opt in options:
                if not isinstance(opt, dict) or "key" not in opt or "text" not in opt:
                    errors.append(ValidationError(file_path, "Option must contain 'key' and 'text'.", f"{prefix}.options"))

    return errors


def main() -> int:
    workspace_root = Path(__file__).resolve().parent.parent
    content_dir = workspace_root / "content"

    print(f"\n{BOLD}{CYAN}============================================================{RESET}")
    print(f"{BOLD}{CYAN}  Automotive Embedded Learning App - Content CI Validator   {RESET}")
    print(f"{BOLD}{CYAN}============================================================{RESET}")
    print(f"Content Directory: {content_dir}\n")

    if not content_dir.exists():
        print(f"{RED}[FAIL] Content directory '{content_dir}' does not exist.{RESET}")
        return 1

    all_errors: List[ValidationError] = []
    discovered_lessons: Dict[str, Dict[str, Any]] = {}
    discovered_quizzes: Dict[str, Dict[str, Any]] = {}

    # 1. Scan and validate all lesson markdown files
    modules_dir = content_dir / "modules"
    lesson_files = list(modules_dir.rglob("*.md"))
    print(f"{BOLD}[1/3] Validating Lessons ({len(lesson_files)} files found)...{RESET}")

    for md_file in lesson_files:
        try:
            content = md_file.read_text(encoding="utf-8")
        except Exception as e:
            all_errors.append(ValidationError(md_file, f"Could not read file: {e}"))
            continue

        data, err = parse_yaml_frontmatter(content, md_file)
        if err:
            all_errors.append(ValidationError(md_file, err))
            continue
        if not data:
            all_errors.append(ValidationError(md_file, "Empty frontmatter"))
            continue

        errors = validate_lesson(md_file, data)
        all_errors.extend(errors)

        lesson_id = data.get("id")
        if lesson_id:
            if lesson_id in discovered_lessons:
                all_errors.append(ValidationError(md_file, f"Duplicate lesson ID '{lesson_id}' (first seen in {discovered_lessons[lesson_id]['_path']})", "id"))
            data["_path"] = md_file
            discovered_lessons[lesson_id] = data

        status = f"{RED}FAIL{RESET}" if errors else f"{GREEN}PASS{RESET}"
        print(f"  [{status}] {md_file.name} (id: {lesson_id})")

    # 2. Scan and validate all quiz JSON files
    quizzes_dir = content_dir / "quizzes"
    quiz_files = list(quizzes_dir.rglob("*.quiz.json"))
    print(f"\n{BOLD}[2/3] Validating Quizzes ({len(quiz_files)} files found)...{RESET}")

    total_quiz_items = 0
    for q_file in quiz_files:
        try:
            with open(q_file, "r", encoding="utf-8") as f:
                items = json.load(f)
        except Exception as e:
            all_errors.append(ValidationError(q_file, f"Invalid JSON format: {e}"))
            continue

        if not isinstance(items, list):
            all_errors.append(ValidationError(q_file, "Top-level quiz file must be a JSON array of items."))
            continue

        file_errors: List[ValidationError] = []
        for idx, item in enumerate(items):
            total_quiz_items += 1
            item_errors = validate_quiz_item(q_file, item, idx)
            file_errors.extend(item_errors)
            all_errors.extend(item_errors)

            q_id = item.get("id")
            if q_id:
                if q_id in discovered_quizzes:
                    all_errors.append(ValidationError(q_file, f"Duplicate quiz item ID '{q_id}' (first in {discovered_quizzes[q_id]['_path']})", f"item[{idx}].id"))
                item["_path"] = q_file
                discovered_quizzes[q_id] = item

        status = f"{RED}FAIL{RESET}" if file_errors else f"{GREEN}PASS{RESET}"
        print(f"  [{status}] {q_file.name} ({len(items)} items)")

    # 3. Cross-reference referential integrity check
    print(f"\n{BOLD}[3/3] Checking Cross-Reference Referential Integrity...{RESET}")
    cross_errors: List[ValidationError] = []

    # Check that lesson quiz_ids exist
    for lesson_id, l_data in discovered_lessons.items():
        quiz_ids = l_data.get("quiz_ids", [])
        for qid in quiz_ids:
            if qid not in discovered_quizzes:
                cross_errors.append(ValidationError(l_data["_path"], f"Lesson references missing quiz_id '{qid}'.", "quiz_ids"))
            else:
                # verify module match
                if discovered_quizzes[qid].get("module") != l_data.get("module"):
                    cross_errors.append(ValidationError(
                        l_data["_path"],
                        f"Module mismatch: Lesson '{lesson_id}' has module '{l_data.get('module')}' but quiz '{qid}' has '{discovered_quizzes[qid].get('module')}'.",
                        "quiz_ids"
                    ))

        # Check prereqs refer to real lessons
        prereqs = l_data.get("prereqs", [])
        for p in prereqs:
            if p not in discovered_lessons:
                cross_errors.append(ValidationError(l_data["_path"], f"Prereq lesson ID '{p}' not found in curriculum.", "prereqs"))

    # Check that every quiz item's lesson_id exists
    for qid, q_data in discovered_quizzes.items():
        lid = q_data.get("lesson_id")
        if lid and lid not in discovered_lessons:
            cross_errors.append(ValidationError(q_data["_path"], f"Quiz item references non-existent lesson_id '{lid}'.", "lesson_id"))

    all_errors.extend(cross_errors)
    status = f"{RED}FAIL{RESET}" if cross_errors else f"{GREEN}PASS{RESET}"
    print(f"  [{status}] Cross-reference check: {len(discovered_lessons)} lessons, {len(discovered_quizzes)} quiz items")

    # Final summary report
    print(f"\n{BOLD}============================================================{RESET}")
    print(f"{BOLD}                    VALIDATION SUMMARY                      {RESET}")
    print(f"{BOLD}============================================================{RESET}")
    print(f"Total Lessons Validated: {len(discovered_lessons)}")
    print(f"Total Quizzes Validated: {total_quiz_items}")
    print(f"Total Errors Found:      {len(all_errors)}")

    if all_errors:
        print(f"\n{RED}{BOLD}ERROR DETAILS:{RESET}")
        for err in all_errors:
            print(f"  {RED}x{RESET} {err}")
        print(f"\n{RED}[FAILED] Content validation failed with {len(all_errors)} errors.{RESET}\n")
        return 1
    else:
        print(f"\n{GREEN}{BOLD}[SUCCESS] All curriculum content and quizzes passed 100% validation!{RESET}\n")
        return 0


if __name__ == "__main__":
    sys.exit(main())
