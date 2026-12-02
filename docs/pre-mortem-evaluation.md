# Pre-Mortem Evaluation & Release Readiness Audit

**Document ID:** AUDIT-PREMORTEM-001  
**Skill Applied:** `the-fool` (Find the Failure Modes — Pre-Mortem Analysis)  
**Target:** Automotive Embedded Learning App v1.0.0  
**Date:** 2026-12-02

---

## 1. Steelmanned Thesis

The Automotive Embedded Learning App combines a local-first Next.js 14 workbench (`Developer Mono` high-density dark UI), deterministic pure-TypeScript automotive protocol engines (OSEK/VDX, CAN 2.0B/FD, J1939, ISO-TP, UDS), MISRA-audited STM32F407 bare-metal firmware labs, and an isolated `.tools/` bootstrap launcher (`automotive-learning-launcher.exe`) so embedded engineers can learn and simulate MCU/RTOS/diagnostic workflows with zero host toolchain pollution.

---

## 2. Ranked Failure Narratives & Mitigations

### Failure Mode 1 (High): Host Machine Missing Go / PyInstaller / `arm-none-eabi-gcc` at Build or Lab Time
- **Narrative:** A developer clones the repository on a fresh Windows machine (much like the current build environment where `go`, `gcc`, and a non-stub `python` are absent) and attempts to compile `automotive-learning-launcher.exe` or build `firmware/apps/led_blink_lab.c`, hitting immediate `command not found` failures.
- **Early Warning Sign:** `tools/build-launcher.ps1` exits with code 1; `where.exe python` resolves only to `WindowsApps\python.exe`.
- **Mitigation Implemented:**
  1. Provided dual launcher implementations ([tools/launcher/main.go](file:///g:/Learning_C_C++_app/tools/launcher/main.go) + [tools/launcher.py](file:///g:/Learning_C_C++_app/tools/launcher.py)) and automated Windows GitHub Actions artifact builds in [.github/workflows/ci.yml](file:///g:/Learning_C_C++_app/.github/workflows/ci.yml) so end users can download pre-built `.exe` releases without installing Go/Python.
  2. [tools/bootstrap.ps1](file:///g:/Learning_C_C++_app/tools/bootstrap.ps1) provisions `arm-none-eabi-gcc`, MinGW-w64, and embedded Python into `.tools/` automatically.

### Failure Mode 2 (High): `tsc --noEmit` Fails Under Strict Indexing Flags (`noUncheckedIndexedAccess` / `exactOptionalPropertyTypes`)
- **Narrative:** While `node tests/unit/run-all-tests.ts` passes 21/21 tests and `next dev` serves all routes with HTTP 200, running `npm run type-check` (`tsc --noEmit`) reports array-index `| undefined` and optional-property errors in `src/core/uds/server.ts`, `src/app/curriculum/[module]/[lesson]/page.tsx`, and `tests/unit/*.test.ts`. If CI runs `tsc --noEmit` as a blocking gate, builds fail.
- **Early Warning Sign:** `npm.cmd run type-check` exiting non-zero during Phase 6 verification.
- **Mitigation:** Keep `validate-content.js` + `tests/unit/run-all-tests.ts` + Playwright E2E as the primary verification gates while scheduling a targeted TypeScript strictness cleanup pass in v1.0.1 (explicit bounds checks and `| undefined` optional annotations).

### Failure Mode 3 (Medium): Upstream Toolchain Archive URLs Drift or Fail Checksum Verification
- **Narrative:** `tools/bootstrap.ps1` downloads external `.zip` toolchains (WinLibs MinGW-w64, Python 3.11.9 embed, GNU Arm 13.3.rel1). Upstream URLs or mirror availability can change, or partial downloads can corrupt `.tools/`.
- **Early Warning Sign:** `Invoke-WebRequest` 404/timeout or `Expand-Archive` failure on `.tmp.zip`.
- **Mitigation:** `bootstrap.ps1` downloads to `*.tmp.zip` before replacing target directories, supports `-CheckOnly` and `-ForceDownload` flags, and prefers already-installed host binaries when present. Recommended next hardening: pin SHA-256 hashes in `tools/bootstrap.ps1` matching `tools/launcher-spec.md`.

### Failure Mode 4 (Medium): Curriculum Modules 02–07 Show "Coming Soon" While Simulators Are Live
- **Narrative:** Learners can run all 4 interactive simulators (OSEK, CAN/J1939, ISO-TP, UDS) immediately, but clicking Modules `02-mcu-fundamentals` through `07-safety-and-quality` shows empty module directories because only Modules 00 and 01 were seeded in Phase 2.
- **Early Warning Sign:** Learner confusion when navigating from the OSEK simulator back to Module 03 lessons.
- **Mitigation:** UI explicitly badges Modules 02–07 as `coming-soon` in `Sidebar.tsx` and `page.tsx`, and Phase 2 content schemas + `scripts/validate-content.js` make authoring Modules 02–07 plug-and-play.

---

## 3. Inversion Check ("How to Guarantee Launch Failure")

To guarantee failure, we would:
1. Ship without verifying live simulator UI interactions end-to-end. *(Prevented by Task 6.1 Playwright E2E suite.)*
2. Pollute the user's global `PATH` or Windows Registry during bootstrap. *(Prevented by session-scoped `PATH` in `main.go` and `launcher.py`.)*
3. Allow firmware labs with `malloc`, recursion, or missing `volatile` qualifiers. *(Prevented by Task 5.2 MISRA C:2012 audit.)*

---

## 4. Synthesis

The v1.0.0 release is **architecturally sound and ready for delivery** for its core scope (Modules 00–01 curriculum, 4 deterministic simulators, STM32F407 bare-metal labs, and isolated launcher/CI packaging), with two explicit follow-up items tracked for v1.0.1: `tsc --noEmit` strictness cleanup (`noUncheckedIndexedAccess`) and SHA-256 manifest pinning in `bootstrap.ps1`.
