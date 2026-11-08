# From Reset to `main()` and Beyond
## A Technical Reference on the Complete Program Lifecycle: Linux, RTOS, Bare-Metal and Classic AUTOSAR

---

**Scope.** This document follows a program from the instant the hardware leaves reset (or the kernel accepts an `execve`) to steady-state execution and, where it exists, termination. It bridges the C/C++ view of a program with the machine-level mechanics that make it run.

**Conventions used throughout**

| Item | Convention |
|---|---|
| MCU examples | Arm Cortex-M (ARMv7-M / ARMv8-M), GNU assembler unified syntax, Thumb-2 |
| Linux examples | x86-64 System V ABI, ELF, glibc (>= 2.34 naming) |
| Addresses | Illustrative; real values come from your device's reference manual and linker script |
| Compiler output | Labelled *representative*: exact code varies with compiler version and flags |
| "ISR" | Interrupt Service Routine; "exception handler" is the Arm-specific superset (faults, SVC, PendSV, SysTick, IRQs) |

---

## Table of Contents

1. [Fundamental Execution Flow & the CPU Core Cycle](#1-fundamental-execution-flow--the-cpu-core-cycle)
2. [The Mystery of `main()`: Who Actually Calls It?](#2-the-mystery-of-main-who-actually-calls-it)
3. [Deep Dive into Startup Code (`crt0` & `Reset_Handler`)](#3-deep-dive-into-startup-code-crt0--reset_handler)
4. [Linker Scripts, Memory Map Architecture, and Stack/Heap Allocation Mechanics](#4-linker-scripts-memory-map-architecture-and-stackheap-allocation-mechanics)
5. [Hardware Interrupts & ISR Dynamics](#5-hardware-interrupts--isr-interrupt-service-routine-dynamics)
6. [ABI, Advanced Stack Frames, and Function Call Limits](#6-application-binary-interface-abi-advanced-stack-frames-and-function-call-limits)
7. [Tri-State Lifecycle Divergence: Linux vs. RTOS vs. AUTOSAR](#7-tri-state-lifecycle-divergence-linux-vs-rtos-vs-autosar)
8. [Bare-Metal MCU Execution](#8-bare-metal-mcu-execution-no-os--no-rtos)
9. [Appendices](#9-appendices)

---

# 1. Fundamental Execution Flow & the CPU Core Cycle

## 1.1 Sequential execution: the foundational model

A processor executes a **linear stream of instructions** stored in memory. Unless an instruction explicitly redirects control, the next instruction executed is the one that physically follows the current one. Everything higher-level (loops, function calls, exceptions, context switches, OS scheduling) is built from exactly two primitives:

1. **Sequential advance:** `PC <- PC + size_of_current_instruction`
2. **Control transfer:** an instruction (or hardware event) writes a *new* value into the PC.

A CPU has no notion of "functions", "variables" or "programs". Those are abstractions imposed by the compiler, the ABI and the operating system. The CPU only knows: *fetch the bytes at PC, decode them, do what they say, update PC.*

## 1.2 Compiled vs. interpreted vs. JIT execution

| Model | Examples | What the CPU actually executes | Where translation happens |
|---|---|---|---|
| **Ahead-of-time (AOT) compiled** | C, C++, Rust, Ada, Go | The program's own machine code | Build time (compiler + assembler + linker) |
| **Bytecode interpreted** | CPython, classic Lua, early JVM | The *interpreter's* machine code, which reads bytecode as **data** | Run time, per bytecode instruction |
| **JIT compiled** | HotSpot JVM, V8, .NET CLR, LuaJIT | Machine code generated into RAM at run time | Run time, on hot paths |
| **Source interpreted** | Shell, early BASIC | The interpreter's machine code | Run time, per statement |

**Key insight:** the CPU *only ever executes native machine code*. An "interpreted program" is simply data being consumed by a compiled interpreter. This is why embedded firmware (C/C++ compiled AOT) has no run-time translation overhead and is fully deterministic at the instruction level, a prerequisite for hard real-time analysis (WCET).

```
  C source ──► Compiler ──► Assembly ──► Assembler ──► Object files (.o)
                                                             │
                                  Linker (+ linker script) ◄─┘
                                        │
                                        ▼
                         Executable image (ELF / HEX / BIN / S19)
                                        │
                    ┌───────────────────┴───────────────────┐
                    ▼                                       ▼
        Linux: kernel loader maps it            MCU: programmer/bootloader writes
        into a process address space            it to Flash at fixed addresses
```

## 1.3 Architectural background: von Neumann vs. Harvard

| Aspect | Von Neumann | Harvard / Modified Harvard |
|---|---|---|
| Code & data | Single address space and bus | Separate instruction and data paths (buses, caches) |
| Typical use | Desktop CPUs (logically) | Most MCUs: Cortex-M has separate I-Code, D-Code and System buses; AVR is strict Harvard |
| Consequence | Self-modifying code / JIT is natural | Executing from RAM needs care (bus matrix, caches, barriers: `DSB`/`ISB`) |

## 1.4 The Fetch-Decode-Execute cycle

Every instruction passes through the same logical stages. Real cores overlap them in a **pipeline**.

```
                           ┌────────────────────────────────────────────┐
                           │                 CPU CORE                   │
   ┌───────────┐  address  │  ┌────┐      ┌────────┐     ┌───────────┐  │
   │  MEMORY   │◄──────────┼──┤ PC │      │ DECODE │     │  EXECUTE  │  │
   │ (Flash /  │           │  └─┬──┘      │ opcode │     │  ALU /    │  │
   │  RAM /    │  instr.   │    │ ▲       │ fields │     │  LSU /    │  │
   │  caches)  ├───────────┼──► FETCH ───►│ regs   │────►│  branch   │  │
   └───────────┘           │    │ │       └────────┘     └─────┬─────┘  │
        ▲  ▲               │    │ │ PC+=size                   │        │
        │  │ load/store    │    │ └────────────────────────────┤        │
        │  └───────────────┼────┼─────────────  write-back  ◄──┘        │
        │                  │    │ branch target                 ▲       │
        │                  │    └───────────────────────────────┤       │
        │                  │         ┌───────────────────────┐  │       │
        └──────────────────┼─────────┤ REGISTER FILE (R0-R12,│◄─┘       │
                           │         │ SP, LR, PC, xPSR)     │          │
                           │         └───────────────────────┘          │
                           └────────────────────────────────────────────┘
```

| Stage | What happens | Hardware involved |
|---|---|---|
| **Fetch** | Read the instruction word(s) at the address in PC from memory (or I-cache / prefetch buffer); advance PC | PC, instruction bus, flash accelerator / I-cache |
| **Decode** | Interpret opcode and operand fields; identify source/destination registers, immediates, condition codes; read register operands | Decoder, register file read ports |
| **Execute** | Perform the operation: ALU arithmetic, address generation, branch resolution | ALU, barrel shifter, multiplier, branch unit |
| **Memory access** (load/store only) | Read or write data memory | Load-Store Unit, data bus, D-cache, MPU checks |
| **Write-back** | Commit the result to a register (and update flags in xPSR) | Register file write port |

### Pipelining

```
 Cycle:        1     2     3     4     5     6
 Instr A:     [F]   [D]   [E]
 Instr B:           [F]   [D]   [E]
 Instr C:                 [F]   [D]   [E]
 Instr D:                       [F]   [D]   [E]
```

| Core (examples) | Pipeline |
|---|---|
| Cortex-M0+ | 2 stages |
| Cortex-M0 / M3 / M4 | 3 stages (Fetch, Decode, Execute) |
| Cortex-M7 | 6 stages, dual-issue superscalar, branch prediction |
| Cortex-A / x86-64 | Deep (10-20+), out-of-order, speculative |

**Pipeline hazards** matter to firmware engineers because they explain *observable* behavior:

- **Branch penalty:** a taken branch flushes the prefetched instructions. This is why `PC` reads ahead of the executing instruction (see 1.5).
- **Flash wait-states:** at high clock rates flash cannot supply a word per cycle; ART/prefetch accelerators hide this until a branch or cache miss occurs. Timing therefore depends on code placement.
- **Imprecise bus faults:** a buffered write may complete (and fault) several instructions after it was issued, so the stacked PC may not point at the culprit (see 6.7).

## 1.5 The Program Counter (PC)

The **Program Counter** is the register holding the address of the instruction stream position. It is the single most important piece of architectural state: *controlling the PC is controlling the machine.*

### Roles of the PC

| Role | Mechanism |
|---|---|
| Sequencing | Auto-incremented by instruction length after each fetch |
| Branching / looping / `if` | `B`, `Bcc`, `CBZ/CBNZ`, `TBB/TBH` write a target to PC |
| Function call | `BL` / `BLX` store the return address in `LR` (Arm) or push it to the stack (x86 `CALL`), then load PC |
| Function return | `BX LR`, `POP {..., PC}`, `MOV PC, LR` (Arm); `RET` pops into RIP (x86) |
| Exceptions / interrupts | Hardware saves PC (stacks it), loads PC from the vector table |
| Reset | Hardware loads PC from the reset vector (see Section 8) |
| Context switch | OS/RTOS swaps the saved PC (inside a stacked frame/TCB) to resume a different thread |

### Arm Cortex-M specifics

- **Thumb bit.** Cortex-M executes *only* Thumb/Thumb-2 instructions. PC bit 0 always reads as `0`, but addresses used with `BX`/`BLX`/`POP {PC}` and exception vectors must have **bit 0 = 1**, otherwise the core attempts to switch to ARM state and raises a **UsageFault (INVSTATE)**. This is why vector table entries look "odd" (`0x0800_0189`).
- **Read-ahead.** Reading PC in an instruction returns *the address of that instruction + 4*, a legacy of the original 3-stage pipeline, preserved architecturally.
- **PC as a general register.** Writing `PC` via `LDR PC, [..]`, `MOV PC, Rm` or `POP {PC}` is a branch.

### Worked trace

```asm
0x0800_0100:  MOVS   r0, #5            ; r0 = 5                     PC -> 0x0800_0102
0x0800_0102:  MOVS   r1, #7            ; r1 = 7                     PC -> 0x0800_0104
0x0800_0104:  ADDS   r2, r0, r1        ; r2 = 12, flags updated     PC -> 0x0800_0106
0x0800_0106:  BL     foo               ; 32-bit instr.
                                       ; LR = 0x0800_010A | 1 = 0x0800_010B
                                       ; PC = address of foo  (0x0800_0200 say)
0x0800_010A:  STR    r2, [r3]          ; executed after foo returns

0x0800_0200 foo:
              ...
0x0800_0210:  BX     LR                ; PC = 0x0800_010B & ~1 = 0x0800_010A
```

### Why PC integrity is a security and safety topic

- **Return-oriented programming (ROP)** and stack smashing work by overwriting a saved return address so a later `RET`/`POP {PC}` loads an attacker-chosen PC.
- **Safety standards (ISO 26262 / IEC 61508)** require *program-flow monitoring* (watchdogs with logical supervision, e.g. AUTOSAR WdgM) to detect a PC that has gone astray.
- **Hardware mitigations:** Arm PAC/BTI (Armv8.3/8.5-A, Armv8.1-M PACBTI), shadow stacks (Intel CET), MPU `XN` (execute-never) regions, lockstep cores in automotive MCUs comparing PCs cycle-by-cycle.

---

# 2. The Mystery of `main()`: Who Actually Calls It?

## 2.1 The misconception

> "The OS (or the hardware) starts my program by calling `main()`."

This is **false** on every platform. `main()` is not special to the CPU, the loader or the kernel. It is a **convention of the C/C++ hosted environment**: the C standard (ISO C §5.1.2.2.1) says that in a hosted implementation, *"the function called at program startup is named `main`"*, and **that call is made by the implementation's startup code**, not by hardware.

The C standard distinguishes:

| Environment | Entry point | Library | Typical systems |
|---|---|---|---|
| **Hosted** | `main()` (called by the C runtime) | Full standard library | Linux, Windows, macOS processes |
| **Freestanding** | *Implementation-defined*, with no requirement that it be called `main` | Minimal (`<stdint.h>`, `<stddef.h>`, `<limits.h>` ...) | Kernels, bootloaders, many bare-metal MCUs |

Embedded firmware *usually* names its entry `main()` simply because the vendor-supplied startup code calls a symbol with that name. Nothing prevents calling it `app_entry()` and changing one line in the startup file.

## 2.2 The chain of custody

```
 Hardware / Kernel level              Runtime level (C runtime, "crt")         Your code
 ───────────────────────              ────────────────────────────────         ─────────
 POWER-ON RESET ─► Reset vector ─► Reset_Handler / _start (STARTUP CODE) ─► main()
                                         │  (assembly + small C)
                                         ├─ set SP
                                         ├─ init .data / .bss
                                         ├─ init clocks, FPU, caches (system init)
                                         ├─ run C++ constructors / constructor attrs
                                         └─ call main(), then handle its return

 Linux:  execve() ─► kernel ELF loader ─► (ld.so) ─► _start ─► __libc_start_main ─► main()
```

## 2.3 Linux: the full call path

```
 shell:    fork()  ──►  child process:  execve("/usr/bin/prog", argv, envp)
                                │
   KERNEL (load_elf_binary)     ▼
   ├─ Read ELF header and program headers (PT_LOAD, PT_INTERP, PT_GNU_STACK...)
   ├─ Discard the old address space; create a new mm_struct
   ├─ mmap each PT_LOAD segment (text/rodata RX, data/bss RW) from the file
   ├─ Set up brk (heap start) just after .bss
   ├─ If PT_INTERP present: also map the dynamic linker (ld-linux-x86-64.so.2)
   ├─ Build the initial user stack: strings, argv[], envp[], auxv[], argc
   └─ Set user registers: RIP = (interpreter entry, or e_entry if static), RSP = stack
      ... return to user mode (sysret/iret) ──► first user-space instruction
                                │
   USER SPACE                   ▼
   ├─ ld.so: load DT_NEEDED libraries, process relocations (and IFUNC resolvers),
   │         run library initializers, then jump to the program's e_entry
   ├─ _start (crt1.o)          : tiny asm stub; gathers argc/argv, aligns SP
   ├─ __libc_start_main()      : TLS, stack-protector canary, stdio, atexit, init_array
   ├─ main(argc, argv, envp)   : *** YOUR CODE ***
   └─ exit(return_value)       : atexit handlers, destructors, flush stdio, _exit syscall
```

### `_start` (simplified from glibc `sysdeps/x86_64/start.S`)

```asm
_start:
    xor   ebp, ebp            ; ABI: mark outermost frame (rbp = 0) for unwinders
    mov   r9, rdx             ; rtld_fini, passed by the dynamic linker in rdx
    pop   rsi                 ; rsi = argc   (stack top holds argc at entry)
    mov   rdx, rsp            ; rdx = argv   (pointer to argv[0])
    and   rsp, -16            ; 16-byte align the stack per the System V ABI
    push  rax                 ; padding to keep alignment after next push
    push  rsp                 ; stack_end
    xor   r8d, r8d            ; (modern glibc passes NULL for init/fini)
    xor   ecx, ecx
    mov   rdi, OFFSET main    ; first argument: pointer to main  (PIE: via GOT)
    call  __libc_start_main   ; never returns
    hlt                       ; safety net: crash if it somehow does
```

`__libc_start_main` conceptually does:

```c
// pseudo-code
int __libc_start_main(int (*main)(int, char**, char**), int argc, char **argv, ...)
{
    __libc_init_secure(); setup_tls(); init_stack_guard();
    apply_irel_relocs();            // IFUNC
    __libc_init_first(argc, argv, environ);
    __cxa_atexit(rtld_fini, ...);   // register dynamic-linker cleanup
    call_init(argc, argv, environ); // DT_INIT, .preinit_array, .init_array
    exit(main(argc, argv, environ));// <<< main's return value becomes the exit status
}
```

### Proof 1: observe who calls `main` with a debugger

```
$ gdb -q ./hello          (hello.c: int main(void){ return 0; })
(gdb) break main
(gdb) run
(gdb) bt
#0  main () at hello.c:1
#1  0x00007ffff7c29d90 in __libc_start_call_main (...) at ../sysdeps/nptl/libc_start_call_main.h:58
#2  0x00007ffff7c29e40 in __libc_start_main_impl (...) at ../csu/libc-start.c:392
#3  0x0000555555555085 in _start ()
```
*(Representative output; addresses and frame names vary by glibc version.)*

### Proof 2: code runs *before* `main`

```c
#include <stdio.h>
__attribute__((constructor)) static void before_main(void) { puts("constructor"); }
__attribute__((destructor))  static void after_main(void)  { puts("destructor");  }
int main(void) { puts("main"); return 0; }
/* Output:  constructor / main / destructor */
```

### Proof 3: a Linux program with **no `main()` at all**

```c
/* nomain.c
 * gcc -nostdlib -static -fno-stack-protector -O1 -o nomain nomain.c
 */
void _start(void)
{
    static const char msg[] = "no main() here\n";
    long ret;
    /* write(1, msg, len) */
    __asm__ volatile ("syscall"
        : "=a"(ret)
        : "a"(1), "D"(1), "S"(msg), "d"(sizeof msg - 1)
        : "rcx", "r11", "memory");
    /* exit_group(0): there is no caller to return to! */
    __asm__ volatile ("syscall" :: "a"(231), "D"(0) : "rcx", "r11", "memory");
    __builtin_unreachable();
}
```
`_start` has **no return address** on the stack. The kernel jumped to it; returning would fault. This demonstrates that `main` is purely a runtime-library convention.

## 2.4 Bare-metal MCU: the call path

```
 Power-on / reset released
     │
     ▼  (HARDWARE, no software involved)
 Core reads  SP  <- [VTOR + 0x00]      ("initial stack pointer" word)
             PC  <- [VTOR + 0x04]      (address of Reset_Handler, bit0 = 1)
     │
     ▼
 Reset_Handler            ◄── the vendor/linker-provided startup file (startup_xxx.s / crt0)
     ├─ (optional) early hardware init: watchdog, clocks, ECC RAM init, FPU enable
     ├─ copy .data  Flash ─► RAM
     ├─ zero .bss
     ├─ __libc_init_array()  (C++ ctors, __attribute__((constructor)))
     └─ bl main
```

## 2.5 Who calls what: summary

| Platform | Hardware/kernel jumps to | Which calls | Which calls | Return from `main` goes to |
|---|---|---|---|---|
| Linux user process | `e_entry` (or `ld.so` first) | `_start` | `__libc_start_main` then `main` | `exit()` then `_exit` syscall |
| Cortex-M bare-metal | `Reset_Handler` (via vector table) | `main` | n/a | Instruction after `bl main` (should be `b .`) |
| MCU + RTOS | `Reset_Handler` | `main` | `vTaskStartScheduler()` | Never (scheduler takes over) |
| Classic AUTOSAR | Reset / startup code | `main` | `EcuM_Init()` then `StartOS()` | Never |
| Windows process | Loader to `mainCRTStartup` | CRT init | `main` / `WinMain` | `ExitProcess` |

---

# 3. Deep Dive into Startup Code (`crt0` & `Reset_Handler`)

## 3.1 Why startup code exists

C makes **promises** that raw hardware does not keep. Before `main()` can execute even its first statement, the following must be true:

| C-language promise | Reality at reset | Startup code must |
|---|---|---|
| Local variables and function calls work | `SP` may be undefined (non-Cortex-M) or point at the wrong region | Initialize the **stack pointer** |
| `int g = 42;` has value 42 | RAM is garbage/undefined at power-up; the value 42 lives in **Flash** | **Copy `.data`** from Flash to RAM |
| `static int z;` is 0 | RAM is garbage (or random, or ECC-invalid) | **Zero `.bss`** |
| Static C++ objects are constructed before use | Nothing has run their constructors | Run **constructors** (`.init_array`) |
| Floating point works | FPU is disabled at reset (Cortex-M4F/M7: `CPACR` = 0) | Enable the FPU |
| Library functions (`printf`, `malloc`) work | Library state is uninitialized | Initialize the C library (`__libc_init_array`, newlib `__libc_init_array`, `_init`) |
| Code runs at the expected speed | Core runs from a slow internal RC oscillator | Configure clocks/PLL, flash wait-states (`SystemInit`) |

Startup code therefore executes in a **"C is not yet available" environment**: it is written in assembly or very careful C, and it must **not rely on any initialized global or static data** until the copy/zero steps complete.

## 3.2 Anatomy of a Cortex-M `Reset_Handler` (assembly)

```asm
    .syntax unified
    .cpu    cortex-m4
    .fpu    fpv4-sp-d16
    .thumb

    .section .text.Reset_Handler, "ax", %progbits
    .global  Reset_Handler
    .type    Reset_Handler, %function
    .thumb_func
Reset_Handler:
    /* 1. Stack pointer. Hardware already loaded SP from vector[0] at reset, but
     *    reloading is required when we arrive via a *software* jump from a
     *    bootloader, or after a soft reset path that bypasses the vector load. */
    ldr   r0, =_estack
    mov   sp, r0

    /* 2. Early system init: watchdog, clocks, VTOR, FPU enable, ECC RAM init.
     *    MUST NOT depend on .data/.bss (not yet initialized). */
    bl    SystemInit

    /* 3. Copy .data: Flash (LMA, _sidata) --> RAM (VMA, _sdata.._edata) */
    ldr   r0, =_sdata
    ldr   r1, =_edata
    ldr   r2, =_sidata
    movs  r3, #0
    b     2f
1:  ldr   r4, [r2, r3]
    str   r4, [r0, r3]
    adds  r3, r3, #4
2:  adds  r4, r0, r3
    cmp   r4, r1
    bcc   1b

    /* 4. Zero .bss */
    ldr   r2, =_sbss
    ldr   r4, =_ebss
    movs  r3, #0
    b     4f
3:  str   r3, [r2], #4
4:  cmp   r2, r4
    bcc   3b

    /* 5. C library + C++ static constructors (.preinit_array, _init, .init_array) */
    bl    __libc_init_array

    /* 6. Hand over to the application */
    bl    main

    /* 7. main() returned: trap here. NEVER fall through into unrelated flash. */
hang:
    b     hang
    .size Reset_Handler, . - Reset_Handler
```

### The same logic in C (freestanding style)

```c
extern uint32_t _sidata, _sdata, _edata, _sbss, _ebss, _estack;
extern void SystemInit(void), __libc_init_array(void);
extern int  main(void);

__attribute__((naked, noreturn)) void Reset_Handler(void)
{
    __asm volatile ("ldr sp, =_estack");         /* SP first: C needs a stack */
    SystemInit();

    uint32_t *src = &_sidata, *dst = &_sdata;
    while (dst < &_edata) { *dst++ = *src++; }   /* copy .data */
    for (dst = &_sbss; dst < &_ebss; )  { *dst++ = 0; }   /* zero .bss */

    __libc_init_array();
    (void)main();
    for (;;) { }
}
```

> **Pitfall:** at `-O2`/`-O3`, GCC may recognise these loops and replace them with calls to `memcpy`/`memset`. If those library functions depend on state not yet initialized (or live in a region not yet usable), the system crashes before `main`. Compile the startup file with `-ffreestanding -fno-builtin` (or `-fno-tree-loop-distribute-patterns`), or keep these loops in assembly.

## 3.3 Startup tasks in detail

### Step 1: Initializing the stack pointer

| Architecture | Who sets SP? |
|---|---|
| Cortex-M | **Hardware** loads `MSP` from the first word of the vector table at reset |
| Cortex-A/R, AArch64, RISC-V, x86, AVR | **Software**: first instructions of the startup code set SP (e.g. `la sp, _stack_top`) |
| TriCore (AURIX) | Startup code sets `A10` (SP) and **initializes Context Save Areas (CSA)**, the hardware-managed linked list used for call/interrupt context |
| Power Architecture (e200) | Startup sets `r1`, plus `r2`/`r13` small-data base registers (EABI) |

Stack lives at the **top of RAM** and grows **downward** on all of these (full-descending). Multiple stacks may be needed: main/ISR stack (`MSP`), per-task stacks (`PSP`), per-core stacks, and exception-mode stacks on Cortex-A.

### Step 2: Early system initialization (`SystemInit`)

Typical content, **in this order** and without relying on globals:

1. **Disable or service the watchdog.** A big `.data` copy (hundreds of KB) can take longer than a short watchdog window. Several automotive MCUs have watchdogs that are *enabled out of reset*.
2. **Enable the FPU** (`SCB->CPACR |= (0xF << 20)` on M4F/M7) *before any FP instruction*, including those the compiler emits for ordinary `float` code in startup.
3. **ECC-protected RAM initialization.** On MCUs with ECC SRAM (TMS570, AURIX, S32K, SPC5), RAM content at power-up has **invalid ECC bits**; the first *read* of an unwritten word triggers an ECC fault. The startup must **write every RAM word** (with `MBIST`/`STM`/loop) *before* stack use or `.bss` zeroing.
4. **Relocate the vector table** (`SCB->VTOR = ...`) if running from a bootloader/other flash bank.
5. **Clock tree:** switch from internal RC to PLL, set flash wait-states *before* raising frequency.
6. **Caches / MPU / TCM** setup (Cortex-M7, Cortex-R).

### Step 3: Initialized data: `.data` copy

```
    FLASH (non-volatile)                           RAM (volatile)
  ┌─────────────────────┐                      ┌─────────────────────┐
  │ .text               │                      │ .data  (VMA)        │ ◄── program uses these addresses
  │ .rodata             │                      │   int g = 42;       │
  │ .data image (LMA)   │ ───── copy ────────► │   char buf[] = "x"; │
  │   (42, "x", ...)    │   _sidata → _sdata   │ .bss   (VMA)        │
  └─────────────────────┘                      │   zeroed at startup │
                                               └─────────────────────┘
```
The linker assigns every `.data` symbol its **RAM address (VMA)**, but stores the **initial values** in Flash at the **load address (LMA)**. Section 4 explains this dual-address mechanism.

### Step 4: Uninitialized data: `.bss`

`.bss` ("Block Started by Symbol") stores **no bytes in the binary**, only its size, which is why a 64 KB zero-initialized array does not enlarge the firmware image. Startup writes zeros across `[_sbss, _ebss)`.

> `.noinit` (or `.persistent`) sections are deliberately **not** zeroed, so data survives a software reset (crash logs, reset-reason magic words, bootloader handshake flags).

### Step 5: C++ constructors and C-library initialization

```
  .preinit_array   : pointers to functions run first (rare)
  _init()          : legacy crti/crtn prologue
  .init_array      : array of function pointers: one per static-storage object with a
                     non-trivial constructor, and per __attribute__((constructor))
  .fini_array      : destructors (run only on exit(); never on a bare-metal firmware)
```

`__libc_init_array()` (newlib) is essentially:

```c
void __libc_init_array(void)
{
    size_t n = __preinit_array_end - __preinit_array_start;
    for (size_t i = 0; i < n; i++) __preinit_array_start[i]();

    _init();

    n = __init_array_end - __init_array_start;
    for (size_t i = 0; i < n; i++) __init_array_start[i]();
}
```

```cpp
struct Logger { Logger() { uart_init(); } };   // non-trivial constructor
static Logger g_logger;                        // constructed BEFORE main()
```

> **Static initialization order fiasco.** Across translation units the order of constructors is unspecified. If object A's constructor uses object B from another `.cpp` file, B may not exist yet. Remedies: construct-on-first-use (function-local statics), `constinit`/`constexpr` (constant-initialized objects need no run-time constructor), or an explicit `init()` call sequence from `main`.
>
> In safety-critical embedded C++ (MISRA C++, AUTOSAR C++14) global objects with constructors are often forbidden or tightly restricted for exactly this reason.

### Step 6: `argc`, `argv` and environment (OS environments only)

On Linux the **kernel** builds this data on the new process's stack before the first user instruction runs:

```
 high addresses ┌──────────────────────────────────┐
                │ filename string ("/usr/bin/prog")│
                │ environment strings  "A=1\0..."  │
                │ argument strings     "prog\0..." │
                │ 16 random bytes (AT_RANDOM)      │
                │ padding / alignment              │
                ├──────────────────────────────────┤
                │ auxv[]  (type,value) pairs ... AT_NULL     │  AT_PHDR, AT_ENTRY, AT_PAGESZ,
                ├──────────────────────────────────┤           AT_RANDOM, AT_HWCAP ...
                │ envp[]  → env strings ... NULL   │
                ├──────────────────────────────────┤
                │ argv[]  → arg strings ... NULL   │
 RSP at entry ► ├──────────────────────────────────┤
                │ argc                             │
 low addresses  └──────────────────────────────────┘
```

`_start` simply pops `argc`, takes the current `RSP` as `argv`, and computes `envp = &argv[argc+1]`. On bare-metal MCUs there is **no OS to supply arguments**: `main(void)` is typical, and `argc/argv` are either unused or synthesized (some semihosting setups pass a debugger-provided command line).

## 3.4 Startup phases as a timeline

| # | Phase | Executed by | Needs from C runtime | Typical duration |
|---|---|---|---|---|
| 0 | Power-on reset, oscillator start, boot-ROM / option-byte processing | Hardware / boot ROM | n/a | µs-ms |
| 1 | Vector fetch: `SP`, `PC` loaded | Hardware | n/a | cycles |
| 2 | `SystemInit`: watchdog, FPU, ECC RAM init, clocks | Assembly/C, **no globals** | none | 10 µs-ms |
| 3 | `.data` copy, `.bss` zero | Assembly | none | ∝ RAM size |
| 4 | Library + constructor init | `__libc_init_array` | `.data`/`.bss` valid | µs-ms |
| 5 | `main()` | Application | everything | forever |

---

# 4. Linker Scripts, Memory Map Architecture, and Stack/Heap Allocation Mechanics

## 4.1 From object files to a memory image

The **compiler** produces *relocatable* object files in which every section starts at address 0 and symbol references are unresolved. The **linker** performs four jobs:

| Job | Description |
|---|---|
| **Symbol resolution** | Matches every undefined reference (`foo`) to exactly one definition across all `.o` files and libraries |
| **Section merging** | Concatenates like-named input sections (`.text` from every `.o`) into output sections |
| **Address assignment** | Places output sections at concrete addresses, as dictated by the **linker script** |
| **Relocation** | Patches instruction/data operands with final addresses using relocation records (`R_ARM_THM_CALL`, `R_X86_64_PC32`, ...) |

```
  main.o ─┐                            ┌────────────────────────────────┐
  uart.o ─┤                            │ Linker script (.ld)            │
  can.o  ─┼──►  ┌──────────────┐ ◄─────┤  MEMORY { FLASH, RAM }         │
  libc.a ─┤     │   LINKER     │       │  SECTIONS { .text > FLASH ... }│
  startup.o ┘   │ (ld / lld)   │       └────────────────────────────────┘
                └──────┬───────┘
                       ├──► firmware.elf   (sections + symbols + debug info)
                       ├──► firmware.map   (every symbol: address, size, origin)
                       └──► objcopy ──► firmware.bin / .hex / .s19  (flash image)
```

On Linux, a default linker script (`ld --verbose`) is built into the toolchain, which is why most developers never see one. **On embedded targets you almost always supply your own**, because *only you* know the memory map of the silicon.

## 4.2 Standard sections

| Section | Content | Placed in | Occupies image bytes? | Initialized by |
|---|---|---|---|---|
| `.isr_vector` | Vector table | Start of Flash (or at `VTOR` target) | Yes | Linker (constant) |
| `.text` | Executable machine code | Flash | Yes | n/a (read-only) |
| `.rodata` | `const` data, string literals, jump tables | Flash | Yes | n/a (read-only) |
| `.init_array` / `.fini_array` | Constructor / destructor pointers | Flash | Yes | n/a |
| `.ARM.exidx` / `.ARM.extab` | Unwind tables (exceptions, backtraces) | Flash | Yes | n/a |
| `.data` | Initialized globals/statics (`int x = 5;`) | **VMA in RAM, LMA in Flash** | Yes (the *initial values*) | Startup code (copy) |
| `.bss` | Zero-initialized globals/statics (`int y;`, `static char buf[256];`) | RAM | **No** (size only) | Startup code (zero) |
| `COMMON` | Tentative definitions (legacy `-fcommon`) | RAM | No | Startup (zero) |
| `.noinit` | Variables intentionally preserved over reset | RAM | No | Nobody |
| Heap | Dynamic allocation arena | RAM (grows **up**) | No | Allocator |
| Stack | Call frames, locals, saved context | RAM (grows **down**) | No | Hardware/startup |

What lands where:

```c
const int   k_table[] = {1,2,3};     // .rodata  (Flash)
int         g_init   = 42;           // .data    (RAM at run time; initial value in Flash)
int         g_zero;                  // .bss     (RAM, zeroed)
static int  s_init0  = 0;            // .bss     (zero-init'd data goes to .bss, GCC default)
void        foo(void) { }            // .text    (Flash)
void bar(void) {
    int  local;                      // stack (or a register)
    static int cnt;                  // .bss
    char *p = malloc(100);           // heap
}
```

## 4.3 Anatomy of a linker script

### Key constructs

| Construct | Meaning |
|---|---|
| `ENTRY(sym)` | Sets the ELF entry point (used by debuggers/loaders; on Cortex-M the *hardware* uses the vector table, not this) |
| `MEMORY { NAME (attrs) : ORIGIN = ..., LENGTH = ... }` | Declares physical memory regions and permissions (`r`, `w`, `x`) |
| `SECTIONS { ... }` | Describes output sections and which input sections they collect |
| `. ` (location counter) | Current address; can be assigned and advanced (`. = ALIGN(8);`) |
| `>REGION` | **VMA**: run-time address region for the section |
| `AT>REGION` | **LMA**: where the section's *initial image* is stored (Flash) |
| `KEEP(...)` | Prevents `--gc-sections` from discarding the input (vector table, `.init_array`) |
| `PROVIDE(sym = ...)` | Defines a symbol only if not otherwise defined |
| `LOADADDR(.sec)` | Returns the LMA of a section (used to define `_sidata`) |
| `ALIGN(n)` | Aligns the location counter |
| `(NOLOAD)` | Section occupies address space but not file/flash content |
| `ASSERT(expr, "msg")` | Build-time sanity check (e.g. stack/heap collision) |

### A complete minimal Cortex-M linker script

```ld
/* STM32-like: 512 KB Flash @ 0x0800_0000, 128 KB SRAM @ 0x2000_0000 */
ENTRY(Reset_Handler)

_Min_Heap_Size  = 0x0400;       /* 1 KB  : RAM reserved for heap  (link-time check only) */
_Min_Stack_Size = 0x0800;       /* 2 KB  : RAM reserved for stack (link-time check only; NOT enforced at run time) */

MEMORY
{
  FLASH (rx)  : ORIGIN = 0x08000000, LENGTH = 512K
  RAM   (xrw) : ORIGIN = 0x20000000, LENGTH = 128K
}

_estack = ORIGIN(RAM) + LENGTH(RAM);        /* top of RAM = initial SP */

SECTIONS
{
  /* 1. Vector table MUST be first: hardware reads [0x0800_0000] and [0x0800_0004] */
  .isr_vector :
  {
    . = ALIGN(4);
    KEEP(*(.isr_vector))
    . = ALIGN(4);
  } >FLASH

  /* 2. Code */
  .text :
  {
    . = ALIGN(4);
    *(.text)
    *(.text*)
    *(.glue_7) *(.glue_7t)               /* ARM/Thumb interworking veneers */
    KEEP(*(.init))  KEEP(*(.fini))
    . = ALIGN(4);
    _etext = .;
  } >FLASH

  /* 3. Read-only data */
  .rodata :
  {
    . = ALIGN(4);
    *(.rodata)
    *(.rodata*)
    . = ALIGN(4);
  } >FLASH

  /* 4. Unwind tables */
  .ARM.extab : { *(.ARM.extab* .gnu.linkonce.armextab.*) } >FLASH
  .ARM : {
    __exidx_start = .;
    *(.ARM.exidx*)
    __exidx_end = .;
  } >FLASH

  /* 5. C++ constructor / destructor tables */
  .preinit_array :
  {
    PROVIDE_HIDDEN(__preinit_array_start = .);
    KEEP(*(.preinit_array*))
    PROVIDE_HIDDEN(__preinit_array_end = .);
  } >FLASH
  .init_array :
  {
    PROVIDE_HIDDEN(__init_array_start = .);
    KEEP(*(SORT(.init_array.*)))
    KEEP(*(.init_array*))
    PROVIDE_HIDDEN(__init_array_end = .);
  } >FLASH
  .fini_array :
  {
    PROVIDE_HIDDEN(__fini_array_start = .);
    KEEP(*(SORT(.fini_array.*)))
    KEEP(*(.fini_array*))
    PROVIDE_HIDDEN(__fini_array_end = .);
  } >FLASH

  /* 6. Load address of .data = its image position in Flash */
  _sidata = LOADADDR(.data);

  /* 7. Initialized data: runs in RAM (VMA), stored in Flash (LMA) */
  .data :
  {
    . = ALIGN(4);
    _sdata = .;
    *(.data)
    *(.data*)
    . = ALIGN(4);
    _edata = .;
  } >RAM AT> FLASH                 /* <<< the key line: VMA = RAM, LMA = FLASH */

  /* 8. Zero-initialized data */
  .bss :
  {
    . = ALIGN(4);
    _sbss = .;
    *(.bss)
    *(.bss*)
    *(COMMON)
    . = ALIGN(4);
    _ebss = .;
  } >RAM

  /* 9. Survives reset; never initialized by startup */
  .noinit (NOLOAD) :
  {
    . = ALIGN(4);
    *(.noinit*)
    . = ALIGN(4);
  } >RAM

  /* 10. Reserve heap + stack and fail the link if RAM is exhausted */
  ._user_heap_stack :
  {
    . = ALIGN(8);
    PROVIDE(end  = .);               /* newlib's _sbrk uses 'end' as heap start */
    PROVIDE(_end = .);
    . = . + _Min_Heap_Size;
    . = . + _Min_Stack_Size;
    . = ALIGN(8);
  } >RAM
}
```

### Linker-defined symbols consumed by startup

| Symbol | Meaning | Used by |
|---|---|---|
| `_estack` | Top of RAM | Initial SP |
| `_sidata` | Flash address of `.data` initial image (LMA) | Copy source |
| `_sdata` / `_edata` | RAM start/end of `.data` (VMA) | Copy destination range |
| `_sbss` / `_ebss` | RAM start/end of `.bss` | Zeroing range |
| `__init_array_start/_end` | Constructor table bounds | `__libc_init_array` |
| `end` / `_end` | End of static RAM; heap start | `_sbrk` / `malloc` |

> **Linker symbols are *addresses*, not variables.** `extern uint32_t _sdata;` declares an object whose *address* is the value you want, so write `&_sdata`, never `_sdata`.

## 4.4 LMA vs. VMA, the crux of embedded linking

| Term | Meaning | Example (`.data`) |
|---|---|---|
| **VMA** (Virtual Memory Address) | Address the section occupies **when the program runs**; all code references use it | `0x2000_0000` (RAM) |
| **LMA** (Load Memory Address) | Address where the section's **bytes are stored** in the image | `0x0800_4A10` (Flash) |

For `.text` and `.rodata`, LMA = VMA (execute/read in place). For `.data`, they differ, which is exactly why the startup code needs a copy loop. The same mechanism implements **RAM functions** (`.ramfunc`, flash-programming routines, ISRs in ITCM) and **overlays**.

## 4.5 Memory map of an MCU (flash and RAM)

```
         FLASH (non-volatile, read-only at run time)          RAM (volatile, read/write)
 0x0800_0000 ┌──────────────────────────────┐   0x2000_0000 ┌──────────────────────────────┐
             │ .isr_vector                  │               │ .data   (VMA)                │
             │   [0] initial SP             │ ┌────────────►│   initialised globals        │
             │   [1] Reset_Handler          │ │ copy at     ├──────────────────────────────┤
             │   [2] NMI ... [n] IRQs       │ │ startup     │ .bss                         │
             ├──────────────────────────────┤ │             │   zero-initialised globals   │
             │ .text                        │ │             ├──────────────────────────────┤ ◄─ end (heap start)
             │   all functions              │ │             │ HEAP                         │
             ├──────────────────────────────┤ │             │   malloc / new               │
             │ .rodata  (const, strings)    │ │             │       │                      │
             ├──────────────────────────────┤ │             │       ▼  grows UP            │
             │ .init_array / .ARM.exidx     │ │             │                              │
             ├──────────────────────────────┤ │             │      (free space)            │
             │ .data  IMAGE (LMA)  ─────────┼─┘             │                              │
             │   initial values of globals  │               │       ▲  grows DOWN          │
             ├──────────────────────────────┤               │       │                      │
             │ unused / calibration data /  │               │ STACK (MSP, main + ISRs)     │
             │ NVM emulation / bootloader   │               │   frames, locals, saved regs │
 0x0807_FFFF └──────────────────────────────┘   0x2001_FFFF └──────────────────────────────┘ ◄─ _estack (initial SP)
```

### Heap/stack collision (see also Section 4.8 for the full allocation mechanics)

The heap grows toward the stack and the stack toward the heap; **nothing in hardware stops them meeting**, so a collision silently corrupts memory. Defenses:

| Technique | How |
|---|---|
| Link-time reservation | `_Min_Heap_Size + _Min_Stack_Size` plus `ASSERT(. <= ORIGIN(RAM)+LENGTH(RAM), "RAM overflow")` |
| `_sbrk` guard | Return `-1`/`ENOMEM` when `heap_end + incr > __get_MSP() - margin` |
| Stack painting | Fill the stack with `0xDEADBEEF` at startup; periodically scan for the high-water mark (RTOSs expose `uxTaskGetStackHighWaterMark`) |
| MPU guard region | Make a small no-access region below the stack; overflow raises MemManage fault immediately |
| Static analysis | `-fstack-usage`, `-Wstack-usage=`, call-graph tools, WCET analyzers |
| Avoid the heap | MISRA/AUTOSAR/ISO 26262 projects typically forbid dynamic allocation after init |

## 4.6 Linux process memory map (virtual)

On Linux the linker script is the *default* one, and the **kernel loader** (not a startup copy loop) realises the layout in **virtual memory**. File-backed pages are demand-paged, and `.data` is a private copy-on-write mapping, so no explicit "copy .data" step is needed. `.bss` is mapped as anonymous zero pages, so it is zero for free.

```
 0xFFFF_FFFF_FFFF_FFFF ┌───────────────────────────────┐
                       │  KERNEL SPACE                 │  (inaccessible from user mode)
 0xFFFF_8000_0000_0000 ├───────────────────────────────┤
                       │  non-canonical hole           │
 0x0000_7FFF_FFFF_FFFF ├───────────────────────────────┤
                       │  STACK  (grows ↓)             │  argc/argv/envp/auxv at the top
                       │       │                       │  (ASLR randomises the base)
                       │       ▼                       │
                       ├───────────────────────────────┤
                       │  (gap)                        │
                       ├───────────────────────────────┤
                       │  MEMORY-MAPPED REGION  (↓)    │  shared libraries (libc.so, ld.so),
                       │  mmap(), large malloc()s      │  [vdso], [vvar], thread stacks
                       ├───────────────────────────────┤
                       │       ▲                       │
                       │       │                       │
                       │  HEAP (grows ↑ via brk/sbrk)  │  small malloc() arenas
                       ├───────────────────────────────┤
                       │  .bss    (RW, zero-fill)      │ ─┐
                       │  .data   (RW, file-backed COW)│  │ PT_LOAD (RW)
                       ├───────────────────────────────┤ ─┘
                       │  .rodata (R)                  │ ─┐
                       │  .text   (RX)                 │  │ PT_LOAD (RX)  ← entry point lives here
 0x0000_0000_0040_0000 ├───────────────────────────────┤ ─┘  (non-PIE; PIE is randomised)
                       │  unmapped (NULL-guard region) │
 0x0000_0000_0000_0000 └───────────────────────────────┘
```

**Sections vs. segments.** *Sections* (`.text`, `.data`, ...) are the linker's view (used for debugging/linking). *Segments* (`PT_LOAD` program headers) are the loader's view: the kernel only consults the program headers.

```bash
readelf -lW ./prog        # program headers (segments) + section-to-segment mapping
readelf -SW ./prog        # section headers
cat /proc/<pid>/maps      # live virtual memory map of a running process
```

## 4.7 Inspecting the result

```bash
arm-none-eabi-size  firmware.elf           # text / data / bss totals
#    text    data     bss     dec     hex filename
#   41284     512    3120   44916    af74 firmware.elf
#   Flash used  = text + data   (data image is stored in Flash)
#   RAM  used   = data + bss    (+ heap + stack reserve)

arm-none-eabi-objdump -h firmware.elf      # sections with VMA and LMA columns
arm-none-eabi-nm -S --size-sort firmware.elf | tail     # biggest symbols
arm-none-eabi-readelf -sW firmware.elf | grep -E '_sdata|_edata|_sidata|_sbss|_ebss|_estack'
# Linker option:  -Wl,-Map=firmware.map,--cref,--gc-sections
```

## 4.8 Stack and Heap Allocation Mechanics

### 4.8.1 Fixed or dynamic? The precise answer

> **On a microcontroller, the *size* of the stack and heap regions is fixed at build time. Only their *occupancy* changes at run time.**
> Nothing is "allocated" for the stack when a function is called; the stack pointer simply moves inside a region whose boundaries were decided by the linker script and the startup code. The hardware does not know where the stack is *supposed* to end.

Two different questions are often conflated:

| Question | Answer on a bare-metal MCU |
|---|---|
| How big *is* the stack/heap region? | **Fixed**: decided at link time (`_Min_Stack_Size`, `_Min_Heap_Size`, `configTOTAL_HEAP_SIZE`, per-task stack depth) |
| How much of it is *in use* right now? | **Dynamic**: SP moves with every call/return; the heap break/free-list changes with every `malloc`/`free` |
| Is anything *enforcing* the boundary? | **No**, unless you add an MPU guard region, an SP limit register (Armv8-M), or an RTOS/AUTOSAR overflow check |

How this differs by environment:

| Environment | Stack size | Heap size | Decided by | Boundary enforcement |
|---|---|---|---|---|
| **Bare-metal MCU** (one stack, `MSP`) | Fixed region below `_estack`; `_Min_Stack_Size` is a *link-time reservation* | Fixed region above `end`, grown through `_sbrk` up to a limit you code | Linker script + startup + `_sbrk` | **None** by default |
| **MCU + RTOS** | **Per task, fixed at creation** (`xTaskCreate(..., usStackDepth, ...)`, in words); separate fixed `MSP` stack for ISRs | RTOS heap: typically a static array in `.bss` (`ucHeap[configTOTAL_HEAP_SIZE]`) or linker-defined regions (heap_5) | Application configuration | Optional: overflow check at context switch; MPU per-task regions |
| **Classic AUTOSAR** | **Per task and per ISR, fixed in the OS configuration** (ARXML), emitted as stack arrays placed by the linker; ISR stack per core | Usually **none** (dynamic allocation prohibited by project rules) | Integrator (OS configuration) | OS **stack monitoring** (protection hook `E_OS_STACKFAULT`), MPU in SC3/SC4 |
| **Linux main thread** | **Dynamic**: the stack VMA grows on demand (page faults) up to `RLIMIT_STACK` (default 8 MiB, `ulimit -s`) | **Dynamic**: `brk()` and `mmap()` on demand, bounded by address space, overcommit policy, RAM+swap | Kernel at run time | MMU: guard gap / unmapped page → `SIGSEGV`; OOM killer for the heap |
| **Linux other threads** | **Fixed at `pthread_create`** (attribute; default usually equals `RLIMIT_STACK`, committed lazily) | Shared process heap (per-thread arenas in glibc) | Application / libc | Guard page at the low end → `SIGSEGV` |

### 4.8.2 Who assigns the boundaries? (Cortex-M + newlib walk-through)

```
  LINKER SCRIPT                      HARDWARE / STARTUP                   RUN TIME
  ─────────────                      ──────────────────                   ────────
  _estack = ORIGIN(RAM)+LENGTH(RAM)  ──►  vector[0] = _estack  ──► SP = _estack at reset
  end     = first byte after .bss    ──►  (symbol only; no code runs)  ──► _sbrk uses it as heap start
  _Min_Heap_Size / _Min_Stack_Size   ──►  RAM-overflow check at LINK time    (not enforced at run time)
```

1. **Linker script** computes `_estack` (top of RAM), places `.data`/`.bss`, and defines `end` (first free byte above `.bss`). The `._user_heap_stack` section merely *reserves* `_Min_Heap_Size + _Min_Stack_Size` bytes, so the link **fails** ("region `RAM' overflowed") if static data plus reservations do not fit. It does not create a heap or a stack.
2. **Hardware** loads `SP` from vector-table word 0 (`_estack`) at reset; on other architectures the startup code's first instruction does it (`la sp, _estack`).
3. **Heap**: `malloc` asks `_sbrk(incr)` for more memory. The *only* thing standing between the heap and the stack is whatever check *you* put in `_sbrk`:

```c
void *_sbrk(ptrdiff_t incr)
{
    extern char _end;                    /* linker symbol: first byte after .bss  */
    extern char _estack;                 /* linker symbol: top of RAM             */
    extern char _Min_Stack_Size;         /* linker symbol: its *address* is the size */
    static char *brk = &_end;

    /* The heap may grow up to the start of the stack reserve, and no further. */
    char *limit = &_estack - (size_t)&_Min_Stack_Size;
    if (brk + incr > limit) { errno = ENOMEM; return (void *)-1; }

    char *prev = brk;
    brk += incr;
    return prev;
}
```

4. **Stack**: starts at `_estack` and moves down with each push. **Nothing records its size.** Note the asymmetry: `_Min_Stack_Size` *bounds the heap* via `_sbrk` above; it does **not** stop the stack from growing below that line into the heap.

### 4.8.3 RAM layout mechanics: classic layout

```
  RAM (grows toward higher addresses)
  0x2002_0000 ┌────────────────────────────┐ ◄─ _estack  (initial SP, "top of RAM")
              │ STACK  frames, locals      │      SP moves DOWN on push / call
              │        │                   │
              │        ▼  grows down       │
              ├ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┤ ◄─ _estack − _Min_Stack_Size   ("stack reserve" line)
              │                            │
              │  FREE GAP (shared)         │      the region the two can consume
              │                            │      as they grow toward each other
              │        ▲  grows up         │
              │        │                   │
              │ HEAP   malloc / new        │      brk moves UP via _sbrk
              ├────────────────────────────┤ ◄─ end / _end   (heap start, set by the linker)
              │ .bss   (zeroed)            │
              │ .data  (initialised)       │
  0x2000_0000 └────────────────────────────┘
```

Properties of this layout:

- It makes **full use of RAM**: unused stack space is available to the heap and vice versa; no region is wasted.
- Failure is **silent**: when the two meet, there is no exception. The stack overwrites the heap (or the reverse).
- The amount of free gap at any instant is `SP − brk`.

### 4.8.4 Alternative layouts

**Flipped layout ("flip-link"): stack at the bottom of RAM.** Overflow runs *off the bottom of RAM* into an address range that is typically unmapped, producing an immediate bus fault instead of silently corrupting globals.

```
  0x2002_0000 ┌────────────────────────────┐ ◄─ end of RAM
              │ HEAP  (all remaining RAM)  │      grows up; _sbrk returns ENOMEM at end of RAM
              ├────────────────────────────┤
              │ .bss                       │
              │ .data                      │
              ├────────────────────────────┤ ◄─ _estack  (initial SP) = stack top
              │ STACK  (fixed _stack_size) │      grows down
  0x2000_0000 └────────────────────────────┘ ◄─ stack limit = start of RAM
                         ▼ overflow  →  0x1FFF_FFFF and below: unmapped / other memory
                                          →  BusFault / HardFault (device-specific: verify the memory map)
```

```ld
/* Flipped layout: stack FIRST in RAM */
_stack_size = 0x2000;
SECTIONS
{
  .stack (NOLOAD) : { . = ALIGN(8); _sstack = .; . = . + _stack_size; . = ALIGN(8); _estack = .; } >RAM
  .data : { ... } >RAM AT> FLASH
  .bss  : { ... } >RAM
  .heap (NOLOAD) : { . = ALIGN(8); _sheap = .; . = ORIGIN(RAM) + LENGTH(RAM); _eheap = .; } >RAM
}
```
*(The same idea is automated by the `flip-link` linker wrapper in the Rust embedded ecosystem. In C you write it by hand as above. Whether overflow actually faults depends on what the device maps below RAM: check the reference manual, and consider an MPU guard region.)*

**Other layouts in practice**

| Layout | Rationale |
|---|---|
| Stack in dedicated fast RAM (CCM / DTCM / core-coupled) | Deterministic access time; isolation from DMA-written regions; but separate memory = smaller, with its own overflow boundary |
| Per-task stacks inside the RTOS heap or static arrays | Each task owns a fixed-size block; one task's overflow corrupts *whatever is adjacent* (another stack, a TCB, heap metadata) |
| Separate **`MSP` (ISR/startup) and `PSP` (tasks)** stacks | ISR nesting never consumes task stacks; each task stack need only hold the task's call chain plus one saved context |
| Multicore | One stack set per core (`_estack_core0`, `_estack_core1`, ...), assigned by linker script and set by each core's startup code |
| No-heap policy (AUTOSAR/ISO 26262 projects) | Heap section absent; all objects static or pool-allocated; only the stack varies at run time |

### 4.8.5 Heap implementations on MCUs

| Allocator | Behavior | Properties |
|---|---|---|
| **newlib `malloc`** via `_sbrk` | Free-list allocator (dlmalloc-style) growing a contiguous break | Needs `_sbrk`; not thread-safe unless `__malloc_lock` is implemented; fragmentation over time |
| **FreeRTOS `heap_1`** | Bump allocator; **no `free`** | Deterministic; allocate-once designs |
| **`heap_2`** | Best-fit, no coalescing | Fragmentation if sizes vary |
| **`heap_3`** | Wraps the C library `malloc` with scheduler suspension | Depends on `_sbrk` and linker heap size |
| **`heap_4`** | First-fit with coalescing, static array | The common default |
| **`heap_5`** | `heap_4` over several non-contiguous regions | Internal + external RAM |
| **Memory pools / fixed-block allocators** | O(1) alloc/free of equal-size blocks | No fragmentation; analyzable (AUTOSAR/MISRA-friendly) |

### 4.8.6 Choosing and verifying sizes

```ld
/* Expose the stack limit so firmware can paint and check it */
_sstack_limit = _estack - _Min_Stack_Size;
```

```c
#define STACK_FILL 0xCAFEBABEu
extern uint32_t _sstack_limit, _estack;

void stack_paint(void)                 /* call early in startup, before deep calls */
{
    uint32_t *p   = &_sstack_limit;
    uint32_t *top = (uint32_t *)__get_MSP() - 16;      /* stay clear of live frames */
    while (p < top) { *p++ = STACK_FILL; }
}

uint32_t stack_high_water_bytes(void)  /* how deep has the stack EVER gone? */
{
    uint32_t *p = &_sstack_limit;
    while (p < &_estack && *p == STACK_FILL) { p++; }
    return (uint32_t)((uint8_t *)&_estack - (uint8_t *)p);
}
```

Method: *statically* compute worst-case stack use (Section 6.9), *measure* with painting under stress tests, then size = measured worst case + margin (commonly 20-30%). **Absence of an observed overflow is not proof**: an unexercised path may use more.

### 4.8.7 Linux: the dynamic case in detail

```
 Main thread stack (VMA)                         Thread stack (pthread_create)
 ┌──────────────────────────┐ high               ┌──────────────────────────┐ high
 │ argc/argv/envp/auxv      │                    │ thread stack (fixed size)│
 │ frames ...               │  grows ↓           │ frames ...               │  grows ↓
 │ (VMA expanded on demand  │                    │                          │
 │  by the page-fault       │                    ├──────────────────────────┤
 │  handler, up to          │                    │ GUARD PAGE (PROT_NONE)   │ ← touch = SIGSEGV
 │  RLIMIT_STACK = 8 MiB)   │                    └──────────────────────────┘ low
 ├ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┤
 │ stack guard gap (unmapped│  ← kernel refuses to grow the stack into it
 │  default 256 pages)      │
 └──────────────────────────┘ low
```

- Main-thread stack: pages are materialised **on first touch** by the page-fault handler. Growth is limited by `RLIMIT_STACK` (`ulimit -s`, `setrlimit`) and the guard gap below the stack VMA.
- Thread stacks are `mmap`ed once at a **fixed size** (`pthread_attr_setstacksize`).
- Heap: small requests extend the `brk` segment; large requests (`>= M_MMAP_THRESHOLD`, 128 KiB by default, dynamic) use `mmap`. Physical memory is committed lazily; failure arrives as `NULL` from `malloc` or, under overcommit, as an OOM kill.

---

# 5. Hardware Interrupts & ISR (Interrupt Service Routine) Dynamics

## 5.1 Why interrupts exist

Without interrupts the CPU must **poll**: spin checking "has the UART received a byte? has the timer expired?". Polling wastes cycles and bounds latency by the loop period. **Interrupts invert control**: peripherals assert a line to the core; the core stops what it is doing, services the event, and resumes.

| | Polling | Interrupt-driven |
|---|---|---|
| CPU use while idle | 100% (busy loop) or tied to a schedule | ~0% (can sleep with `WFI`) |
| Response latency | Up to one polling period | Tens of cycles (Cortex-M: 12 cycles with zero-wait-state memory) |
| Determinism | Simple, but latency scales with the rest of the loop | Bounded and analyzable, but needs concurrency discipline |
| Hazards | Missed events | Race conditions, priority inversion, stack growth |

**Interrupt sources:** timers (tick, capture/compare, PWM), GPIO edges (EXTI), communication peripherals (UART/SPI/I2C/**CAN/CAN FD**/LIN/Ethernet RX/TX-complete/error), ADC/DMA completion, watchdog pre-warning, and software-generated exceptions (`SVC`, `PendSV`, software-triggered IRQs). Internal **fault exceptions** (HardFault, BusFault, MemManage, UsageFault) use the same mechanism.

## 5.2 The Vector Table

A **vector table** is an array of handler addresses indexed by exception number. On Cortex-M each entry is one 32-bit word (address | 1 for Thumb):

| Offset | Exc # | Entry | Notes |
|---|---|---|---|
| 0x00 | n/a | **Initial `MSP` value** | Not a handler: loaded into SP at reset |
| 0x04 | 1 | **Reset** | Entry point; PC loaded at reset |
| 0x08 | 2 | NMI | Non-maskable; fixed priority -2 |
| 0x0C | 3 | **HardFault** | Priority -1; target of escalated faults |
| 0x10 | 4 | MemManage | MPU violations (M3/M4/M7 and v8-M Main) |
| 0x14 | 5 | BusFault | Precise/imprecise bus errors |
| 0x18 | 6 | UsageFault | Undefined instr., invalid state, unaligned, div-by-zero |
| 0x2C | 11 | SVCall | `SVC` instruction; RTOS system calls |
| 0x38 | 14 | PendSV | RTOS context switch (lowest priority) |
| 0x3C | 15 | SysTick | RTOS/system tick |
| 0x40 + 4n | 16 + n | **IRQ n** | Vendor peripherals (`TIM2_IRQHandler`, `CAN1_RX0_IRQHandler`, ...) |

```
 VTOR → 0x0800_0000 ┌────────────────────┐
                    │ 0x2002_0000        │  ← initial SP (_estack)
                    │ 0x0800_0189        │  ← Reset_Handler | 1
                    │ 0x0800_0241        │  ← NMI_Handler
                    │ 0x0800_0245        │  ← HardFault_Handler
                    │ ...                │
                    │ 0x0800_0A31        │  ← TIM2_IRQHandler
                    └────────────────────┘
```

**Relocation.** `SCB->VTOR` (resets to 0x0) lets software point the core at a vector table in Flash or RAM (bootloader to application hand-off, run-time handler patching). The table must be **aligned to a power of two ≥ its size** (minimum 128 bytes; e.g. 0x200 for 82 entries on M3/M4, larger for devices with more IRQs).

Defining the table and default handlers in C:

```c
extern uint32_t _estack;
void Reset_Handler(void);
void Default_Handler(void) { for (;;) { } }

/* Every handler is a weak alias: define a function of the same name to override. */
void NMI_Handler(void)        __attribute__((weak, alias("Default_Handler")));
void HardFault_Handler(void)  __attribute__((weak, alias("Default_Handler")));
void SysTick_Handler(void)    __attribute__((weak, alias("Default_Handler")));
void TIM2_IRQHandler(void)    __attribute__((weak, alias("Default_Handler")));

__attribute__((section(".isr_vector"), used))
void (* const g_pfnVectors[])(void) = {
    (void (*)(void))(&_estack),   /* [0]  initial MSP   */
    Reset_Handler,                /* [1]  Reset         */
    NMI_Handler,                  /* [2]  NMI           */
    HardFault_Handler,            /* [3]  HardFault     */
    /* ... [4]-[15] system exceptions (SysTick at [15]) ... */
    /* ... [16+]    device IRQs, ending with TIM2_IRQHandler at its IRQ slot ... */
};
```

## 5.3 What the hardware does on an interrupt (Cortex-M)

```
 Main program (Thread mode, uses MSP or PSP)
      │
      │   ◄── peripheral asserts IRQ line;  NVIC marks it PENDING
      │
      │   NVIC checks: enabled? priority higher than current execution priority
      │               (and BASEPRI / PRIMASK / FAULTMASK not masking it)?
      ▼
 ┌────────────────────────── EXCEPTION ENTRY (hardware, ~12 cycles) ──────────────────────────┐
 │ 1. Finish (or abandon/resume) the current instruction                                      │
 │ 2. STACK a frame (parallel with vector fetch):   xPSR, PC, LR, R12, R3, R2, R1, R0         │
 │      (+ S0-S15, FPSCR if the FPU context is active; lazy stacking reserves the space)      │
 │ 3. FETCH the handler address from  VTOR + 4×exception_number                               │
 │ 4. Load  LR = EXC_RETURN  (0xFFFFFFF1 / F9 / FD, or E1 / E9 / ED with FP frame)           │
 │ 5. Update IPSR = exception number; switch to Handler mode; set the exception ACTIVE        │
 │ 6. PC = handler address ────────────────────────────────────────────────────┐              │
 └─────────────────────────────────────────────────────────────────────────────┼──────────────┘
                                                                               ▼
                                                               ISR / exception handler (C function)
                                                               (runs on MSP in Handler mode)
                                                                               │
                                                  BX LR  (LR = EXC_RETURN) ◄───┘
                                                  or POP {..., PC} with EXC_RETURN
      ┌──────────────────────────── EXCEPTION RETURN (hardware) ────────────────────────────┐
      │ 1. Recognise EXC_RETURN magic value in PC; choose return stack (MSP/PSP) and mode     │
      │ 2. UNSTACK  R0-R3, R12, LR, PC, xPSR  (and FP regs if applicable)                     │
      │ 3. Clear ACTIVE; resume at the stacked PC, with the original mode and priority        │
      └───────────────────────────────────────────────────────────────────────────────────────┘
      ▼
 Main program continues, unaware that anything happened
```

### The hardware-stacked frame

The key idea: the hardware saves exactly the **caller-saved registers of the AAPCS** (R0-R3, R12, LR, PC, xPSR). Consequently an ISR can be a **plain C function**, with no special prologue or `__interrupt` keyword, because the compiler-generated code preserves R4-R11 itself (callee-saved) per the ABI.

```
 Stack BEFORE exception              Stack AFTER hardware stacking (basic frame)
 (grows downward)

 higher   ┌────────────┐              ┌─────────────────────┐
 addr     │ ...        │              │ ...                 │
          ├────────────┤ ◄─ SP_old    ├─────────────────────┤ ◄─ SP_old
          │ (free)     │              │ [pad 4B if SP was   │   (only if STKALIGN
          │            │              │   not 8-byte aligned│    forces 8-byte align)
          │            │              ├─────────────────────┤
          │            │              │ xPSR                │  SP_new + 0x1C
          │            │              │ PC  (return address)│  SP_new + 0x18
          │            │              │ LR  (caller's LR)   │  SP_new + 0x14
          │            │              │ R12                 │  SP_new + 0x10
          │            │              │ R3                  │  SP_new + 0x0C
          │            │              │ R2                  │  SP_new + 0x08
          │            │              │ R1                  │  SP_new + 0x04
 lower    │            │              │ R0                  │  SP_new + 0x00  ◄─ SP_new
 addr     └────────────┘              └─────────────────────┘
                                      With FPU context: +S0..S15, FPSCR, reserved = 26 words total
```

`EXC_RETURN` values encode *where to return*:

| `EXC_RETURN` | Return to | Stack used | FP frame |
|---|---|---|---|
| `0xFFFFFFF1` | Handler mode (nested exception) | MSP | No |
| `0xFFFFFFF9` | Thread mode | MSP | No |
| `0xFFFFFFFD` | Thread mode | **PSP** | No (typical RTOS task return) |
| `0xFFFFFFE1 / E9 / ED` | as above | MSP / MSP / PSP | **Yes** |

### Hardware optimizations that matter for latency

| Feature | Effect |
|---|---|
| **Tail-chaining** | If another exception is pending when one finishes, the core skips unstack/stack and jumps directly to the next handler (~6 cycles instead of a full unstack + stack sequence) |
| **Late arrival** | A higher-priority exception arriving during stacking of a lower one takes over the already-stacked frame |
| **Pop pre-emption** | A new exception arriving during unstacking abandons the unstacking and enters the handler |
| **Lazy FP stacking** | FP registers are saved only if the ISR actually uses the FPU |

## 5.4 Priorities and masking

| Concept | Details |
|---|---|
| **Priority number** | **Lower number = higher urgency** (0 is highest configurable). Reset, NMI, HardFault have fixed negative priorities |
| **Preemption vs. sub-priority** | `AIRCR.PRIGROUP` splits the priority field: *preemption priority* decides nesting; *sub-priority* only orders simultaneously pending interrupts |
| **Implemented bits** | Vendors implement 2-8 priority bits (e.g. STM32: 4). Values are stored left-aligned in the register, so CMSIS `NVIC_SetPriority()` handles shifting |
| **`PRIMASK`** | `__disable_irq()` masks all configurable exceptions |
| **`BASEPRI`** | Masks all exceptions at or below a threshold priority (selective critical sections) |
| **`FAULTMASK`** | Also masks HardFault (rarely used) |
| **RTOS rule** | FreeRTOS: ISRs that call `...FromISR()` APIs must have priority *numerically ≥* `configMAX_SYSCALL_INTERRUPT_PRIORITY`; higher-urgency ISRs bypass the kernel entirely |

### Contrasting normal flow and interrupt flow

```
 NORMAL FLOW (single thread of control)         WITH INTERRUPTS (nested control flows)

 main ─► f() ─► g() ─► return ─► return          main ─► f() ─► g() ─┐
                                                                     │  IRQ (asynchronous)
 Control flow is *synchronous* with              ISR_A runs ◄────────┘  (hardware-stacked frame)
 the instruction stream: every transfer              │
 is caused by an instruction in the code.            │  higher-priority IRQ arrives
                                                     ▼
 State between calls is private to                ISR_B (nested) ──► returns to ISR_A
 the caller/callee via the ABI.                      │
                                                  ISR_A returns ──► resumes inside g()
                                                  as if nothing happened

                                                 Control transfer is *asynchronous* wrt. the code:
                                                 shared data needs `volatile`, atomicity, or locking.
```

```
 Time ───────────────────────────────────────────────────────────────────────►
 Thread mode:  ████████████████╳        ╳████████████████████╳   ╳█████████████
                    main()      │        │   (resume main)    │   │
 Handler mode:                  ▼████ISR_TIM2████▲            ▼██ISR_CAN██▲
                                 stacking    unstacking        (tail-chained / separate)
                                 ~12 cyc      ~10 cyc
```

## 5.5 Writing a correct ISR

```c
#include <stdint.h>
#include <stdbool.h>

#define RX_BUF_SIZE 64u                       /* power of two */
static volatile uint8_t  rx_buf[RX_BUF_SIZE];
static volatile uint32_t rx_head, rx_tail;    /* head written by ISR, tail by main */
static volatile bool     frame_ready;

void USART2_IRQHandler(void)                  /* name must match the vector table symbol */
{
    if (USART2->ISR & USART_ISR_RXNE) {
        uint8_t b = (uint8_t)USART2->RDR;     /* reading RDR also clears RXNE */
        uint32_t next = (rx_head + 1u) & (RX_BUF_SIZE - 1u);
        if (next != rx_tail) { rx_buf[rx_head] = b; rx_head = next; }
        if (b == '\n') { frame_ready = true; }
    }
    /* Error flags must be cleared, otherwise the IRQ re-fires immediately (storm). */
}

int main(void)
{
    /* ... init ... */
    NVIC_SetPriority(USART2_IRQn, 5);
    NVIC_EnableIRQ(USART2_IRQn);
    for (;;) {
        if (frame_ready) { frame_ready = false; process_frame(); }
        __WFI();                               /* sleep until next interrupt */
    }
}
```

| Rule | Reason |
|---|---|
| Keep ISRs **short**: capture data, set a flag, post to a queue, defer the work | Long ISRs block equal/lower-priority interrupts and bloat worst-case latency |
| Shared variables are **`volatile`** (and accesses atomic for the data width) | Prevents the compiler caching values in registers across the asynchronous boundary |
| **Clear the peripheral's interrupt flag** | Level-sensitive sources re-enter forever otherwise |
| No blocking calls, no `malloc`, no `printf` | Unbounded time / non-reentrant library state |
| In an RTOS use only `...FromISR()` APIs, then yield: `portYIELD_FROM_ISR(woken)` | Normal APIs assume task context |
| Respect **stack budget**: ISRs share the `MSP` stack (nesting multiplies usage) | Worst-case = main stack depth + Σ nested frames (≥ 32 B hardware frame each) |
| Multi-word shared data: guard with `BASEPRI`/`PRIMASK` critical section or lock-free single-producer/single-consumer pattern | Avoid torn reads |
| `volatile` ≠ atomic ≠ memory barrier | On M7/multicore also consider `DMB`/`DSB` and cache maintenance for DMA buffers |

## 5.6 Interrupts on other architectures

| Architecture | Mechanism |
|---|---|
| **x86-64** | `IDT` (Interrupt Descriptor Table) with 256 gates; CPU pushes `SS, RSP, RFLAGS, CS, RIP` (+ error code) on a kernel stack (selectable via `IST`); `LAPIC/IOAPIC` route external interrupts; return via `IRETQ` |
| **Cortex-A / Cortex-R (AArch32)** | 8-entry exception vector table (Reset, Undef, SVC, PrefetchAbort, DataAbort, IRQ, FIQ); **hardware does not stack registers**: the handler saves them itself; IRQs are distributed by a **GIC** |
| **AArch64** | `VBAR_ELn` with 16 entries (4 sources × 4 exception types); `ELR_ELn` / `SPSR_ELn` hold the return state |
| **RISC-V** | `mtvec` (direct or vectored); `mepc`, `mcause`, `mstatus`; software saves context; `mret` |
| **TriCore (AURIX)** | `BIV` base; **hardware context save via CSA** linked list (upper context auto-saved); ISR priority = Service Request Node (`SRN`) priority |
| **Power Architecture (e200)** | IVPR/IVOR registers; INTC with software or hardware vector mode; `SRR0/SRR1` return state, `rfi` return |
| **Linux kernel** | Architecture entry stub then generic IRQ layer; **top half** (hard IRQ, minimal) and **bottom half** (softirq, tasklet, workqueue, threaded IRQ) |

Classic **AUTOSAR OS** distinguishes **Category 1 ISRs** (no OS services, minimal latency, direct hardware vector) from **Category 2 ISRs** (OS-managed, may call `ActivateTask`/`SetEvent`, wrapped by OS prologue/epilogue that handles scheduling on exit).

---

# 6. Application Binary Interface (ABI), Advanced Stack Frames, and Function Call Limits

## 6.1 What an ABI is

An **API** is a source-level contract ("call `int f(int, int)`"). An **ABI** is the *binary-level* contract that lets separately compiled code (your code, the C library, a vendor driver, an RTOS, assembly) interoperate. It specifies:

| ABI element | Examples |
|---|---|
| **Calling convention** | Which registers carry arguments and return values; what goes on the stack |
| **Register roles** | Caller-saved (scratch) vs. callee-saved (preserved) registers; roles of SP, LR, FP |
| **Stack discipline** | Growth direction, alignment at call boundaries, frame layout, red zone |
| **Data representation** | `sizeof`/alignment of types, struct layout and padding, endianness, `enum` size, `wchar_t` |
| **Object/executable format** | ELF, relocation types, symbol naming/mangling (Itanium C++ ABI), unwind tables |
| **Run-time conventions** | Entry/exit protocol, thread-local storage model, exception handling |

Common ABIs: **AAPCS** / **AAPCS64** (Arm, Procedure Call Standard for the Arm Architecture; EABI is the embedded flavor), **System V AMD64 ABI** (Linux/BSD/macOS x86-64), **Microsoft x64**, **RISC-V psABI**, **PowerPC EABI**, **TriCore EABI**.

> ABI mismatches cause some of the nastiest embedded bugs: mixing `-mfloat-abi=soft` and `hard` objects, `-fshort-enums` differences, wrong `-mcpu` in a precompiled vendor library, or struct packing differences between compilation units.

## 6.2 Calling convention comparison

| Aspect | **Arm AAPCS (Cortex-M, 32-bit)** | **x86-64 System V** | **AArch64 (AAPCS64)** | **x86-64 Windows** |
|---|---|---|---|---|
| Integer/pointer args | `R0-R3` | `RDI, RSI, RDX, RCX, R8, R9` | `X0-X7` | `RCX, RDX, R8, R9` |
| FP args | Soft-float: in `R0-R3`; hard-float: `S0-S15` / `D0-D7` | `XMM0-XMM7` | `V0-V7` | `XMM0-XMM3` |
| Overflow args | Stack | Stack (right-to-left) | Stack | Stack (+32 B shadow space) |
| Return value | `R0` (`R0:R1` for 64-bit) | `RAX` (`RAX:RDX` for 128-bit) | `X0` | `RAX` |
| **Caller-saved** (scratch) | `R0-R3`, `R12` (IP), `S0-S15` | `RAX, RCX, RDX, RSI, RDI, R8-R11`, `XMM0-15` | `X0-X18` (X16/X17 IP0/IP1, X18 platform) | `RAX, RCX, RDX, R8-R11`, `XMM0-5` |
| **Callee-saved** (preserved) | `R4-R11`, `S16-S31` | `RBX, RBP, R12-R15` | `X19-X29`, `D8-D15` (low 64 bits of `V8-V15`) | `RBX, RBP, RDI, RSI, R12-R15`, `XMM6-15` |
| Stack pointer | `R13 (SP)` | `RSP` | `SP` | `RSP` |
| Link register | `R14 (LR)` | none: `CALL` pushes return address | `X30 (LR)` | none |
| Frame pointer | `R7` (Thumb) / `R11` (Arm) by convention | `RBP` (optional with `-fomit-frame-pointer`) | `X29` (mandatory chain on Linux) | `RBP` (optional) |
| Stack alignment at call | **8 bytes** (AAPCS public interface) | **16 bytes** | 16 bytes | 16 bytes |
| Red zone | none (an interrupt may use the stack immediately below SP) | **128 bytes** below `RSP` (leaf functions) | none | none |

### Arm AAPCS rules in detail

- **Registers `R0-R3`** carry the first four 32-bit argument words; **additional words go on the stack**, pushed such that the 5th word is at the lowest address (`[SP]` on entry), the 6th at `[SP, #4]`, etc.
- **64-bit arguments** (`long long`, `double` in soft-float) occupy an *even-odd register pair* (`R0:R1` or `R2:R3`): `R1` or `R3` may be skipped to achieve alignment. Same for 8-byte-aligned stack slots.
- **Aggregates**: structs ≤ 4 bytes are passed in a register; larger structs are copied to the caller's stack or, when too large, by invisible reference; the exact rule depends on size/composition; check AAPCS §6.
- **Return values**: ≤ 32 bits in `R0`, 64 bits in `R0:R1`; larger aggregates are returned through a hidden pointer passed in `R0` (the caller reserves space).
- **Variadic functions** (`printf`) always use the *base* (soft-float-like) standard: float args are promoted to `double` and passed in integer registers/stack.
- **SP must be 8-byte aligned at any public interface** (function call boundary). The Cortex-M hardware enforces this at exception entry via `CCR.STKALIGN` (inserting a padding word and recording it in stacked `xPSR` bit 9).
- **`R12` (IP)** is an intra-procedure-call scratch register used by linker veneers; **`R9`** may be the static base or TLS pointer in some ABIs (platform-specific; treat as callee-saved unless told otherwise).

## 6.3 Worked example: argument passing

```c
int sum6(int a, int b, int c, int d, int e, int f) { return a + b + c + d + e + f; }
int caller(void) { return sum6(1, 2, 3, 4, 5, 6); }
```

*Representative Cortex-M (Thumb-2) code, `-O1`:*

```asm
caller:
    push  {lr}                 ; save return address (SP now 4 mod 8)
    sub   sp, sp, #12          ; 8 B for stack args + 4 B pad  ->  SP 8-byte aligned
    movs  r0, #5
    str   r0, [sp, #0]         ; 5th arg  -> [SP]
    movs  r0, #6
    str   r0, [sp, #4]         ; 6th arg  -> [SP+4]
    movs  r0, #1               ; args 1-4 travel in registers
    movs  r1, #2
    movs  r2, #3
    movs  r3, #4
    bl    sum6                 ; LR <- address of next instr | 1
    add   sp, sp, #12          ; release outgoing-args area
    pop   {pc}                 ; return (pop saved LR directly into PC)

sum6:                          ; leaf function: no frame needed, args 5/6 still at [SP], [SP+4]
    add   r0, r0, r1
    add   r0, r0, r2
    add   r0, r0, r3
    ldr   r1, [sp, #0]         ; e
    add   r0, r0, r1
    ldr   r1, [sp, #4]         ; f
    add   r0, r0, r1
    bx    lr                   ; result already in r0
```

x86-64 System V equivalent: `a..f` arrive in `edi, esi, edx, ecx, r8d, r9d` (no stack arguments needed) and the result is returned in `eax`.

## 6.4 Caller-saved vs. callee-saved registers

| | **Caller-saved** (volatile / scratch) | **Callee-saved** (non-volatile / preserved) |
|---|---|---|
| Who preserves it across a call? | The **caller**, if it needs the value afterwards | The **callee**: it must restore the value before returning |
| Typical use | Arguments, return values, short-lived temporaries | Long-lived locals that must survive calls |
| Cost model | Free for the callee; caller spills only if live across a call | Callee pays a `push`/`pop` only if it actually uses the register |
| Arm AAPCS | `R0-R3, R12`, `LR`* | `R4-R11` |
| Interrupt hardware relation | **Exactly** this set is auto-stacked by the Cortex-M exception entry, so ISRs can be ordinary C functions | The ISR's compiled prologue saves what it uses |

\* `LR` is overwritten by every `BL`; a non-leaf function must save it.

## 6.5 Anatomy of a stack frame

A **stack frame** (activation record) is the block of stack memory belonging to one function invocation. The stack is *full-descending* on Arm: `SP` points at the last-pushed item; `push` decrements first.

```
 HIGH ADDRESSES
 ┌─────────────────────────────────────────┐
 │         ... caller's frame ...          │
 │  (caller's locals / saved registers)    │
 ├─────────────────────────────────────────┤
 │ stack-passed argument N                 │  \
 │ ...                                     │   } "outgoing argument area" of the caller,
 │ stack-passed argument 5  (lowest)       │  /    first thing the callee sees at [SP]
 ├─────────────────────────────────────────┤ ◄── SP at callee entry (8-byte aligned)
 │ saved LR  (return address)              │ \
 │ saved R7  (caller's frame pointer)      │  \  push {r4-r7, lr}
 │ saved R6                                │   > callee-saved registers the function
 │ saved R5                                │  /  actually uses (lowest reg → lowest addr)
 │ saved R4                                │ /
 ├─────────────────────────────────────────┤ ◄── R7 (frame pointer) set here: add r7, sp, #N
 │ local variables (arrays, structs,       │
 │   address-taken scalars)                │
 │ register-spill slots                    │
 │ alignment padding                       │
 ├─────────────────────────────────────────┤
 │ outgoing argument area for callees that │
 │ need > 4 argument words                 │
 └─────────────────────────────────────────┘ ◄── SP (after prologue)
 LOW ADDRESSES            ▼ stack grows down
```

### Prologue and epilogue

```asm
func:
    push  {r4-r7, lr}        ; PROLOGUE: save callee-saved regs + return address
    sub   sp, sp, #24        ;           allocate locals / spill area (keep SP 8-aligned)
    add   r7, sp, #0         ;           (optional) establish frame pointer
    ...                      ; BODY (may call other functions; R4-R7 survive them)
    add   sp, sp, #24        ; EPILOGUE: deallocate
    pop   {r4-r7, pc}        ;           restore regs and RETURN (LR popped into PC)
```

### Frame size and hazards

| Hazard | Mechanism | Mitigation |
|---|---|---|
| **Stack overflow** | Deep recursion, large local arrays, nested ISR frames | `-Wstack-usage`, MPU guard, painting, avoid recursion (MISRA Rule 17.2); see Section 6.8-6.9 |
| **Stack smashing** | Buffer overrun overwrites saved `LR` | `-fstack-protector` (canary), bounds-safe code, MPU `XN` on RAM |
| **Misaligned SP** | Breaks 8-byte `LDRD/STRD`, FP double ops, ABI | Keep 8-byte alignment; `CCR.STKALIGN` |
| **Returning pointers to locals** | Dangling reference into a dead frame | Static analysis (`-Wreturn-local-addr`), review |
| **Interrupt stack growth** | Nested ISR frames add to the main stack | Budget worst-case nesting; use PSP for tasks so ISRs only consume MSP |

### Stack usage with an RTOS

```
 MSP (main/ISR stack)  ◄── used only in Handler mode and before scheduler start
 PSP (process stack)   ◄── points into the *currently running task's* private stack

   RAM
   ┌────────────────────┐
   │ Task A stack       │ ◄── PSP while A runs; saved TCB->pxTopOfStack when switched out
   │  [R4-R11 saved sw] │      (software-saved by PendSV)
   │  [R0-R3,R12,LR,    │      (hardware-stacked at exception entry)
   │   PC,xPSR  hw]     │
   ├────────────────────┤
   │ Task B stack       │
   ├────────────────────┤
   │ ISR/main stack MSP │
   └────────────────────┘
```

## 6.6 Frame pointers and stack unwinding

**Unwinding** reconstructs the chain of callers from the current register/stack state, needed for crash analysis, debuggers (`bt`), profilers, and C++ exception propagation.

| Method | How it works | Cost / limits |
|---|---|---|
| **Frame-pointer chain** | Each frame stores the previous `FP` next to the return address, forming a linked list: `FP → [prev FP][ret addr]` | Costs one register + prologue instructions; broken by `-fomit-frame-pointer` and by hand-written assembly that skips the convention |
| **DWARF CFI** (`.eh_frame` / `.debug_frame`) | Compiler emits tables describing, for every PC range, how to compute the Canonical Frame Address and where each register was saved | Accurate even without FP; `-g` size cost; `.eh_frame` is loaded at run time on Linux |
| **Arm EHABI** (`.ARM.exidx` / `.ARM.extab`) | Compact unwind tables for Arm; used for C++ exceptions and `libunwind`-style backtraces | Needs `-funwind-tables` (or exceptions enabled) |
| **Heuristic stack scanning** | Walk the raw stack, treating every value that looks like a valid code address (Thumb bit set, in `.text`) as a possible return address | No tables needed; produces false positives; the usual fallback in a bare HardFault handler without symbols |
| **Debugger-side unwinding** | Host tool (GDB, Lauterbach TRACE32, iSYSTEM winIDEA) uses ELF debug info plus the stacked exception frame | Requires the matching ELF; best fidelity |

```
 Frame-pointer chain (x86-64 / AArch64 style)        main  ──►  parse()  ──►  decode()  ──► *crash*

   RBP/X29 ─►┌──────────────┐   decode()
             │ prev FP  ────┼──┐
             │ return addr  │  │  (→ parse+0x3c)
             ├──────────────┤  │
             │ locals...    │  │
             └──────────────┘  │
                  parse()      ▼
             ┌──────────────┐
             │ prev FP  ────┼──┐
             │ return addr  │  │  (→ main+0x18)
             └──────────────┘  ▼
                  main()    ┌──────────────┐
                            │ prev FP = 0  │  (outermost frame: _start zeroed it)
                            └──────────────┘
```

## 6.7 Crash analysis: unwinding from a Cortex-M HardFault

When a fault occurs, the hardware has already pushed the **faulting context** (R0-R3, R12, LR, PC, xPSR) on the stack that was active, either MSP or PSP. A fault handler can read it and report *where* the program was.

**Step 1: identify which stack holds the frame** (bit 2 of `EXC_RETURN` in LR: 0 = MSP, 1 = PSP):

```c
__attribute__((naked)) void HardFault_Handler(void)
{
    __asm volatile (
        "tst   lr, #4          \n"   /* EXC_RETURN bit 2: which stack was in use? */
        "ite   eq              \n"
        "mrseq r0, msp         \n"   /* 0 -> frame is on MSP                     */
        "mrsne r0, psp         \n"   /* 1 -> frame is on PSP (an RTOS task)      */
        "b     HardFault_C     \n"   /* r0 = pointer to the stacked frame        */
    );
}

void HardFault_C(uint32_t *sf)
{
    volatile uint32_t r0  = sf[0], r1  = sf[1], r2 = sf[2], r3 = sf[3];
    volatile uint32_t r12 = sf[4];
    volatile uint32_t lr  = sf[5];      /* caller's return address at time of fault */
    volatile uint32_t pc  = sf[6];      /* address of the faulting instruction      */
    volatile uint32_t psr = sf[7];

    volatile uint32_t cfsr  = SCB->CFSR;    /* Configurable Fault Status */
    volatile uint32_t hfsr  = SCB->HFSR;    /* HardFault Status          */
    volatile uint32_t mmfar = SCB->MMFAR;   /* valid if MMFSR.MMARVALID  */
    volatile uint32_t bfar  = SCB->BFAR;    /* valid if BFSR.BFARVALID   */

    (void)r0; (void)r1; (void)r2; (void)r3; (void)r12; (void)lr; (void)pc;
    (void)psr; (void)cfsr; (void)hfsr; (void)mmfar; (void)bfar;

    __BKPT(0);                              /* halt under debugger; inspect the variables */
    NVIC_SystemReset();                     /* production: log to .noinit, then reset     */
}
```

**Step 2: decode `CFSR`** (`SCB->CFSR`, composed of three sub-registers):

| Sub-register | Bit | Name | Meaning |
|---|---|---|---|
| **MMFSR** [7:0] | 0 | `IACCVIOL` | Instruction fetch from a forbidden/XN region (often a corrupted PC) |
| | 1 | `DACCVIOL` | Data access violation; address in `MMFAR` if bit 7 set |
| | 3 | `MUNSTKERR` | Fault while unstacking on exception return |
| | 4 | `MSTKERR` | Fault while stacking: **stack overflow into protected memory** |
| | 7 | `MMARVALID` | `MMFAR` holds the faulting address |
| **BFSR** [15:8] | 8 | `IBUSERR` | Bus error on instruction fetch (e.g. jump to unmapped address) |
| | 9 | `PRECISERR` | Precise data bus error; `BFAR` is exact, stacked PC = culprit |
| | 10 | `IMPRECISERR` | **Imprecise** (buffered write) error; stacked PC is *later* than the culprit |
| | 11 / 12 | `UNSTKERR` / `STKERR` | Bus fault during unstack / stack |
| | 15 | `BFARVALID` | `BFAR` holds the faulting address |
| **UFSR** [31:16] | 16 | `UNDEFINSTR` | Undefined instruction (executing data, or running off the end of code) |
| | 17 | `INVSTATE` | Branch to an address with bit 0 = 0 (tried to enter ARM state) |
| | 18 | `INVPC` | Illegal `EXC_RETURN` / PC load on exception return (stack corruption) |
| | 19 | `NOCP` | Coprocessor instruction with the coprocessor (e.g. FPU) disabled |
| | 24 | `UNALIGNED` | Unaligned access with `CCR.UNALIGN_TRP` set |
| | 25 | `DIVBYZERO` | Divide by zero with `CCR.DIV_0_TRP` set |
| **HFSR** | 30 | `FORCED` | A configurable fault escalated to HardFault (look at CFSR for the real cause) |
| | 1 | `VECTTBL` | Bus fault while fetching a vector |

**Step 3: map the stacked PC/LR back to source:**

```bash
arm-none-eabi-addr2line -f -i -C -e firmware.elf 0x0800A3C4   # stacked PC
arm-none-eabi-addr2line -f -i -C -e firmware.elf 0x08002F11   # stacked LR (the caller)
arm-none-eabi-objdump -d -S firmware.elf --start-address=0x0800A3B0 --stop-address=0x0800A3D0
```

Triage cheat-sheet:

| Symptom | Likely root cause |
|---|---|
| `INVSTATE` | Function pointer without Thumb bit; corrupted/NULL function pointer; wrongly hand-built vector |
| `INVPC` | Corrupt stacked `EXC_RETURN`: stack overflow or buffer overrun on the ISR stack |
| `IBUSERR` / `IACCVIOL` with stacked PC in garbage | Jumped to unmapped/non-executable memory; corrupted return address (stack smash) |
| `UNDEFINSTR` right after the last function | `main()` returned, or a non-void function fell off its end |
| `NOCP` | Used a float before enabling the FPU (`CPACR`), or an FPU-ABI mismatch |
| `PRECISERR` with `BFAR` near 0 | NULL-pointer dereference through a peripheral/RAM alias |
| `IMPRECISERR` | Bad write to a bad address; disable the write buffer (`ACTLR.DISDEFWBUF`) temporarily to make it precise while debugging |
| `MSTKERR` / `STKERR` | Stack overflow (MPU guard region hit) |

## 6.8 Function Call Limits & Stack Overflow Dynamics

### 6.8.1 Is the limit a *number of calls* or a *number of bytes*?

> **The limit is bytes, not calls.** There is no hard-wired maximum on how many functions a program can call. The only limit is the **number of bytes of stack that are simultaneously in use**, which is determined by the *nesting depth* of active calls and the *size of each active frame*.

```
 max nesting depth  ≈  usable stack bytes  ÷  average frame size (bytes)
```

| Pattern | Stack effect |
|---|---|
| `f(); f(); f(); ...` one million **sequential** calls | **Zero growth.** Each call's frame is popped before the next call; the same bytes are reused every time |
| `a() → b() → c() → d()` **nested** four deep | Four frames live at once: `frame(a)+frame(b)+frame(c)+frame(d)` |
| Recursion of depth *N* | *N* frames live at once: `N × frame(recursive function)` |
| Interrupt arriving mid-call-chain | Adds a 32-byte hardware frame (104 B with FPU context) plus the ISR's own call chain, on `MSP` |

So *"how many functions can I call?"* has no fixed answer. *"How deep can I nest?"* does: divide the stack by the frame size.

Typical frame sizes (Cortex-M, **representative**; check `-fstack-usage` for your build):

| Function kind | Frame size |
|---|---|
| Leaf function, no spills | **0 bytes** (return address stays in `LR`) |
| Minimal non-leaf (`push {r4, lr}`) | 8 bytes |
| Typical small function with locals | 16-64 bytes |
| Function with `char buf[256]` | ~270-290 bytes |
| `printf`-family with float formatting (library-dependent) | hundreds of bytes to > 1 KiB |
| Cortex-M exception frame | 32 bytes (104 bytes with FP context) |

*Worked example:* an 8-byte frame on a 2 KiB stack allows about 2048 ÷ 8 = **256** nested levels, but only if nothing else is on the stack. A 64-byte frame on the same stack allows about **32**.

**Where do "call counts" appear?** Only as *software policy imposed by a runtime*, never by the CPU: Python's `sys.getrecursionlimit()` (default 1000) raises `RecursionError` regardless of free memory; the JVM and CLR raise `StackOverflowError` based on stack bytes (`-Xss`). ISO C/C++ define no guaranteed call depth; exceeding available stack is an implementation limit with undefined behavior in practice.

### 6.8.2 Life cycle of stack frames during nested calls

```c
void c(void) { volatile int z = 3; }                 /* leaf */
void b(void) { volatile int y = 2; c(); }
void a(void) { volatile int x = 1; b(); }
int  main(void) { a(); for (;;) { } }
```

Each frame goes through five phases: **(1)** caller loads arguments and executes `BL` (`LR` ← return address); **(2)** callee *prologue* pushes callee-saved registers/`LR` and subtracts locals from `SP`; **(3)** body runs; **(4)** *epilogue* adds the locals back to `SP` and restores registers; **(5)** return (`BX LR` / `POP {PC}`).

```
 t0: main            t1: main→a()        t2: a→b()           t3: b→c() (DEEPEST)
 ┌───────────┐       ┌───────────┐       ┌───────────┐       ┌───────────┐ high
 │ main      │       │ main      │       │ main      │       │ main      │
 │ frame     │       │ frame     │       │ frame     │       │ frame     │
 │ ◄SP       │       ├───────────┤       ├───────────┤       ├───────────┤
 └───────────┘       │ a: LR, x  │       │ a: LR, x  │       │ a: LR, x  │
                     │ ◄SP       │       ├───────────┤       ├───────────┤
                     └───────────┘       │ b: LR, y  │       │ b: LR, y  │
                                         │ ◄SP       │       ├───────────┤
                                         └───────────┘       │ c: z      │
                                                             │ ◄SP       │ low
                                                             └───────────┘
 t4: c returns        t5: b returns        t6: a returns
 SP += frame(c)       SP += frame(b)       SP += frame(a)
 (c's bytes are NOT erased: z=3 stays in RAM below SP, as "stale data")
```

Consequences of this lifecycle:

- **"Deallocation" is only an `SP` adjustment.** Nothing is cleared. Stale values from returned frames sit below `SP`, so an uninitialized local variable often *appears* to hold a plausible old value, a classic source of non-reproducible bugs.
- **Dangling pointers into dead frames "work" by accident** until the next call reuses those bytes.
- **Stack depth is a function of the call graph**, not of time. Worst-case depth can be computed statically (Section 6.9).

### 6.8.3 Unmanaged recursion

```c
/* (a) No base case: grows without bound */
void runaway(void) { volatile int pad[4]; pad[0] = 0; runaway(); pad[1] = 1; }

/* (b) Data-dependent depth: an untrusted `n` decides stack consumption */
uint32_t sum_to(uint32_t n) { return (n == 0u) ? 0u : n + sum_to(n - 1u); }
```

Representative `-O0` ARM code for the recursive call chain uses roughly one 8-32-byte frame per level (`push {r7, lr}`, `sub sp, #N`, `add r7, sp, #0`). Each level consumes that amount *permanently* until the recursion unwinds. At depth *D* the stack holds `D × frame` bytes.

> **Compiler caveat.** At `-O2`, GCC/Clang may turn simple recursion into a loop (tail-call or accumulator elimination), so `sum_to` may *not* overflow in an optimized build. This is an optimization, not a guarantee: C does not require tail-call elimination. Code that "works" because of it can crash at `-O0`, with a different compiler, or after any change that adds work after the recursive call. The `volatile` accesses in `runaway` above defeat the optimization.

### 6.8.4 Failure modes on a Cortex-M MCU

The consequences depend on **what lies below the stack** and **what hardware protection exists**. In the classic layout (Section 4.8.3) the stack grows down through free space, then the heap, then `.bss` and `.data`:

```
 RAM
 ┌────────────────────────┐ ◄ _estack
 │ legitimate stack       │
 ├ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┤ ◄ stack reserve line                       (stage 1)
 │ FREE GAP               │   SP enters the reserve: no symptom         
 ├────────────────────────┤
 │ HEAP                   │ ◄ SP reaches the heap top                  (stage 2)
 ├────────────────────────┤
 │ .bss                   │ ◄ SP writes into zero-init globals         (stage 3)
 │ .data                  │ ◄ SP writes into initialised globals       (stage 3)
 └────────────────────────┘ ◄ below RAM start: unmapped / other memory (stage 4)
```

| Stage | What is overwritten | Observable result |
|---|---|---|
| **1. Into reserve / free gap** | Nothing yet | None: the overflow is *latent*; heap allocations may start to fail or collide |
| **2. Into the heap** | `malloc` blocks and free-list metadata | Corrupted data structures; crashes later *inside* `malloc`/`free`; conversely, heap writes corrupt live stack frames, including **saved `LR` values**, so a later `POP {PC}` jumps to a garbage address |
| **3. Into `.bss` / `.data`** | Global variables: state-machine states, flags, calibration copies, DMA descriptors | Wrong behavior with no fault: "the bug moves when I change the code", non-reproducible resets, sporadic wrong outputs |
| **4. Below RAM / out of mapped memory** | Reserved area or other memory | **BusFault** (`STKERR` / `PRECISERR`), escalated to **HardFault** if BusFault is not enabled; this is the first *hardware-visible* sign |
| **Corrupted return address** (from 2/3) | Saved `LR` / `PC` on a live frame | Jump to garbage: `IACCVIOL`, `IBUSERR`, `INVSTATE`, `UNDEFINSTR`, or execution of random data |

**Hardware exceptions that can catch an overflow**

| Mechanism | When it fires | Fault / status bit |
|---|---|---|
| **MPU no-access guard region** below the stack | The first store/push into the guard region | MemManage: `DACCVIOL` (`MMFAR` = address); `MSTKERR` if it happens during exception *stacking* |
| **BusFault on invalid address** (stack ran off RAM) | Access to unmapped memory | `PRECISERR` + `BFAR`, or `STKERR` during exception entry |
| **Armv8-M stack-limit registers** (`MSPLIM`, `PSPLIM`; Cortex-M23/M33/M55/M85) | The instant `SP` would drop below the limit: no MPU region needed | UsageFault **`STKOF`** (`UFSR` bit 20); on Baseline cores it escalates to HardFault |
| **Fault while already faulting** | A fault handler's own stacking fails because `MSP` is invalid | **Lockup**: the core stops executing; only an external/watchdog reset recovers |
| **RTOS stack check** (software) | At each context switch (see below) | Application hook, e.g. `vApplicationStackOverflowHook` |

> **Why overflow in a HardFault handler is so nasty.** Exception handlers run on `MSP`. If the overflow corrupted `MSP` or left it pointing at invalid memory, the handler's own stacking raises another fault, escalating to lockup. Robust designs keep tasks on `PSP` (so `MSP` stays healthy), and the first instructions of a naked fault handler may switch `MSP` to a dedicated emergency stack. Always pair with an independent watchdog.

**RTOS-specific behavior**

| Aspect | FreeRTOS example | AUTOSAR OS |
|---|---|---|
| Detection | `configCHECK_FOR_STACK_OVERFLOW = 1`: at context switch, check that the saved `SP` is inside the task's stack. `= 2`: additionally check that the last 16 bytes still hold the fill pattern | OS stack monitoring checks at task switch; violation reported via the **ProtectionHook** (`E_OS_STACKFAULT`) |
| Blind spots | Detected only *at switch time*: a task can overflow and return before a switch; a frame larger than the canary can skip it; the **ISR stack (`MSP`) is not covered** | Same inherent limit for software monitoring; **MPU (SC3/SC4)** gives immediate detection |
| What gets corrupted | Whatever is adjacent: another task's stack, a TCB, heap metadata (depends on allocation order) | Adjacent stack arrays/OS data unless MPU-isolated |
| Hardware assist | FreeRTOS-MPU port: per-task MPU regions | Memory protection per OS-Application |

### 6.8.5 Failure modes on Linux (MMU-based systems)

Linux detects overflow through the **MMU**: stack growth beyond the permitted region touches a page with no valid mapping, and the page-fault handler delivers a signal.

| Situation | Mechanism | Outcome |
|---|---|---|
| **Main-thread stack exceeds `RLIMIT_STACK`** | Fault address is outside the stack VMA or in the guard gap; the kernel refuses to expand the stack | **`SIGSEGV`**: `Segmentation fault (core dumped)` |
| **Thread stack overflow** | Touches the thread's `PROT_NONE` guard page | `SIGSEGV` |
| **Frame larger than the guard region** | A single huge frame (big local array) lets `SP` jump *past* the guard into an adjacent mapping | Silent corruption of neighboring memory: the **"stack clash"** attack class; mitigated by `-fstack-clash-protection` (probes every page) |
| **Cannot run a signal handler** | The handler needs stack space and the stack is exhausted | The process is killed by `SIGSEGV` unless an **alternate signal stack** (`sigaltstack` + `SA_ONSTACK`) was installed |
| **Kernel stack overflow** (fixed 16 KiB per thread on x86-64) | `CONFIG_VMAP_STACK` places guard pages around it | Double fault → kernel oops/panic |
| **Heap exhaustion** (not stack) | `malloc` returns `NULL`, or overcommit lets the allocation succeed and the **OOM killer** later kills a process | Different failure path from stack overflow |

Experiment (Linux x86-64) showing a limit that is bytes, and *adjustable*:

```c
/* so.c   gcc -O0 -g -o so so.c  &&  ./so  ;  then  ulimit -s 1024 && ./so */
#include <stdio.h>
static void recurse(unsigned long n)
{
    volatile char pad[64];
    pad[0] = (char)n;
    if ((n & 0x3FFF) == 0) { fprintf(stderr, "depth %lu\n", n); }
    recurse(n + 1);
    pad[1] = pad[0];            /* work after the call: defeats tail-call optimisation */
}
int main(void) { recurse(0); return 0; }
```

The last printed depth is roughly `RLIMIT_STACK ÷ frame_size`: with an 8 MiB limit and ~96-byte frames that is on the order of 85,000 levels; after `ulimit -s 1024` it falls about eightfold. The same program, same code, a different byte budget.

```
$ ./so
depth 0 ... depth 81920
Segmentation fault (core dumped)

(gdb) run
Program received signal SIGSEGV, Segmentation fault.
0x0000555555555171 in recurse (n=87731) at so.c:6
(gdb) bt -3
#87730 ... in recurse (n=1) ...
#87731 ... in recurse (n=0) ...
#87732 ... in main () at so.c:12
(gdb) p $rsp          # sits at the lower edge of the stack VMA
```
*(Representative output; exact depths depend on compiler, flags, and environment size.)*

### 6.8.6 Environment comparison

| Environment | Overflow detected by | Typical symptom | Immediate or latent? |
|---|---|---|---|
| Bare-metal, no MPU, classic layout | Nothing (until the stack leaves valid memory) | Corrupted heap/globals, random behavior, sporadic resets | **Latent** |
| Bare-metal + flipped layout | BusFault when running off RAM | HardFault with `STKERR`/`PRECISERR` | Immediate |
| Bare-metal + MPU guard or `PSPLIM`/`MSPLIM` | MPU / hardware limit | `DACCVIOL`, `MSTKERR`, `STKOF` | Immediate |
| RTOS (stack check level 1/2) | Software, at context switch | Hook called, or silent if undetected | Delayed to the next switch |
| Classic AUTOSAR OS (monitoring) | OS stack monitor / MPU | `ProtectionHook(E_OS_STACKFAULT)`, e.g. OS-Application terminated or ECU reset | Delayed (monitor) or immediate (MPU) |
| Linux thread / main thread | MMU guard page / gap | `SIGSEGV`, core dump | Immediate |
| Interpreted runtimes (Python/JVM) | Runtime depth/size check | `RecursionError` / `StackOverflowError` (a catchable exception) | Immediate and recoverable |

---

## 6.9 Controlling Stack Usage: Analysis and Defense

### Worst-case stack usage (WCSU)

```
 Bare-metal / ISR stack (MSP):
   WCSU_main = depth_main_chain  +  Σ over nested ISR priority levels [ 32 B (104 B with FPU)
                                                                        + frame chain of that ISR ]
                                                                     +  safety margin

 RTOS task stack (task on PSP; ISRs run on MSP, as on Cortex-M):
   WCSU_task = deepest call chain of the task
             + saved context  (hardware frame 32 B + software R4-R11 32 B ; more with FPU registers)
             + library callee usage (printf, malloc, ...)  +  margin
```

| Technique | Kind | Notes |
|---|---|---|
| `-fstack-usage` (`.su` files) | Static, per function | Reports bytes per function (`static`, `dynamic`, `bounded`) |
| `-Wstack-usage=N`, `-Wframe-larger-than=N` | Compile-time check | Warn on oversized frames |
| `-Wvla`, ban `alloca` | Compile-time | Variable stack growth makes analysis impossible |
| Call-graph analysis (`-fstack-usage` + call-graph tool; commercial: AbsInt StackAnalyzer, Polyspace) | Static, whole-program | Cannot resolve function pointers or recursion without annotations |
| Stack painting / high-water mark (Section 4.8.6; `uxTaskGetStackHighWaterMark`) | Dynamic | Needs worst-case stimulus; proves only what was exercised |
| MPU guard region; `MSPLIM`/`PSPLIM` | Hardware | Converts silent corruption into an immediate fault |
| `-fstack-clash-protection` | Compiler (Linux) | Probes large frames page by page |
| `-fstack-protector-strong` | Compiler | Detects *buffer overruns* corrupting the return address; **not** a recursion/overflow guard |
| Overflow hooks (RTOS, AUTOSAR ProtectionHook) | Software | Log to `.noinit`, then reset to a safe state |

### Coding rules that bound the stack

| Rule | Reference |
|---|---|
| No recursion (direct or indirect) | MISRA C:2012 Rule 17.2; AUTOSAR C++14 A7-5-2 |
| No variable-length arrays / `alloca` | MISRA C:2012 Rule 18.8 |
| Large buffers are `static` or pool-allocated, not locals | Keeps frames small and analyzable |
| Pass large structs by pointer/reference | Avoids stack copies |
| If recursion is unavoidable: enforce an explicit depth counter and a compile-time-bounded maximum | Converts unbounded to bounded |
| Keep ISRs shallow: no `printf`, no deep call chains | Bounds `MSP` usage for all nesting levels |
| Treat library calls as stack consumers | `printf("%f")` and friends can use over a kilobyte |

### Misconceptions

| Myth | Reality |
|---|---|
| "There is a maximum number of function calls." | No. Only **simultaneous nesting depth × frame bytes** matters. A million sequential calls cost no extra stack |
| "Stack overflow always crashes immediately." | On MCUs without protection it is usually **silent**; the crash happens later, elsewhere |
| "Returning from a function clears its locals." | No. `SP` moves; the bytes remain as stale data |
| "`_Min_Stack_Size` limits the stack." | No. It reserves RAM at link time and bounds the heap in `_sbrk`; the stack can still grow past it |
| "Stack and heap sizes are allocated at run time." | On MCUs they are fixed at build time. Only Linux grows them dynamically (and threads' stacks are fixed at creation) |
| "`-fstack-protector` prevents stack overflow." | It detects buffer overruns that smash the return address; it does not detect running out of stack |

---

# 7. Tri-State Lifecycle Divergence: Linux vs. RTOS vs. AUTOSAR

After startup code hands control to `main()`, the three architectures diverge radically in *what `main()` means*:

| Question | **Linux (GPOS)** | **MCU + RTOS** | **ECU + Classic AUTOSAR** |
|---|---|---|---|
| Who owns the CPU? | Kernel scheduler | RTOS kernel | AUTOSAR OS (OSEK-derived) |
| Memory model | Virtual memory, per-process isolation (MMU) | Flat physical map (optional MPU) | Flat physical map, MPU-based OS-Application protection |
| What is `main()`? | The program's logical entry; a thread of control | Initialization + *launcher* for the scheduler | Thin shim calling `EcuM_Init()` |
| Does `main()` return? | **Yes**: normally returns an exit status | **No** (scheduler never returns) | **No** (`StartOS` never returns) |
| Concurrency units | Processes, threads | Tasks (threads), ISRs | Tasks (basic/extended), Cat 1/2 ISRs, runnables (via RTE) |
| Time model | Preemptive, fair-share (CFS/EEVDF) or RT classes (`SCHED_FIFO`) | Priority preemptive, deterministic | Static priority, statically configured at build time |
| Configuration | Run-time (fork, exec, dlopen, mmap) | Mostly run-time object creation | **Static**: everything generated from ARXML at build time |

## 7.1 Linux (general-purpose OS)

### Process creation to termination

```
  PARENT (e.g. bash)                                KERNEL
  ──────────────────                                ──────
  fork() / clone() ───────────────────────────────► copy task_struct, copy-on-write mm
        │ child pid returned to parent                 child runnable
        ▼
  CHILD: execve("/bin/prog", argv, envp) ─────────► load_elf_binary(): replace address space
                                                       map segments, build stack, set RIP
  ◄──── (returns to user mode at ld.so/_start) ────
        ld.so → _start → __libc_start_main → main(argc, argv)
                                                    ┌─────────────────────────────┐
        main runs ... page faults ───────────────►  │ demand-paging: fault handler│
        system calls (read/write/...) ──────────►   │ maps pages on first touch   │
        scheduler preempts at tick / blocking ◄──   └─────────────────────────────┘
        │
        ▼  return 0;   ≡   exit(0)
  exit(): run atexit handlers → run .fini_array/destructors → flush & close stdio
        └─► _exit(0) → exit_group syscall ───────────► tear down mm, close fds, reparent children
                                                       state = ZOMBIE, send SIGCHLD to parent
  PARENT: wait()/waitpid() ◄──────────────────────── reaps zombie; WEXITSTATUS(status) == 0
```

### Key properties

| Aspect | Behavior |
|---|---|
| **Virtual memory** | Every process sees a private, contiguous address space (Section 4.6). The MMU translates virtual → physical via page tables; unmapped access raises `SIGSEGV` |
| **Demand paging** | `execve` maps files lazily; pages are read in on first access; `.bss` and stack pages are zero-filled on first touch |
| **Isolation & privilege** | User mode (ring 3 / EL0) vs. kernel mode (ring 0 / EL1): only the kernel touches hardware; user code uses **system calls** |
| **ASLR** | Stack, heap, mmap region and (for PIE) the executable base are randomized per run |
| **Clean termination** | `return N` from `main` ≡ `exit(N)`. The OS reclaims *all* resources (memory, file descriptors, locks held by the process), so a leaked `malloc` at exit is harmless to the system |
| **Abnormal termination** | Signals: `SIGSEGV`, `SIGABRT`, `SIGKILL`...; status reported to the parent; optional core dump |
| **Return value** | The low 8 bits of `main`'s return become the exit status (0-255); `0` = `EXIT_SUCCESS` |
| **Threads** | Created via `clone()`; share the address space, each has its own stack and TLS; `main` returning ends the *whole process* (use `pthread_exit` in main to let other threads continue) |

## 7.2 MCU with an RTOS (FreeRTOS, ThreadX, Zephyr ...)

### The canonical `main()` shape

```c
int main(void)
{
    /* --- Phase 1: bring up hardware, single-threaded, interrupts mostly off --- */
    HAL_Init();
    SystemClock_Config();
    MX_GPIO_Init();
    MX_CAN1_Init();
    MX_USART2_UART_Init();

    /* --- Phase 2: create kernel objects (still before the scheduler runs) --- */
    xQueue = xQueueCreate(16, sizeof(CanFrame_t));
    xTaskCreate(vCanRxTask,   "canrx", 512, NULL, 4, NULL);
    xTaskCreate(vControlTask, "ctrl",  512, NULL, 3, NULL);
    xTaskCreate(vLogTask,     "log",   384, NULL, 1, NULL);

    /* --- Phase 3: hand the CPU to the kernel --- */
    vTaskStartScheduler();          /* DOES NOT RETURN in normal operation */

    /* Reached only if the idle/timer task could not be created (heap exhausted). */
    for (;;) { }
}
```

### What `vTaskStartScheduler()` does (FreeRTOS, Cortex-M port)

```
 vTaskStartScheduler()
   ├─ create the IDLE task (priority 0)  [+ Timer Service task if configUSE_TIMERS]
   │      (if allocation fails → return → falls into the for(;;) trap)
   ├─ taskDISABLE_INTERRUPTS()           ← no tick may fire before the first task starts
   ├─ xNextTaskUnblockTime = portMAX_DELAY; xTickCount = 0
   └─ xPortStartScheduler()
        ├─ set PendSV and SysTick priority = LOWEST  (so they never preempt real ISRs)
        ├─ vPortSetupTimerInterrupt()    ← program SysTick for configTICK_RATE_HZ
        └─ prvPortStartFirstTask():
              ├─ reload MSP from the vector table (VTOR[0]) → discards main()'s stack frames,
              │    reclaiming that stack for use as the ISR stack
              ├─ enable interrupts (cpsie i / cpsie f)
              └─ svc 0   ──► vPortSVCHandler:
                              ├─ load pxCurrentTCB->pxTopOfStack
                              ├─ pop R4-R11 (software-saved part of the first task's frame)
                              ├─ PSP = the task's stack pointer
                              └─ bx lr with EXC_RETURN = 0xFFFFFFFD  (Thread mode, PSP)
                                    └─► hardware unstacks R0-R3,R12,LR,PC,xPSR
                                        → PC = first task's entry function
                                        → **the first task is now running; main() is gone**
```

**Why `main()` never returns:** the call chain `main → vTaskStartScheduler → xPortStartScheduler → svc` ends in an exception return into a *task*, not a return to `main`. `main`'s stack frame was discarded when `MSP` was reset, and no saved context points back into it. The only code after `vTaskStartScheduler()` that can ever run is the failure trap.

### Steady state: context switching

```
 Time ──────────────────────────────────────────────────────────────────────────►

 Task A (prio 3)   ████████████████                          ████████████████████
 Task B (prio 4)                   ░ blocked ░  ██████████ (runs when event) ░ blocked
 Idle (prio 0)                                            ░░░░░
 SysTick ISR           ▲ tick   ▲ tick  ▲ tick       ▲ tick  ▲ tick
 PendSV                         ▲ switch A→B   ▲ switch B→A

 Context switch (inside PendSV, lowest-priority exception):
   Task A running (PSP → A's stack)
     ① SysTick/ISR makes higher-priority B ready → pend PendSV (SCB->ICSR |= PENDSVSET)
     ② Hardware stacks  R0-R3,R12,LR,PC,xPSR on A's stack (PSP)  [exception entry]
     ③ PendSV handler:  mrs r0, psp;  stmdb r0!, {r4-r11}      ← software saves the rest
                         store r0 into A's TCB->pxTopOfStack
                         call vTaskSwitchContext() → pxCurrentTCB = B
                         load B's pxTopOfStack;  ldmia r0!, {r4-r11};  msr psp, r0
                         bx lr      (EXC_RETURN 0xFFFFFFFD)
     ④ Hardware unstacks R0-R3,R12,LR,PC,xPSR from B's stack → PC = where B stopped
   Task B running (PSP → B's stack)
```

Core RTOS data structures: **TCB** (Task Control Block: saved SP, priority, state, name, stack base), **ready lists** (one per priority), **delayed/blocked lists**, **kernel objects** (queues, semaphores, mutexes, event groups), and the **tick counter**.

### RTOS comparison

| RTOS | `main()` role | Start call | Does it return? | Notes |
|---|---|---|---|---|
| **FreeRTOS** | Init + create tasks | `vTaskStartScheduler()` | No (barring heap failure) | Tasks are created before or after the scheduler starts |
| **Azure RTOS ThreadX** | Calls the kernel entry | `tx_kernel_enter()` | No | Kernel calls your `tx_application_define()` to create threads *before* scheduling begins |
| **Zephyr** | **Is a thread** (the "main thread") started by the kernel (`z_cstart` → `bg_thread_main`) | n/a: kernel already running | **Yes, allowed**: the main thread simply ends; other threads continue | Different model: `main()` is optional application code |
| **CMSIS-RTOS2** | Init kernel and create threads | `osKernelInitialize()` / `osKernelStart()` | No | API wrapper over FreeRTOS/RTX/others |
| **Bare-metal** | Everything | none | Must not | Section 8 |

## 7.3 ECU with Classic AUTOSAR

### Architecture recap

```
 ┌──────────────────────────────────────────────────────────────────────────┐
 │  APPLICATION LAYER   SW-Cs (Software Components) containing Runnables    │
 ├──────────────────────────────────────────────────────────────────────────┤
 │  RTE (Run-Time Environment): generated; connects SW-Cs ↔ BSW, schedules  │
 │                              runnables as OS tasks/events                │
 ├──────────────────────────────────────────────────────────────────────────┤
 │  BASIC SOFTWARE (BSW)                                                    │
 │   Services Layer:  OS · EcuM · BswM · ComM · Com · PduR · Dcm/Dem · NvM  │
 │                    WdgM · Crypto stack · ...                             │
 │   ECU Abstraction: CanIf · LinIf · EthIf · MemIf · IoHwAb ...            │
 │   MCAL:            Mcu · Port · Dio · Gpt · Can · Spi · Adc · Fls · Wdg  │
 ├──────────────────────────────────────────────────────────────────────────┤
 │  HARDWARE  (MCU: AURIX / S32K / RH850 / TMS570 / SPC5 ...)               │
 └──────────────────────────────────────────────────────────────────────────┘
```

### The startup sequence

The exact sub-steps and module-to-init-list assignment are **release- and vendor-configuration-specific** (AUTOSAR 4.x EcuM Fixed vs. EcuM Flex, R19-11/R20-11/R22-11 differences); the structure below is the invariant skeleton.

```
 RESET
   │
   ▼
 Startup code  (compiler/silicon-vendor specific; runs on Core 0)
   ├─ set SP / CSA (TriCore) / small-data bases (Power Arch)
   ├─ ECC-RAM init, .data copy, .bss zero  (Section 3)
   ├─ install vector tables (or OS-generated vector table)
   └─ call main()
        │
        ▼
 main()          ← integrator-provided: typically does little more than:
   │                 int main(void) { EcuM_Init(); /* never returns */ return 0; }
   ▼
 ┌────────────────────────────── EcuM_Init()  : "STARTUP I" / StartPreOS ──────────────────────────────┐
 │  • Basic core setup; on multicore: master calls StartCore() for each slave core                      │
 │  • Init Block 0  (EcuMDriverInitListZero): pre-config drivers, e.g. Det, early DEM/Mcu hooks,        │
 │                  anything needed *before* post-build configuration is selected                       │
 │  • Select post-build configuration  (e.g. variant / coding data)                                     │
 │  • Init Block I  (EcuMDriverInitListOne): MCAL core drivers — Mcu_Init, Mcu_InitClock,               │
 │                  Mcu_DistributePllClock, Port_Init, Gpt/Dio, Wdg, Fls ...                            │
 │  • Determine reset reason / wakeup sources (Mcu_GetResetReason, wakeup validation)                   │
 │  • StartOS(DefaultAppMode)                    ◄── transfers control to the AUTOSAR OS; NEVER RETURNS│
 └──────────────────────────────────────────────────────────────────────────────────────────────────────┘
   │
   ▼  OS starts: StartupHook(), enable tick (Gpt/SysTick/STM), autostart tasks/alarms/schedule tables
 ┌────────────────────────────── "STARTUP II" / StartPostOS  (an OS init task calls) ──────────────────┐
 │  EcuM_StartupTwo()                                                                                   │
 │    • SchM_Init()      : BSW Scheduler (exclusive areas, main-function mapping)                       │
 │    • Init Block II    : drivers that need the OS — NvM/MemIf stacks, CAN/LIN/ETH drivers, ...        │
 │    • BswM_Init(), ComM_Init(), Com/PduR/CanIf/CanSM init (per init lists / BswM actions)             │
 │    • NvM_ReadAll() → restore configuration from non-volatile memory (async, polled via NvM MainFn)   │
 │    • Rte_Start()      : RTE starts; runnable-mapped tasks/events become active                       │
 │    • Init Block III / RUN state requested via BswM / ComM → communication stacks go online           │
 └──────────────────────────────────────────────────────────────────────────────────────────────────────┘
   │
   ▼
 EcuM state: UP / RUN  ── steady state: cyclic OS tasks drive MainFunctions + runnables
   │
   ▼ (on request) SHUTDOWN: EcuM_GoDown → RUN-/POST_RUN reference counting → ShutdownOS / reset / SLEEP
```

| EcuM state | Phases | Meaning |
|---|---|---|
| **STARTUP** | StartPreOS (I), StartPostOS (II) | Hardware and BSW bring-up around `StartOS` |
| **UP** | RUN, POST_RUN | Normal operation; RUN/POST_RUN request counters from SW-Cs/BSW |
| **SHUTDOWN** | GO_OFF_I, GO_OFF_II, OFF / RESET | Orderly teardown (NvM_WriteAll, Dem storage), then power-off or reset |
| **SLEEP** | HALT, POLL | Low-power wait for wake-up events |

### `StartOS()` and the OS model

The AUTOSAR OS descends from **OSEK/VDX**. Objects are **statically configured** (in ARXML/OIL) and instantiated at build time. There is no `xTaskCreate` at run time.

| OS object | Purpose |
|---|---|
| **Task (basic / extended)** | Basic: run-to-completion, `TerminateTask()` at end. Extended: can wait on **events** (`WaitEvent`) |
| **ISR Cat 1 / Cat 2** | Cat 1: no OS calls, minimal latency; Cat 2: OS-aware, may `ActivateTask`/`SetEvent` |
| **Alarm / Counter** | Time-triggered activation of tasks / events / callbacks |
| **Schedule Table** | Pre-computed sequence of expiry points (offsets), the backbone of deterministic periodic activation, optionally synchronized to FlexRay/Global Time |
| **Resource** | Priority-ceiling mutual exclusion, avoiding priority inversion and deadlock *by construction* |
| **Hooks** | `StartupHook`, `ErrorHook`, `PreTaskHook`/`PostTaskHook`, `ShutdownHook` |
| **OS-Application** | Partition of tasks/ISRs/resources with MPU memory protection and timing protection (SC3/SC4) |

**Scalability classes:** SC1 (basic), SC2 (+ timing protection), SC3 (+ memory protection), SC4 (+ both).

`StartOS(AppMode)` never returns: it initializes OS data, starts the system counter, autostarts configured tasks/alarms/schedule tables, then **dispatches the highest-priority ready task** (the idle loop otherwise). On multicore systems *each core calls its own `StartOS()`*, with synchronization barriers coordinating the start.

### Cyclic scheduling for real-time constraints

Periodic behavior is expressed as OS-activated tasks of fixed periods, each hosting BSW `MainFunction`s and RTE runnables:

```
 OS tick = 1 ms      Alarms / Schedule Table activate tasks at offsets (to spread CPU load)

 t(ms)   0    1    2    3    4    5    6    7    8    9   10   11
 Task_1ms   █    █    █    █    █    █    █    █    █    █    █    █      Can_MainFunction_Read/Write, Wdg trigger
 Task_5ms   ░█░░░░░░░░░█░░░░░░░░░█░░                                       Com_MainFunctionRx/Tx, CanSM, ComM
 Task_10ms  ░░░█░░░░░░░░░░░░░░░░░░░█                                       SW-C control runnables, Dcm_MainFunction
 Task_100ms ░░░░░░█...                                                     NvM_MainFunction, Dem_MainFunctionStatus
 Idle           (fills gaps)
 (offset staggering: 1 ms task @ +0, 5 ms @ +1, 10 ms @ +3, ... prevents simultaneous release)
```

```
 Illustrative OS configuration (pseudo-ARXML / OIL style)

 TASK Task_5ms  { PRIORITY = 10; ACTIVATION = 1; SCHEDULE = FULL; STACKSIZE = 768; AUTOSTART = FALSE; }
 ALARM Alarm_5ms { COUNTER = SystemCounter; ACTION = ACTIVATETASK { TASK = Task_5ms; };
                   AUTOSTART = TRUE { ALARMTIME = 1; CYCLETIME = 5; APPMODE = OSDEFAULTAPPMODE; }; }
```

```c
/* Generated by the RTE / hand-written task body (basic task, run-to-completion) */
TASK(Task_5ms)
{
    Com_MainFunctionRx();
    Com_MainFunctionTx();
    CanSM_MainFunction();
    Rte_Runnable_SwcA_Run5ms();     /* runnable mapped to this task by the RTE generator */
    (void)TerminateTask();
}
```

### AUTOSAR-specific startup/memory considerations

| Topic | Detail |
|---|---|
| **Memory mapping** | BSW code declares section intent via `MemMap.h`, e.g. `#define CAN_START_SEC_CODE` / `#include "Can_MemMap.h"` ... `CAN_STOP_SEC_CODE`; the integrator maps these to compiler pragmas and **linker sections** (`.text.can`, `.bss.can_vars`, `.data.nvm_ram`, ...), which the linker script (Section 4) then places: e.g. safety-critical RAM in ECC lockstep-protected memory, calibration in dedicated flash |
| **Startup code origin** | Compiler/silicon vendor (e.g. Tasking/HighTec/GreenHills/IAR startup, MCAL "Startup" module). Not part of the AUTOSAR spec itself |
| **Watchdogs** | `Wdg` driver + `WdgIf` + `WdgM` (alive, deadline, and logical program-flow supervision); startup must keep the watchdog serviced or disabled until `Wdg_Init` runs |
| **Reset reason & persistent data** | `Mcu_GetResetReason()` read in `EcuM_Init`; `.noinit` / "no-reset RAM" holds Dem/Dcm session data across resets |
| **Mode management** | `BswM` arbitrates mode requests (`ComM`, `EcuM`, `Dcm`, SW-Cs via `Rte_Switch`) and executes rules/actions (start/stop PDU groups, request RUN) |
| **Diagnostics ties** | `Dcm` (UDS services), `Dem` (DTC storage), `FiM` (function inhibition); diagnostic sessions require `Dcm_MainFunction` scheduled at the configured period |
| **AUTOSAR Adaptive** | A *different* platform (POSIX OS, C++14+, dynamic service-oriented communication via SOME/IP). `main()` is an ordinary POSIX process entry. This document concerns Classic |

## 7.4 Side-by-side lifecycle

```
 LINUX                          RTOS (MCU)                          CLASSIC AUTOSAR ECU
 ─────                          ──────────                          ───────────────────
 execve                         Reset                               Reset
  └ ld.so / _start               └ Reset_Handler                     └ Startup code (+ECC RAM init)
     └ __libc_start_main            └ SystemInit                        └ main()
        └ main()                    └ .data/.bss, ctors                   └ EcuM_Init()
           │ app logic                 └ main()                              ├ Init Block 0 / I (MCAL)
           │ threads/syscalls             ├ HW init                          └ StartOS()   ◄ no return
           │ (kernel preempts)            ├ xTaskCreate × N                     ├ Init task: EcuM_StartupTwo
           ▼                              └ vTaskStartScheduler() ◄ no return   │   SchM_Init, BswM, Com, NvM,
        return 0                             ├ Task A ⇄ Task B ⇄ Idle           │   Rte_Start
        └ exit()                             │   (SysTick + PendSV switches)    └ Cyclic tasks 1/5/10/100 ms
           └ _exit → kernel                  ▼                                     (alarms / schedule tables)
              reclaims everything         runs until power-off/reset               ▼
              parent wait() reaps                                              runs until EcuM shutdown / reset
```

---

# 8. Bare-Metal MCU Execution (No OS / No RTOS)

## 8.1 Reset, the Vector Table and the Reset Vector

On a bare-metal system the firmware **is** the entire software stack: there is no loader, no scheduler, and nothing to return to. Control begins at a hardware-defined place.

### Cortex-M boot sequence

```
 Power applied
   │
   ▼
 POR / BOR circuit holds the core in reset until supply is stable
   │
   ▼
 Oscillator starts (internal RC first, e.g. HSI 16 MHz) · option bytes / boot pins sampled
   │
   ▼
 Boot-mode selection  ── BOOT0/BOOT1 pins or option bytes ──► remap the "boot alias" at 0x0000_0000 to:
   │                         • main Flash (0x0800_0000)  • system memory (ROM bootloader)  • SRAM
   ▼
 CORE RESET SEQUENCE  (hardware, no software executed yet)
   │   1.  MSP  ← memory[VTOR + 0x00]       (VTOR = 0x0000_0000 after reset)
   │   2.  PC   ← memory[VTOR + 0x04]       (Reset_Handler | 1)
   │   3.  LR   ← 0xFFFF_FFFF  (ARMv7-M: deliberately invalid return value)
   │   4.  Mode = Thread, privileged; PRIMASK = 0 on most implementations; xPSR.T = 1
   ▼
 Reset_Handler  ──►  startup code (Section 3)  ──►  main()
```

```
 Address     Content at reset (Flash image, as seen at 0x0000_0000 via boot alias)
 0x0000_0000  0x2002_0000   ← word 0: initial MSP value  (top of RAM, = _estack)
 0x0000_0004  0x0800_0189   ← word 1: RESET VECTOR  (address of Reset_Handler, bit 0 = 1 → Thumb)
 0x0000_0008  0x0800_0241   ← NMI
 0x0000_000C  0x0800_0245   ← HardFault
     ...
```

The "**Reset Vector**" is the location the CPU fetches its first PC from (on Cortex-M, *the word at offset 4*). Other architectures differ in whether it holds a *pointer* or the *first instruction itself*:

| Architecture | What happens at reset | SP set by hardware? |
|---|---|---|
| **Arm Cortex-M** | `SP ← [VTOR]`, `PC ← [VTOR+4]` (table of *addresses*) | **Yes** |
| **Arm Cortex-R / Cortex-A (AArch32)** | Execution starts at `0x0000_0000` (or `0xFFFF_0000` with HIVECS): the vector entry holds an *instruction* (usually a branch) | No |
| **AArch64** | Starts at `RVBAR_ELn` (implementation-defined reset base address) in the highest implemented EL | No |
| **x86 / x86-64** | `CS:IP = F000:FFF0` → physical `0xFFFF_FFF0` (16 bytes below 4 GiB); firmware places a `JMP` to the BIOS/UEFI entry | No |
| **RISC-V** | `pc` ← implementation-defined reset vector; M-mode, `mtvec` unset until software sets it | No |
| **AVR** | `PC = 0x0000`: a `JMP`/`RJMP` to the init code (vectors are *instructions*, not addresses) | No |
| **TriCore (AURIX)** | Start address from the **Boot Mode Header (BMHD)** in program flash; startup sets SP (`A10`) and **CSA** | No |
| **Power Architecture (e200, MPC5xxx/SPC5)** | Reset Configuration Half-Word (RCHW) in flash validates the boot and gives the start address; startup sets `r1` etc. | No |

## 8.2 The bare-metal run-time model

```c
int main(void)
{
    clock_init(); gpio_init(); uart_init(); can_init(); timer_init(10u /*ms*/);
    __enable_irq();

    for (;;) {                                   /* the "super-loop": must never exit */
        if (tick_flag)   { tick_flag = false;  control_step(); }
        if (can_rx_flag) { can_rx_flag = false; handle_can();  }
        watchdog_kick();
        __WFI();                                 /* sleep until the next interrupt */
    }
}   /* unreachable */
```

```
                  ┌────────────────────────────────────────────────────┐
  main super-loop │  poll flags → do deferred work → kick WDT → WFI    │◄──┐
                  └───────────────┬────────────────────────────────────┘   │ resumes
                                  │  asynchronous events                   │ after ISR
                  ┌───────────────▼────────────────────────────────────┐   │
  ISR layer       │ TIMx_IRQ: set tick_flag │ CAN_RX_IRQ: enqueue frame │───┘
                  └────────────────────────────────────────────────────┘
```

Common bare-metal architectures: **super-loop with ISR flags** (above), **cooperative round-robin / state machines**, **time-triggered executive** (a timer ISR drives a static schedule table), **run-to-completion event dispatcher**.

## 8.3 What happens if `main()` returns?

`main()` is just a function called with `bl main`. On return, **the CPU simply executes the next instruction after that `bl`**: hardware has no concept of "program ended."

```
 Well-written startup:                         Careless / minimal startup:

   bl   main                                     bl   main
 hang:                                         <end of Reset_Handler>
   b    hang          ◄── safe trap            <whatever the linker put next: another
                                                function, a literal pool, padding, or
                                                erased flash (0xFF...)>
```

### Failure modes after an unintended return

| What follows `bl main` | Result |
|---|---|
| A *different function's* first instructions | The CPU runs that function with garbage registers/arguments; unpredictable side effects (e.g. toggling outputs, starting a motor, writing flash) |
| A **literal pool** (constants) | Data decoded as instructions; random behavior; possibly a valid-looking instruction sequence |
| **Erased/padding flash** (`0xFF` bytes) | Not valid code → **UsageFault (UNDEFINSTR/NOCP)** → escalates to **HardFault** if UsageFault isn't enabled; on parts with Flash ECC, possibly a bus/ECC fault |
| **Past the end of Flash / unmapped** | **BusFault (IBUSERR)** or HardFault, or a silent wrap/alias on parts that mirror the memory |
| `exit()` called from `main`/`return` in a toolchain with `_exit` stubbed | Newlib's `exit()` runs `atexit` handlers and destructors (`.fini_array`), then calls `_exit()`; stock stubs usually `while(1)`, but a bad stub may simply return into undefined territory |
| Semihosting build | `_exit` issues a `BKPT`/`SVC` semihosting call; **without a debugger attached this faults** |

The program counter is *not* "lost," it is **deterministically executing something nobody intended**. In a vehicle, drive, or medical device, that can mean unintended actuation, which is why safety standards demand an explicit end-state.

### Why a permanent loop is required

```c
int main(void)
{
    init();
    for (;;) {            /* or while (1) */
        app_step();
    }
}
```

| Reason | Explanation |
|---|---|
| **Nothing to return to** | There is no OS to receive an exit status and schedule something else; "finishing" is meaningless for firmware whose job is to run until power-off |
| **Deterministic end-state** | A loop (or defined shutdown action) is the only *defined* behavior after the last statement |
| **Interrupts keep working** | The `for(;;)` + ISRs model is *how* bare-metal systems do their work: the loop idles (`WFI`) while ISRs execute |
| **Safety / fault containment** | Safety MCUs prefer an explicit **safe state**: de-energize outputs, then spin so the **watchdog** forces a reset, or call `NVIC_SystemReset()` |
| **Debuggability** | A loop gives a stable, inspectable PC rather than a trail of faults |

### Choosing the right "terminal" behavior

| Terminal action | Use when |
|---|---|
| `for (;;) { __WFI(); }` | Intentional idle; ISRs still serviced; lowest power |
| `for (;;) { }` after `bl main` (startup trap) | Last-resort catch if `main` ever returns |
| `NVIC_SystemReset();` | Recoverable system: restart cleanly |
| Stop feeding the **watchdog** inside a loop | Guarantee a hardware reset even if software is wedged |
| Drive outputs to safe levels, then spin/reset | Safety-critical actuators (brakes, motors, high-side drivers) |
| `__BKPT(0)` | Development builds only |

> **Language-lawyer note.** In **C**, `while(1)` / `for(;;)` is always fine: the standard explicitly exempts loops with a constant controlling expression from the "may be assumed to terminate" rule (C11 §6.8.5/6). In **C++ before C++26**, an infinite loop with *no observable side effects* (no I/O, no `volatile` access, no atomic/synchronization operation) is undefined behavior under the forward-progress rule, and an optimizer may remove it or let control fall into the next function. Defensive pattern for C++ firmware: make the loop observable, e.g. `for (;;) { __WFI(); }` (an `asm volatile` intrinsic) or a `volatile` access. C++26 relaxes the rule for trivial infinite loops (P2809), but embedded toolchains may lag.

## 8.4 Hardening a bare-metal image against runaway execution

| Measure | Implementation |
|---|---|
| Trap after `main` | `b .` in the startup file (Section 3.2) |
| Fill unused flash with a trap pattern | Linker `FILL(0xDEAD...)`/`--gap-fill`, or a branch-to-self opcode (`0xE7FE` in Thumb) |
| Enable all fault handlers | Set `SHCSR.USGFAULTENA/BUSFAULTENA/MEMFAULTENA`; implement a logging `HardFault_Handler` (Section 6.7) |
| MPU | Mark SRAM and peripherals **execute-never**; guard-region below the stack; read-only `.text` |
| Independent watchdog + window watchdog | Detects hangs *and* too-fast loops; optionally with logical (flow) supervision as AUTOSAR `WdgM` |
| Stack canary / painting | Detect overflow early |
| Reset-reason capture | Read `RCC->CSR` (or equivalent) at start and store in `.noinit` for post-mortem |
| Lockstep / ECC (safety MCUs) | Hardware detects PC and data divergence or memory corruption |

---

# 9. Appendices

## Appendix A: End-to-end timeline, reset to steady state

| Stage | Bare-metal Cortex-M | MCU + RTOS | Linux process | Classic AUTOSAR ECU |
|---|---|---|---|---|
| 1. Trigger | Power-on / reset pin | same | `execve()` | Power-on / wake-up |
| 2. First fetch | `PC ← [VTOR+4]` | same | Kernel sets `RIP` = `ld.so`/`e_entry` | Start address (BMHD/RCHW/vector) |
| 3. Stack | `MSP ← [VTOR]` | same | Kernel builds user stack (argc/argv/envp/auxv) | Startup sets SP/CSA |
| 4. Memory init | `.data` copy, `.bss` zero (startup) | same | `mmap` of PT_LOAD segments; `.bss` zero-fill by kernel | Startup + ECC RAM init |
| 5. Runtime init | `SystemInit`, `__libc_init_array` | same + RTOS init in `main` | `ld.so` relocs, `__libc_start_main`, `.init_array` | `EcuM_Init` Block 0/I |
| 6. `main()` | Application code | HW init + `xTaskCreate` | Application code | `main → EcuM_Init` |
| 7. Scheduler | none (super-loop + ISRs) | `vTaskStartScheduler` → first task via `SVC` | Kernel scheduler (already running) | `StartOS` → `EcuM_StartupTwo` → cyclic tasks |
| 8. Steady state | Loop + ISRs | Tasks + ISRs + ticks | Process under kernel control | Time-triggered tasks/runnables |
| 9. End | Never (power-off/reset) | Never | `return` → `exit` → `_exit` | `EcuM_GoDown` → `ShutdownOS` / reset / sleep |

## Appendix B: Common startup and linking pitfalls

| # | Pitfall | Symptom | Fix |
|---|---|---|---|
| 1 | Vector table not at the address the core expects (wrong `VTOR` after bootloader jump) | HardFault immediately after enabling an interrupt | Set `SCB->VTOR` before enabling IRQs; align the table correctly |
| 2 | `Reset_Handler` address lacks Thumb bit | `INVSTATE` UsageFault at first instruction | Use proper symbol attributes (`.thumb_func`/`%function`); let the toolchain set bit 0 |
| 3 | `SystemInit` or early code uses initialized globals | Works in debug, fails after power-cycle (RAM was random) | Keep early init free of `.data`/`.bss` dependence |
| 4 | Missing `KEEP()` on vector table / `.init_array` with `--gc-sections` | Vector table or constructors silently dropped | `KEEP(*(.isr_vector))`, `KEEP(*(.init_array*))` |
| 5 | Wrong `-mcpu/-mfpu/-mfloat-abi` between objects and libraries | Link error or `NOCP` fault | One consistent flag set; rebuild vendor libs |
| 6 | FPU not enabled before first float use | `NOCP` UsageFault, often in `SystemInit` or libc init | Enable `CPACR` in the first lines of startup |
| 7 | `.data` copy overlaps / wrong `_sidata` | Globals have wrong initial values | Define `_sidata = LOADADDR(.data)`; check `objdump -h` LMA |
| 8 | Large `.bss` zeroing exceeds watchdog window | Reset loop before `main` | Service/disable WDT in startup; or clear in chunks |
| 9 | ECC RAM not initialized | ECC/bus fault on first stack use | Initialize all RAM before touching it |
| 10 | Heap and stack collide | Random corruption, hard-to-reproduce crashes | `_sbrk` check, stack painting, MPU guard, `ASSERT` in linker script |
| 11 | Static-init order across TUs (C++) | Null/uninitialized object use before `main` | Construct-on-first-use, `constinit`, explicit init |
| 12 | ISR doesn't clear the peripheral flag | Interrupt storm; main loop starves | Clear flags in the ISR; verify with a scope or trace |
| 13 | Shared variable not `volatile` / not atomic | Flag never seen, or torn multi-byte read | `volatile` + atomic-width access or critical section |
| 14 | RTOS API (non-`FromISR`) called from ISR; ISR priority above the allowed ceiling | Assert failures, random hangs | Obey `configMAX_SYSCALL_INTERRUPT_PRIORITY` |
| 15 | `main()` can return (bare-metal) | Fault after last statement | Terminal loop in `main` *and* trap in startup |
| 16 | Assuming `_Min_Stack_Size` limits the stack | Stack silently grows into heap/`.bss` | Add an MPU guard / `MSPLIM`, a flipped layout, painting and a high-water-mark check (Sections 4.8, 6.8) |
| 17 | Unbounded or data-dependent recursion; large locals; `printf` in deep paths | Latent corruption or HardFault (`STKERR`/`DACCVIOL`) far from the cause | Ban recursion, `-Wstack-usage`, worst-case stack analysis (Section 6.9) |

## Appendix C: Toolchain command cheat-sheet

```bash
# ---- Build & inspect (Arm GCC) ----
arm-none-eabi-gcc -mcpu=cortex-m4 -mthumb -mfloat-abi=hard -mfpu=fpv4-sp-d16 \
    -ffunction-sections -fdata-sections -Os -g3 -c main.c -o main.o
arm-none-eabi-gcc ... -T linker.ld -Wl,-Map=out.map,--gc-sections,--cref -nostartfiles startup.o main.o -o fw.elf
arm-none-eabi-size fw.elf
arm-none-eabi-objdump -h fw.elf                     # sections: VMA / LMA / size
arm-none-eabi-objdump -d -S fw.elf | less           # disassembly with source
arm-none-eabi-readelf -lW fw.elf                    # program headers (what a loader/programmer uses)
arm-none-eabi-nm -n fw.elf | head -40               # symbols by address (vector table first)
arm-none-eabi-objcopy -O binary fw.elf fw.bin       # flash image  (-O ihex / srec also available)
arm-none-eabi-addr2line -f -i -C -e fw.elf 0x0800A3C4

# ---- Check the vector table in the final image ----
xxd -l 64 fw.bin                                    # word0 = initial SP, word1 = Reset_Handler|1

# ---- Stack/ISR budgeting ----
gcc ... -fstack-usage -Wstack-usage=512             # per-function .su files
# call-graph tools / WCET analyzers combine .su with the call graph

# ---- Linux ----
readelf -hW ./prog            # ELF header: e_entry, type (EXEC / DYN=PIE)
readelf -lW ./prog            # segments + PT_INTERP
ldd ./prog                    # shared-library dependencies
strace -f ./prog              # execve → brk → mmap → write → exit_group
LD_DEBUG=files,libs ./prog    # watch ld.so at work
cat /proc/self/maps           # live memory map
gdb -q ./prog -ex 'break _start' -ex run -ex 'info registers rsp' -ex 'x/8gx $rsp'   # inspect argc/argv layout
```

Debugger-side companions for MCU/ECU work: **Lauterbach TRACE32** (`Frame.view`, `sYmbol.Browse`, `TASK.*` RTOS/AUTOSAR-OS awareness, trace/`Analyzer` for flow reconstruction), **iSYSTEM winIDEA**, **SEGGER Ozone/J-Link**, **OpenOCD + GDB**; for bus-level validation on automotive networks, **Vector CANoe** (with CAPL) observes the *external* behavior of the lifecycle described here (startup message timing, network-management wake-up, boot-up diagnostics).

## Appendix D: Glossary

| Term | Definition |
|---|---|
| **ABI** | Application Binary Interface: binary-level calling, register, stack and data-layout contract |
| **AAPCS** | Procedure Call Standard for the Arm Architecture (the Arm ABI's calling convention) |
| **ASLR** | Address Space Layout Randomization |
| **AUTOSAR** | AUTomotive Open System ARchitecture (Classic and Adaptive platforms) |
| **BSW / MCAL / RTE** | Basic Software / Microcontroller Abstraction Layer / Run-Time Environment |
| **`.bss`** | Zero-initialized static storage; occupies no space in the image |
| **CFI** | Call Frame Information (DWARF unwinding data) |
| **CSA** | Context Save Area: TriCore hardware-managed linked list of saved contexts |
| **`crt0` / `crt1.o`** | C runtime startup object(s) that provide `_start` and call `main` |
| **EcuM** | ECU State Manager (AUTOSAR): owns startup, shutdown and sleep sequencing |
| **EXC_RETURN** | Magic value in `LR` on Cortex-M exception entry that triggers exception return and encodes mode/stack |
| **Freestanding / Hosted** | C implementation classes: minimal library and arbitrary entry vs. full library and `main` |
| **IDT / NVIC / GIC** | Interrupt Descriptor Table (x86) / Nested Vectored Interrupt Controller (Cortex-M) / Generic Interrupt Controller (Cortex-A) |
| **LMA / VMA** | Load Memory Address (where bytes are stored) / Virtual (run-time) Memory Address |
| **LR** | Link Register: holds the return address after `BL` (Arm) |
| **MSP / PSP** | Main / Process Stack Pointer (Cortex-M banked SP registers) |
| **MPU / MMU** | Memory Protection Unit (permissions only) / Memory Management Unit (translation + permissions) |
| **PC** | Program Counter |
| **PendSV / SVC / SysTick** | Cortex-M exceptions used for RTOS context switch / system calls / periodic tick |
| **PT_LOAD** | ELF program-header type describing a segment the loader maps into memory |
| **Red zone** | 128 bytes below `RSP` that leaf functions may use without adjusting `RSP` (System V x86-64) |
| **Reset vector** | The address (or instruction) at which a CPU begins execution after reset |
| **ROP** | Return-Oriented Programming: control-flow hijack using existing code snippets ending in returns |
| **Stack frame** | Per-invocation block of stack holding saved registers, locals, spill slots, and outgoing arguments |
| **StartOS** | AUTOSAR/OSEK API that starts the operating system; does not return |
| **Tail-chaining** | Cortex-M optimization that skips unstack/stack between back-to-back pending exceptions |
| **VTOR** | Vector Table Offset Register (Cortex-M `SCB->VTOR`) |
| **WCET** | Worst-Case Execution Time |

## Appendix E: References and further reading

*(Titles only; consult the current revision from the issuing body.)*

| Domain | Document |
|---|---|
| Arm architecture | *Arm Architecture Reference Manual for Armv7-M* and *Armv8-M*; *Cortex-M3/M4/M7 Devices Generic User Guide* (NVIC, SCB, fault registers); *Cortex-M4 Technical Reference Manual* (exception timing) |
| Arm ABI | *Procedure Call Standard for the Arm Architecture (AAPCS32)*; *AAPCS64*; *ELF for the Arm Architecture*; *Exception Handling ABI for the Arm Architecture (EHABI)* |
| x86-64 ABI | *System V Application Binary Interface: AMD64 Architecture Processor Supplement*; *Tool Interface Standard (TIS) ELF Specification* |
| Linker | *GNU `ld` manual: Linker Scripts*; *GNU Binutils documentation*; *LLD documentation* |
| C/C++ | ISO/IEC 9899 (C) §5.1.2 *Execution environments*; ISO/IEC 14882 (C++) [basic.start]; *Itanium C++ ABI* |
| Linux | `execve(2)`, `elf(5)`, `ld.so(8)`, `proc(5)` man pages; kernel source `fs/binfmt_elf.c`; glibc `csu/libc-start.c`, `sysdeps/*/start.S` |
| RTOS | *Mastering the FreeRTOS Real Time Kernel*; FreeRTOS Cortex-M port sources (`port.c`, `portasm.s`); Zephyr kernel documentation (*Kernel Services*, *Boot*); ThreadX user guide |
| AUTOSAR Classic | *Specification of ECU State Manager* (SWS_EcuM); *Specification of Operating System* (SWS_OS); *Specification of BSW Mode Manager* (SWS_BswM); *Specification of RTE*; *Layered Software Architecture*; *Specification of Memory Mapping* (SWS_MemMap) |
| OSEK | *OSEK/VDX Operating System Specification* |
| Safety | ISO 26262 *Road vehicles: Functional safety*; IEC 61508; MISRA C:2012 / MISRA C++:2023; AUTOSAR C++14 Coding Guidelines |

---

*End of document.*
