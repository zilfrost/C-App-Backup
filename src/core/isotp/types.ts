/**
 * ISO 15765-2 (ISO-TP) Network Layer Protocol Types
 * Transport layer protocol for multi-frame CAN diagnostic messaging.
 */

export const IsoTpFrameType = {
  SINGLE_FRAME: 0,       // 0x0N: 1 to 7 payload bytes (Classic CAN)
  FIRST_FRAME: 1,        // 0x1L LL: 12-bit message length (8 to 4095 bytes)
  CONSECUTIVE_FRAME: 2,  // 0x2N: Sequence number 0-15 (starts at 1)
  FLOW_CONTROL: 3        // 0x3F BS ST: Flow status (0=CTS, 1=WAIT, 2=OVFLW)
} as const;
export type IsoTpFrameType = typeof IsoTpFrameType[keyof typeof IsoTpFrameType];

export const FlowStatus = {
  CONTINUE_TO_SEND: 0,
  WAIT: 1,
  OVERFLOW: 2
} as const;
export type FlowStatus = typeof FlowStatus[keyof typeof FlowStatus];

export interface IsoTpPacket {
  frameType: IsoTpFrameType;
  dl: number;             // Data length (for SF or FF)
  sn?: number;            // Sequence number (for CF, 0-15)
  fs?: FlowStatus;        // Flow status (for FC)
  bs?: number;            // Block size (for FC, 0 = unlimited)
  stMin?: number;         // Separation time in ms (for FC)
  payload: number[];      // Raw data bytes inside this frame
}

export interface IsoTpChannelConfig {
  rxId: number;           // Standard/extended CAN ID for receiving (e.g. 0x7E0)
  txId: number;           // CAN ID for transmitting responses (e.g. 0x7E8)
  blockSize: number;      // Maximum CFs before requiring another FC (default 8)
  stMinMs: number;        // Separation time between consecutive frames in ms (default 10)
  p2TimeoutMs?: number;   // Response timeout
}
