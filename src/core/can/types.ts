/**
 * CAN 2.0B and CAN FD Core Types
 * Supporting standard (11-bit) and extended (29-bit) identifiers,
 * bit-rate switching (BRS), and flexible data rate (up to 64 bytes).
 */

export interface CanFrame {
  id: number;              // 11-bit or 29-bit identifier
  isExtended: boolean;     // IDE bit (false = 11-bit Standard, true = 29-bit Extended)
  isRtr: boolean;          // Remote Transmission Request
  isFd: boolean;           // FDF bit (true = CAN FD, false = Classic CAN 2.0B)
  brs?: boolean;           // Bit Rate Switch (CAN FD only)
  esi?: boolean;           // Error State Indicator (CAN FD only)
  dlc: number;             // Data Length Code (0-8 for Classic, 0-15 for FD)
  data: number[];          // Byte array (length 0 to 64)
  crc?: number;            // 15-bit or 17-bit CRC
}

export interface ArbitrationStep {
  bitIndex: number;
  bitName: string;
  transmittingBits: Record<string, number>; // nodeId -> bit (0 dominant, 1 recessive)
  busLevel: number;                         // 0 dominant, 1 recessive
  activeNodes: string[];                    // Nodes still competing
  eliminatedNodes: string[];                // Nodes that dropped out at this step
}

export interface ArbitrationResult {
  winnerNode: string;
  winningFrame: CanFrame;
  totalSteps: number;
  steps: ArbitrationStep[];
}
