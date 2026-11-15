---
id: firmware-misra-rules-01
module: firmware-c-cpp
title: "Essential MISRA C:2012 Rules: Dynamic Memory, Pointers, and Determinism"
level: intermediate
prereqs: [firmware-fixed-width-types-01]
tags: [misra, static-analysis, dynamic-memory, pointer-arithmetic, automotive-safety, iso-26262]
est_minutes: 25
sources:
  - "MISRA C:2012 Guidelines for the use of the C language in critical systems"
  - "MISRA C:2012 Rule 21.3 (Dynamic memory allocation functions shall not be used)"
  - "MISRA C:2012 Rule 17.2 (Functions shall not call themselves, either directly or indirectly)"
  - "MISRA C:2012 Rule 15.1 (The goto statement should not be used)"
simulator: none
quiz_ids:
  - firmware-misra-rules-01-q01
  - firmware-misra-rules-01-q02
  - firmware-misra-rules-01-q03
exercise:
  language: c
  spec: |
    Refactor the following non-compliant automotive function that parses a Diagnostic Trouble Code (DTC)
    to make it fully compliant with MISRA C:2012:
    
    1. Eliminate the dynamic memory allocation (`malloc`/`free`) per MISRA Rule 21.3.
    2. Eliminate the recursive function call per MISRA Rule 17.2.
    3. Ensure all variables have fixed-width types from `<stdint.h>`.
    4. Provide the parsed output via a caller-allocated output pointer.
  starter_code: |
    #include <stdlib.h>

    /* NON-COMPLIANT CODE: Uses malloc and recursion */
    int *parse_dtc_recursive(int raw_code, int depth) {
        if (depth > 5) return NULL;
        int *res = (int *)malloc(sizeof(int));
        *res = raw_code & 0xFFFF;
        if (*res == 0) {
            free(res);
            return parse_dtc_recursive(raw_code >> 8, depth + 1);
        }
        return res;
    }
  hints:
    - "HINT 1 (No Dynamic Memory): Change return type to a status code (e.g., uint8_t or bool) and pass 'uint32_t *out_dtc' as a parameter."
    - "HINT 2 (Iteration over Recursion): Replace the recursive call with a simple 'for' or 'while' loop with a strictly bounded iteration count."
    - "HINT 3 (MISRA Rule 17.7): Caller must check the returned status code."
  solution: |
    #include <stdint.h>
    #include <stdbool.h>

    #define MAX_DTC_SEARCH_DEPTH   (5U)

    /* MISRA C:2012 compliant iterative DTC parser with static memory */
    bool parse_dtc_iterative(uint32_t raw_code, uint16_t * const out_dtc) {
        if (out_dtc == (void *)0) {
            return false;
        }

        uint32_t code = raw_code;
        bool found = false;

        for (uint8_t depth = 0U; depth < MAX_DTC_SEARCH_DEPTH; depth++) {
            uint16_t candidate = (uint16_t)(code & 0xFFFFU);
            if (candidate != 0U) {
                *out_dtc = candidate;
                found = true;
                break;
            }
            code >>= 8U;
        }

        return found;
    }
---

## Concept

The **Motor Industry Software Reliability Association (MISRA)** created MISRA C to restrict the C language to a safe, deterministic subset suitable for safety-critical automotive systems (ISO 26262 ASIL A through D).

### 1. Classification of Guidelines
In MISRA C:2012, guidelines are divided into **Directives** and **Rules**:
- **Mandatory Rules:** Never permitted to be violated under any circumstances. No deviation can be approved.
- **Required Rules:** Must be followed unless a formal, documented **Deviation Permit** is approved with technical justification and safety mitigation.
- **Advisory Rules:** Good engineering practices; recommended to follow without requiring formal deviation.

### 2. The Four Pillars of Automotive Determinism

```mermaid
flowchart TD
    A["MISRA C:2012 Safety Pillars"] --> B["Memory Determinism<br/>(No malloc, no free, no heap)"]
    A --> C["Execution Timing Determinism<br/>(No recursion, bounded loops)"]
    A --> D["Type Safety<br/>(Explicit stdint.h, no implicit narrowing)"]
    A --> E["Pointer & Flow Safety<br/>(No pointer arithmetic on arrays, single exit point)"]
```

#### Pillar A: Absolute Ban on Dynamic Memory (Rule 21.3, Dir 4.12)
`malloc()`, `calloc()`, `realloc()`, and `free()` from `<stdlib.h>` are strictly prohibited:
- **Heap Fragmentation:** In ECUs designed to run continuously for years without rebooting, heap fragmentation guarantees that a `malloc` call will eventually return `NULL`.
- **Non-Deterministic WCET:** Heap allocation time depends on internal bin lists and search algorithms, making Worst-Case Execution Time (WCET) unprovable.
- **Remedy:** Pre-allocate static arrays, ring buffers, or object pools at compile time.

#### Pillar B: Prohibition of Recursion (Rule 17.2)
Functions shall not call themselves, directly or indirectly:
- Recursion makes static stack analysis impossible, risking unpredictable stack overflows during deep interrupt nesting.
- **Remedy:** Transform all recursive algorithms into bounded iterative loops.

#### Pillar C: Bounded Loops & No Dead Code (Rule 14.2, Rule 2.1)
- Every loop must have an explicit, statically provable termination condition.
- Every function must have reachable code; unused parameters and dead code branches must be removed.

#### Pillar D: Control Flow Discipline (Rule 15.1, Rule 16.4)
- `goto` is forbidden or strictly constrained to single backward cleanup.
- Every `switch` statement must end with an explicit `default` clause, even if only containing `/* Should never occur */ break;`.

---

## Concrete Example: Compliant vs. Non-Compliant

```c
/* VIOLATION: Non-compliant under MISRA C:2012 */
char *get_sensor_name(int id) {
    char *name = malloc(16);          /* Violation: Rule 21.3 (dynamic memory) */
    if (id == 0) {
        goto exit_early;               /* Violation: Rule 15.1 (goto) */
    }
    strcpy(name, "CAN_SENS");         /* Violation: Rule 21.8 (unbounded string) */
exit_early:
    return name;                       /* Memory leak hazard */
}

/* COMPLIANT: Fixed storage, bounded, explicit parameters */
bool get_sensor_name(uint8_t id, char * const out_name, uint32_t max_len) {
    if ((out_name == (void *)0) || (max_len < 16U)) {
        return false;
    }
    if (id == 0U) {
        out_name[0] = '\0';
    } else {
        (void)snprintf(out_name, max_len, "CAN_SENS_%u", id);
    }
    return true;
}
```

---

## Classic Pitfalls

1. **Relying Solely on Unit Tests for MISRA Compliance:**
   MISRA compliance is a static analysis process. Unit tests verify logic, but static analysis tools (PC-lint, Polyspace, SonarQube, cppcheck with MISRA addon) are required to verify adherence to essential types, pointer rules, and undefined behavior traps.
2. **Ignoring the Return Values of Standard Functions (Rule 17.7):**
   Calling functions like `snprintf()`, `memcpy()`, or driver functions without checking or explicitly casting the return value `(void)` triggers a MISRA violation.
3. **Implicit Conversion in Switch Statements:**
   Using an `enum` in a `switch` and omitting enum cases without an exhaustive `default` handler leaves the system vulnerable to corrupted memory states or bit-flips.

---

## Exercise

Refactor `parse_dtc_recursive()` in the starter code above. Remove `malloc`, eliminate recursion, and enforce static memory safety.
