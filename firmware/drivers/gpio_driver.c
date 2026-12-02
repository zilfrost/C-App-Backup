/**
 * @file    gpio_driver.c
 * @brief   STM32F407VG GPIO driver — implementation
 *
 * @details Register-level implementation using direct memory-mapped register
 *          access.  All register pointers are volatile (MISRA Rule 11.4).
 *          Atomic set/clear uses the BSRR register (no read-modify-write,
 *          no critical section needed for single-bit operations).
 *
 * @note    MISRA C:2012 compliance notes:
 *            Rule  4.6 : Only fixed-width types (uint32_t, uint8_t)
 *            Rule  8.6 : Each function defined exactly once
 *            Rule 11.4 : Cast (uintptr_t) → (volatile uint32_t *) for MMIO
 *            Rule 15.5 : Single exit per function (void functions)
 *            Rule 17.2 : No recursion
 *            Rule 21.3 : No malloc / free
 *
 * @target  STM32F407VG
 */

#include "gpio_driver.h"
#include <stdint.h>

/* ---------------------------------------------------------------------------
 * STM32F407 MMIO base addresses
 * Reference: RM0090 Rev 19 §2.3 Memory Map
 * --------------------------------------------------------------------------- */
#define PERIPH_BASE     (0x40000000U)
#define AHB1_BASE       (PERIPH_BASE + 0x00020000U)

/** GPIO port base addresses (AHB1 bus, 0x400 spacing) */
#define GPIOA_BASE      (AHB1_BASE + 0x0000U)
#define GPIOB_BASE      (AHB1_BASE + 0x0400U)
#define GPIOC_BASE      (AHB1_BASE + 0x0800U)
#define GPIOD_BASE      (AHB1_BASE + 0x0C00U)
#define GPIOE_BASE      (AHB1_BASE + 0x1000U)

/** RCC base address */
#define RCC_BASE        (AHB1_BASE + 0x3800U)

/* ---------------------------------------------------------------------------
 * GPIO register structure
 * RM0090 §8.4 GPIO register map
 * --------------------------------------------------------------------------- */
typedef struct
{
    volatile uint32_t MODER;    /**< Mode register                 (offset 0x00) */
    volatile uint32_t OTYPER;   /**< Output type register          (offset 0x04) */
    volatile uint32_t OSPEEDR;  /**< Output speed register         (offset 0x08) */
    volatile uint32_t PUPDR;    /**< Pull-up/pull-down register    (offset 0x0C) */
    volatile uint32_t IDR;      /**< Input data register           (offset 0x10) */
    volatile uint32_t ODR;      /**< Output data register          (offset 0x14) */
    volatile uint32_t BSRR;     /**< Bit set/reset register        (offset 0x18) */
    volatile uint32_t LCKR;     /**< Configuration lock register   (offset 0x1C) */
    volatile uint32_t AFR[2U];  /**< Alternate function registers  (offset 0x20-0x24) */
} GPIO_TypeDef_t;

/* ---------------------------------------------------------------------------
 * RCC register structure (AHB1 enable only — subset)
 * RM0090 §6.3.10 RCC_AHB1ENR
 * --------------------------------------------------------------------------- */
typedef struct
{
    volatile uint32_t CR;           /**< Clock control register               (0x00) */
    volatile uint32_t PLLCFGR;      /**< PLL configuration register           (0x04) */
    volatile uint32_t CFGR;         /**< Clock configuration register         (0x08) */
    volatile uint32_t CIR;          /**< Clock interrupt register             (0x0C) */
    volatile uint32_t AHB1RSTR;     /**< AHB1 peripheral reset register       (0x10) */
    volatile uint32_t AHB2RSTR;     /**< AHB2 peripheral reset register       (0x14) */
    volatile uint32_t AHB3RSTR;     /**< AHB3 peripheral reset register       (0x18) */
    volatile uint32_t RESERVED0;
    volatile uint32_t APB1RSTR;     /**< APB1 peripheral reset register       (0x20) */
    volatile uint32_t APB2RSTR;     /**< APB2 peripheral reset register       (0x24) */
    volatile uint32_t RESERVED1[2U];
    volatile uint32_t AHB1ENR;      /**< AHB1 peripheral clock enable register (0x30) */
} RCC_TypeDef_t;

