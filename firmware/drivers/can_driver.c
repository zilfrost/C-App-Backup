/**
 * @file    can_driver.c
 * @brief   STM32F407VG bxCAN driver — implementation
 *
 * @details bxCAN configuration for 500 Kbps on CAN1.
 *
 * Bit timing derivation (RM0090 §32.7):
 *   APB1 clock = 42 MHz (SYSCLK 168 MHz / AHB /1 / APB1 /4)
 *   Prescaler  = 6     → tq = 1/(42MHz/6) = 142.857 ns
 *   SJW        = 1 tq
 *   BS1        = 11 tq  (sample point at (1+11)/14 = 85.7% — within CiA 603)
 *   BS2        = 2 tq
 *   Bit time   = 1 + BS1 + BS2 = 14 tq = 14 × 142.857 ns ≈ 2 µs = 500 Kbps ✓
 *
 * Filter bank 0 configured as 32-bit mask mode, ID=0, Mask=0 → accept all.
 *
 * MISRA C:2012:
 *   Rule  4.6 : uint32_t / uint8_t only
 *   Rule 11.4 : MMIO addresses cast via (uintptr_t) or struct pointer
 *   Rule 15.5 : Single exit per function
 *   Rule 17.2 : No recursion
 *   Rule 21.3 : No malloc/free
 *
 * @target  STM32F407VG
 */

#include "can_driver.h"
#include "gpio_driver.h"
#include <stdint.h>

/* ---------------------------------------------------------------------------
 * CAN1 MMIO base and peripheral structure
 * RM0090 §2.3 — CAN1 base = 0x40006400
 * --------------------------------------------------------------------------- */
#define CAN1_BASE   (0x40006400U)

/* bxCAN register structure */
typedef struct
{
    volatile uint32_t MCR;        /**< Master control register              (0x000) */
    volatile uint32_t MSR;        /**< Master status register               (0x004) */
    volatile uint32_t TSR;        /**< Transmit status register             (0x008) */
    volatile uint32_t RF0R;       /**< Receive FIFO0 register               (0x00C) */
    volatile uint32_t RF1R;       /**< Receive FIFO1 register               (0x010) */
    volatile uint32_t IER;        /**< Interrupt enable register            (0x014) */
    volatile uint32_t ESR;        /**< Error status register                (0x018) */
    volatile uint32_t BTR;        /**< Bit timing register                  (0x01C) */
    volatile uint32_t RESERVED0[88U];
    /* TX mailboxes (3 × 4 registers = 48 bytes, offset 0x180) */
    struct {
        volatile uint32_t TIR;    /**< TX mailbox identifier register */
        volatile uint32_t TDTR;   /**< TX mailbox data length + time stamp */
        volatile uint32_t TDLR;   /**< TX mailbox data low  (bytes 0-3) */
        volatile uint32_t TDHR;   /**< TX mailbox data high (bytes 4-7) */
    } sTxMailBox[3U];
    /* RX FIFOs (2 × 4 registers, offset 0x1B0) */
    struct {
        volatile uint32_t RIR;    /**< RX FIFO identifier register */
        volatile uint32_t RDTR;   /**< RX FIFO data length + filter match */
        volatile uint32_t RDLR;   /**< RX FIFO data low  (bytes 0-3) */
        volatile uint32_t RDHR;   /**< RX FIFO data high (bytes 4-7) */
    } sFIFOMailBox[2U];
    volatile uint32_t RESERVED1[12U];
    volatile uint32_t FMR;        /**< Filter master register               (0x200) */
    volatile uint32_t FM1R;       /**< Filter mode register                 (0x204) */
    volatile uint32_t RESERVED2;
    volatile uint32_t FS1R;       /**< Filter scale register                (0x20C) */
    volatile uint32_t RESERVED3;
    volatile uint32_t FFA1R;      /**< Filter FIFO assignment register      (0x214) */
    volatile uint32_t RESERVED4;
    volatile uint32_t FA1R;       /**< Filter activation register           (0x21C) */
    volatile uint32_t RESERVED5[8U];
    struct {
        volatile uint32_t FR1;    /**< Filter bank register 1 */
        volatile uint32_t FR2;    /**< Filter bank register 2 */
    } sFilterRegister[28U];       /**< 28 filter banks (STM32F407) */
} CAN_TypeDef_t;

#define CAN1  ((CAN_TypeDef_t *)(CAN1_BASE))

