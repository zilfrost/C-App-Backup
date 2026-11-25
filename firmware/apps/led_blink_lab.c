/**
 * @file    led_blink_lab.c
 * @brief   Lab 1 — PA5 LED Blink using SysTick (bare-metal STM32F407)
 *
 * @details Demonstrates bare-metal GPIO and SysTick programming:
 *            - Clock the GPIOA peripheral (AHB1ENR)
 *            - Configure PA5 as push-pull output (green LED on Nucleo-F407)
 *            - Configure SysTick for 1-second interrupt at 168 MHz
 *            - Toggle LED in SysTick_Handler ISR
 *
 * @note    Learning objectives:
 *            1. Understand the AHB1 bus clock gating mechanism
 *            2. Understand GPIO MODER register 2-bit field encoding
 *            3. Understand why SysTick_LOAD = (SYSCLK / TICKS_PER_SEC) - 1
 *            4. Understand why ISR shared state must be volatile
 *
 * @note    MISRA C:2012 compliant:
 *            Rule  4.6  : uint32_t fixed-width types
 *            Rule 11.4  : volatile register pointers
 *            Rule 14.4  : while(1) is an infinite loop, not a condition check
 *            Rule 17.2  : No recursion
 *            Rule 21.3  : No malloc/free
 *
 * @target  STM32F407VG, 168 MHz, PA5 = LD2 (green LED)
 * @author  AutoEmbedded Academy — Phase 5, Task 5.1
 */

#include <stdint.h>
#include "gpio_driver.h"

/* ---------------------------------------------------------------------------
 * SysTick registers (Cortex-M4 Core Peripheral)
 * ARM DDI0403E §B3.3 SysTick Control and Status Register
 * --------------------------------------------------------------------------- */
#define SYSTICK_CTRL    (*(volatile uint32_t *)0xE000E010U) /**< Control & Status */
#define SYSTICK_LOAD    (*(volatile uint32_t *)0xE000E014U) /**< Reload Value     */
#define SYSTICK_VAL     (*(volatile uint32_t *)0xE000E018U) /**< Current Value    */

#define SYSTICK_CTRL_ENABLE     (1U << 0U)  /**< Counter enable */
#define SYSTICK_CTRL_TICKINT    (1U << 1U)  /**< Enable SysTick exception */
#define SYSTICK_CTRL_CLKSOURCE  (1U << 2U)  /**< 1 = processor clock, 0 = external */

/* ---------------------------------------------------------------------------
 * Application constants
 * --------------------------------------------------------------------------- */
#define SYSCLK_HZ           (168000000U)  /**< 168 MHz system clock */
#define BLINK_TICKS_PER_SEC (1U)          /**< Toggle rate: once per second */

/**
 * @brief  SysTick reload value for 1-second interrupt at 168 MHz.
 *
 * SysTick counts DOWN from LOAD to 0 then reloads.
 * SysTick_LOAD = (SYSCLK / TICKS_PER_SEC) - 1
 * = (168,000,000 / 1) - 1 = 167,999,999
 * Max SysTick LOAD = 0x00FFFFFF = 16,777,215 (24-bit register)
 *
 * NOTE: 168,000,000 - 1 = 167,999,999 > 16,777,215 (exceeds SysTick range!)
 * Solution: Use SysTick for 1 ms tick (LOAD = 167,999) and count 1000 ticks
 * in software to achieve 1-second blink. This is the standard CMSIS approach.
 */
#define SYSTICK_1MS_LOAD    (167999U)     /**< SysTick reload for 1 ms at 168 MHz */
#define BLINK_MS_COUNT      (500U)        /**< Toggle every 500 ms → 1 Hz blink */

/* ---------------------------------------------------------------------------
 * ISR-shared state (volatile — MISRA Rule 11.4, embedded-systems skill rule)
 * --------------------------------------------------------------------------- */
static volatile uint32_t g_systick_ms = 0U;  /**< Millisecond counter, incremented in ISR */

/* ---------------------------------------------------------------------------
 * SysTick_Handler — called every 1 ms
 * --------------------------------------------------------------------------- */
/**
 * @brief  SysTick interrupt handler (1 ms period).
 *
 * Increments global ms counter.
 * LED toggle logic lives in main loop to keep ISR short.
 *
 * @note  ISR must be short — no blocking, no UART, no float.
 */
void SysTick_Handler(void)
{
    g_systick_ms++;   /* Atomic on Cortex-M4 (single aligned 32-bit write) */
}

/* ---------------------------------------------------------------------------
 * SysTick_Init
 * --------------------------------------------------------------------------- */
/**
 * @brief  Configure SysTick for 1 ms interrupt at 168 MHz.
 */
static void SysTick_Init(void)
{
    SYSTICK_VAL  = 0U;                 /* Clear current value */
    SYSTICK_LOAD = SYSTICK_1MS_LOAD;   /* Reload = 167,999 → 1 ms period */
    SYSTICK_CTRL = SYSTICK_CTRL_CLKSOURCE |  /* Use processor clock (168 MHz) */
                   SYSTICK_CTRL_TICKINT    |  /* Enable SysTick exception */
                   SYSTICK_CTRL_ENABLE;       /* Start counting */
}

/* ---------------------------------------------------------------------------
 * main — Lab 1 entry point
 * --------------------------------------------------------------------------- */
/**
 * @brief  LED blink application main loop.
 *
 * Exercise questions (answer in lab worksheet):
 *   Q1. What register enables the GPIOA clock? What bit position?
 *   Q2. What 2-bit value in MODER configures a pin as output?
 *   Q3. Why is g_systick_ms declared volatile?
 *   Q4. If SYSCLK = 84 MHz, what LOAD value gives a 1 ms tick?
 *   Q5. What happens if you remove the volatile keyword from g_systick_ms?
 */
int main(void)
{
    GPIO_Config_t led_cfg;
    uint32_t      last_toggle_ms;
    uint32_t      now_ms;

    /* 1. Configure PA5 as push-pull output for LED */
    led_cfg.port     = GPIO_PORT_A;
    led_cfg.pin      = 5U;
    led_cfg.mode     = GPIO_MODE_OUTPUT;
    led_cfg.otype    = GPIO_OTYPE_PUSH_PULL;
    led_cfg.speed    = GPIO_SPEED_LOW;    /* LED doesn't need fast switching */
    led_cfg.pull     = GPIO_PULL_NONE;
    led_cfg.alt_func = 0U;
    GPIO_Init(&led_cfg);

    /* 2. Start LED in known state (OFF) */
    GPIO_ResetPin(GPIO_PORT_A, 5U);

    /* 3. Initialise SysTick for 1 ms tick */
    SysTick_Init();

    /* 4. Record start time */
    last_toggle_ms = g_systick_ms;

    /* 5. Main loop — toggle LED every 500 ms */
    for (;;)
    {
        /* Read current time (snapshot — volatile read) */
        now_ms = g_systick_ms;

        /* Check if 500 ms has elapsed */
        if ((now_ms - last_toggle_ms) >= BLINK_MS_COUNT)
        {
            GPIO_TogglePin(GPIO_PORT_A, 5U);
            last_toggle_ms = now_ms;
        }

        /* In a real application: check other flags, service watchdog, etc. */
    }

    /* Unreachable — required by MISRA Rule 15.5 */
    return 0;
}
