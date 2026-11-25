/**
 * @file    gpio_driver.h
 * @brief   STM32F407VG GPIO driver — public interface
 *
 * @details Register-level GPIO driver for STM32F407VG.
 *          Supports output, input, and alternate-function pin configuration.
 *          All register accesses use volatile pointers (MISRA C:2012 Rule 11.4).
 *          No dynamic memory allocation (MISRA Rule 21.3).
 *
 * @note    Supported ports: GPIOA, GPIOB, GPIOC, GPIOD, GPIOE
 * @target  STM32F407VG, Cortex-M4F, 168 MHz
 * @author  AutoEmbedded Academy — Phase 5
 */

#ifndef GPIO_DRIVER_H
#define GPIO_DRIVER_H

#include <stdint.h>   /* uint32_t, uint8_t — MISRA Rule 4.6 */

/* ---------------------------------------------------------------------------
 * GPIO Port identifiers
 * --------------------------------------------------------------------------- */
typedef enum
{
    GPIO_PORT_A = 0U,
    GPIO_PORT_B = 1U,
    GPIO_PORT_C = 2U,
    GPIO_PORT_D = 3U,
    GPIO_PORT_E = 4U
} GPIO_Port_t;

/* ---------------------------------------------------------------------------
 * GPIO Pin numbers (0–15)
 * --------------------------------------------------------------------------- */
typedef uint8_t GPIO_Pin_t;   /**< Valid range: 0–15 */

/* ---------------------------------------------------------------------------
 * GPIO Pin mode
 * --------------------------------------------------------------------------- */
typedef enum
{
    GPIO_MODE_INPUT     = 0U,  /**< Digital input (default after reset) */
    GPIO_MODE_OUTPUT    = 1U,  /**< General-purpose output */
    GPIO_MODE_ALT_FUNC  = 2U,  /**< Alternate function (peripheral) */
    GPIO_MODE_ANALOG    = 3U   /**< Analog mode (ADC/DAC) */
} GPIO_Mode_t;

/* ---------------------------------------------------------------------------
 * GPIO Output type
 * --------------------------------------------------------------------------- */
typedef enum
{
    GPIO_OTYPE_PUSH_PULL  = 0U,  /**< Push-pull output (default) */
    GPIO_OTYPE_OPEN_DRAIN = 1U   /**< Open-drain output */
} GPIO_OType_t;

/* ---------------------------------------------------------------------------
 * GPIO Output speed
 * --------------------------------------------------------------------------- */
typedef enum
{
    GPIO_SPEED_LOW    = 0U,  /**<  2 MHz */
    GPIO_SPEED_MEDIUM = 1U,  /**< 25 MHz */
    GPIO_SPEED_HIGH   = 2U,  /**< 50 MHz */
    GPIO_SPEED_VHIGH  = 3U   /**< 100 MHz */
} GPIO_Speed_t;

/* ---------------------------------------------------------------------------
 * GPIO Pull-up / Pull-down
 * --------------------------------------------------------------------------- */
typedef enum
{
    GPIO_PULL_NONE = 0U,  /**< No pull */
    GPIO_PULL_UP   = 1U,  /**< Internal pull-up resistor */
    GPIO_PULL_DOWN = 2U   /**< Internal pull-down resistor */
} GPIO_Pull_t;

/* ---------------------------------------------------------------------------
 * GPIO Pin configuration structure
 * --------------------------------------------------------------------------- */
typedef struct
{
    GPIO_Port_t  port;     /**< GPIO port (A–E) */
    GPIO_Pin_t   pin;      /**< GPIO pin number (0–15) */
    GPIO_Mode_t  mode;     /**< Input / output / alternate function / analog */
    GPIO_OType_t otype;    /**< Push-pull or open-drain */
    GPIO_Speed_t speed;    /**< Output speed */
    GPIO_Pull_t  pull;     /**< Pull-up / pull-down / none */
    uint8_t      alt_func; /**< Alternate function number (0–15), used only when mode=ALT_FUNC */
} GPIO_Config_t;

/* ---------------------------------------------------------------------------
 * GPIO Pin state
 * --------------------------------------------------------------------------- */
typedef enum
{
    GPIO_PIN_RESET = 0U,  /**< Logic low  */
    GPIO_PIN_SET   = 1U   /**< Logic high */
} GPIO_PinState_t;

/* ---------------------------------------------------------------------------
 * Public API
 * --------------------------------------------------------------------------- */

/**
 * @brief  Initialise a GPIO pin.
 * @param  cfg  Pointer to pin configuration. Must not be NULL.
 */
void GPIO_Init(const GPIO_Config_t *cfg);

/**
 * @brief  Set a GPIO output pin HIGH (atomic via BSRR).
 * @param  port  GPIO port identifier.
 * @param  pin   Pin number (0–15).
 */
void GPIO_SetPin(GPIO_Port_t port, GPIO_Pin_t pin);

/**
 * @brief  Reset a GPIO output pin LOW (atomic via BSRR).
 * @param  port  GPIO port identifier.
 * @param  pin   Pin number (0–15).
 */
void GPIO_ResetPin(GPIO_Port_t port, GPIO_Pin_t pin);

/**
 * @brief  Toggle a GPIO output pin (atomic via ODR XOR).
 * @param  port  GPIO port identifier.
 * @param  pin   Pin number (0–15).
 */
void GPIO_TogglePin(GPIO_Port_t port, GPIO_Pin_t pin);

/**
 * @brief  Read a GPIO input pin.
 * @param  port  GPIO port identifier.
 * @param  pin   Pin number (0–15).
 * @return GPIO_PIN_SET if the pin is high, GPIO_PIN_RESET if low.
 */
GPIO_PinState_t GPIO_ReadPin(GPIO_Port_t port, GPIO_Pin_t pin);

#endif /* GPIO_DRIVER_H */
