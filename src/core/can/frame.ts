/**
 * CAN 2.0B and CAN FD Frame Serialization & Bit-Level CRC/Stuffing Engine
 */

import type { CanFrame } from './types.ts';

export class CanFrameCodec {
  /**
   * Maps DLC (0-15) to actual payload byte count per ISO 11898-1:2015.
   */
  public static dlcToByteCount(dlc: number, isFd: boolean): number {
    if (dlc <= 8) return dlc;
    if (!isFd) return 8; // Classic CAN caps payload length at 8 bytes

    switch (dlc) {
      case 9: return 12;
      case 10: return 16;
      case 11: return 20;
      case 12: return 24;
      case 13: return 32;
      case 14: return 48;
      case 15: return 64;
      default: return 64;
    }
  }

  /**
   * Calculates the standard CAN 2.0B CRC-15 over bit stream.
   * Polynomial: x^15 + x^14 + x^10 + x^8 + x^7 + x^4 + x^3 + 1 (0x4599)
   */
  public static calculateCrc15(bits: number[]): number {
    let crc = 0;
    const poly = 0x4599;

    for (const bit of bits) {
      const msb = (crc >> 14) & 1;
      crc = ((crc << 1) & 0x7FFF) | bit;
      if (msb ^ bit) {
        crc ^= poly;
      }
    }

    return crc & 0x7FFF;
  }

  /**
   * Applies ISO 11898-1 bit-stuffing: Inserts an inverse bit after 5 consecutive identical bits.
   * Stuffing occurs in: SOF, Arbitration field, Control field, Data field, and CRC field.
   */
  public static applyBitStuffing(rawBits: number[]): { stuffedBits: number[]; stuffedCount: number } {
    const result: number[] = [];
    let consecutive = 1;
    let lastBit = rawBits[0];
    let stuffCount = 0;

    if (rawBits.length === 0) return { stuffedBits: [], stuffedCount: 0 };
    result.push(lastBit);

    for (let i = 1; i < rawBits.length; i++) {
      const bit = rawBits[i];
      if (bit === lastBit) {
        consecutive++;
        result.push(bit);
        if (consecutive === 5) {
          // Insert stuffed bit with inverse polarity
          const stuffedBit = bit === 0 ? 1 : 0;
          result.push(stuffedBit);
          stuffCount++;
          lastBit = stuffedBit;
          consecutive = 1;
        }
      } else {
        consecutive = 1;
        lastBit = bit;
        result.push(bit);
      }
    }

    return { stuffedBits: result, stuffedCount: stuffCount };
  }

  /**
   * Serializes a CAN frame into individual raw bits up to the end of the arbitration field.
   * Used by the multi-node bus simulator to execute the arbitration race.
   */
  public static getArbitrationBits(frame: CanFrame): { bits: number[]; bitNames: string[] } {
    const bits: number[] = [];
    const bitNames: string[] = [];

    // 1. Start of Frame (SOF) - 1 dominant bit (0)
    bits.push(0);
    bitNames.push("SOF");

    if (!frame.isExtended) {
      // 11-bit Standard Identifier (ID10 .. ID0)
      for (let i = 10; i >= 0; i--) {
        const b = (frame.id >> i) & 1;
        bits.push(b);
        bitNames.push(`ID${i}`);
      }
      // RTR bit (0 = Data frame, 1 = Remote frame)
      const rtr = frame.isRtr ? 1 : 0;
      bits.push(rtr);
      bitNames.push("RTR");

      // IDE bit (0 = Standard 11-bit)
      bits.push(0);
      bitNames.push("IDE");
    } else {
      // 29-bit Extended Identifier: Base ID (ID28 .. ID18)
      for (let i = 28; i >= 18; i--) {
        const b = (frame.id >> i) & 1;
        bits.push(b);
        bitNames.push(`ID${i}`);
      }
      // SRR bit (Recessive 1 for extended)
      bits.push(1);
      bitNames.push("SRR");

      // IDE bit (Recessive 1 for extended)
      bits.push(1);
      bitNames.push("IDE");

      // Extended ID (ID17 .. ID0)
      for (let i = 17; i >= 0; i--) {
        const b = (frame.id >> i) & 1;
        bits.push(b);
        bitNames.push(`ID${i}`);
      }
      // RTR bit
      const rtr = frame.isRtr ? 1 : 0;
      bits.push(rtr);
      bitNames.push("RTR");
    }

    return { bits, bitNames };
  }
}