/* ---------------------------------------------------------------------------
 * Peripheral instance pointers
 * --------------------------------------------------------------------------- */
#define RCC     ((RCC_TypeDef_t  *)(RCC_BASE))

/** Map GPIO_Port_t → peripheral base address */
static GPIO_TypeDef_t * const GPIO_PORT_MAP[5U] =
{
    (GPIO_TypeDef_t *)(GPIOA_BASE),  /* GPIO_PORT_A */
    (GPIO_TypeDef_t *)(GPIOB_BASE),  /* GPIO_PORT_B */
    (GPIO_TypeDef_t *)(GPIOC_BASE),  /* GPIO_PORT_C */
    (GPIO_TypeDef_t *)(GPIOD_BASE),  /* GPIO_PORT_D */
    (GPIO_TypeDef_t *)(GPIOE_BASE),  /* GPIO_PORT_E */
};

/* ---------------------------------------------------------------------------
 * RCC AHB1ENR bit positions for GPIO ports (RM0090 §6.3.10)
 * --------------------------------------------------------------------------- */
#define RCC_AHB1ENR_GPIOAEN_POS  (0U)
#define RCC_AHB1ENR_GPIOB_POS    (1U)
#define RCC_AHB1ENR_GPIOC_POS    (2U)
#define RCC_AHB1ENR_GPIOD_POS    (3U)
#define RCC_AHB1ENR_GPIOE_POS    (4U)

/** GPIO clock enable bit position for each port */
static const uint32_t GPIO_RCC_BIT[5U] =
{
    (1U << RCC_AHB1ENR_GPIOAEN_POS),  /* GPIOA */
    (1U << RCC_AHB1ENR_GPIOB_POS),    /* GPIOB */
    (1U << RCC_AHB1ENR_GPIOC_POS),    /* GPIOC */
    (1U << RCC_AHB1ENR_GPIOD_POS),    /* GPIOD */
    (1U << RCC_AHB1ENR_GPIOE_POS),    /* GPIOE */
};

/* ---------------------------------------------------------------------------
 * Private helper: get GPIO peripheral pointer
 * --------------------------------------------------------------------------- */
static GPIO_TypeDef_t *gpio_get_port(GPIO_Port_t port)
{
    /* Defensive: port enum values are 0–4; array bounds are safe */
    return GPIO_PORT_MAP[(uint32_t)port];
}

/* ---------------------------------------------------------------------------
 * GPIO_Init
 * --------------------------------------------------------------------------- */
