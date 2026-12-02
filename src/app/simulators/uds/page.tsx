'use client';

import { useState, useCallback, useRef } from 'react';
import { UdsVirtualEcu } from '../../../core/uds/server.ts';
import {
  UdsSid,
  DiagnosticSession,
  SecurityState,
  UdsNrc,
} from '../../../core/uds/types.ts';
import type { UdsResponse } from '../../../core/uds/types.ts';
import { ConsoleLog } from '../../../components/domain/ConsoleLog.tsx';
import type { LogEntry } from '../../../components/domain/ConsoleLog.tsx';

const SESSION_META: Record<number, { label: string; cls: string }> = {
  [DiagnosticSession.DEFAULT]: {
    label: 'DEFAULT (0x01)',
    cls: 'border-gray-500/40 bg-gray-500/15 text-gray-300',
  },
  [DiagnosticSession.PROGRAMMING]: {
    label: 'PROGRAMMING (0x02)',
    cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  [DiagnosticSession.EXTENDED]: {
    label: 'EXTENDED (0x03)',
    cls: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
};

const NRC_NAMES: Record<number, string> = {
  [UdsNrc.GENERAL_REJECT]: 'generalReject',
  [UdsNrc.SERVICE_NOT_SUPPORTED]: 'serviceNotSupported',
  [UdsNrc.SUB_FUNCTION_NOT_SUPPORTED]: 'subFunctionNotSupported',
  [UdsNrc.INCORRECT_MESSAGE_LENGTH_OR_INVALID_FORMAT]: 'incorrectMessageLengthOrInvalidFormat',
  [UdsNrc.CONDITIONS_NOT_CORRECT]: 'conditionsNotCorrect',
  [UdsNrc.REQUEST_SEQUENCE_ERROR]: 'requestSequenceError',
  [UdsNrc.REQUEST_OUT_OF_RANGE]: 'requestOutOfRange',
  [UdsNrc.SECURITY_ACCESS_DENIED]: 'securityAccessDenied',
  [UdsNrc.INVALID_KEY]: 'invalidKey',
  [UdsNrc.EXCEEDED_NUMBER_OF_ATTEMPTS]: 'exceededNumberOfAttempts',
  [UdsNrc.SERVICE_NOT_SUPPORTED_IN_ACTIVE_SESSION]: 'serviceNotSupportedInActiveSession',
};

function fmtHex(b: number): string {
  return b.toString(16).padStart(2, '0').toUpperCase();
}

function parseHexBytes(str: string): number[] {
  const cleaned = str.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
  const out: number[] = [];
  for (let i = 0; i + 1 < cleaned.length; i += 2) {
    out.push(parseInt(cleaned.slice(i, i + 2), 16));
  }
  return out;
}

export default function UdsLabPage() {
  const ecuRef = useRef<UdsVirtualEcu | null>(null);
  if (!ecuRef.current) ecuRef.current = new UdsVirtualEcu();

  const [selectedSid, setSelectedSid] = useState<number>(UdsSid.READ_DATA_BY_IDENTIFIER);
  const [subParamHex, setSubParamHex] = useState('F1 90');
  const [session, setSession] = useState<number>(DiagnosticSession.DEFAULT);
  const [security, setSecurity] = useState<number>(SecurityState.LOCKED);
  const [s3RemainingMs, setS3RemainingMs] = useState<number>(5000);
  const [seedBytes, setSeedBytes] = useState<number[] | null>(null);
  const [keyHex, setKeyHex] = useState('');
  const [lastResponse, setLastResponse] = useState<UdsResponse | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      timestamp: 0,
      level: 'info',
      message: 'ISO 14229-1 Virtual ECU online (STM32F407). Default Session (0x01), Security LOCKED.',
    },
  ]);

  const appendLog = useCallback((level: LogEntry['level'], message: string) => {
    setLogs((prev) => [...prev, { timestamp: Date.now(), level, message }]);
  }, []);

  const syncEcuState = useCallback(() => {
    const ecu = ecuRef.current!;
    setSession(ecu.activeSession);
    setSecurity(ecu.securityState);
  }, []);

  const sendRawRequest = useCallback(
    (reqBytes: number[]) => {
      const ecu = ecuRef.current!;
      const resp = ecu.processRequest(reqBytes);
      setLastResponse(resp);
      syncEcuState();

      if (reqBytes[0] === UdsSid.TESTER_PRESENT || ecu.activeSession !== DiagnosticSession.DEFAULT) {
        setS3RemainingMs(5000);
      }

      const reqStr = reqBytes.map(fmtHex).join(' ');
      if (resp.suppressed) {
        appendLog('debug', `TX [${reqStr}] -> Positive response suppressed (0x80 bit)`);
      } else if (resp.isPositive) {
        const respBytes = [resp.sid, ...resp.payload].map(fmtHex).join(' ');
        appendLog('info', `TX [${reqStr}] -> RX POS [${respBytes}]`);
      } else {
        const nrcName = resp.nrc ? NRC_NAMES[resp.nrc] ?? 'unknownNRC' : 'unknown';
        const respBytes = [resp.sid, ...resp.payload].map(fmtHex).join(' ');
        appendLog('error', `TX [${reqStr}] -> RX NEG [${respBytes}] (${nrcName})`);
      }
      return resp;
    },
    [appendLog, syncEcuState]
  );

  const handleSendFrame = useCallback(() => {
    const params = parseHexBytes(subParamHex);
    sendRawRequest([selectedSid, ...params]);
  }, [selectedSid, subParamHex, sendRawRequest]);

  const handleRequestSeed = useCallback(() => {
    const resp = sendRawRequest([UdsSid.SECURITY_ACCESS, 0x01]);
    if (resp.isPositive && resp.payload.length >= 5) {
      const seed = resp.payload.slice(1, 5);
      setSeedBytes(seed);
      // Compute expected key hint or leave editable
      const b0 = seed[0] ?? 0;
      const b1 = seed[1] ?? 0;
      const b2 = seed[2] ?? 0;
      const b3 = seed[3] ?? 0;
      const seedVal = ((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0;
      const xored = (seedVal ^ 0xa5a55a5a) >>> 0;
      const keyVal = ((xored << 3) | (xored >>> 29)) >>> 0;
      const computed = [
        (keyVal >>> 24) & 0xff,
        (keyVal >>> 16) & 0xff,
        (keyVal >>> 8) & 0xff,
        keyVal & 0xff,
      ];
      setKeyHex(computed.map(fmtHex).join(' '));
    }
  }, [sendRawRequest]);

  const handleSendKey = useCallback(() => {
    const kBytes = parseHexBytes(keyHex);
    sendRawRequest([UdsSid.SECURITY_ACCESS, 0x02, ...kBytes]);
  }, [keyHex, sendRawRequest]);

  const handleAdvanceS3 = useCallback(
    (deltaMs: number) => {
      const ecu = ecuRef.current!;
      ecu.tick(deltaMs);
      syncEcuState();
      setS3RemainingMs((prev) => {
        if (ecu.activeSession === DiagnosticSession.DEFAULT) return 5000;
        return Math.max(0, prev - deltaMs);
      });
      appendLog(
        'warn',
        `Advanced ECU clock +${deltaMs}ms -> Session: ${
          SESSION_META[ecu.activeSession]?.label ?? ecu.activeSession
        }`
      );
    },
    [appendLog, syncEcuState]
  );

  const sessionInfo = SESSION_META[session] ?? {
    label: `Session 0x${session.toString(16).padStart(2, '0')}`,
    cls: 'border-[#30363d] bg-[#0d1117] text-gray-300',
  };
  const responseBytes = lastResponse
    ? [lastResponse.sid, ...lastResponse.payload]
    : [];

  return (
    <div className="min-h-screen bg-[#0d1117] p-6 font-mono text-[#e6edf3]">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#30363d] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-teal-400 uppercase tracking-widest mb-1">
              <span>ISO 14229-1</span>
              <span>/</span>
              <span>Unified Diagnostic Services</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-100">
              UDS Virtual ECU Diagnostic Lab
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded border px-2.5 py-1 text-xs font-bold ${sessionInfo.cls}`}>
              {sessionInfo.label}
            </span>
            <span
              className={`rounded border px-2.5 py-1 text-xs font-bold ${
                security === SecurityState.UNLOCKED
                  ? 'border-green-500/40 bg-green-500/15 text-green-300'
                  : 'border-red-500/40 bg-red-500/15 text-red-300'
              }`}
            >
              {security === SecurityState.UNLOCKED
                ? 'SECURITY: UNLOCKED'
                : security === SecurityState.SEED_SENT
                ? 'SECURITY: SEED SENT'
                : 'SECURITY: LOCKED'}
            </span>
            <span className="rounded border border-[#30363d] bg-[#161b22] px-2.5 py-1 text-xs text-amber-300">
              S3server: {s3RemainingMs}ms
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Request Builder */}
          <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-4 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Diagnostic Frame Sender
            </h2>

            <div>
              <label className="mb-1 block text-xs text-[#8b949e]">Service ID (SID)</label>
              <select
                value={selectedSid}
                onChange={(e) => {
                  const sid = Number(e.target.value);
                  setSelectedSid(sid);
                  if (sid === UdsSid.DIAGNOSTIC_SESSION_CONTROL) setSubParamHex('03');
                  else if (sid === UdsSid.READ_DATA_BY_IDENTIFIER) setSubParamHex('F1 90');
                  else if (sid === UdsSid.WRITE_DATA_BY_IDENTIFIER) setSubParamHex('01 00 1A 2B');
                  else if (sid === UdsSid.TESTER_PRESENT) setSubParamHex('00');
                  else if (sid === UdsSid.SECURITY_ACCESS) setSubParamHex('01');
                }}
                className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-2 text-xs text-gray-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value={UdsSid.DIAGNOSTIC_SESSION_CONTROL}>0x10 DiagnosticSessionControl</option>
                <option value={UdsSid.READ_DATA_BY_IDENTIFIER}>0x22 ReadDataByIdentifier (DID)</option>
                <option value={UdsSid.SECURITY_ACCESS}>0x27 SecurityAccess</option>
                <option value={UdsSid.WRITE_DATA_BY_IDENTIFIER}>0x2E WriteDataByIdentifier</option>
                <option value={UdsSid.TESTER_PRESENT}>0x3E TesterPresent</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#8b949e]">
                Sub-function / Parameters (Hex)
              </label>
              <input
                type="text"
                value={subParamHex}
                onChange={(e) => setSubParamHex(e.target.value)}
                className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-2 text-xs text-gray-200 focus:border-cyan-500 focus:outline-none"
                placeholder="e.g. F1 90"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSendFrame}
                className="rounded border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
              >
                Send UDS Frame
              </button>
              <button
                type="button"
                onClick={() => sendRawRequest([UdsSid.TESTER_PRESENT, 0x00])}
                className="rounded border border-teal-500/40 bg-teal-500/15 px-3 py-2 text-xs text-teal-300 hover:bg-teal-500/25"
              >
                TesterPresent (0x3E)
              </button>
              <button
                type="button"
                onClick={() => handleAdvanceS3(2500)}
                className="rounded border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-300 hover:bg-amber-500/25"
              >
                +2.5s Clock
              </button>
            </div>

            {/* SecurityAccess Helper */}
            <div className="border-t border-[#30363d] pt-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                SecurityAccess (0x27) Challenge-Response
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRequestSeed}
                  className="rounded border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs text-amber-300 hover:bg-amber-500/25"
                >
                  1) Request Seed (0x27 01)
                </button>
                {seedBytes && (
                  <span className="text-xs text-gray-300">
                    Seed: <strong className="text-cyan-300">{seedBytes.map(fmtHex).join(' ')}</strong>
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={keyHex}
                  onChange={(e) => setKeyHex(e.target.value)}
                  placeholder="Key bytes (4B hex)"
                  className="flex-1 rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 text-xs text-gray-200 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSendKey}
                  className="rounded border border-green-500/40 bg-green-500/15 px-3 py-1.5 text-xs text-green-300 hover:bg-green-500/25"
                >
                  2) Send Key (0x27 02)
                </button>
              </div>
            </div>
          </div>

          {/* ECU Response Inspector */}
          <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-4 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              ECU Response Frame Inspector
            </h2>

            {!lastResponse ? (
              <div className="rounded border border-[#30363d] bg-[#0d1117] p-6 text-center text-xs text-[#8b949e]">
                No UDS response yet. Send a diagnostic frame to inspect ECU output.
              </div>
            ) : lastResponse.suppressed ? (
              <div className="rounded border border-gray-500/40 bg-[#0d1117] p-4 text-xs text-gray-300">
                Positive response suppressed via bit 7 (0x80). ECU executed request silently.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-bold ${
                      lastResponse.isPositive
                        ? 'border-green-500/40 bg-green-500/15 text-green-300'
                        : 'border-red-500/40 bg-red-500/15 text-red-300'
                    }`}
                  >
                    {lastResponse.isPositive ? 'POSITIVE RESPONSE' : 'NEGATIVE RESPONSE (0x7F)'}
                  </span>
                  <span className="text-xs text-[#8b949e]">
                    SID: 0x{fmtHex(lastResponse.sid)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 rounded border border-[#30363d] bg-[#0d1117] p-3">
                  {responseBytes.map((b, i) => (
                    <span
                      key={i}
                      className={`rounded border px-2 py-1 text-xs font-bold ${
                        i === 0
                          ? lastResponse.isPositive
                            ? 'border-green-500/40 bg-green-500/15 text-green-300'
                            : 'border-red-500/40 bg-red-500/15 text-red-300'
                          : 'border-[#30363d] bg-[#161b22] text-gray-200'
                      }`}
                    >
                      0x{fmtHex(b)}
                    </span>
                  ))}
                </div>

                {!lastResponse.isPositive && lastResponse.nrc !== undefined && (
                  <div className="rounded border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                    NRC 0x{fmtHex(lastResponse.nrc)}:{' '}
                    <strong>{NRC_NAMES[lastResponse.nrc] ?? 'Unknown NRC'}</strong>
                  </div>
                )}

                {lastResponse.isPositive &&
                  lastResponse.sid === UdsSid.READ_DATA_BY_IDENTIFIER + 0x40 &&
                  lastResponse.payload.length > 2 && (
                    <div className="rounded border border-[#30363d] bg-[#0d1117] p-3 text-xs text-gray-300">
                      ASCII Preview:{' '}
                      <span className="text-cyan-300">
                        {lastResponse.payload
                          .slice(2)
                          .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
                          .join('')}
                      </span>
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>

        <ConsoleLog entries={logs} maxHeight="200px" />
      </div>
    </div>
  );
}