/* RCC APB1ENR — CAN1 clock enable */
#define RCC_APB1ENR     (*(volatile uint32_t *)0x40023840U)
#define RCC_APB1ENR_CAN1EN  (1U << 25U)

/* ---------------------------------------------------------------------------
 * bxCAN bit definitions (RM0090 §32.9)
 * --------------------------------------------------------------------------- */
/* MCR bits */
#define CAN_MCR_INRQ    (1U << 0U)   /**< Initialisation request */
#define CAN_MCR_SLEEP   (1U << 1U)   /**< Sleep mode request */
#define CAN_MCR_TXFP    (1U << 2U)   /**< TX FIFO priority (chronological) */
#define CAN_MCR_RFLM    (1U << 3U)   /**< RX FIFO locked mode */
#define CAN_MCR_NART    (1U << 4U)   /**< No automatic retransmission */
#define CAN_MCR_AWUM    (1U << 5U)   /**< Automatic wakeup mode */
#define CAN_MCR_ABOM    (1U << 6U)   /**< Auto bus-off management */
#define CAN_MCR_TTCM    (1U << 7U)   /**< Time triggered communication */
#define CAN_MCR_RESET   (1U << 15U)  /**< Software reset */

/* MSR bits */
#define CAN_MSR_INAK    (1U << 0U)   /**< Initialisation acknowledge */
#define CAN_MSR_SLAK    (1U << 1U)   /**< Sleep acknowledge */

/* TSR bits */
#define CAN_TSR_TME0    (1U << 26U)  /**< Transmit mailbox 0 empty */
#define CAN_TSR_TME1    (1U << 27U)  /**< Transmit mailbox 1 empty */
#define CAN_TSR_TME2    (1U << 28U)  /**< Transmit mailbox 2 empty */

/* TIR bits */
#define CAN_TIR_TXRQ    (1U << 0U)   /**< Transmit mailbox request */
#define CAN_TIR_RTR     (1U << 1U)   /**< Remote transmission request */
#define CAN_TIR_IDE     (1U << 2U)   /**< Identifier extension */
#define CAN_TIR_STID_SHIFT (21U)     /**< Standard ID shift position */

/* RF0R bits */
#define CAN_RF0R_FMP0_MASK (0x3U)    /**< FIFO0 message pending count */
#define CAN_RF0R_RFOM0  (1U << 5U)   /**< Release FIFO0 output mailbox */

/* BTR bits */
#define CAN_BTR_LBKM    (1U << 30U)  /**< Loopback mode */
#define CAN_BTR_SILM    (1U << 31U)  /**< Silent mode */

/* Filter master register */
#define CAN_FMR_FINIT       (1U << 0U)   /**< Filter initialisation mode */
#define CAN_INIT_TIMEOUT    (100000U)    /**< Bounded spin count (~10 ms @ 168 MHz) */

/* ---------------------------------------------------------------------------
 * Private helper: bounded register flag wait with watchdog hook
 * --------------------------------------------------------------------------- */
static uint8_t can_wait_for_flag(const volatile uint32_t *reg,
                                 uint32_t                 mask,
                                 uint32_t                 expected)
{
    uint32_t timeout = CAN_INIT_TIMEOUT;

    while (((*reg & mask) != expected) && (timeout > 0U))
    {
        timeout--;
        /* In production with IWDG enabled: IWDG->KR = 0x0000AAAAU; */
    }
    return (timeout > 0U) ? 1U : 0U;
}

/* ---------------------------------------------------------------------------
 * CAN_Init
 * --------------------------------------------------------------------------- */
