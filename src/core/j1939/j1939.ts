/**
 * SAE J1939 29-Bit Identifier Decoder & Parameter Group Number (PGN) Engine
 * Used in commercial vehicles, heavy-duty trucks, and industrial CAN buses.
 */

export interface J1939IdDecoded {
  rawId: number;           // 29-bit raw identifier
  priority: number;        // Bits [28:26] (0-7, 0 highest)
  reserved: number;        // Bit [25]
  dataPage: number;        // Bit [24]
  pduFormat: number;       // Bits [23:16] (PF, 0-255)
  pduSpecific: number;     // Bits [15:8]  (PS, 0-255)
  sourceAddress: number;   // Bits [7:0]   (SA, 0-255)
  isPdu1: boolean;         // True if PF < 240 (Peer-to-Peer)
  destinationAddress: number | null; // PS if PDU1, null if PDU2
  pgn: number;             // Parameter Group Number (0 to 0x3FFFF)
  pgnHex: string;          // Hex format e.g. "0x00FEF1"
  description: string;     // Well-known name if recognized
}

export interface SpnDefinition {
  spn: number;
  name: string;
  startByte: number;       // 1-indexed (1 to 8)
  startBit: number;        // 1-indexed (1 to 8) within byte
  bitLength: number;
  resolution: number;
  offset: number;
  unit: string;
}

export class J1939Engine {
  /**
   * Registry of well-known standard SAE J1939 PGNs.
   */
  private static pgnDatabase: Record<number, string> = {
    59904: "Request PGN (0xEA00)",
    60928: "Address Claimed (0xEE00)",
    60416: "Transport Protocol Connection Management TP.CM (0xEC00)",
    60160: "Transport Protocol Data Transfer TP.DT (0xEB00)",
    61444: "Electronic Engine Controller 1 EEC1 (0xF004)",
    61443: "Electronic Engine Controller 2 EEC2 (0xF003)",
    65265: "Cruise Control / Vehicle Speed CCVS (0xFEF1)",
    65226: "Active Diagnostic Trouble Codes DM1 (0xFECA)",
    65227: "Previously Active DTCs DM2 (0xFECB)",
    65269: "Ambient Conditions (0xFEF5)",
    65262: "Engine Temperature 1 (0xFEEE)"
  };

  /**
   * Decodes a 29-bit CAN identifier according to SAE J1939-21 specification.
   */
  public static decodeId(canId: number): J1939IdDecoded {
    const rawId = canId & 0x1FFFFFFF; // 29-bit mask

    const priority = (rawId >> 26) & 0x07;
    const reserved = (rawId >> 25) & 0x01;
    const dataPage = (rawId >> 24) & 0x01;
    const pduFormat = (rawId >> 16) & 0xFF;
    const pduSpecific = (rawId >> 8) & 0xFF;
    const sourceAddress = rawId & 0xFF;

    const isPdu1 = pduFormat < 240;

    // PGN Calculation:
    // Bits: [DataPage (1 bit)] | [PDU Format (8 bits)] | [PDU Specific (8 bits if PDU2 else 0)]
    let pgn: number;
    let destinationAddress: number | null = null;

    if (isPdu1) {
      // PDU1: Peer-to-Peer. PS contains the Destination Address (DA).
      destinationAddress = pduSpecific;
      pgn = (dataPage << 16) | (pduFormat << 8);
    } else {
      // PDU2: Broadcast. PS is Group Extension (GE) and forms part of the PGN.
      destinationAddress = null;
      pgn = (dataPage << 16) | (pduFormat << 8) | pduSpecific;
    }

    const pgnHex = "0x" + pgn.toString(16).toUpperCase().padStart(6, "0");
    const description = this.pgnDatabase[pgn] || "Proprietary or Dynamic PGN";

    return {
      rawId,
      priority,
      reserved,
      dataPage,
      pduFormat,
      pduSpecific,
      sourceAddress,
      isPdu1,
      destinationAddress,
      pgn,
      pgnHex,
      description
    };
  }

  /**
   * Constructs a 29-bit J1939 CAN ID from components.
   */
  public static encodeId(priority: number, pgn: number, sourceAddress: number, destinationAddress: number = 0): number {
    const dataPage = (pgn >> 16) & 0x01;
    const pduFormat = (pgn >> 8) & 0xFF;
    const isPdu1 = pduFormat < 240;
    const pduSpecific = isPdu1 ? (destinationAddress & 0xFF) : (pgn & 0xFF);

    let canId = (priority & 0x07) << 26;
    canId |= (dataPage & 0x01) << 24;
    canId |= (pduFormat & 0xFF) << 16;
    canId |= (pduSpecific & 0xFF) << 8;
    canId |= (sourceAddress & 0xFF);

    return canId & 0x1FFFFFFF;
  }

  /**
   * Decodes an SPN parameter from an 8-byte J1939 payload.
   */
  public static decodeSpn(payload: number[], def: SpnDefinition): number | null {
    if (payload.length < 8) return null;

    // Convert startByte (1-indexed) to 0-indexed offset
    const byteOffset = def.startByte - 1;
    let rawVal = 0;

    if (def.bitLength <= 8) {
      const byteVal = payload[byteOffset];
      const bitOffset = def.startBit - 1;
      const mask = (1 << def.bitLength) - 1;
      rawVal = (byteVal >> bitOffset) & mask;
    } else if (def.bitLength === 16) {
      // J1939 standard is Little-Endian (Intel)
      rawVal = payload[byteOffset] | (payload[byteOffset + 1] << 8);
    } else if (def.bitLength === 32) {
      rawVal = payload[byteOffset] |
               (payload[byteOffset + 1] << 8) |
               (payload[byteOffset + 2] << 16) |
               (payload[byteOffset + 3] << 24);
    }

    // Special indicator checks: 0xFF / 0xFFFF = Not Available, 0xFE / 0xFEFF = Error
    const maxVal = (1 << def.bitLength) - 1;
    if (rawVal === maxVal) return null; // Signal not available

    return rawVal * def.resolution + def.offset;
  }
}
