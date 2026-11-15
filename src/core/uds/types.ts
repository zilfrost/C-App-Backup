/**
 * ISO 14229-1 (UDS) Unified Diagnostic Services Types
 */

export const UdsSid = {
  DIAGNOSTIC_SESSION_CONTROL: 0x10,
  ECU_RESET: 0x11,
  CLEAR_DIAGNOSTIC_INFORMATION: 0x14,
  READ_DTC_INFORMATION: 0x19,
  READ_DATA_BY_IDENTIFIER: 0x22,
  SECURITY_ACCESS: 0x27,
  COMMUNICATION_CONTROL: 0x28,
  WRITE_DATA_BY_IDENTIFIER: 0x2E,
  ROUTINE_CONTROL: 0x31,
  REQUEST_DOWNLOAD: 0x34,
  REQUEST_UPLOAD: 0x35,
  TRANSFER_DATA: 0x36,
  REQUEST_TRANSFER_EXIT: 0x37,
  TESTER_PRESENT: 0x3E,
  CONTROL_DTC_SETTING: 0x85
} as const;
export type UdsSid = typeof UdsSid[keyof typeof UdsSid];

export const UdsNrc = {
  GENERAL_REJECT: 0x10,
  SERVICE_NOT_SUPPORTED: 0x11,
  SUB_FUNCTION_NOT_SUPPORTED: 0x12,
  INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT: 0x13,
  RESPONSE_TOO_LONG: 0x14,
  BUSY_REPEAT_REQUEST: 0x21,
  CONDITIONS_NOT_CORRECT: 0x22,
  REQUEST_SEQUENCE_ERROR: 0x24,
  REQUEST_OUT_OF_RANGE: 0x31,
  SECURITY_ACCESS_DENIED: 0x33,
  INVALID_KEY: 0x35,
  EXCEEDED_NUMBER_OF_ATTEMPTS: 0x36,
  REQUIRED_TIME_DELAY_NOT_EXPIRED: 0x37,
  UPLOAD_DOWNLOAD_NOT_ACCEPTED: 0x70,
  TRANSFER_DATA_SUSPENDED: 0x71,
  GENERAL_PROGRAMMING_FAILURE: 0x72,
  WRONG_BLOCK_SEQUENCE_COUNTER: 0x73,
  REQUEST_CORRECTLY_RECEIVED_RESPONSE_PENDING: 0x78,
  SUB_FUNCTION_NOT_SUPPORTED_IN_ACTIVE_SESSION: 0x7E,
  SERVICE_NOT_SUPPORTED_IN_ACTIVE_SESSION: 0x7F
} as const;
export type UdsNrc = typeof UdsNrc[keyof typeof UdsNrc];

export const DiagnosticSession = {
  DEFAULT: 0x01,
  PROGRAMMING: 0x02,
  EXTENDED: 0x03,
  SAFETY_SYSTEM: 0x04
} as const;
export type DiagnosticSession = typeof DiagnosticSession[keyof typeof DiagnosticSession];

export const SecurityState = {
  LOCKED: 0,
  SEED_SENT: 1,
  UNLOCKED: 2
} as const;
export type SecurityState = typeof SecurityState[keyof typeof SecurityState];

export interface UdsResponse {
  isPositive: boolean;
  sid: number;             // Response SID: Request SID + 0x40 if positive, 0x7F if negative
  nrc?: UdsNrc;            // Negative Response Code if negative
  payload: number[];       // Response data bytes
  suppressed?: boolean;    // True if suppressPosRspMsgIndicationBit (0x80) was set
}