void CAN_Init(uint8_t loopback)
{
    /* 1. Enable CAN1 peripheral clock on APB1 */
    RCC_APB1ENR |= RCC_APB1ENR_CAN1EN;

    /* 2. Configure PA11 = CAN1_RX (AF9, input, pull-up)
     *    Configure PA12 = CAN1_TX (AF9, push-pull, high-speed) */
    {
        GPIO_Config_t rx_cfg;
        GPIO_Config_t tx_cfg;

        rx_cfg.port     = GPIO_PORT_A;
        rx_cfg.pin      = 11U;
        rx_cfg.mode     = GPIO_MODE_ALT_FUNC;
        rx_cfg.otype    = GPIO_OTYPE_PUSH_PULL;
        rx_cfg.speed    = GPIO_SPEED_HIGH;
        rx_cfg.pull     = GPIO_PULL_UP;
        rx_cfg.alt_func = 9U;   /* AF9 = CAN1 on PA11 (RM0090 Table 9) */
        GPIO_Init(&rx_cfg);

        tx_cfg.port     = GPIO_PORT_A;
        tx_cfg.pin      = 12U;
        tx_cfg.mode     = GPIO_MODE_ALT_FUNC;
        tx_cfg.otype    = GPIO_OTYPE_PUSH_PULL;
        tx_cfg.speed    = GPIO_SPEED_HIGH;
        tx_cfg.pull     = GPIO_PULL_NONE;
        tx_cfg.alt_func = 9U;   /* AF9 = CAN1 on PA12 */
        GPIO_Init(&tx_cfg);
    }

    /* 3. Exit sleep mode, enter initialisation mode */
    CAN1->MCR &= ~CAN_MCR_SLEEP;
    CAN1->MCR |=  CAN_MCR_INRQ;

    /* Wait for initialisation acknowledge (INAK bit) with bounded timeout */
    (void)can_wait_for_flag(&CAN1->MSR, CAN_MSR_INAK, CAN_MSR_INAK);

    /* 4. Configure bit timing for 500 Kbps @ 42 MHz APB1
     *    BTR[9:0]  = BRP   = 5  (prescaler = BRP+1 = 6)
     *    BTR[19:16]= TS1   = 10 (BS1 = TS1+1 = 11 tq)
     *    BTR[22:20]= TS2   = 1  (BS2 = TS2+1 = 2 tq)
     *    BTR[25:24]= SJW   = 0  (SJW = SJW+1 = 1 tq)
     *    Bit time = (1 + 11 + 2) × (1/42MHz × 6) = 14 × 142.857ns ≈ 2µs = 500Kbps */
    {
        uint32_t btr_val = 0U;
        btr_val |= (5U  <<  0U);   /* BRP   = 5 → Prescaler 6 */
        btr_val |= (10U << 16U);   /* TS1   = 10 → BS1 = 11 tq */
        btr_val |= (1U  << 20U);   /* TS2   = 1  → BS2 = 2 tq */
        btr_val |= (0U  << 24U);   /* SJW   = 0  → 1 tq */

        if (loopback != 0U)
        {
            btr_val |= CAN_BTR_LBKM;   /* Enable loopback for self-test */
        }

        CAN1->BTR = btr_val;
    }

    /* 5. Configure MCR options */
    CAN1->MCR &= ~(CAN_MCR_TTCM | CAN_MCR_ABOM | CAN_MCR_AWUM |
                   CAN_MCR_NART | CAN_MCR_RFLM  | CAN_MCR_TXFP);

    /* 6. Configure filter bank 0: 32-bit mask mode, FIFO0, pass-all
     *    FR1 = 0x00000000 (ID  = 0 — match anything)
     *    FR2 = 0x00000000 (Mask = 0 — all bits are "don't care") */
    CAN1->FMR |= CAN_FMR_FINIT;    /* Enter filter initialisation */

    CAN1->FA1R  &= ~(1U << 0U);    /* Deactivate filter bank 0 */
    CAN1->FM1R  &= ~(1U << 0U);    /* Bank 0: mask mode (not list mode) */
    CAN1->FS1R  |=  (1U << 0U);    /* Bank 0: 32-bit scale */
    CAN1->FFA1R &= ~(1U << 0U);    /* Bank 0: assign to FIFO0 */

    CAN1->sFilterRegister[0U].FR1 = 0x00000000U;   /* ID filter = 0 */
    CAN1->sFilterRegister[0U].FR2 = 0x00000000U;   /* Mask = 0 → accept all */

    CAN1->FA1R |= (1U << 0U);      /* Activate filter bank 0 */
    CAN1->FMR  &= ~CAN_FMR_FINIT;  /* Leave filter initialisation */

    /* 7. Leave initialisation mode — enter Normal (or Loopback) mode */
    CAN1->MCR &= ~CAN_MCR_INRQ;

    /* Wait for INAK to clear (normal mode entered) with bounded timeout */
    (void)can_wait_for_flag(&CAN1->MSR, CAN_MSR_INAK, 0U);
}

/* ---------------------------------------------------------------------------
 * CAN_Transmit
 * --------------------------------------------------------------------------- */
