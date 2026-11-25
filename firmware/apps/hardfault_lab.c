/**
 * @file    hardfault_lab.c
 * @brief   Lab 3 — HardFault Diagnosis Lab (Intentional Fault Scenarios)
 *
 * @details This lab demonstrates three intentional fault scenarios on the
 *          Cortex-M4F. Each scenario is selected by a DIP switch (PA0–PA1)
 *          or by modifying the LAB_SCENARIO compile-time constant.
 *
 * SCENARIO 1 — Null Pointer Dereference (UsageFault / BusFault PRECISERR)
 *   Write to address 0x00000000. On Cortex-M4, address 0 is in the code
 *   region. If the MPU is not configured, this triggers a BusFault (PRECISERR
 *   set, BFARVALID=1, BFAR=0x00000000).
 *
 *   CFSR expected:
 *     BFSR.PRECISERR = 1  (bit 9)
 *     BFSR.BFARVALID = 1  (bit 15)
 *     BFAR = 0x00000000
 *
 * SCENARIO 2 — Unaligned Word Access (UsageFault UNALIGNED)
 *   Read a uint32_t from an odd address. The Cortex-M4 by default traps
 *   unaligned word accesses (DIV_0_TRP and UNALIGN_TRP in CCR set by
 *   CMSIS startup).
 *
 *   CFSR expected:
 *     UFSR.UNALIGNED = 1  (bit 24)
 *
 * SCENARIO 3 — Stack Overflow (MemManage or BusFault STKERR)
 *   Infinite recursion fills the stack. When SP goes below SRAM start,
 *   the CPU attempts to push onto invalid memory and triggers MemManage/BusFault.
 *
 *   CFSR expected:
 *     BFSR.STKERR = 1  (bit 12) — stack push into invalid address
 *
 * @note    Teaching note: The HardFault handler in hardfault_handler.c records
 *          CFSR, BFAR, MMFAR, and the faulting PC in g_fault_log[]. Students
 *          use a debugger (GDB + OpenOCD / ST-Link) to inspect the log and
 *          correlate the PC to the source line that caused the fault.
 *
 * @note    MISRA C:2012 — INTENTIONAL DEVIATIONS (documented here):
 *            Deviation 11.3: Casting integer to pointer — INTENTIONAL for lab fault injection
 *            Deviation 17.2: Recursion in scenario_stack_overflow — INTENTIONAL for demonstration
 *
 * @target  STM32F407VG
 * @author  AutoEmbedded Academy — Phase 5, Task 5.3
 */

#include <stdint.h>
#include "gpio_driver.h"

/* ---------------------------------------------------------------------------
 * Lab scenario selector
 * Change LAB_SCENARIO to 1, 2, or 3 to select the fault type.
 * In a hardware lab, this would be driven by PA0-PA1 DIP switches.
 * --------------------------------------------------------------------------- */
#ifndef LAB_SCENARIO
#define LAB_SCENARIO (1U)
#endif

/* ---------------------------------------------------------------------------
 * SysTick delay (copied from can_loopback_lab — avoids shared library dependency)
 * --------------------------------------------------------------------------- */
#define SYSTICK_CTRL_REG  (*(volatile uint32_t *)0xE000E010U)
#define SYSTICK_LOAD_REG  (*(volatile uint32_t *)0xE000E014U)
#define SYSTICK_VAL_REG   (*(volatile uint32_t *)0xE000E018U)
#define SYSTICK_COUNTFLAG (1U << 16U)

static void delay_ms_lab(uint32_t ms)
{
    uint32_t i;
    for (i = 0U; i < ms; i++)
    {
        SYSTICK_VAL_REG  = 0U;
        SYSTICK_LOAD_REG = 167999U;
        SYSTICK_CTRL_REG = (1U << 2U) | (1U << 0U);
        while ((SYSTICK_CTRL_REG & SYSTICK_COUNTFLAG) == 0U)
        {
        }
        SYSTICK_CTRL_REG = 0U;
    }
}

/* ---------------------------------------------------------------------------
 * CCR — Configuration and Control Register (enables trapping)
 * ARM DDI0403E §B3.2.8
 * --------------------------------------------------------------------------- */
#define SCB_CCR         (*(volatile uint32_t *)0xE000ED14U)
#define SCB_CCR_UNALIGN_TRP  (1U << 3U)   /**< Trap on unaligned access */
#define SCB_CCR_DIV_0_TRP    (1U << 4U)   /**< Trap on divide-by-zero */

/* ---------------------------------------------------------------------------
 * Scenario 1: Null pointer dereference
 * --------------------------------------------------------------------------- */
/**
 * @brief  Trigger a BusFault by writing to address 0x00000000.
 *
 * @note   MISRA Deviation 11.3: Cast of integer literal to pointer — intentional
 *         fault injection for educational demonstration. In production code,
 *         no such cast should exist.
 *
 * @note   The compiler may optimise away a null dereference if it detects
 *         undefined behaviour at compile time. The volatile cast prevents this.
 */
