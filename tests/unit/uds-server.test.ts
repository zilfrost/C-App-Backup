/**
 * Unit Test Suite: ISO 14229-1 (UDS) Virtual Diagnostic Server (Virtual ECU)
 */

import { UdsVirtualEcu } from '../../src/core/uds/server.ts';
import { UdsSid, UdsNrc, DiagnosticSession, SecurityState } from '../../src/core/uds/types.ts';

export async function runUdsTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  function test(name: string, fn: () => void) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (e: any) {
      results.push({ name, passed: false, error: e.message || String(e) });
    }
  }

  test("Read DID 0xF190 (VIN): Returns Standard ASCII Vehicle Identification Number", () => {
    const ecu = new UdsVirtualEcu();
    const req = [UdsSid.READ_DATA_BY_IDENTIFIER, 0xF1, 0x90];
    const resp = ecu.processRequest(req);

    if (!resp.isPositive || resp.sid !== 0x62) {
      throw new Error(`Expected positive response 0x62, got 0x${resp.sid.toString(16)} (NRC: ${resp.nrc})`);
    }

    const vinBytes = resp.payload.slice(2);
    const vinStr = Buffer.from(vinBytes).toString('ascii');
    if (vinStr !== "WVWZZZ1KZAW123456") {
      throw new Error(`VIN mismatch: got '${vinStr}'`);
    }
  });

  test("Read Non-Existent DID: Returns Negative Response NRC 0x31 (RequestOutOfRange)", () => {
    const ecu = new UdsVirtualEcu();
    const req = [UdsSid.READ_DATA_BY_IDENTIFIER, 0x99, 0x99]; // Unknown DID
    const resp = ecu.processRequest(req);

    if (resp.isPositive || resp.sid !== 0x7F || resp.nrc !== UdsNrc.REQUEST_OUT_OF_RANGE) {
      throw new Error(`Expected NRC 0x31, got positive=${resp.isPositive}, NRC=0x${resp.nrc?.toString(16)}`);
    }
  });

  test("Diagnostic Session Control: Transition from Default to Extended Session", () => {
    const ecu = new UdsVirtualEcu();
    if (ecu.activeSession !== DiagnosticSession.DEFAULT) throw new Error("ECU not in Default session initially");

    // Request Extended Session (0x10 0x03)
    const req = [UdsSid.DIAGNOSTIC_SESSION_CONTROL, DiagnosticSession.EXTENDED];
    const resp = ecu.processRequest(req);

    if (!resp.isPositive || resp.sid !== 0x50) {
      throw new Error(`Session change failed: 0x${resp.sid.toString(16)}`);
    }
    if ((ecu.activeSession as DiagnosticSession) !== DiagnosticSession.EXTENDED) {
      throw new Error("Active session was not updated to Extended.");
    }
  });

  test("Security Access (0x27): Request Seed, Calculate Key, and Unlock ECU", () => {
    const ecu = new UdsVirtualEcu();
    // 1. Must be in Extended session for Security Access
    ecu.processRequest([UdsSid.DIAGNOSTIC_SESSION_CONTROL, DiagnosticSession.EXTENDED]);

    // 2. Request Seed (Subfunction 0x01)
    const seedReq = [UdsSid.SECURITY_ACCESS, 0x01];
    const seedResp = ecu.processRequest(seedReq);
    if (!seedResp.isPositive || seedResp.payload.length < 5) {
      throw new Error(`Seed request failed: NRC 0x${seedResp.nrc?.toString(16)}`);
    }

    const seedVal = (seedResp.payload[1] << 24) |
                    (seedResp.payload[2] << 16) |
                    (seedResp.payload[3] << 8) |
                    seedResp.payload[4];

    // 3. Compute Key: Key = Seed XOR 0x4D534F47
    const computedKey = seedVal ^ 0x4D534F47;
    const k0 = (computedKey >> 24) & 0xFF;
    const k1 = (computedKey >> 16) & 0xFF;
    const k2 = (computedKey >> 8) & 0xFF;
    const k3 = computedKey & 0xFF;

    // 4. Send Key (Subfunction 0x02)
    const keyReq = [UdsSid.SECURITY_ACCESS, 0x02, k0, k1, k2, k3];
    const keyResp = ecu.processRequest(keyReq);

    if (!keyResp.isPositive || keyResp.sid !== 0x67) {
      throw new Error(`Key verification failed: NRC 0x${keyResp.nrc?.toString(16)}`);
    }
    if (ecu.securityState !== SecurityState.UNLOCKED) {
      throw new Error("ECU security state was not set to UNLOCKED.");
    }
  });

  test("Write DID 0x0100: Denied When Locked, Permitted When Unlocked", () => {
    const ecu = new UdsVirtualEcu();
    ecu.processRequest([UdsSid.DIAGNOSTIC_SESSION_CONTROL, DiagnosticSession.EXTENDED]);

    const writeReq = [UdsSid.WRITE_DATA_BY_IDENTIFIER, 0x01, 0x00, 0x0A, 0x50];

    // 1. Attempt while locked -> Must return NRC 0x33 (SecurityAccessDenied)
    const lockedResp = ecu.processRequest(writeReq);
    if (lockedResp.isPositive || lockedResp.nrc !== UdsNrc.SECURITY_ACCESS_DENIED) {
      throw new Error(`Expected NRC 0x33 (SecurityDenied), got NRC 0x${lockedResp.nrc?.toString(16)}`);
    }

    // 2. Unlock security
    ecu.securityState = SecurityState.UNLOCKED;

    // 3. Attempt while unlocked -> Must succeed with positive 0x6E
    const unlockedResp = ecu.processRequest(writeReq);
    if (!unlockedResp.isPositive || unlockedResp.sid !== 0x6E) {
      throw new Error(`Write DID failed after unlock: NRC 0x${unlockedResp.nrc?.toString(16)}`);
    }

    // Verify stored DID
    const stored = ecu.getDid(0x0100);
    if (!stored || stored[0] !== 0x0A || stored[1] !== 0x50) {
      throw new Error("Stored DID data did not match written bytes.");
    }
  });

  test("TesterPresent (0x3E) with Suppress Bit 0x80 Suppresses Response", () => {
    const ecu = new UdsVirtualEcu();
    // 0x3E with bit 7 set on subfunction (0x80) -> suppress positive response
    const req = [UdsSid.TESTER_PRESENT, 0x80];
    const resp = ecu.processRequest(req);

    if (!resp.isPositive) throw new Error("TesterPresent failed");
    if (!resp.suppressed) throw new Error("Expected suppressPosRspMsgIndicationBit to be true");
  });

  return results;
}
