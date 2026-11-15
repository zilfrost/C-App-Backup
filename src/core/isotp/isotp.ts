/**
 * ISO 15765-2 (ISO-TP) Transport Protocol Engine
 * Segments and reassembles diagnostic frames across CAN buses.
 */

import { IsoTpFrameType, FlowStatus } from './types.ts';
import type { IsoTpPacket, IsoTpChannelConfig } from './types.ts';

export class IsoTpEngine {
  private config: IsoTpChannelConfig;

  // Reassembly state
  private isReassembling: boolean = false;
  private expectedTotalLength: number = 0;
  private receivedPayload: number[] = [];
  private expectedSequenceNumber: number = 1;
  private currentBlockCount: number = 0;

  constructor(config?: Partial<IsoTpChannelConfig>) {
    this.config = {
      rxId: 0x7E0,
      txId: 0x7E8,
      blockSize: 8,
      stMinMs: 10,
      p2TimeoutMs: 1000,
      ...config
    };
  }

  /**
   * Segments an arbitrary payload into a sequence of raw CAN frame byte arrays.
   */
  public segmentMessage(data: number[]): number[][] {
    const totalLen = data.length;
    if (totalLen === 0) return [];

    // 1. Single Frame (SF) for payload <= 7 bytes
    if (totalLen <= 7) {
      const pciByte = ((IsoTpFrameType.SINGLE_FRAME & 0x0F) << 4) | (totalLen & 0x0F);
      const frame = [pciByte, ...data];
      // Pad to 8 bytes per classic CAN standard
      while (frame.length < 8) frame.push(0xAA);
      return [frame];
    }

    // 2. Multi-Frame Transmission: First Frame (FF) followed by Consecutive Frames (CF)
    if (totalLen > 4095) {
      throw new Error(`Payload exceeds maximum 12-bit ISO-TP length of 4095 bytes (got ${totalLen}).`);
    }

    const frames: number[][] = [];

    // First Frame (FF): PCI = 0x1000 | totalLen
    const byte0 = 0x10 | ((totalLen >> 8) & 0x0F);
    const byte1 = totalLen & 0xFF;
    const ffPayload = data.slice(0, 6);
    frames.push([byte0, byte1, ...ffPayload]);

    let offset = 6;
    let sequenceNumber = 1; // CF sequence starts at 1 immediately after FF

    while (offset < totalLen) {
      const pciByte = 0x20 | (sequenceNumber & 0x0F);
      const chunk = data.slice(offset, offset + 7);
      const cfFrame = [pciByte, ...chunk];
      while (cfFrame.length < 8) cfFrame.push(0xAA); // Padding
      frames.push(cfFrame);

      offset += 7;
      sequenceNumber = (sequenceNumber + 1) & 0x0F; // Wraps 0-15
    }

    return frames;
  }

  /**
   * Generates an ISO-TP Flow Control (FC) frame.
   */
  public generateFlowControl(status: FlowStatus = FlowStatus.CONTINUE_TO_SEND): number[] {
    const byte0 = 0x30 | (status & 0x0F);
    const byte1 = this.config.blockSize & 0xFF;
    const byte2 = this.config.stMinMs & 0xFF;
    return [byte0, byte1, byte2, 0xAA, 0xAA, 0xAA, 0xAA, 0xAA];
  }

  /**
   * Parses an individual 8-byte CAN frame into an ISO-TP packet structure.
   */
  public parseFrame(canBytes: number[]): IsoTpPacket {
    if (canBytes.length < 1) {
      throw new Error("CAN frame cannot be empty.");
    }

    const pciType = (canBytes[0] >> 4) & 0x0F;

    switch (pciType) {
      case IsoTpFrameType.SINGLE_FRAME: {
        const dl = canBytes[0] & 0x0F;
        const payload = canBytes.slice(1, 1 + dl);
        return { frameType: IsoTpFrameType.SINGLE_FRAME, dl, payload };
      }

      case IsoTpFrameType.FIRST_FRAME: {
        const dl = ((canBytes[0] & 0x0F) << 8) | canBytes[1];
        const payload = canBytes.slice(2, 8);
        return { frameType: IsoTpFrameType.FIRST_FRAME, dl, payload };
      }

      case IsoTpFrameType.CONSECUTIVE_FRAME: {
        const sn = canBytes[0] & 0x0F;
        const payload = canBytes.slice(1, 8);
        return { frameType: IsoTpFrameType.CONSECUTIVE_FRAME, dl: payload.length, sn, payload };
      }

      case IsoTpFrameType.FLOW_CONTROL: {
        const fs = (canBytes[0] & 0x0F) as FlowStatus;
        const bs = canBytes[1];
        const stMin = canBytes[2];
        return { frameType: IsoTpFrameType.FLOW_CONTROL, dl: 0, fs, bs, stMin, payload: [] };
      }

      default:
        throw new Error(`Unknown ISO-TP PCI Frame Type: 0x${pciType.toString(16)}`);
    }
  }

  /**
   * Feeds an incoming CAN frame into the reassembler.
   * Returns:
   * - { complete: true, data: number[] } when a full multi-frame message is finished.
   * - { complete: false, flowControlNeeded: boolean } while waiting for consecutive frames.
   */
  public receiveFrame(canBytes: number[]): { complete: boolean; data?: number[]; flowControlNeeded?: boolean; error?: string } {
    const packet = this.parseFrame(canBytes);

    if (packet.frameType === IsoTpFrameType.SINGLE_FRAME) {
      this.resetReceiver();
      return { complete: true, data: packet.payload };
    }

    if (packet.frameType === IsoTpFrameType.FIRST_FRAME) {
      this.isReassembling = true;
      this.expectedTotalLength = packet.dl;
      this.receivedPayload = [...packet.payload];
      this.expectedSequenceNumber = 1;
      this.currentBlockCount = 1;

      // Receiver must respond with Flow Control (Clear to Send)
      return { complete: false, flowControlNeeded: true };
    }

    if (packet.frameType === IsoTpFrameType.CONSECUTIVE_FRAME) {
      if (!this.isReassembling) {
        return { complete: false, error: "Unexpected Consecutive Frame without First Frame." };
      }

      if (packet.sn !== this.expectedSequenceNumber) {
        const err = `Sequence number mismatch: Expected ${this.expectedSequenceNumber}, got ${packet.sn}`;
        this.resetReceiver();
        return { complete: false, error: err };
      }

      const needed = this.expectedTotalLength - this.receivedPayload.length;
      const takeCount = Math.min(packet.payload.length, needed);
      this.receivedPayload.push(...packet.payload.slice(0, takeCount));

      this.expectedSequenceNumber = (this.expectedSequenceNumber + 1) & 0x0F;
      this.currentBlockCount++;

      // Check if transfer complete
      if (this.receivedPayload.length >= this.expectedTotalLength) {
        const completedData = [...this.receivedPayload];
        this.resetReceiver();
        return { complete: true, data: completedData };
      }

      // Check if block size limit reached requiring another FC
      let fcNeeded = false;
      if (this.config.blockSize > 0 && this.currentBlockCount >= this.config.blockSize) {
        fcNeeded = true;
        this.currentBlockCount = 0;
      }

      return { complete: false, flowControlNeeded: fcNeeded };
    }

    return { complete: false };
  }

  public resetReceiver(): void {
    this.isReassembling = false;
    this.expectedTotalLength = 0;
    this.receivedPayload = [];
    this.expectedSequenceNumber = 1;
    this.currentBlockCount = 0;
  }
}