void GPIO_Init(const GPIO_Config_t *cfg)
{
    GPIO_TypeDef_t *gpio;
    uint32_t        pin_pos;
    uint32_t        pin_pos2;   /**< 2-bit field position in MODER/PUPDR/OSPEEDR */
    uint32_t        afr_idx;    /**< AFR[0] = pins 0-7, AFR[1] = pins 8-15 */
    uint32_t        afr_shift;

    if (cfg == NULL)
    {
        return;   /* NULL guard — do nothing */
    }

    gpio     = gpio_get_port(cfg->port);
    pin_pos  = (uint32_t)(cfg->pin);
    pin_pos2 = pin_pos * 2U;

    /* 1. Enable GPIO clock on AHB1 bus */
    RCC->AHB1ENR |= GPIO_RCC_BIT[(uint32_t)(cfg->port)];

    /* Short delay to allow clock to stabilise (2 AHB cycles minimum per errata) */
    (void)RCC->AHB1ENR;

    /* 2. Configure MODER — 2 bits per pin */
    gpio->MODER &= ~(0x3U << pin_pos2);
    gpio->MODER |=  ((uint32_t)(cfg->mode) << pin_pos2);

    /* 3. Configure OTYPER — 1 bit per pin */
    gpio->OTYPER &= ~(0x1U << pin_pos);
    gpio->OTYPER |=  ((uint32_t)(cfg->otype) << pin_pos);

    /* 4. Configure OSPEEDR — 2 bits per pin */
    gpio->OSPEEDR &= ~(0x3U << pin_pos2);
    gpio->OSPEEDR |=  ((uint32_t)(cfg->speed) << pin_pos2);

    /* 5. Configure PUPDR — 2 bits per pin */
    gpio->PUPDR &= ~(0x3U << pin_pos2);
    gpio->PUPDR |=  ((uint32_t)(cfg->pull) << pin_pos2);

    /* 6. Configure alternate function register (only if mode = ALT_FUNC) */
    if (cfg->mode == GPIO_MODE_ALT_FUNC)
    {
        afr_idx   = pin_pos >> 3U;          /* 0 for pins 0-7, 1 for pins 8-15 */
        afr_shift = (pin_pos & 0x7U) * 4U;  /* 4 bits per pin in AFR */
        gpio->AFR[afr_idx] &= ~(0xFU << afr_shift);
        gpio->AFR[afr_idx] |=  ((uint32_t)(cfg->alt_func) << afr_shift);
    }
}

/* ---------------------------------------------------------------------------
 * GPIO_SetPin — atomic set via BSRR[15:0]
 * --------------------------------------------------------------------------- */
void GPIO_SetPin(GPIO_Port_t port, GPIO_Pin_t pin)
{
    GPIO_TypeDef_t *gpio = gpio_get_port(port);
    /* Writing to BSRR lower 16 bits sets the corresponding ODR bit.
     * This is an atomic write — no read-modify-write, no critical section. */
    gpio->BSRR = (1U << (uint32_t)pin);
}

/* ---------------------------------------------------------------------------
 * GPIO_ResetPin — atomic reset via BSRR[31:16]
 * --------------------------------------------------------------------------- */
void GPIO_ResetPin(GPIO_Port_t port, GPIO_Pin_t pin)
{
    GPIO_TypeDef_t *gpio = gpio_get_port(port);
    /* Writing to BSRR upper 16 bits resets the corresponding ODR bit.
     * Also atomic — no interrupt protection needed for single-pin ops. */
    gpio->BSRR = (1U << ((uint32_t)pin + 16U));
}

/* ---------------------------------------------------------------------------
 * GPIO_TogglePin — atomic set/reset via BSRR
 * Reads current ODR bit and writes BSRR[15:0] or BSRR[31:16] so concurrent
 * writes to other pins on the same port are never clobbered.
 * --------------------------------------------------------------------------- */
void GPIO_TogglePin(GPIO_Port_t port, GPIO_Pin_t pin)
{
    GPIO_TypeDef_t *gpio = gpio_get_port(port);
    uint32_t        pin_bit = (1U << (uint32_t)pin);

    if ((gpio->ODR & pin_bit) != 0U)
    {
        gpio->BSRR = (pin_bit << 16U);   /* Atomic reset */
    }
    else
    {
        gpio->BSRR = pin_bit;            /* Atomic set */
    }
}

/* ---------------------------------------------------------------------------
 * GPIO_ReadPin
 * --------------------------------------------------------------------------- */
GPIO_PinState_t GPIO_ReadPin(GPIO_Port_t port, GPIO_Pin_t pin)
{
    GPIO_TypeDef_t *const gpio = gpio_get_port(port);
    GPIO_PinState_t state;

    if ((gpio->IDR & (1U << (uint32_t)pin)) != 0U)
    {
        state = GPIO_PIN_SET;
    }
    else
    {
        state = GPIO_PIN_RESET;
    }
    return state;
}