static void scenario_null_deref(void)
{
    /* cppcheck-suppress nullPointer */
    /* MISRA Deviation 11.3 — intentional fault injection */
    volatile uint32_t *p_null = (volatile uint32_t *)0x00000000U;
    *p_null = 0xDEADBEEFU;   /* This write will fault */
}

/* ---------------------------------------------------------------------------
 * Scenario 2: Unaligned word access
 * --------------------------------------------------------------------------- */
static uint8_t s_buffer[8U] = { 0x11U, 0x22U, 0x33U, 0x44U, 0x55U, 0x66U, 0x77U, 0x88U };

/**
 * @brief  Trigger a UsageFault by reading a uint32_t from an odd (misaligned) address.
 *
 * @note   MISRA Deviation 11.3: Pointer arithmetic to create misaligned pointer — intentional.
 */
static void scenario_unaligned_access(void)
{
    /* Enable unaligned trap in CCR (may already be set by CMSIS) */
    SCB_CCR |= SCB_CCR_UNALIGN_TRP;

    /* Create a misaligned uint32_t pointer by adding 1 to a byte pointer */
    /* MISRA Deviation 11.3 */
    volatile uint32_t *p_misaligned = (volatile uint32_t *)(void *)(&s_buffer[1U]);
    volatile uint32_t val;
    val = *p_misaligned;   /* Unaligned 32-bit read → UsageFault UNALIGNED */
    (void)val;
}

/* ---------------------------------------------------------------------------
 * Scenario 3: Stack overflow via infinite recursion
 * --------------------------------------------------------------------------- */
/**
 * @brief  Intentional infinite recursion to overflow the stack.
 *
 * @note   MISRA Deviation 17.2: Recursion is FORBIDDEN in MISRA C:2012.
 *         This exists ONLY as an educational demonstration of stack overflow.
 *         NEVER use recursion in production firmware.
 *
 * @note   The __attribute__((noinline)) prevents the compiler from inlining
 *         or tail-call optimising the recursive call, ensuring each call
 *         actually consumes stack space.
 */
__attribute__((noinline))
static void scenario_stack_overflow(uint32_t depth)
{
    /* Allocate a local array to consume stack faster */
    volatile uint8_t  local_buf[64U];
    uint32_t          i;

    for (i = 0U; i < 64U; i++)
    {
        local_buf[i] = (uint8_t)depth;
    }

    /* MISRA Deviation 17.2 — intentional recursion for educational demonstration */
    scenario_stack_overflow(depth + 1U);  /* Infinite recursion → stack overflow */
}

/* ---------------------------------------------------------------------------
 * main — Lab 3 entry point
 * --------------------------------------------------------------------------- */
/**
 * @brief  HardFault lab application.
 *
 * Exercise questions (answer in lab worksheet):
 *   Q1. For Scenario 1: What is the value of CFSR after the fault?
 *       Which bits are set? What does BFARVALID=1 mean?
 *   Q2. For Scenario 2: Why does the CPU fault on a misaligned access?
 *       Which CCR bit enables this trap? What is the UFSR value?
 *   Q3. For Scenario 3: What is the value of SP when HardFault fires?
 *       Is it below 0x20000000? What does STKERR mean?
 *   Q4. What is the difference between a precise and imprecise bus fault?
 *   Q5. How does the naked HardFault_Handler assembly determine whether
 *       the MSP or PSP was active? What does EXC_RETURN[2] indicate?
 */
int main(void)
{
    GPIO_Config_t led_cfg;

    /* Initialise LED on PA5 to show "about to fault" */
    led_cfg.port     = GPIO_PORT_A;
    led_cfg.pin      = 5U;
    led_cfg.mode     = GPIO_MODE_OUTPUT;
    led_cfg.otype    = GPIO_OTYPE_PUSH_PULL;
    led_cfg.speed    = GPIO_SPEED_LOW;
    led_cfg.pull     = GPIO_PULL_NONE;
    led_cfg.alt_func = 0U;
    GPIO_Init(&led_cfg);

    /* LED on = scenario running */
    GPIO_SetPin(GPIO_PORT_A, 5U);

    /* Wait so debugger can connect before triggering the fault */
    delay_ms_lab(2000U);

    /* Trigger the selected fault scenario */
#if LAB_SCENARIO == 1U
    scenario_null_deref();
#elif LAB_SCENARIO == 2U
    scenario_unaligned_access();
#elif LAB_SCENARIO == 3U
    scenario_stack_overflow(0U);
#else
#error "LAB_SCENARIO must be 1, 2, or 3"
#endif

    /* Should never reach here — HardFault handler halts or resets */
    for (;;)
    {
        __asm volatile ("nop");
    }

    return 0;
}
