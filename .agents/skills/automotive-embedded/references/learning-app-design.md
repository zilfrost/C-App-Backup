# Learning App Design: C/C++, MCU, RTOS, Automotive

## Contents
1. Decisions to confirm first
2. Curriculum
3. Content model
4. Interactive features and simulators
5. Quiz and exercise design
6. Architecture
7. UI direction
8. Build order for the agent

## 1. Decisions to confirm first
Ask before scaffolding: target platform (web app, Flutter, Qt/QML, desktop), online or offline-first, single learner or multi-user, language of the content, whether code is compiled in-app or only displayed, and whether hardware (a dev board) is available. Do not assume; each changes the architecture below.

## 2. Curriculum (suggested order)
Pacing, level checks and the 12-week template live in `learning-plan.md`; lifecycle content comes from `program-lifecycle.md`.
0. **Program lifecycle**: reset to `main`, startup code, linker script, stack and heap, ISR entry (see `program-lifecycle.md`).
1. **C/C++ for firmware**: types and promotion, pointers, volatile, bit ops, memory layout, ISRs, C++ subset.
2. **MCU fundamentals**: Cortex-M exceptions/NVIC, startup and linker, peripherals (GPIO, timers, UART, SPI, ADC, CAN controller).
3. **RTOS concepts**: tasks, scheduling, synchronisation, priority inversion; then **OSEK/Trampoline** in depth (POSIX sandbox first).
4. **Automotive networks**: CAN/CAN FD, J1939, LIN basics, ISO-TP.
5. **Diagnostics**: UDS, DTC lifecycle, OBD, flashing sequences.
6. **AUTOSAR Classic**: layers, comms and diagnostic stacks, RTE, configuration flow.
7. **Safety and quality**: MISRA, static analysis, ISO 26262 basics, testing strategy.
8. **Capstones**: virtual ECU with CAN + UDS server; Trampoline app with alarms, events and a resource; decode a real trace.

## 3. Content model
Keep lessons as data (Markdown + YAML frontmatter), not code, so content can grow without app changes.
```
---
id: osek-resources-01
module: rtos
title: Priority ceiling in practice
level: intermediate        # beginner | intermediate | advanced
prereqs: [osek-tasks-01]
tags: [osek, trampoline, resources]
est_minutes: 15
sources: [OSEK OS spec 2.2.3, Trampoline examples]
---
(lesson body: concept -> example -> pitfalls -> exercise)
```
Quiz items as JSON/YAML: `id`, `lesson_id`, `type` (single, multi, order, fill-hex, decode-frame), `question`, `options`, `answer`, `explanation`, `difficulty`, `source`. Keep an explanation and a source on every item; a quiz without explanations teaches little.

## 4. Interactive features and simulators
- **OSEK scheduler visualiser**: define tasks (priority, period, execution time, resources) and see a Gantt chart with preemption, blocking and priority-ceiling effects; toggle ceiling on/off to show inversion.
- **Trampoline sandbox**: guided OIL editing with validation hints; run the POSIX build where a local toolchain exists, otherwise show pre-recorded traces.
- **CAN/CAN FD frame builder and decoder**: ID fields, DLC mapping, bit stuffing, arbitration race between two IDs.
- **J1939 decoder**: paste a 29-bit ID or a log line, split into priority/PF/PS/SA, compute the PGN, look up common SPNs.
- **ISO-TP / UDS playground**: build requests, step through a virtual ECU that responds with positive/negative responses, sessions, security seed/key, timing (P2/P2*/S3). Python `python-can`, `udsoncan`, `can-isotp` or a small in-app state machine can power it.
- **Register and bit-field explorer**: edit a register value, show fields; practise masks and shifts.
- **Cortex-M boot and fault walkthrough**: step through reset, then a HardFault frame decode exercise.
- **MISRA rule of the day** with compliant/non-compliant examples.
- **Trace reading drills**: given a short CAN log, answer what happened (session change, NRC, response pending).
- **Spaced repetition**: a review queue over quiz items (e.g. SM-2 scheduling); streaks are optional.
- In-app C compilation options: WebAssembly toolchain for plain C logic labs; hardware-behaviour labs are better served by simulators (e.g. Renode, QEMU) or pre-recorded traces. State clearly which labs are simulated.

## 5. Quiz and exercise design
- Mix: recall (hex tables), apply (decode this frame), analyse (find the bug in this OIL/ISR), design (choose priorities and justify).
- Distractors should be plausible mistakes drawn from the pitfall lists in the reference files.
- Show the hex and the bit split in explanations. Tag items by module and difficulty so the review queue can focus on weak areas.
- Code exercises: a short spec, starter code, hidden tests, and a hint ladder (hint 1 concept, hint 2 approach, hint 3 partial code).

## 6. Architecture
- Layers: content (files), domain (curriculum, progress, review scheduling), simulators (pure functions/state machines, unit-tested), UI.
- Store progress locally first (SQLite or equivalent); add sync later if needed.
- Simulators as isolated modules with deterministic inputs and outputs, so they can be tested against the worked examples in the reference files.
- Content validation script in CI: frontmatter schema, link/prereq checks, every quiz item has an explanation.

## 7. UI direction
- Technical, calm, information-dense: dark theme default with a light option, monospace for hex/code, a restrained accent palette with distinct colours for tasks/states/layers.
- Timelines, layer diagrams and frame bit-maps are core visuals: design them as reusable components with accessible labels and colour-blind-safe palettes.
- Mobile: short lessons, quiz cards, swipe review. Desktop: split view with lesson, simulator and editor.
- Use a UI/UX design skill alongside this one for style systems, spacing and component polish.

## 8. Build order for the agent
1. Confirm section 1 decisions. 2. Define the content schema and write two sample lessons plus ten quiz items from the reference files. 3. Build lesson viewer + quiz engine + progress storage. 4. Add the CAN/J1939 decoder (easiest simulator, immediate value). 5. Add the OSEK scheduler visualiser. 6. Add the UDS playground. 7. Add spaced repetition. 8. Fill in curriculum module by module, validating each against the references.
