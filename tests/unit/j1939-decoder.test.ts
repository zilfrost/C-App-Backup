/**
 * Unit Test Suite: SAE J1939 Identifier Decoding & PGN/SPN Extraction
 */

import { J1939Engine, type SpnDefinition } from '../../src/core/j1939/j1939.ts';

export async function runJ1939Tests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  function test(name: string, fn: () => void) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (e: any) {
      results.push({ name, passed: false, error: e.message || String(e) });
    }
  }

  test("Decodes PDU2 Broadcast ID: CCVS (Cruise Control / Vehicle Speed 0x18FEF100)", () => {
    // 0x18FEF100: Priority 6, PF 0xFE (>= 240 -> PDU2), PS 0xF1, SA 0x00
    // PGN = 0xFEF1 = 65265
    const decoded = J1939Engine.decodeId(0x18FEF100);

    if (decoded.priority !== 6) throw new Error(`Priority != 6 (got ${decoded.priority})`);
    if (decoded.pduFormat !== 0xFE) throw new Error(`PF != 0xFE (got 0x${decoded.pduFormat.toString(16)})`);
    if (decoded.pduSpecific !== 0xF1) throw new Error(`PS != 0xF1 (got 0x${decoded.pduSpecific.toString(16)})`);
    if (decoded.sourceAddress !== 0x00) throw new Error(`SA != 0x00 (got 0x${decoded.sourceAddress.toString(16)})`);
    if (decoded.isPdu1 !== false) throw new Error("PDU2 marked as PDU1");
    if (decoded.pgn !== 65265) throw new Error(`PGN != 65265 (got ${decoded.pgn})`);
  });

  test("Decodes PDU1 Peer-to-Peer ID: Request PGN (0x18EA00F9)", () => {
    // 0x18EA00F9: Priority 6, PF 0xEA (< 240 -> PDU1), PS 0x00 (Destination 0), SA 0xF9
    // PGN = 0xEA00 = 59904
    const decoded = J1939Engine.decodeId(0x18EA00F9);

    if (decoded.isPdu1 !== true) throw new Error("PDU1 marked as PDU2");
    if (decoded.destinationAddress !== 0x00) throw new Error(`Destination != 0x00 (got ${decoded.destinationAddress})`);
    if (decoded.sourceAddress !== 0xF9) throw new Error(`SA != 0xF9 (got 0x${decoded.sourceAddress.toString(16)})`);
    if (decoded.pgn !== 59904) throw new Error(`PGN != 59904 (got ${decoded.pgn})`);
  });

  test("Decodes SPN Physical Values with Scaling and Offsets", () => {
    // SPN 190 (Engine Speed): bytes 4-5 (1-indexed), 16-bit, 0.125 rpm/bit, 0 offset
    const spn190: SpnDefinition = {
      spn: 190,
      name: "Engine Speed",
      startByte: 4,
      startBit: 1,
      bitLength: 16,
      resolution: 0.125,
      offset: 0,
      unit: "rpm"
    };

    // Payload with raw value 0x2000 = 8192 in bytes 4-5 (Little-Endian: byte[3]=0x00, byte[4]=0x20)
    // Physical RPM = 8192 * 0.125 = 1024 RPM
    const payload = [0x00, 0x00, 0x00, 0x00, 0x20, 0x00, 0x00, 0x00];
    const rpm = J1939Engine.decodeSpn(payload, spn190);

    if (rpm !== 1024.0) {
      throw new Error(`Expected 1024.0 RPM, got ${rpm}`);
    }
  });

  return results;
}
