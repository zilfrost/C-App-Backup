/**
 * ISO 14229-1 (UDS) Virtual Diagnostic Server (Virtual ECU)
 * Pure deterministic state machine supporting standard services, sessions, and security access.
 */

import { UdsSid, UdsNrc, DiagnosticSession, SecurityState } from './types.ts';
import type { UdsResponse } from './types.ts';

export class UdsVirtualEcu {
  // ECU State
  public activeSession: DiagnosticSession = DiagnosticSession.DEFAULT;
  public securityState: SecurityState = SecurityState.LOCKED;
  private currentSeed: number = 0;
  private failedSecurityAttempts: number = 0;
  private lastTesterPresentTick: number = 0;
  private p2Ms: number = 50;
  private p2StarMs: number = 5000;
  private s3Ms: number = 5000;

  // Stored Data Identifiers (DIDs)
  private didStore: Map<number, number[]> = new Map([
    [0xF190, Array.from("WVWZZZ1KZAW123456", (c) => c.charCodeAt(0))], // Standard VIN (17 bytes)
    [0xF186, [DiagnosticSession.DEFAULT]],                          // Active session
    [0xF189, [0x01, 0x00, 0x02]],                                   // Software Version 1.0.2
    [0xF18C, [0x53, 0x54, 0x4D, 0x33, 0x32, 0x46, 0x34, 0x30, 0x37]], // ECU Serial "STM32F407"
    [0x0100, [0x00, 0x00]]                                          // Engine Speed raw
  ]);

  constructor() {}

  /**
   * Advances the ECU S3 server keepalive timer in non-default sessions.
   * Falls back to Default Session and locks security on S3 timeout (5000 ms).
   */
  public tick(deltaMs: number): void {
    if (this.activeSession === DiagnosticSession.DEFAULT) {
      this.lastTesterPresentTick = 0;
      return;
    }
    this.lastTesterPresentTick += deltaMs;
    if (this.lastTesterPresentTick >= this.s3Ms) {
      this.activeSession = DiagnosticSession.DEFAULT;
      this.securityState = SecurityState.LOCKED;
      this.didStore.set(0xF186, [DiagnosticSession.DEFAULT]);
      this.lastTesterPresentTick = 0;
    }
  }

