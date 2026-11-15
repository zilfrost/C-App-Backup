---
id: program-lifecycle-linker-01
module: program-lifecycle
title: "Linker Script Anatomy: Sections, VMA vs LMA, and Stack Boundaries"
level: intermediate
prereqs: [program-lifecycle-startup-01]
tags: [linker-script, vma-lma, gnu-ld, memory-map, stack-overflow, stm32f407]
est_minutes: 25
sources:
  - "GNU ld Manual: Linker Scripts Section 3 (MEMORY, SECTIONS, AT>)"
  - "STM32F407 Reference Manual (RM0090) Chapter 2: Memory Organization"
  - "MISRA C:2012 Rule 1.3 (Undefined behaviour) & Directive 4.1 (Run-time failures)"
simulator: linker-map-viewer
quiz_ids:
  - program-lifecycle-linker-01-q01
  - program-lifecycle-linker-01-q02
  - program-lifecycle-linker-01-q03
exercise:
  language: linker-script
  spec: |
    Write a GNU Linker Script section definition for the `.data` segment of an STM32F407 ECU firmware.
    
    The section must:
    1. Be placed in SRAM (VMA = RAM) but loaded from FLASH (LMA = FLASH).
    2. Export boundary symbols `_sdata` and `_edata` aligned to 4 bytes in RAM.
    3. Export the load memory start symbol `_sidata` in FLASH using the `LOADADDR(.data)` operator.
  starter_code: |
    /* Linker script snippet for .data */
    SECTIONS
    {
        /* TODO: Define .data section with VMA in RAM and LMA in FLASH */
    }
  hints:
    - "HINT 1 (VMA vs LMA): The syntax '.data : { ... } > RAM AT> FLASH' specifies that runtime execution happens in RAM, but initial values are stored in FLASH."
    - "HINT 2 (Alignment): Ensure . = ALIGN(4); is placed before exporting symbols to prevent unaligned 32-bit copy loops."
    - "HINT 3 (LOADADDR): '_sidata = LOADADDR(.data);' provides the exact flash offset where startup code can read initial values."
  solution: |
    SECTIONS
    {
        .data :
        {
            . = ALIGN(4);
            _sdata = .;        /* Create a global symbol at data start */
            *(.data)           /* All .data sections from all input files */
            *(.data*)          /* All .data.* sub-sections */
            . = ALIGN(4);
            _edata = .;        /* Define a global symbol at data end */
        } > RAM AT> FLASH

        _sidata = LOADADDR(.data);
    }
---

## Concept

In embedded C/C++, compilation transforms source files into object files (`.o`), each containing distinct code and data sections. The **Linker Script** (`.ld`) is the master blueprint that assigns these independent sections to the target microcontroller's physical memory spaces (Flash ROM, SRAM, CCM RAM).

### 1. Memory Regions (`MEMORY`)
An STM32F407VG contains 1024 KB Flash (starting at `0x08000000`) and 128 KB main SRAM (starting at `0x20000000`):

```ld
MEMORY
{
    FLASH (rx) : ORIGIN = 0x08000000, LENGTH = 1024K
    RAM  (rwx) : ORIGIN = 0x20000000, LENGTH = 128K
    CCM  (rwx) : ORIGIN = 0x10000000, LENGTH = 64K
}
```

### 2. VMA vs. LMA: The Fundamental Distinction
- **VMA (Virtual Memory Address):** The address the section has during program **execution** (where the CPU reads or writes during runtime).
- **LMA (Load Memory Address):** The address where the section is stored in the **binary image / Flash** at programming time.

For code (`.text`) and constants (`.rodata`), VMA equals LMA (both in Flash).
For initialized variables (`.data`), **VMA $\neq$ LMA**:
- **LMA:** Resides in Flash (`> RAM AT> FLASH`), keeping the initial values across power cycles.
- **VMA:** Resides in RAM, allowing the CPU to modify variables during execution.

```text
Flash Memory (LMA: 0x08000000)        SRAM Memory (VMA: 0x20000000)
+-------------------------------+      +-------------------------------+ 0x20000000
| .isr_vector (Interrupts)      |      | .data (Copied at boot)        | _sdata
+-------------------------------+      +-------------------------------+ _edata
| .text (Code)                  |      | .bss (Zeroed at boot)         | _sbss
+-------------------------------+      +-------------------------------+ _ebss
| .rodata (Constants / Strings) |      | Heap (grows upward ->)        | _end
+-------------------------------+      |                               |
| .data Load Image (LMA)        | _sidata| (Free Memory Gap)           |
+-------------------------------+      |                               |
                                       | Main Stack (grows downward <-)|
                                       +-------------------------------+ 0x20020000 (_estack)
```

### 3. Stack and Heap Layout
The Cortex-M uses a **full descending stack** (it decrements *before* storing). On STM32F407 with 128 KB SRAM (`0x20000000` to `0x20020000`), the initial stack pointer (`_estack`) is placed at `0x20020000`.
- The stack grows downward toward lower addresses.
- The heap (managed by `sbrk`) grows upward from the end of `.bss`.
- If the stack grows down into the heap or `.bss`, silent memory corruption occurs. In safety-critical automotive systems (ISO 26262), dynamic allocation (`malloc`/heap) is strictly forbidden (MISRA Dir 4.12), and an explicit MPU guard region is placed below the stack to catch overflows immediately.

---

## Concrete Example: Map File Verification

Inspecting the linker map file (`-Wl,-Map=build/app.map`) confirms the physical allocation:

```text
.data           0x20000000       0xd8 load address 0x08004f20
                0x20000000                . = ALIGN (0x4)
                0x20000000                _sdata = .
 *(.data)
 .data.system_state
                0x20000000        0x4 build/main.o
                0x20000000                system_state
 *(.data*)
                0x200000d8                . = ALIGN (0x4)
                0x200000d8                _edata = .
                0x08004f20                _sidata = LOADADDR (.data)
```
Notice: VMA is `0x20000000`, size is `0xD8` bytes, and LMA is `0x08004F20`.

---

## Classic Pitfalls

1. **Omitting `AT> FLASH` on `.data`:**
   If `.data` is defined as `> RAM` without `AT> FLASH`, the linker assigns both VMA and LMA to RAM. The build outputs an ELF file, but flashing the binary fails to program initial values into non-volatile Flash, causing initialized globals to contain random noise.
2. **Missing 4-Byte Alignment Around Symbols:**
   If `_sdata` is not aligned to 4 bytes (`. = ALIGN(4)`), a 32-bit word copy loop in startup code will perform unaligned memory accesses, degrading performance or triggering UsageFaults if unaligned traps are enabled.
3. **Unprotected Stack Collisions:**
   Failing to declare an explicit minimum stack reservation (e.g. `._user_heap_stack : { . = . + _Min_Stack_Size; } > RAM`) allows the linker to fit a large `.bss` right up to the end of RAM, leaving almost zero room for interrupt stack frames.

---

## Exercise

Write the `.data` section definition in the starter code above. Include boundary symbols and the `LOADADDR` directive.
