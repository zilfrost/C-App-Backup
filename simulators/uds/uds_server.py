#!/usr/bin/env python3
"""
ISO 14229-1 (UDS) Virtual Diagnostic Server Simulator
Standalone headless engine for automotive diagnostic laboratories.
"""

from typing import List, Dict, Tuple, Optional
from enum import IntEnum

class UdsSid(IntEnum):
    SESSION_CONTROL = 0x10
    ECU_RESET = 0x11
    READ_DID = 0x22
    SECURITY_ACCESS = 0x27
    WRITE_DID = 0x2E
    ROUTINE_CONTROL = 0x31
    TESTER_PRESENT = 0x3E

class UdsNrc(IntEnum):
    SERVICE_NOT_SUPPORTED = 0x11
    SUB_FUNCTION_NOT_SUPPORTED = 0x12
    INCORRECT_LENGTH = 0x13
    CONDITIONS_NOT_CORRECT = 0x22
    REQUEST_SEQUENCE_ERROR = 0x24
    REQUEST_OUT_OF_RANGE = 0x31
    SECURITY_ACCESS_DENIED = 0x33
    INVALID_KEY = 0x35
    SESSION_NOT_SUPPORTED = 0x7F

class UdsEcu:
    def __init__(self):
        self.session = 0x01 # Default session
        self.security_unlocked = False
        self.seed = 0
        self.dids: Dict[int, bytes] = {
            0xF190: b"WVWZZZ1KZAW123456",
            0xF186: bytes([0x01]),
            0x0100: bytes([0x00, 0x00]) # Engine Speed
        }

    def process(self, request: bytes) -> bytes:
        if not request:
            return bytes([0x7F, 0x00, UdsNrc.INCORRECT_LENGTH])
        sid = request[0]

        if sid == UdsSid.SESSION_CONTROL:
            if len(request) != 2:
                return bytes([0x7F, sid, UdsNrc.INCORRECT_LENGTH])
            sess = request[1] & 0x7F
            if sess not in (0x01, 0x02, 0x03):
                return bytes([0x7F, sid, UdsNrc.SUB_FUNCTION_NOT_SUPPORTED])
            if sess == 0x02 and self.session == 0x01:
                return bytes([0x7F, sid, UdsNrc.CONDITIONS_NOT_CORRECT]) # Must enter Extended first
            self.session = sess
            if sess == 0x01:
                self.security_unlocked = False
            self.dids[0xF186] = bytes([sess])
            return bytes([sid + 0x40, sess, 0x00, 0x32, 0x13, 0x88])

        elif sid == UdsSid.READ_DID:
            if len(request) < 3:
                return bytes([0x7F, sid, UdsNrc.INCORRECT_LENGTH])
            did = (request[1] << 8) | request[2]
            if did not in self.dids:
                return bytes([0x7F, sid, UdsNrc.REQUEST_OUT_OF_RANGE])
            return bytes([sid + 0x40, request[1], request[2]]) + self.dids[did]

        elif sid == UdsSid.SECURITY_ACCESS:
            if self.session == 0x01:
                return bytes([0x7F, sid, UdsNrc.SESSION_NOT_SUPPORTED])
            sub = request[1] & 0x7F
            if sub == 0x01: # Request seed
                if self.security_unlocked:
                    return bytes([sid + 0x40, sub, 0x00, 0x00, 0x00, 0x00])
                self.seed = 0x12345678
                return bytes([sid + 0x40, sub, 0x12, 0x34, 0x56, 0x78])
            elif sub == 0x02: # Send key
                if len(request) != 6 or self.seed == 0:
                    return bytes([0x7F, sid, UdsNrc.REQUEST_SEQUENCE_ERROR])
                key = int.from_bytes(request[2:6], 'big')
                if key == (self.seed ^ 0x4D534F47):
                    self.security_unlocked = True
                    return bytes([sid + 0x40, sub])
                else:
                    return bytes([0x7F, sid, UdsNrc.INVALID_KEY])

        elif sid == UdsSid.TESTER_PRESENT:
            return bytes([sid + 0x40, 0x00])

        return bytes([0x7F, sid, UdsNrc.SERVICE_NOT_SUPPORTED])

if __name__ == "__main__":
    ecu = UdsEcu()
    print("Testing UDS Read VIN (0x22 0xF1 0x90):")
    resp = ecu.process(bytes([0x22, 0xF1, 0x90]))
    print(f"Response: {resp.hex(' ')}")
