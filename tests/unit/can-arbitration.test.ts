/**
 * Unit Test Suite: CAN 2.0B / CAN FD Framing & Multi-Node Bus Arbitration
 */

import { CanFrameCodec } from '../../src/core/can/frame.ts';
import { CanBusSimulator } from '../../src/core/can/arbitration.ts';
import type { CanFrame } from '../../src/core/can/types.ts';

export async function runCanTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  function test(name: string, fn: () => void) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (e: any) {
      results.push({ name, passed: false, error: e.message || String(e) });
    }
  }

  test("CAN DLC to Payload Byte Mapping", () => {
    // Classic CAN (0-8)
    for (let d = 0; d <= 8; d++) {
      if (CanFrameCodec.dlcToByteCount(d, false) !== d) {
        throw new Error(`Classic CAN DLC ${d} failed`);
      }
    }
    // CAN FD non-linear mapping
    if (CanFrameCodec.dlcToByteCount(9, true) !== 12) throw new Error("FD DLC 9 != 12");
    if (CanFrameCodec.dlcToByteCount(10, true) !== 16) throw new Error("FD DLC 10 != 16");
    if (CanFrameCodec.dlcToByteCount(11, true) !== 20) throw new Error("FD DLC 11 != 20");
    if (CanFrameCodec.dlcToByteCount(12, true) !== 24) throw new Error("FD DLC 12 != 24");
    if (CanFrameCodec.dlcToByteCount(13, true) !== 32) throw new Error("FD DLC 13 != 32");
    if (CanFrameCodec.dlcToByteCount(14, true) !== 48) throw new Error("FD DLC 14 != 48");
    if (CanFrameCodec.dlcToByteCount(15, true) !== 64) throw new Error("FD DLC 15 != 64");
  });

  test("Bit Stuffing: Inserts Inverse Bit After 5 Consecutive Identical Bits", () => {
    // 5 consecutive 1s: [1, 1, 1, 1, 1] -> should become [1, 1, 1, 1, 1, 0]
    const raw = [1, 1, 1, 1, 1, 1];
    const { stuffedBits, stuffedCount } = CanFrameCodec.applyBitStuffing(raw);
    if (stuffedCount !== 1) {
      throw new Error(`Expected 1 stuffed bit, got ${stuffedCount}`);
    }
    // Index 5 should be the stuffed 0
    if (stuffedBits[5] !== 0) {
      throw new Error(`Expected stuffed bit 0 at index 5, got ${stuffedBits[5]}`);
    }
  });

  test("CAN Arbitration: Lower Identifier Wins (ID 0x100 vs ID 0x200)", () => {
    const frameA: CanFrame = {
      id: 0x100, // 0b001 0000 0000 (Dominant 0 at bit 9)
      isExtended: false,
      isRtr: false,
      isFd: false,
      dlc: 8,
      data: [1, 2, 3, 4, 5, 6, 7, 8]
    };

    const frameB: CanFrame = {
      id: 0x200, // 0b010 0000 0000 (Recessive 1 at bit 9)
      isExtended: false,
      isRtr: false,
      isFd: false,
      dlc: 8,
      data: [9, 8, 7, 6, 5, 4, 3, 2]
    };

    const result = CanBusSimulator.simulateArbitration({
      "NodeA_Engine": frameA,
      "NodeB_Transmission": frameB
    });

    if (result.winnerNode !== "NodeA_Engine") {
      throw new Error(`Expected NodeA_Engine (ID 0x100) to win, but got ${result.winnerNode}`);
    }
  });

  test("CAN Arbitration: Standard 11-bit Frame Beats Extended 29-bit on Same Base ID", () => {
    // Both share the same base identifier 0x100.
    // In Standard, the IDE bit is Dominant 0.
    // In Extended, the IDE bit is Recessive 1.
    // Therefore, the Standard frame MUST win arbitration!
    const stdFrame: CanFrame = {
      id: 0x100,
      isExtended: false,
      isRtr: false,
      isFd: false,
      dlc: 4,
      data: [0xAA, 0xBB, 0xCC, 0xDD]
    };

    const extFrame: CanFrame = {
      id: (0x100 << 18), // Same 11-bit base identifier in top bits
      isExtended: true,
      isRtr: false,
      isFd: false,
      dlc: 4,
      data: [0x11, 0x22, 0x33, 0x44]
    };

    const result = CanBusSimulator.simulateArbitration({
      "Standard_Node": stdFrame,
      "Extended_Node": extFrame
    });

    if (result.winnerNode !== "Standard_Node") {
      throw new Error(`Standard frame failed to win against extended frame with identical base ID! Winner: ${result.winnerNode}`);
    }
  });

  return results;
}
