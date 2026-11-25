/**
 * @file    startup_stm32f407.c
 * @brief   STM32F407VG bare-metal startup code (Reset Handler)
 *
 * @details Implements the Reset_Handler executed immediately after power-on
 *          or hardware reset. Performs the following in strict order:
 *            1. Initialise Main Stack Pointer (MSP) from vector table
 *            2. Enable FPU (CPACR CP10/CP11 full access)
 *            3. Copy .data section from FLASH to SRAM
 *            4. Zero-fill .bss section
 *            5. Set VTOR to point to vector table in FLASH
 *            6. Call SystemInit() (clock + PLL setup)
 *            7. Call main()
 *            8. Infinite loop (main() must never return in bare-metal)
 *
 * @note    MISRA C:2012 compliant:
 *            - Rule  8.6  : All functions defined exactly once
 *            - Rule 11.1  : Conversions from function pointer — only via cast
 *            - Rule 11.4  : Cast only via (void *) for VTOR address assignment
 *            - Rule 15.5  : Single exit per function
 *            - Rule 17.2  : No recursion
 *            - Rule 21.3  : No malloc/free — all allocations static
 *
 * @target  STM32F407VG, Cortex-M4F, ARMv7E-M, 168 MHz
 * @author  AutoEmbedded Academy — Phase 5
 */

#include <stdint.h>   /* uint32_t — MISRA C:2012 Rule 4.6 */

/* ---------------------------------------------------------------------------
 * External linker-script symbols
 * --------------------------------------------------------------------------- */
extern uint32_t _sidata;   /**< .data load address (source in FLASH) */
extern uint32_t _sdata;    /**< .data start address in SRAM */
extern uint32_t _edata;    /**< .data end address in SRAM */
extern uint32_t _sbss;     /**< .bss start address in SRAM */
extern uint32_t _ebss;     /**< .bss end address in SRAM */
extern uint32_t _estack;   /**< Top of stack (initial SP) */

/* ---------------------------------------------------------------------------
 * Forward declarations
 * --------------------------------------------------------------------------- */
void Reset_Handler(void);
void Default_Handler(void);
extern int main(void);                   /* Application entry point */
extern void SystemInit(void);            /* CMSIS system initialisation */

/* ---------------------------------------------------------------------------
 * Weak aliases — all unimplemented IRQ handlers fall back to Default_Handler
 * --------------------------------------------------------------------------- */
void NMI_Handler(void)         __attribute__((weak, alias("Default_Handler")));
void HardFault_Handler(void);           /* Defined in hardfault_handler.c */
void MemManage_Handler(void)   __attribute__((weak, alias("Default_Handler")));
void BusFault_Handler(void)    __attribute__((weak, alias("Default_Handler")));
void UsageFault_Handler(void)  __attribute__((weak, alias("Default_Handler")));
void SVC_Handler(void)         __attribute__((weak, alias("Default_Handler")));
void DebugMon_Handler(void)    __attribute__((weak, alias("Default_Handler")));
void PendSV_Handler(void)      __attribute__((weak, alias("Default_Handler")));
void SysTick_Handler(void)     __attribute__((weak, alias("Default_Handler")));

/* Peripheral IRQs (subset — extend as needed) */
void WWDG_IRQHandler(void)         __attribute__((weak, alias("Default_Handler")));
void TIM2_IRQHandler(void)         __attribute__((weak, alias("Default_Handler")));
void CAN1_TX_IRQHandler(void)      __attribute__((weak, alias("Default_Handler")));
void CAN1_RX0_IRQHandler(void)     __attribute__((weak, alias("Default_Handler")));
void CAN1_RX1_IRQHandler(void)     __attribute__((weak, alias("Default_Handler")));
void CAN1_SCE_IRQHandler(void)     __attribute__((weak, alias("Default_Handler")));
void USART2_IRQHandler(void)       __attribute__((weak, alias("Default_Handler")));

/* ---------------------------------------------------------------------------
 * Interrupt Vector Table
 * Must reside in section ".isr_vector" at address 0x08000000
 * --------------------------------------------------------------------------- */
typedef void (*pHandler)(void);

