/**
 * Unit Test Suite: ISO 15765-2 (ISO-TP) Segmentation and Reassembly
 */

import { IsoTpEngine } from '../../src/core/isotp/isotp.ts';
import { IsoTpFrameType, FlowStatus } from '../../src/core/isotp/types.ts';

export async function runIsoTpTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  function test(name: string, fn: () => void) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (e: any) {
      results.push({ name, passed: false, error: e.message || String(e) });
    }
  }

  test("Single Frame (SF) Segmentation for Small Payload (<= 7 bytes)", () => {
    const engine = new IsoTpEngine();
    const data = [0x22, 0xF1, 0x90]; // UDS Read DID VIN (3 bytes)
    const frames = engine.segmentMessage(data);

    if (frames.length !== 1) {
      throw new Error(`Expected 1 Single Frame, got ${frames.length}`);
    }

    const frame = frames[0];
    // Byte 0 must be PCI 0x03 (Single Frame, length 3)
    if (frame[0] !== 0x03) {
      throw new Error(`Expected PCI 0x03, got 0x${frame[0].toString(16)}`);
    }
    // Bytes 1-3 must match payload
    if (frame[1] !== 0x22 || frame[2] !== 0xF1 || frame[3] !== 0x90) {
      throw new Error("Payload bytes do not match original request.");
    }
  });

  test("Multi-Frame First Frame (FF) and Consecutive Frames (CF) Segmentation", () => {
    const engine = new IsoTpEngine();
    // 20-byte payload
    const data = Array.from({ length: 20 }, (_, i) => i + 1);
    const frames = engine.segmentMessage(data);

    // Frame 0: First Frame carrying 6 bytes
    // Frame 1: Consecutive Frame 1 carrying 7 bytes (total 13)
    // Frame 2: Consecutive Frame 2 carrying 7 bytes (total 20)
    if (frames.length !== 3) {
      throw new Error(`Expected 3 frames for 20 bytes, got ${frames.length}`);
    }

    // First Frame check: length 20 = 0x014 -> PCI = 0x10 0x14
    if (frames[0][0] !== 0x10 || frames[0][1] !== 0x14) {
      throw new Error(`FF PCI mismatch: expected 0x10 0x14, got 0x${frames[0][0].toString(16)} 0x${frames[0][1].toString(16)}`);
    }

    // CF 1: Sequence number 1 -> PCI = 0x21
    if (frames[1][0] !== 0x21) {
      throw new Error(`CF1 PCI mismatch: expected 0x21, got 0x${frames[1][0].toString(16)}`);
    }

    // CF 2: Sequence number 2 -> PCI = 0x22
    if (frames[2][0] !== 0x22) {
      throw new Error(`CF2 PCI mismatch: expected 0x22, got 0x${frames[2][0].toString(16)}`);
    }
  });

  test("Full Roundtrip Multi-Frame Reassembly over Simulated Network", () => {
    const sender = new IsoTpEngine();
    const receiver = new IsoTpEngine();

    // 45-byte simulated UDS response
    const originalMessage = Array.from({ length: 45 }, (_, i) => (i * 3) & 0xFF);
    const txFrames = sender.segmentMessage(originalMessage);

    // 1. Send First Frame
    const ffResult = receiver.receiveFrame(txFrames[0]);
    if (ffResult.complete || !ffResult.flowControlNeeded) {
      throw new Error("Receiver failed to request Flow Control upon First Frame.");
    }

    // 2. Receiver generates Flow Control (Clear to Send)
    const fcFrame = receiver.generateFlowControl(FlowStatus.CONTINUE_TO_SEND);
    const fcPacket = sender.parseFrame(fcFrame);
    if (fcPacket.frameType !== IsoTpFrameType.FLOW_CONTROL || fcPacket.fs !== FlowStatus.CONTINUE_TO_SEND) {
      throw new Error("Invalid Flow Control packet generated.");
    }

    // 3. Send all remaining Consecutive Frames
    let finalResult = null;
    for (let i = 1; i < txFrames.length; i++) {
      finalResult = receiver.receiveFrame(txFrames[i]);
    }

    if (!finalResult || !finalResult.complete || !finalResult.data) {
      throw new Error("Multi-frame reassembly did not complete.");
    }

    if (finalResult.data.length !== originalMessage.length) {
      throw new Error(`Reassembled length mismatch: expected ${originalMessage.length}, got ${finalResult.data.length}`);
    }

    for (let j = 0; j < originalMessage.length; j++) {
      if (finalResult.data[j] !== originalMessage[j]) {
        throw new Error(`Byte mismatch at index ${j}: expected ${originalMessage[j]}, got ${finalResult.data[j]}`);
      }
    }
  });

  return results;
}