  /**
   * Processes a raw UDS diagnostic request buffer and returns the ECU response.
   */
  public processRequest(request: number[]): UdsResponse {
    if (request.length === 0) {
      return this.makeNegativeResponse(0x00, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }

    const rawSid = request[0];

    // Check if subfunction exists and inspect suppressPosRspMsgIndicationBit (bit 7 = 0x80)
    let suppressPositive = false;
    let subFunction = 0;
    if (request.length > 1) {
      suppressPositive = (request[1] & 0x80) !== 0;
      subFunction = request[1] & 0x7F; // Clear suppress bit
    }

    switch (rawSid) {
      case UdsSid.DIAGNOSTIC_SESSION_CONTROL:
        return this.handleDiagnosticSessionControl(request, subFunction, suppressPositive);

      case UdsSid.ECU_RESET:
        return this.handleEcuReset(request, subFunction, suppressPositive);

      case UdsSid.READ_DATA_BY_IDENTIFIER:
        return this.handleReadDataByIdentifier(request);

      case UdsSid.WRITE_DATA_BY_IDENTIFIER:
        return this.handleWriteDataByIdentifier(request);

      case UdsSid.SECURITY_ACCESS:
        return this.handleSecurityAccess(request, subFunction, suppressPositive);

      case UdsSid.TESTER_PRESENT:
        return this.handleTesterPresent(request, subFunction, suppressPositive);

      case UdsSid.ROUTINE_CONTROL:
        return this.handleRoutineControl(request, subFunction, suppressPositive);

      default:
        return this.makeNegativeResponse(rawSid, UdsNrc.SERVICE_NOT_SUPPORTED);
    }
  }

  /**
   * SID 0x10: DiagnosticSessionControl
   */
  private handleDiagnosticSessionControl(req: number[], sessionType: number, suppress: boolean): UdsResponse {
    if (req.length !== 2) {
      return this.makeNegativeResponse(UdsSid.DIAGNOSTIC_SESSION_CONTROL, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }

    if (sessionType !== DiagnosticSession.DEFAULT &&
        sessionType !== DiagnosticSession.PROGRAMMING &&
        sessionType !== DiagnosticSession.EXTENDED) {
      return this.makeNegativeResponse(UdsSid.DIAGNOSTIC_SESSION_CONTROL, UdsNrc.SUB_FUNCTION_NOT_SUPPORTED);
    }

    // Programming session preconditions check: must transition from Extended
    if (sessionType === DiagnosticSession.PROGRAMMING && this.activeSession === DiagnosticSession.DEFAULT) {
      return this.makeNegativeResponse(UdsSid.DIAGNOSTIC_SESSION_CONTROL, UdsNrc.CONDITIONS_NOT_CORRECT);
    }

    this.activeSession = sessionType as DiagnosticSession;
    // Lock security when changing session
    if (sessionType === DiagnosticSession.DEFAULT) {
      this.securityState = SecurityState.LOCKED;
    }

    // Update DID 0xF186 (Active session)
    this.didStore.set(0xF186, [this.activeSession]);

    // Positive Response: [SID + 0x40, sessionType, P2_MSB, P2_LSB, P2*_MSB, P2*_LSB]
    const p2Msb = (this.p2Ms >> 8) & 0xFF;
    const p2Lsb = this.p2Ms & 0xFF;
    const p2StarMsb = (this.p2StarMs >> 8) & 0xFF;
    const p2StarLsb = this.p2StarMs & 0xFF;

    return {
      isPositive: true,
      sid: UdsSid.DIAGNOSTIC_SESSION_CONTROL + 0x40,
      payload: [sessionType, p2Msb, p2Lsb, p2StarMsb, p2StarLsb],
      suppressed: suppress
    };
  }

  /**
   * SID 0x11: ECUReset
   */
  private handleEcuReset(req: number[], resetType: number, suppress: boolean): UdsResponse {
    if (req.length < 2) {
      return this.makeNegativeResponse(UdsSid.ECU_RESET, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }

    if (resetType !== 0x01 && resetType !== 0x02 && resetType !== 0x03) {
      return this.makeNegativeResponse(UdsSid.ECU_RESET, UdsNrc.SUB_FUNCTION_NOT_SUPPORTED);
    }

    // Reset session and security to power-on state
    this.activeSession = DiagnosticSession.DEFAULT;
    this.securityState = SecurityState.LOCKED;
    this.didStore.set(0xF186, [DiagnosticSession.DEFAULT]);

    return {
      isPositive: true,
      sid: UdsSid.ECU_RESET + 0x40,
      payload: [resetType],
      suppressed: suppress
    };
  }

  /**
   * SID 0x22: ReadDataByIdentifier
   */
  private handleReadDataByIdentifier(req: number[]): UdsResponse {
    if (req.length < 3 || ((req.length - 1) % 2) !== 0) {
      return this.makeNegativeResponse(UdsSid.READ_DATA_BY_IDENTIFIER, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }

    const did = (req[1] << 8) | req[2];

    if (!this.didStore.has(did)) {
      return this.makeNegativeResponse(UdsSid.READ_DATA_BY_IDENTIFIER, UdsNrc.REQUEST_OUT_OF_RANGE);
    }

    const data = this.didStore.get(did)!;
    return {
      isPositive: true,
      sid: UdsSid.READ_DATA_BY_IDENTIFIER + 0x40,
      payload: [req[1], req[2], ...data]
    };
  }

  /**
   * SID 0x2E: WriteDataByIdentifier
   */
  private handleWriteDataByIdentifier(req: number[]): UdsResponse {
    if (req.length < 4) {
      return this.makeNegativeResponse(UdsSid.WRITE_DATA_BY_IDENTIFIER, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }

    // Require extended session for writing
    if (this.activeSession === DiagnosticSession.DEFAULT) {
      return this.makeNegativeResponse(UdsSid.WRITE_DATA_BY_IDENTIFIER, UdsNrc.SERVICE_NOT_SUPPORTED_IN_ACTIVE_SESSION);
    }

    // Require security unlocked
    if (this.securityState !== SecurityState.UNLOCKED) {
      return this.makeNegativeResponse(UdsSid.WRITE_DATA_BY_IDENTIFIER, UdsNrc.SECURITY_ACCESS_DENIED);
    }

    const did = (req[1] << 8) | req[2];
    const writeData = req.slice(3);

    // Read-only protected DIDs
    if (did === 0xF190 || did === 0xF186 || did === 0xF18C) {
      return this.makeNegativeResponse(UdsSid.WRITE_DATA_BY_IDENTIFIER, UdsNrc.CONDITIONS_NOT_CORRECT);
    }

    this.didStore.set(did, writeData);

    return {
      isPositive: true,
      sid: UdsSid.WRITE_DATA_BY_IDENTIFIER + 0x40,
      payload: [req[1], req[2]]
    };
  }

  /**
   * SID 0x27: SecurityAccess (Seed/Key Algorithm)
   * Standard algorithm: Key = Seed XOR 0x4D53 (for level 1)
   */
  private handleSecurityAccess(req: number[], subFunc: number, suppress: boolean): UdsResponse {
    // Security Access only permitted in non-default sessions
    if (this.activeSession === DiagnosticSession.DEFAULT) {
      return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.SERVICE_NOT_SUPPORTED_IN_ACTIVE_SESSION);
    }

    // 1. Request Seed (Odd sub-function e.g. 0x01)
    if ((subFunc % 2) === 1) {
      if (req.length !== 2) {
        return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
      }

      // If already unlocked, return Seed = 0x00000000
      if (this.securityState === SecurityState.UNLOCKED) {
        return {
          isPositive: true,
          sid: UdsSid.SECURITY_ACCESS + 0x40,
          payload: [subFunc, 0x00, 0x00, 0x00, 0x00],
          suppressed: suppress
        };
      }

      // Generate non-zero seed
      this.currentSeed = 0x12345678;
      this.securityState = SecurityState.SEED_SENT;

      const s0 = (this.currentSeed >> 24) & 0xFF;
      const s1 = (this.currentSeed >> 16) & 0xFF;
      const s2 = (this.currentSeed >> 8) & 0xFF;
      const s3 = this.currentSeed & 0xFF;

      return {
        isPositive: true,
        sid: UdsSid.SECURITY_ACCESS + 0x40,
        payload: [subFunc, s0, s1, s2, s3],
        suppressed: suppress
      };
    }

    // 2. Send Key (Even sub-function e.g. 0x02)
    if ((subFunc % 2) === 0) {
      if (req.length !== 6) { // SID + SubFunc + 4-byte key
        return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
      }

      if (this.securityState !== SecurityState.SEED_SENT) {
        return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.REQUEST_SEQUENCE_ERROR);
      }

      const receivedKey = (req[2] << 24) | (req[3] << 16) | (req[4] << 8) | req[5];
      const expectedKey = this.currentSeed ^ 0x4D534F47; // Test secret key formula

      if (receivedKey === expectedKey) {
        this.securityState = SecurityState.UNLOCKED;
        this.failedSecurityAttempts = 0;
        return {
          isPositive: true,
          sid: UdsSid.SECURITY_ACCESS + 0x40,
          payload: [subFunc],
          suppressed: suppress
        };
      } else {
        this.securityState = SecurityState.LOCKED;
        this.failedSecurityAttempts++;
        if (this.failedSecurityAttempts >= 3) {
          return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.EXCEEDED_NUMBER_OF_ATTEMPTS);
        }
        return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.INVALID_KEY);
      }
    }

    return this.makeNegativeResponse(UdsSid.SECURITY_ACCESS, UdsNrc.SUB_FUNCTION_NOT_SUPPORTED);
  }

  /**
   * SID 0x3E: TesterPresent
   */
  private handleTesterPresent(req: number[], subFunc: number, suppress: boolean): UdsResponse {
    if (req.length !== 2) {
      return this.makeNegativeResponse(UdsSid.TESTER_PRESENT, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }
    if (subFunc !== 0x00) {
      return this.makeNegativeResponse(UdsSid.TESTER_PRESENT, UdsNrc.SUB_FUNCTION_NOT_SUPPORTED);
    }

    // Reset S3 session keepalive timer
    this.lastTesterPresentTick = 0;

    return {
      isPositive: true,
      sid: UdsSid.TESTER_PRESENT + 0x40,
      payload: [0x00],
      suppressed: suppress
    };
  }

  /**
   * SID 0x31: RoutineControl
   */
  private handleRoutineControl(req: number[], subFunc: number, suppress: boolean): UdsResponse {
    if (req.length < 4) {
      return this.makeNegativeResponse(UdsSid.ROUTINE_CONTROL, UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT);
    }

    const routineId = (req[2] << 8) | req[3];

    // Example Routine 0xFF00: Erase Flash Memory (Requires Programming Session & Unlocked Security)
    if (routineId === 0xFF00) {
      if (this.activeSession !== DiagnosticSession.PROGRAMMING) {
        return this.makeNegativeResponse(UdsSid.ROUTINE_CONTROL, UdsNrc.SERVICE_NOT_SUPPORTED_IN_ACTIVE_SESSION);
      }
      if (this.securityState !== SecurityState.UNLOCKED) {
        return this.makeNegativeResponse(UdsSid.ROUTINE_CONTROL, UdsNrc.SECURITY_ACCESS_DENIED);
      }

      return {
        isPositive: true,
        sid: UdsSid.ROUTINE_CONTROL + 0x40,
        payload: [subFunc, req[2], req[3], 0x00 /* Routine finished successfully */],
        suppressed: suppress
      };
    }

    return this.makeNegativeResponse(UdsSid.ROUTINE_CONTROL, UdsNrc.REQUEST_OUT_OF_RANGE);
  }

  private makeNegativeResponse(sid: number, nrc: UdsNrc): UdsResponse {
    return {
      isPositive: false,
      sid: 0x7F,
      nrc,
      payload: [0x7F, sid & 0xFF, nrc]
    };
  }

  public getDid(did: number): number[] | undefined {
    return this.didStore.get(did);
  }
}