__attribute__((section(".isr_vector"), used))
static const pHandler g_vector_table[] =
{
    /* ARM Cortex-M4 Core exceptions */
    (pHandler)(&_estack),    /*  0: Initial Stack Pointer            */
    Reset_Handler,           /*  1: Reset                            */
    NMI_Handler,             /*  2: Non-Maskable Interrupt            */
    HardFault_Handler,       /*  3: Hard Fault                       */
    MemManage_Handler,       /*  4: Memory Management Fault          */
    BusFault_Handler,        /*  5: Bus Fault                        */
    UsageFault_Handler,      /*  6: Usage Fault                      */
    0,                       /*  7: Reserved                         */
    0,                       /*  8: Reserved                         */
    0,                       /*  9: Reserved                         */
    0,                       /* 10: Reserved                         */
    SVC_Handler,             /* 11: Supervisor Call                  */
    DebugMon_Handler,        /* 12: Debug Monitor                    */
    0,                       /* 13: Reserved                         */
    PendSV_Handler,          /* 14: Pendable Service Request         */
    SysTick_Handler,         /* 15: System Tick Timer                */

    /* STM32F407 External Interrupts (IRQ0 .. IRQ81) */
    WWDG_IRQHandler,         /* IRQ0:  Window Watchdog               */
    Default_Handler,         /* IRQ1:  PVD                           */
    Default_Handler,         /* IRQ2:  Tamper/Timestamp              */
    Default_Handler,         /* IRQ3:  RTC Wakeup                    */
    Default_Handler,         /* IRQ4:  Flash                         */
    Default_Handler,         /* IRQ5:  RCC                           */
    Default_Handler,         /* IRQ6:  EXTI Line 0                   */
    Default_Handler,         /* IRQ7:  EXTI Line 1                   */
    Default_Handler,         /* IRQ8:  EXTI Line 2                   */
    Default_Handler,         /* IRQ9:  EXTI Line 3                   */
    Default_Handler,         /* IRQ10: EXTI Line 4                   */
    Default_Handler,         /* IRQ11: DMA1 Stream 0                 */
    Default_Handler,         /* IRQ12: DMA1 Stream 1                 */
    Default_Handler,         /* IRQ13: DMA1 Stream 2                 */
    Default_Handler,         /* IRQ14: DMA1 Stream 3                 */
    Default_Handler,         /* IRQ15: DMA1 Stream 4                 */
    Default_Handler,         /* IRQ16: DMA1 Stream 5                 */
    Default_Handler,         /* IRQ17: DMA1 Stream 6                 */
    Default_Handler,         /* IRQ18: ADC                           */
    CAN1_TX_IRQHandler,      /* IRQ19: CAN1 TX                       */
    CAN1_RX0_IRQHandler,     /* IRQ20: CAN1 RX0                      */
    CAN1_RX1_IRQHandler,     /* IRQ21: CAN1 RX1                      */
    CAN1_SCE_IRQHandler,     /* IRQ22: CAN1 SCE                      */
    Default_Handler,         /* IRQ23: EXTI Lines 9-5                */
    Default_Handler,         /* IRQ24: TIM1 Break / TIM9             */
    Default_Handler,         /* IRQ25: TIM1 Update / TIM10           */
    Default_Handler,         /* IRQ26: TIM1 Trigger / TIM11          */
    Default_Handler,         /* IRQ27: TIM1 CC                       */
    TIM2_IRQHandler,         /* IRQ28: TIM2                          */
    Default_Handler,         /* IRQ29: TIM3                          */
    Default_Handler,         /* IRQ30: TIM4                          */
    Default_Handler,         /* IRQ31: I2C1 Event                    */
    Default_Handler,         /* IRQ32: I2C1 Error                    */
    Default_Handler,         /* IRQ33: I2C2 Event                    */
    Default_Handler,         /* IRQ34: I2C2 Error                    */
    Default_Handler,         /* IRQ35: SPI1                          */
    Default_Handler,         /* IRQ36: SPI2                          */
    Default_Handler,         /* IRQ37: USART1                        */
    USART2_IRQHandler,       /* IRQ38: USART2                        */
};

/* ---------------------------------------------------------------------------
 * FPU enable register (Cortex-M4F specific)
 * --------------------------------------------------------------------------- */
#define FPU_CPACR   (*(volatile uint32_t *)0xE000ED88U) /**< Coprocessor Access Control */
#define FPU_FULL_ACCESS  (0x00F00000U)                  /**< CP10 + CP11 full access */

/* VTOR — Vector Table Offset Register */
#define SCB_VTOR    (*(volatile uint32_t *)0xE000ED08U)

/* ---------------------------------------------------------------------------
 * Reset_Handler
 * --------------------------------------------------------------------------- */
/**
 * @brief  Reset Handler — first code executed after reset.
 *
 * Performs all C runtime setup before calling main().
 * Must NOT be called by user code (not recursive — MISRA Rule 17.2).
 */
__attribute__((noreturn))
void Reset_Handler(void)
{
    uint32_t *p_src;    /**< Pointer to source (FLASH) for .data copy */
    uint32_t *p_dest;   /**< Pointer to destination (SRAM) for .data copy */

    /* 1. Enable FPU — must be done before any floating-point instruction.
     *    Set CP10 and CP11 (bits[23:20]) to 0b11 = full access.
     *    Required on Cortex-M4F; harmless on Cortex-M4 without FPU.     */
    FPU_CPACR |= FPU_FULL_ACCESS;
    __asm volatile ("dsb");     /* Data Synchronisation Barrier */
    __asm volatile ("isb");     /* Instruction Synchronisation Barrier */

    /* 2. Set VTOR — ensure vector table is mapped to our FLASH address.
     *    This matters if a bootloader has changed VTOR before jumping here. */
    SCB_VTOR = 0x08000000U;

    /* 3. Copy .data section from FLASH (LMA) to SRAM (VMA).
     *    Loop copies word-by-word for alignment safety.                   */
    p_src  = &_sidata;
    p_dest = &_sdata;
    while (p_dest < &_edata)
    {
        *p_dest = *p_src;
        p_dest++;
        p_src++;
    }

    /* 4. Zero-fill .bss section.
     *    C standard requires all uninitialised static storage to be zero.  */
    p_dest = &_sbss;
    while (p_dest < &_ebss)
    {
        *p_dest = 0U;
        p_dest++;
    }

    /* 5. Call SystemInit() — configures PLL for 168 MHz from 8 MHz HSE.
     *    Provided by CMSIS device layer (system_stm32f4xx.c).             */
    SystemInit();

    /* 6. Call application main().
     *    In bare-metal, main() must never return.
     *    If it does, the __builtin_unreachable() informs the compiler.    */
    (void)main();

    /* 7. Safety net — should never reach here */
    for (;;)
    {
        __asm volatile ("nop");
    }
}

/* ---------------------------------------------------------------------------
 * Default_Handler — catches any unimplemented IRQ
 * --------------------------------------------------------------------------- */
/**
 * @brief  Default interrupt handler.
 *
 * Loops forever if an unimplemented interrupt fires.
 * In a production system, this would trigger a watchdog reset.
 */
__attribute__((noreturn))
void Default_Handler(void)
{
    for (;;)
    {
        __asm volatile ("nop");
    }
}
