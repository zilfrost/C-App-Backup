---
id: firmware-fixed-width-types-01
module: firmware-c-cpp
title: "Fixed-Width Types, Integer Promotion, and CAN Signal Packing"
level: intermediate
prereqs: [firmware-bit-operations-01]
tags: [stdint, integer-promotion, can-signals, byte-packing, endianness, misra]
est_minutes: 25
sources:
  - "MISRA C:2012 Rule 4.6 (Typedefs that indicate size and signedness should be used)"
  - "MISRA C:2012 Directive 4.6 & Rule 10.4 (Essential type model)"
  - "ISO 11898-1:2015 (Road vehicles - CAN - Part 1: Data link layer and physical signalling)"
simulator: can-frame-builder
quiz_ids:
  - firmware-fixed-width-types-01-q01
  - firmware-fixed-width-types-01-q02
  - firmware-fixed-width-types-01-q03
exercise:
  language: c
  spec: |
    In an automotive powertrain CAN frame (CAN ID 0x120), Engine Speed (RPM) is transmitted
    as a 16-bit unsigned integer with a resolution of 0.25 RPM/bit, spanning Byte 2 (MSB) and Byte 3 (LSB)
    in Big-Endian (Motorola) byte order.
    
    Implement `void pack_engine_speed(uint8_t payload[8], float raw_rpm)`:
    1. Convert `raw_rpm` to a 16-bit raw integer count: `raw_val = (uint16_t)(raw_rpm / 0.25f)`.
    2. Clamp `raw_val` to 0xFFFF if it exceeds the maximum 16-bit range.
    3. Pack the MSB into `payload[2]` and the LSB into `payload[3]`.
    4. Comply with MISRA C:2012 using explicit casts and fixed-width integer types.
  starter_code: |
    #include <stdint.h>

    void pack_engine_speed(uint8_t payload[8], float raw_rpm) {
        /* TODO: Compute raw_val, clamp, and pack into payload[2] (MSB) and payload[3] (LSB) */
    }
  hints:
    - "HINT 1 (Scaling): Dividing by 0.25 is equivalent to multiplying by 4: raw_val = (uint32_t)(raw_rpm * 4.0f)."
    - "HINT 2 (Clamping): If raw_val > 0xFFFFU, cap at 0xFFFFU before casting to uint16_t."
    - "HINT 3 (Big-Endian Packing): payload[2] = (uint8_t)((raw_val >> 8U) & 0xFFU); payload[3] = (uint8_t)(raw_val & 0xFFU);"
  solution: |
    #include <stdint.h>

    void pack_engine_speed(uint8_t payload[8], float raw_rpm) {
        uint32_t raw_scaled;

        if (raw_rpm < 0.0f) {
            raw_scaled = 0U;
        } else {
            raw_scaled = (uint32_t)(raw_rpm * 4.0f);
            if (raw_scaled > 0xFFFFU) {
                raw_scaled = 0xFFFFU;
            }
        }

        uint16_t raw_val = (uint16_t)raw_scaled;

        /* Motorola / Big-Endian: MSB in byte 2, LSB in byte 3 */
        payload[2] = (uint8_t)((raw_val >> 8U) & 0xFFU);
        payload[3] = (uint8_t)(raw_val & 0xFFU);
    }
---

## Concept

In safety-critical automotive systems, portable and deterministic data types are mandatory:
- `char`, `short`, `int`, `long` have compiler- and target-dependent bit widths. On a 16-bit DSP, `int` is 16 bits; on Cortex-M4, `int` is 32 bits; on a 64-bit host, `long` can be 32 or 64 bits.
- **MISRA C:2012 Rule 4.6** strictly mandates the use of `<stdint.h>` types (`uint8_t`, `int16_t`, `uint32_t`, etc.) indicating explicit size and signedness.

### 1. The Integer Promotion Trap
In C, arithmetic operations (`+`, `-`, `*`, `~`, `<<`) are **never** performed on types narrower than `int`. Any operand of type `uint8_t` or `uint16_t` is automatically promoted to `signed int` before the operation:

```c
uint8_t a = 200U;
uint8_t b = 100U;
/* Under promotion rules, (a + b) evaluates to signed int 300, NOT 44! */
uint16_t result = (uint16_t)(a + b); /* result = 300 */
```

#### The Inversion Bug with Bitwise NOT:
```c
uint8_t val = 0xAAU;
uint8_t inverted = ~val; 
```
*What happens:* `val` (0xAA) is promoted to `signed int` (`0x000000AA`). `~val` produces `0xFFFFFF55`. If compared or shifted before casting, unexpected 32-bit sign extension occurs. Always cast the result back: `(uint8_t)(~val)`.

### 2. Endianness and Automotive Signal Packing
Automotive networks (CAN, CAN FD, FlexRay) transmit signals defined in DBC (Database CAN) files according to two byte orders:
- **Intel (Little-Endian / Standard):** Least significant byte occupies the lowest address. Bit 0 starts at Byte 0.
- **Motorola (Big-Endian / Sequential):** Most significant byte occupies the lowest address.

```text
16-bit Engine Speed: 0x1A2B (RPM = 0x1A2B / 4 = 1674.75 RPM)

Big-Endian (Motorola) in CAN Payload:
Byte Index:   [0]    [1]    [2]    [3]    [4]    [5]    [6]    [7]
Payload Data: 0x00   0x00   0x1A   0x2B   0x00   0x00   0x00   0x00
                            (MSB)  (LSB)

Little-Endian (Intel) in CAN Payload:
Payload Data: 0x00   0x00   0x2B   0x1A   0x00   0x00   0x00   0x00
                            (LSB)  (MSB)
```

Never use struct overlay (`*(MyCANStruct *)payload`) to parse raw CAN buffers because compiler struct padding, alignment requirements, and native CPU endianness will corrupt signal interpretation across heterogeneous ECUs. Always write explicit pack and unpack functions using shifts and masks.

---

## Concrete Example: Unpacking CAN Signals

```c
/* Unpack 16-bit Engine Speed from CAN Payload (Big-Endian) */
float unpack_engine_speed(const uint8_t payload[8]) {
    uint16_t raw_val = ((uint16_t)payload[2] << 8U) | (uint16_t)payload[3];
    return (float)raw_val * 0.25f;
}
```

Notice the explicit cast `(uint16_t)payload[2]`:
If `payload[2]` is shifted left by 8 without casting, it promotes to `signed int`. While safe for 8 bits, shifting 16-bit values left by 16 bits without unsigned casts shifts into the sign bit, producing undefined behavior.

---

## Classic Pitfalls

1. **Relying on Native Struct Memory Layout for Wire Protocols:**
   Compilers insert invisible padding bytes to align `uint32_t` members on 4-byte boundaries. A struct with `uint8_t`, `uint32_t`, `uint16_t` will consume 12 bytes in memory instead of the 7 bytes in the CAN frame!
2. **Implicit Narrowing Without Cast:**
   Assigning an integer expression to a narrower type (e.g. `uint8_t c = a + b;`) causes implicit loss of precision. MISRA C:2012 Rule 10.3 requires an explicit cast to demonstrate intent: `uint8_t c = (uint8_t)(a + b);`.
3. **Signed Right Shifts:**
   Performing a right shift on a signed integer with a negative value (`int16_t val = -4; val >> 1;`) is **implementation-defined** (arithmetic vs. logical shift). Always use unsigned integers for bit shifts.

---

## Exercise

Implement `pack_engine_speed()` in the starter code above. Ensure correct Motorola byte order and clamping to 16 bits.