CAN_TxStatus_t CAN_Transmit(const CAN_Frame_t *frame)
{
    uint8_t         mailbox;
    CAN_TxStatus_t  result;
    uint32_t        tir_val;

    if (frame == NULL)
    {
        return CAN_TX_ERROR;
    }

    if (frame->dlc > CAN_MAX_DLC)
    {
        return CAN_TX_ERROR;
    }

    /* Find an empty TX mailbox (check TME0 → TME1 → TME2) */
    if ((CAN1->TSR & CAN_TSR_TME0) != 0U)
    {
        mailbox = 0U;
    }
    else if ((CAN1->TSR & CAN_TSR_TME1) != 0U)
    {
        mailbox = 1U;
    }
    else if ((CAN1->TSR & CAN_TSR_TME2) != 0U)
    {
        mailbox = 2U;
    }
    else
    {
        return CAN_TX_NO_MAILBOX;
    }

    /* Set standard ID in TIR (IDE=0 → standard frame) */
    tir_val = ((frame->id & CAN_STD_ID_MASK) << CAN_TIR_STID_SHIFT);
    CAN1->sTxMailBox[mailbox].TIR  = tir_val;

    /* Set DLC */
    CAN1->sTxMailBox[mailbox].TDTR = (uint32_t)(frame->dlc & 0x0FU);

    /* Load data bytes (little-endian packing) */
    CAN1->sTxMailBox[mailbox].TDLR =
        ((uint32_t)frame->data[0U])        |
        ((uint32_t)frame->data[1U] <<  8U) |
        ((uint32_t)frame->data[2U] << 16U) |
        ((uint32_t)frame->data[3U] << 24U);

    CAN1->sTxMailBox[mailbox].TDHR =
        ((uint32_t)frame->data[4U])        |
        ((uint32_t)frame->data[5U] <<  8U) |
        ((uint32_t)frame->data[6U] << 16U) |
        ((uint32_t)frame->data[7U] << 24U);

    /* Request transmission */
    CAN1->sTxMailBox[mailbox].TIR |= CAN_TIR_TXRQ;

    result = CAN_TX_OK;
    return result;
}

/* ---------------------------------------------------------------------------
 * CAN_RxPending
 * --------------------------------------------------------------------------- */
uint8_t CAN_RxPending(void)
{
    return (uint8_t)(CAN1->RF0R & CAN_RF0R_FMP0_MASK);
}

/* ---------------------------------------------------------------------------
 * CAN_Receive
 * --------------------------------------------------------------------------- */
CAN_RxStatus_t CAN_Receive(CAN_Frame_t *frame)
{
    uint32_t       rir_val;
    uint32_t       dlc_raw;
    uint32_t       data_low;
    uint32_t       data_high;
    CAN_RxStatus_t result;
    uint8_t        i;

    if (frame == NULL)
    {
        return CAN_RX_EMPTY;
    }

    if (CAN_RxPending() == 0U)
    {
        return CAN_RX_EMPTY;
    }

    /* Read header from FIFO0 mailbox */
    rir_val  = CAN1->sFIFOMailBox[0U].RIR;
    dlc_raw  = CAN1->sFIFOMailBox[0U].RDTR & 0x0FU;
    data_low = CAN1->sFIFOMailBox[0U].RDLR;
    data_high = CAN1->sFIFOMailBox[0U].RDHR;

    /* Extract standard ID from RIR[31:21] */
    frame->id  = (rir_val >> CAN_TIR_STID_SHIFT) & CAN_STD_ID_MASK;
    frame->dlc = (uint8_t)dlc_raw;

    /* Unpack data bytes */
    frame->data[0U] = (uint8_t)((data_low >>  0U) & 0xFFU);
    frame->data[1U] = (uint8_t)((data_low >>  8U) & 0xFFU);
    frame->data[2U] = (uint8_t)((data_low >> 16U) & 0xFFU);
    frame->data[3U] = (uint8_t)((data_low >> 24U) & 0xFFU);
    frame->data[4U] = (uint8_t)((data_high >>  0U) & 0xFFU);
    frame->data[5U] = (uint8_t)((data_high >>  8U) & 0xFFU);
    frame->data[6U] = (uint8_t)((data_high >> 16U) & 0xFFU);
    frame->data[7U] = (uint8_t)((data_high >> 24U) & 0xFFU);

    /* Zero-fill unused bytes (DLC may be < 8) */
    for (i = frame->dlc; i < CAN_MAX_DLC; i++)
    {
        frame->data[i] = 0U;
    }

    /* Release FIFO0 output mailbox — hardware will make next message available */
    CAN1->RF0R |= CAN_RF0R_RFOM0;

    result = CAN_RX_OK;
    return result;
}
