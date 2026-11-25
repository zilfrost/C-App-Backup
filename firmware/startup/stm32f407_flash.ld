/*
 * STM32F407VG Linker Script
 * Target: Cortex-M4F, 168 MHz, 1024 KB Flash, 192 KB SRAM
 *
 * Memory Map:
 *   FLASH  : 0x08000000 - 0x080FFFFF  (1024 KB)
 *   SRAM   : 0x20000000 - 0x2002FFFF  (192 KB)
 *   CCM    : 0x10000000 - 0x1000FFFF  (64 KB, Core Coupled Memory)
 *
 * MISRA C:2012 compliant linker configuration
 * No dynamic memory regions - all allocations are static
 */

/* Entry point: Reset_Handler in startup code */
ENTRY(Reset_Handler)

/* Stack size: 4 KB (0x1000) - must be sufficient for deepest call + all ISR nestings */
_stack_size = 0x1000;

/* Heap size: 0 - dynamic memory allocation is FORBIDDEN (MISRA C:2012 Rule 21.3) */
_heap_size = 0x0;

MEMORY
{
    FLASH (rx)  : ORIGIN = 0x08000000, LENGTH = 1024K
    SRAM  (rwx) : ORIGIN = 0x20000000, LENGTH = 192K
    CCM   (rw)  : ORIGIN = 0x10000000, LENGTH = 64K
}

SECTIONS
{
    /* -----------------------------------------------------------------------
     * .isr_vector  — Interrupt Vector Table (must be at start of FLASH)
     * ----------------------------------------------------------------------- */
    .isr_vector :
    {
        . = ALIGN(4);
        KEEP(*(.isr_vector))    /* Keep even if unused — linker must not remove */
        . = ALIGN(4);
    } >FLASH

    /* -----------------------------------------------------------------------
     * .text  — Code + read-only data
     * ----------------------------------------------------------------------- */
    .text :
    {
        . = ALIGN(4);
        *(.text)                /* Compiled code sections */
        *(.text*)               /* Compiler-generated code subsections */
        *(.rodata)              /* Read-only data (string literals, const) */
        *(.rodata*)
        *(.glue_7)              /* Thumb/ARM interworking stubs */
        *(.glue_7t)
        *(.eh_frame)
        KEEP(*(.init))
        KEEP(*(.fini))
        . = ALIGN(4);
        _etext = .;             /* End of .text in FLASH */
    } >FLASH

    /* -----------------------------------------------------------------------
     * ARM exception index table (needed for stack unwinding in HardFault handler)
     * ----------------------------------------------------------------------- */
    .ARM.extab :
    {
        . = ALIGN(4);
        *(.ARM.extab* .gnu.linkonce.armextab.*)
        . = ALIGN(4);
    } >FLASH

    .ARM :
    {
        . = ALIGN(4);
        __exidx_start = .;
        *(.ARM.exidx*)
        __exidx_end = .;
        . = ALIGN(4);
    } >FLASH

    /* -----------------------------------------------------------------------
     * .data  — Initialised global/static variables
     * LMA (Load Memory Address) = FLASH (stored here at reset)
     * VMA (Virtual Memory Address) = SRAM (copied here by Reset_Handler)
     * ----------------------------------------------------------------------- */
    _sidata = LOADADDR(.data);  /* Start of .data image in FLASH */

    .data :
    {
        . = ALIGN(4);
        _sdata = .;             /* Start of .data in SRAM */
        *(.data)
        *(.data*)
        . = ALIGN(4);
        _edata = .;             /* End of .data in SRAM */
    } >SRAM AT>FLASH

    /* -----------------------------------------------------------------------
     * .bss  — Uninitialised global/static variables (zero-filled by Reset_Handler)
     * ----------------------------------------------------------------------- */
    .bss :
    {
        . = ALIGN(4);
        _sbss = .;              /* Start of .bss */
        __bss_start__ = _sbss;
        *(.bss)
        *(.bss*)
        *(COMMON)               /* Common symbols from C files */
        . = ALIGN(4);
        _ebss = .;              /* End of .bss */
        __bss_end__ = _ebss;
    } >SRAM

    /* -----------------------------------------------------------------------
     * Stack  — Grows downward from top of SRAM
     * ----------------------------------------------------------------------- */
    ._user_heap_stack :
    {
        . = ALIGN(8);
        PROVIDE(end = .);
        PROVIDE(_end = .);
        . = . + _heap_size;     /* Heap = 0 (no dynamic allocation) */
        . = . + _stack_size;    /* Stack = 4 KB */
        . = ALIGN(8);
    } >SRAM

    /* Final SRAM usage marker */
    _estack = ORIGIN(SRAM) + LENGTH(SRAM);  /* Top of SRAM = initial SP */

    /* -----------------------------------------------------------------------
     * CCM  — Core Coupled Memory (zero-wait-state, DMA cannot access)
     *       Used for time-critical data (e.g., CAN Tx mailbox shadow)
     * ----------------------------------------------------------------------- */
    .ccm_data (NOLOAD) :
    {
        . = ALIGN(4);
        *(.ccm_data)
        . = ALIGN(4);
    } >CCM

    /* Discard debug/note sections that are not needed in firmware image */
    /DISCARD/ :
    {
        libc.a(*)
        libm.a(*)
        libgcc.a(*)
    }

    .ARM.attributes 0 :
    {
        *(.ARM.attributes)
    }
}
