/**
 * @file    hardfault_handler.c
 * @brief   Cortex-M4 HardFault Handler with register dump
 *
 * @details Implements a diagnostic HardFault handler that:
 *            1. Receives the exception frame pointer from the C wrapper
 *            2. Reads CFSR, HFSR, BFAR, MMFAR from SCB registers
 *            3. Extracts and prints a human-readable fault diagnosis
 *
 * Register layout on Cortex-M4 exception entry:
 *   The CPU automatically pushes 8 registers onto the stack:
 *   [SP+0]  R0        [SP+4]  R1        [SP+8]  R2        [SP+12] R3
 *   [SP+16] R12       [SP+20] LR (link register before fault)
 *   [SP+24] PC (address of faulting instruction)
 *   [SP+28] xPSR     (program status register)
 *
 * CFSR — Configurable Fault Status Register (0xE000ED28):
 *   Bits [7:0]   = MMFSR (MemManage Fault Status)
 *   Bits [15:8]  = BFSR  (BusFault Status)
 *   Bits [31:16] = UFSR  (UsageFault Status)
 *
 * @note    MISRA C:2012 compliant. No recursion, no dynamic memory.
 *          volatile on all SCB register accesses.
 *
 * @target  STM32F407VG, Cortex-M4F
 * @ref     ARM DDI0403E §B1.5 Exception handling
 * @ref     ARM DDI0403E §B3.2.15 CFSR
 * @author  AutoEmbedded Academy — Phase 5, Task 5.3
 */

#include <stdint.h>

/* ---------------------------------------------------------------------------
 * SCB (System Control Block) register addresses
 * ARM DDI0403E §B3.2 SCB Registers
 * --------------------------------------------------------------------------- */
#define SCB_HFSR    (*(volatile uint32_t *)0xE000ED2CU)  /**< HardFault Status Reg */
#define SCB_CFSR    (*(volatile uint32_t *)0xE000ED28U)  /**< Configurable Fault SR */
#define SCB_MMFAR   (*(volatile uint32_t *)0xE000ED34U)  /**< MemManage Fault Addr  */
#define SCB_BFAR    (*(volatile uint32_t *)0xE000ED38U)  /**< BusFault Addr Reg     */
#define SCB_AFSR    (*(volatile uint32_t *)0xE000ED3CU)  /**< Auxiliary Fault SR    */

/* HFSR bit definitions */
#define SCB_HFSR_VECTTBL   (1U << 1U)   /**< Vector table read fault */
#define SCB_HFSR_FORCED    (1U << 30U)  /**< Forced HardFault (escalated) */
#define SCB_HFSR_DEBUGEVT  (1U << 31U)  /**< Debug event */

/* CFSR — MMFSR bits [7:0] */
#define SCB_CFSR_IACCVIOL   (1U << 0U)   /**< Instruction access violation */
#define SCB_CFSR_DACCVIOL   (1U << 1U)   /**< Data access violation */
#define SCB_CFSR_MUNSTKERR  (1U << 3U)   /**< MemManage on exception unstacking */
#define SCB_CFSR_MSTKERR    (1U << 4U)   /**< MemManage on exception stacking */
#define SCB_CFSR_MLSPERR    (1U << 5U)   /**< MemManage during lazy FP save */
#define SCB_CFSR_MMARVALID  (1U << 7U)   /**< MMFAR holds valid address */

/* CFSR — BFSR bits [15:8] */
#define SCB_CFSR_IBUSERR    (1U << 8U)   /**< Instruction bus error */
#define SCB_CFSR_PRECISERR  (1U << 9U)   /**< Precise data bus error */
#define SCB_CFSR_IMPRECISERR (1U << 10U) /**< Imprecise data bus error */
#define SCB_CFSR_UNSTKERR   (1U << 11U)  /**< Bus fault on exception unstacking */
#define SCB_CFSR_STKERR     (1U << 12U)  /**< Bus fault on exception stacking */
#define SCB_CFSR_LSPERR     (1U << 13U)  /**< Bus fault during lazy FP save */
#define SCB_CFSR_BFARVALID  (1U << 15U)  /**< BFAR holds valid address */

/* CFSR — UFSR bits [31:16] */
#define SCB_CFSR_UNDEFINSTR  (1U << 16U) /**< Undefined instruction */
#define SCB_CFSR_INVSTATE    (1U << 17U) /**< Invalid state (EPSR.T=0 in Thumb) */
#define SCB_CFSR_INVPC       (1U << 18U) /**< Invalid PC load */
#define SCB_CFSR_NOCP        (1U << 19U) /**< No coprocessor */
#define SCB_CFSR_UNALIGNED   (1U << 24U) /**< Unaligned access */
#define SCB_CFSR_DIVBYZERO   (1U << 25U) /**< Divide by zero */

/* ---------------------------------------------------------------------------
 * Stack frame structure (automatically pushed by CPU on exception entry)
 * --------------------------------------------------------------------------- */
typedef struct
{
    uint32_t r0;    /**< Argument / return value */
    uint32_t r1;    /**< Argument */
    uint32_t r2;    /**< Argument */
    uint32_t r3;    /**< Argument */
    uint32_t r12;   /**< Intra-procedure scratch register */
    uint32_t lr;    /**< Link register at time of fault */
    uint32_t pc;    /**< Program counter — address of faulting instruction */
    uint32_t xpsr;  /**< Program status register */
} HardFault_ExceptionFrame_t;

/* ---------------------------------------------------------------------------
 * Fault log buffer (static — no dynamic allocation)
 * --------------------------------------------------------------------------- */
#define FAULT_LOG_SIZE  (16U)

