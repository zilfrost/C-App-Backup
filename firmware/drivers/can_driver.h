/**
 * @file    can_driver.h
 * @brief   STM32F407VG bxCAN driver — public interface
 *
 * @details Register-level CAN 2.0B driver for STM32F407 bxCAN peripheral.
 *          Configures CAN1 for 500 Kbps at 42 MHz APB1 clock.
 *          Bit timing: Prescaler=6, SJW=1, BS1=11, BS2=2 → 14 Tq per bit.
 *          Provides TX mailbox transmission and RX FIFO0 reception.
 *
 * @note    MISRA C:2012 compliant. No dynamic allocation. All registers volatile.
 *          Standard 11-bit frame only (CAN 2.0A). Extended ID not used here.
 *
 * @target  STM32F407VG, CAN1 (PA11=CAN_RX, PA12=CAN_TX, AF9)
 * @ref     RM0090 §32 bxCAN
 * @author  AutoEmbedded Academy — Phase 5
 */

#ifndef CAN_DRIVER_H
#define CAN_DRIVER_H

#include <stdint.h>

/* ---------------------------------------------------------------------------
 * CAN frame constants
 * --------------------------------------------------------------------------- */
#define CAN_MAX_DLC         (8U)    /**< Maximum data length code */
#define CAN_STD_ID_MASK     (0x7FFU) /**< 11-bit standard identifier mask */

/* ---------------------------------------------------------------------------
 * CAN transmission status codes
 * --------------------------------------------------------------------------- */
typedef enum
{
    CAN_TX_OK        = 0U,  /**< Frame queued in mailbox successfully */
    CAN_TX_NO_MAILBOX = 1U, /**< No free transmit mailbox available */
    CAN_TX_ERROR     = 2U   /**< Invalid parameter or peripheral error */
} CAN_TxStatus_t;

/* ---------------------------------------------------------------------------
 * CAN reception status codes
 * --------------------------------------------------------------------------- */
typedef enum
{
    CAN_RX_OK    = 0U,  /**< Frame received successfully */
    CAN_RX_EMPTY = 1U   /**< RX FIFO0 is empty */
} CAN_RxStatus_t;

/* ---------------------------------------------------------------------------
 * CAN frame structure (standard 2.0A, 11-bit ID)
 * --------------------------------------------------------------------------- */
typedef struct
{
    uint32_t id;          /**< Standard 11-bit identifier (bits [10:0]) */
    uint8_t  dlc;         /**< Data length code (0–8) */
    uint8_t  data[CAN_MAX_DLC]; /**< Payload bytes */
} CAN_Frame_t;

/* ---------------------------------------------------------------------------
 * Public API
 * --------------------------------------------------------------------------- */

/**
 * @brief  Initialise CAN1 peripheral at 500 Kbps.
 *
 * Configures:
 *   - PA11 as CAN1_RX (AF9, pull-up)
 *   - PA12 as CAN1_TX (AF9, push-pull, high speed)
 *   - bxCAN in Normal mode (or Loopback when loopback=1)
 *   - Bit timing: 500 Kbps @ 42 MHz APB1
 *   - Filter bank 0: pass-all mask (receives all standard frames)
 *
 * @param  loopback  Set to 1 for internal loopback test mode, 0 for normal.
 */
void CAN_Init(uint8_t loopback);

/**
 * @brief  Transmit a standard CAN frame via TX mailbox 0.
 * @param  frame  Pointer to frame to transmit. Must not be NULL.
 * @return CAN_TX_OK on success, CAN_TX_NO_MAILBOX if all mailboxes full,
 *         CAN_TX_ERROR on invalid parameter.
 */
CAN_TxStatus_t CAN_Transmit(const CAN_Frame_t *frame);

/**
 * @brief  Receive a frame from RX FIFO0 (if available).
 * @param  frame  Pointer to frame buffer to fill. Must not be NULL.
 * @return CAN_RX_OK if frame read, CAN_RX_EMPTY if FIFO was empty.
 */
CAN_RxStatus_t CAN_Receive(CAN_Frame_t *frame);

/**
 * @brief  Return number of pending messages in RX FIFO0.
 * @return 0, 1, 2, or 3 pending messages.
 */
uint8_t CAN_RxPending(void);

#endif /* CAN_DRIVER_H */
