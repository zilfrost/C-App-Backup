/**
 * @file    can_loopback_lab.c
 * @brief   Lab 2 — CAN 2.0A Loopback Self-Test (STM32F407 bxCAN)
 *
 * @details Demonstrates CAN peripheral operation in internal loopback mode:
 *            - Initialise bxCAN for 500 Kbps with loopback enabled
 *            - Transmit a standard 8-byte test frame (ID = 0x123)
 *            - Receive the loopbacked frame from RX FIFO0
 *            - Verify payload byte-by-byte
 *            - Signal PASS / FAIL via LED (PA5)
 *
 * @note    In loopback mode, the CAN controller receives its own TX frame
 *          without needing a second node or a physical CAN bus.
 *          This mode is mandatory for bring-up and self-test (ISO 16845).
 *
 * @note    Learning objectives:
 *            1. Understand bxCAN TX mailbox arbitration
 *            2. Understand filter bank configuration (pass-all)
 *            3. Understand standard vs extended frame format
 *            4. Understand loopback vs normal vs silent modes
 *            5. Understand DLC and byte packing in TDLR/TDHR
 *
 * @note    MISRA C:2012 compliant. No recursion, no dynamic memory.
 *
 * @target  STM32F407VG, CAN1 (PA11=RX, PA12=TX, AF9)
 * @author  AutoEmbedded Academy — Phase 5, Task 5.1
 */

#include <stdint.h>
#include "can_driver.h"
#include "gpio_driver.h"

/* ---------------------------------------------------------------------------
 * Test frame parameters
 * --------------------------------------------------------------------------- */
#define TEST_FRAME_ID   (0x123U)   /**< Standard CAN ID for the test frame */
#define TEST_FRAME_DLC  (8U)       /**< Full 8-byte payload */

/** Known test payload */
static const uint8_t TEST_PAYLOAD[TEST_FRAME_DLC] =
{
    0xDE, 0xAD, 0xBE, 0xEF,
    0xCA, 0xFE, 0xBA, 0xBE
};

/* ---------------------------------------------------------------------------
 * SysTick — simple delay (reused from led_blink_lab pattern)
 * --------------------------------------------------------------------------- */
#define SYSTICK_CTRL    (*(volatile uint32_t *)0xE000E010U)
#define SYSTICK_LOAD    (*(volatile uint32_t *)0xE000E014U)
#define SYSTICK_VAL     (*(volatile uint32_t *)0xE000E018U)
#define SYSTICK_COUNTFLAG (1U << 16U)

/**
 * @brief  Blocking delay in milliseconds using SysTick.
 * @param  ms  Delay in milliseconds (max ~100 ms per call for 24-bit SysTick).
 *
 * @note   Each call reloads and polls SysTick independently.
 *         Not suitable for real-time applications — use this only in lab/test code.
 */
static void delay_ms(uint32_t ms)
{
    uint32_t i;

    for (i = 0U; i < ms; i++)
    {
        /* 1 ms at 168 MHz: LOAD = 167,999 */
        SYSTICK_VAL  = 0U;
        SYSTICK_LOAD = 167999U;
        SYSTICK_CTRL = (1U << 2U) | (1U << 0U);   /* Processor clock, start, no interrupt */

        /* Poll COUNTFLAG — set when counter reaches 0 */
        while ((SYSTICK_CTRL & SYSTICK_COUNTFLAG) == 0U)
        {
            /* Busy wait */
        }
        SYSTICK_CTRL = 0U;   /* Stop SysTick */
    }
}

/* ---------------------------------------------------------------------------
 * LED signalling helpers
 * --------------------------------------------------------------------------- */
static void led_init(void)
{
    GPIO_Config_t cfg;
    cfg.port     = GPIO_PORT_A;
    cfg.pin      = 5U;
    cfg.mode     = GPIO_MODE_OUTPUT;
    cfg.otype    = GPIO_OTYPE_PUSH_PULL;
    cfg.speed    = GPIO_SPEED_LOW;
    cfg.pull     = GPIO_PULL_NONE;
    cfg.alt_func = 0U;
    GPIO_Init(&cfg);
    GPIO_ResetPin(GPIO_PORT_A, 5U);
}

/** PASS: LED on steady */
static void led_pass(void)
{
    GPIO_SetPin(GPIO_PORT_A, 5U);
}

/** FAIL: LED blinks rapidly (200 ms period) — infinite */
static void led_fail(void)
{
    for (;;)
    {
        GPIO_TogglePin(GPIO_PORT_A, 5U);
        delay_ms(200U);
    }
}

/* ---------------------------------------------------------------------------
 * main — Lab 2 entry point
 * --------------------------------------------------------------------------- */
/**
 * @brief  CAN loopback self-test application.
 *
 * Exercise questions (answer in lab worksheet):
 *   Q1. What register bit enables loopback mode in bxCAN? (BTR[30])
 *   Q2. What is the calculated bit time at 42 MHz APB1, BRP=6, BS1=11, BS2=2?
 *   Q3. What filter bank FR1/FR2 = 0x00000000 means? (accept all frames)
 *   Q4. Why must TXRQ be set AFTER loading TIR, TDTR, TDLR, TDHR?
 *   Q5. What is the maximum time between TXRQ and RFOM0 in loopback mode?
 */
int main(void)
{
    CAN_Frame_t     tx_frame;
    CAN_Frame_t     rx_frame;
    CAN_TxStatus_t  tx_status;
    CAN_RxStatus_t  rx_status;
    uint32_t        timeout_ms;
    uint8_t         match;
    uint8_t         i;

    /* 1. Initialise LED */
    led_init();

    /* 2. Initialise CAN1 in loopback mode (loopback = 1) */
    CAN_Init(1U);

    /* 3. Build test frame */
    tx_frame.id  = TEST_FRAME_ID;
    tx_frame.dlc = TEST_FRAME_DLC;
    for (i = 0U; i < TEST_FRAME_DLC; i++)
    {
        tx_frame.data[i] = TEST_PAYLOAD[i];
    }

    /* 4. Transmit frame */
    tx_status = CAN_Transmit(&tx_frame);
    if (tx_status != CAN_TX_OK)
    {
        led_fail();   /* Should not reach here — mailboxes are empty at startup */
    }

    /* 5. Wait for loopback frame to appear in RX FIFO0 (timeout 10 ms) */
    timeout_ms = 10U;
    while ((CAN_RxPending() == 0U) && (timeout_ms > 0U))
    {
        delay_ms(1U);
        timeout_ms--;
    }

    if (timeout_ms == 0U)
    {
        led_fail();   /* Timeout — CAN loopback failed */
    }

    /* 6. Receive the loopbacked frame */
    rx_status = CAN_Receive(&rx_frame);
    if (rx_status != CAN_RX_OK)
    {
        led_fail();
    }

    /* 7. Verify ID and DLC */
    if ((rx_frame.id != TEST_FRAME_ID) || (rx_frame.dlc != TEST_FRAME_DLC))
    {
        led_fail();
    }

    /* 8. Verify payload byte-by-byte */
    match = 1U;
    for (i = 0U; i < TEST_FRAME_DLC; i++)
    {
        if (rx_frame.data[i] != TEST_PAYLOAD[i])
        {
            match = 0U;
        }
    }

    if (match == 0U)
    {
        led_fail();
    }

    /* 9. PASS — LED on, idle loop */
    led_pass();

    for (;;)
    {
        __asm volatile ("nop");
    }

    /* Unreachable */
    return 0;
}