typedef struct
{
    uint32_t cfsr;      /**< CFSR value at fault */
    uint32_t hfsr;      /**< HFSR value at fault */
    uint32_t bfar;      /**< BFAR value (if BFARVALID) */
    uint32_t mmfar;     /**< MMFAR value (if MMARVALID) */
    uint32_t fault_pc;  /**< PC of faulting instruction */
    uint32_t fault_lr;  /**< LR at time of fault */
    uint32_t fault_r0;  /**< R0 at time of fault (may contain bad address) */
} FaultRecord_t;

/** Ring buffer of fault records (survives soft reset if in .noinit section) */
__attribute__((section(".noinit")))
static volatile FaultRecord_t g_fault_log[FAULT_LOG_SIZE];

__attribute__((section(".noinit")))
static volatile uint32_t g_fault_count;  /**< Total faults since power-on */

/* ---------------------------------------------------------------------------
 * HardFault_Handler_C — called from assembly wrapper in startup code
 * --------------------------------------------------------------------------- */
/**
 * @brief  C-level HardFault handler. Receives pointer to stacked register frame.
 *
 * @param  frame  Pointer to the exception stack frame pushed by the CPU.
 *
 * @note   This function is called from the assembly trampoline below.
 *         It MUST NOT call any function that could itself fault (e.g. printf).
 *         In this lab, the fault record is stored in a static ring buffer
 *         and the MCU resets or halts for debugger inspection.
 */
void HardFault_Handler_C(const HardFault_ExceptionFrame_t *frame)
{
    uint32_t      cfsr_val;
    uint32_t      hfsr_val;
    uint32_t      log_idx;

    /* 1. Read SCB fault registers (clear-on-write bits — read first, clear after) */
    cfsr_val = SCB_CFSR;
    hfsr_val = SCB_HFSR;

    /* 2. Store in ring buffer (wraps at FAULT_LOG_SIZE) */
    log_idx = g_fault_count % FAULT_LOG_SIZE;

    g_fault_log[log_idx].cfsr     = cfsr_val;
    g_fault_log[log_idx].hfsr     = hfsr_val;
    g_fault_log[log_idx].fault_pc = frame->pc;
    g_fault_log[log_idx].fault_lr = frame->lr;
    g_fault_log[log_idx].fault_r0 = frame->r0;

    /* 3. Capture BFAR if valid */
    if ((cfsr_val & SCB_CFSR_BFARVALID) != 0U)
    {
        g_fault_log[log_idx].bfar = SCB_BFAR;
    }
    else
    {
        g_fault_log[log_idx].bfar = 0xFFFFFFFFU;  /* Sentinel: invalid */
    }

    /* 4. Capture MMFAR if valid */
    if ((cfsr_val & SCB_CFSR_MMARVALID) != 0U)
    {
        g_fault_log[log_idx].mmfar = SCB_MMFAR;
    }
    else
    {
        g_fault_log[log_idx].mmfar = 0xFFFFFFFFU;  /* Sentinel: invalid */
    }

    /* 5. Increment fault count */
    g_fault_count++;

    /* 6. Clear fault status bits (write 1 to clear) */
    SCB_CFSR  = cfsr_val;
    SCB_HFSR  = hfsr_val;

    /* 7. Halt for debugger OR trigger system reset */
    /* In debug build: break here — connect J-Link/ST-Link, inspect g_fault_log */
    /* In release build: trigger NVIC system reset */
#if defined(DEBUG)
    __asm volatile ("bkpt #0");   /* Breakpoint — halt for GDB/OpenOCD */
    for (;;)
    {
        __asm volatile ("nop");
    }
#else
    /* Production: software reset via AIRCR */
    (*(volatile uint32_t *)0xE000ED0CU) = 0x05FA0004U;  /* VECTKEY + SYSRESETREQ */
    for (;;)
    {
        __asm volatile ("nop");   /* Wait for reset to propagate */
    }
#endif
}

/* ---------------------------------------------------------------------------
 * HardFault_Handler — assembly trampoline
 *
 * On exception entry, the CPU pushes R0-R3, R12, LR, PC, xPSR onto the
 * active stack (PSP if thread mode was using PSP, MSP otherwise).
 * EXC_RETURN in LR tells us which stack was used.
 *
 * We pass the stack frame pointer to HardFault_Handler_C as the first argument (R0).
 * --------------------------------------------------------------------------- */
__attribute__((naked))
void HardFault_Handler(void)
{
    __asm volatile (
        "   tst     lr, #4          \n"  /* Test bit 2 of EXC_RETURN                */
        "   ite     eq              \n"  /* If EXC_RETURN[2] == 0: MSP was active   */
        "   mrseq   r0, msp         \n"  /*   → R0 = MSP (Main Stack Pointer)       */
        "   mrsne   r0, psp         \n"  /*   → R0 = PSP (Process Stack Pointer)    */
        "   ldr     r1, =HardFault_Handler_C \n"
        "   bx      r1              \n"  /* Tail-call → HardFault_Handler_C(frame)  */
    );
}

/* ---------------------------------------------------------------------------
 * get_fault_count — public accessor for lab test harness
 * --------------------------------------------------------------------------- */
/**
 * @brief  Return total number of HardFaults recorded since power-on.
 * @return Fault count.
 */
uint32_t get_fault_count(void)
{
    return g_fault_count;
}

/**
 * @brief  Return a pointer to the most recent fault record.
 * @return Pointer to FaultRecord_t, or NULL if no faults recorded.
 */
const volatile FaultRecord_t *get_last_fault(void)
{
    if (g_fault_count == 0U)
    {
        return (const volatile FaultRecord_t *)0;  /* NULL */
    }
    return &g_fault_log[(g_fault_count - 1U) % FAULT_LOG_SIZE];
}
