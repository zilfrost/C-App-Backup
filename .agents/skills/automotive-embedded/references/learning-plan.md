# Learning Plans for Automotive Embedded Software

## Contents
1. Inputs to collect
2. Level check
3. Phases and what each needs
4. Example 12-week plan (about 8 h/week)
5. Pacing variants and adaptation rules
6. Review cadence and checkpoints
7. Plan output formats
8. Honesty rules

## 1. Inputs to collect
Ask only for what changes the plan; propose defaults for the rest and state them.
- **Goal**: day-to-day job tasks, interview preparation, a certification, or a personal project (affects depth vs breadth).
- **Time**: hours per week and a target date (default 8 h/week, 12 weeks).
- **Starting level** per module (section 2).
- **Hardware and tools**: a Cortex-M dev board or none; CANoe/CAPL access, a USB-CAN interface, Linux/WSL for the Trampoline POSIX port.
- **Preferred style**: reading-first, lab-first, or quiz-first.

## 2. Level check
Offer a self-rating (1-5) per module, or run 2 short diagnostic questions per module and score them. Skip or compress modules rated 4-5; add remedial days for 1-2.

| Module | Diagnostic question |
|---|---|
| Lifecycle and startup | What runs between reset and `main`, and who initialises `.bss`? |
| C/C++ firmware | What does `uint8_t a=200,b=100; a+b` evaluate to? |
| Interrupts and stack | What does the hardware push on exception entry (Cortex-M)? |
| OSEK / Trampoline | Why can a basic task not wait for an event? |
| CAN / J1939 | Decode `0x18EA00F9`. |
| UDS | What does `7F 22 33` mean? |
| AUTOSAR | Which module sits between `PduR` and `CanIf` for multi-frame diagnostics? |
| Safety and quality | What is the difference between statement and MC/DC coverage? |

(Answers are in the matching reference files.)

## 3. Phases

| Phase | Objectives | Read | Hands-on lab | Deliverable / gate |
|---|---|---|---|---|
| A. Lifecycle and C/C++ | Explain reset to `main`, startup, linker script, ISR rules, stack limits; write register-level C | `program-lifecycle.md` (+ full doc sections 2-6), `embedded-c-cpp.md` | Read a map file; write or dissect a startup file and linker script; decode a HardFault frame; ring-buffer ISR | Annotated map file, HardFault write-up, quiz >= 80% |
| B. Platform and RTOS | Cortex-M exceptions, then OSEK/Trampoline task model | `trampoline-os.md`, full doc 7.2-7.3 | Trampoline POSIX blink, preemption, resources, events | Working OIL app with a priority-ceiling demo |
| C. Networks | CAN/CAN FD, J1939, ISO-TP | `can-j1939-uds.md` sections 1-3 | Decode logs by hand, then with a script; build frames with a virtual bus | Decoder tool or CAPL script plus 10 decoded frames |
| D. Diagnostics | UDS, DTCs, flashing sequence | `can-j1939-uds.md` sections 4-6 | Virtual ECU answering sessions, security access, 0x19, 0x31, download | Sequence diagram of a flash session with timings |
| E. AUTOSAR Classic | Layers, comms and diagnostic stacks, RTE, startup (EcuM) | `autosar-classic.md`, full doc 7.3 | Trace a signal from SWC to the bus on paper; compare EcuM startup with the Trampoline startup | One-page architecture note |
| F. Safety, quality, production risks | MISRA, ISO 26262 basics, testing; cache/DMA, ECC init, multicore startup | `embedded-c-cpp.md` 7-10, `program-lifecycle.md` section 5 | Run a static analyser on your lab code; DMA cache-maintenance exercise (on hardware or paper) | Findings list with fixes |
| G. Capstone | Integrate | all | e.g. virtual ECU with CAN + UDS server and a Trampoline-style task schedule, or a trace-analysis tool | Demo, README, self-review against the checklists |

## 4. Example 12-week plan (about 8 h/week)

| Week | Focus | Core activity |
|---|---|---|
| 1 | Reset to `main`, startup, linker | Full doc 2-4; map-file lab |
| 2 | Interrupts, ABI, stack | Full doc 5-6; HardFault decoding; stack painting |
| 3 | C/C++ firmware idioms, MISRA basics | `embedded-c-cpp.md`; register-driver lab |
| 4 | OSEK tasks, alarms | Trampoline POSIX sandbox; ladder steps 1-3 |
| 5 | Resources, events, ISR2, hooks | Ladder steps 4-7; scheduler visualiser exercises |
| 6 | CAN, CAN FD, J1939 | Decode drills; J1939 PGN/TP exercises |
| 7 | ISO-TP and UDS basics | Frame-level labs; virtual ECU |
| 8 | UDS depth: DTCs, security, flashing | Flash sequence lab; CAPL/Python scripts |
| 9 | AUTOSAR layers, comms stack, RTE | Signal-path tracing exercise |
| 10 | AUTOSAR diagnostics, memory, EcuM startup | Compare lifecycle table (AUTOSAR vs RTOS vs bare-metal) |
| 11 | Safety, testing, production risks | Static analysis; cache/DMA and ECC-init exercises |
| 12 | Capstone and review | Demo, retrospective, spaced-repetition catch-up |

## 5. Pacing variants and adaptation rules
- **4-5 h/week**: stretch to about 20 weeks; merge weeks 4-5 and 9-10 only if the level check is 3 or higher; keep every lab, drop optional reading first.
- **12+ h/week**: compress to about 8 weeks; add a second capstone feature.
- **Interview focus**: weight C/C++ pitfalls, RTOS concepts, CAN and UDS decoding; skip full-doc depth beyond sections 2-6.
- **Job-task focus**: start with the module the task needs, then backfill prerequisites.
- **Falling behind**: drop to the minimum viable path (read summary, one lab, quiz) instead of skipping a phase; reschedule the skipped depth after the capstone.
- **Hardware unavailable**: use POSIX Trampoline, virtual CAN, simulators, and paper exercises for cache/ECC topics; say which labs are simulated.

## 6. Review cadence and checkpoints
- Spaced repetition on quiz seeds and wrong answers: review at day 1, 3, 7, 14, 30.
- Gate at the end of each phase: pass the quiz (suggest >= 80%) and produce the deliverable, otherwise add one remedial week.
- Weekly 10-minute retrospective: what blocked you, what to cut, what to repeat.
- Keep a mistakes log (wrong hex, misread PCI, forgotten `TerminateTask`): it becomes the best review material.

## 7. Plan output formats
- **Chat**: a short table per phase (week, focus, tasks, deliverable), then the first week in detail with checkboxes.
- **File**: Markdown with checkboxes; offer a spreadsheet or calendar export only if asked.
- **App data** (for the learning app):
```
plan:
  id: plan-automotive-12w
  goal: job-tasks            # job-tasks | interview | certification | project
  hours_per_week: 8
  levels: {lifecycle: 3, cfirmware: 4, osek: 2, can: 4, uds: 4, autosar: 3, safety: 2}
  weeks:
    - week: 1
      focus: reset-to-main
      lessons: [lifecycle-01, lifecycle-02]
      labs: [map-file-annotation]
      quiz_tags: [startup, linker]
      deliverable: annotated-map-file
```

## 8. Honesty rules
- Time estimates are guidelines, not promises; say so once.
- Do not claim a plan prepares for a specific certification or employer requirement unless the syllabus is known and checked.
- Name the sources a lab depends on (standards that are paywalled, tools that need licences) so the learner can plan access.
