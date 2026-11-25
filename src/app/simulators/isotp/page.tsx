'use client';

import { useState, useCallback, useRef } from 'react';
import { IsoTpEngine } from '../../../core/isotp/isotp.ts';
import { IsoTpFrameType, FlowStatus } from '../../../core/isotp/types.ts';
import type { IsoTpPacket } from '../../../core/isotp/types.ts';
import { HexDump } from '../../../components/domain/HexDump.tsx';
import { ConsoleLog } from '../../../components/domain/ConsoleLog.tsx';
import type { LogEntry } from '../../../components/domain/ConsoleLog.tsx';

interface SegmentedRow {
  index: number;
  rawBytes: number[];
  packet: IsoTpPacket;
}

const FRAME_BADGE: Record<number, { label: string; cls: string }> = {
  [IsoTpFrameType.SINGLE_FRAME]: {
    label: 'SF (0x0)',
    cls: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
  },
  [IsoTpFrameType.FIRST_FRAME]: {
    label: 'FF (0x1)',
    cls: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
  },
  [IsoTpFrameType.CONSECUTIVE_FRAME]: {
    label: 'CF (0x2)',
    cls: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
  },
  [IsoTpFrameType.FLOW_CONTROL]: {
    label: 'FC (0x3)',
    cls: 'border-teal-500/40 bg-teal-500/15 text-teal-300',
  },
};

function parseHexInput(input: string): number[] {
  const cleaned = input.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
  const bytes: number[] = [];
  for (let i = 0; i + 1 < cleaned.length; i += 2) {
    bytes.push(parseInt(cleaned.slice(i, i + 2), 16));
  }
  return bytes;
}

function formatHexByte(b: number): string {
  return b.toString(16).padStart(2, '0').toUpperCase();
}

export default function IsoTpLabPage() {
  const txEngineRef = useRef<IsoTpEngine | null>(null);
  const rxEngineRef = useRef<IsoTpEngine | null>(null);

  if (!txEngineRef.current) txEngineRef.current = new IsoTpEngine({ blockSize: 4, stMinMs: 10 });
  if (!rxEngineRef.current) rxEngineRef.current = new IsoTpEngine({ blockSize: 4, stMinMs: 10 });

  const [hexInput, setHexInput] = useState(
    '22 F1 90 57 56 57 5A 5A 5A 31 4B 5A 41 57 31 32 33 34 35 36'
  );
  const [blockSize, setBlockSize] = useState(4);
  const [stMinMs, setStMinMs] = useState(10);
  const [rows, setRows] = useState<SegmentedRow[]>([]);
  const [reassembled, setReassembled] = useState<number[]>([]);
  const [matchStatus, setMatchStatus] = useState<'idle' | 'match' | 'mismatch'>('idle');
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      timestamp: Date.now(),
      level: 'info',
      message: 'ISO 15765-2 (ISO-TP) Transport Lab ready. Enter hex payload and click Segment & Reassemble.',
    },
  ]);

  const appendLog = useCallback((level: LogEntry['level'], message: string) => {
    setLogs((prev) => [...prev, { timestamp: Date.now(), level, message }]);
  }, []);

  const handleRunSimulation = useCallback(() => {
    const payload = parseHexInput(hexInput);
    if (payload.length === 0) {
      appendLog('error', 'Input payload is empty or invalid hex.');
      return;
    }
    if (payload.length > 4095) {
      appendLog('error', `Payload length ${payload.length} exceeds 12-bit ISO-TP limit (4095 bytes).`);
      return;
    }

    const tx = new IsoTpEngine({ blockSize, stMinMs });
    const rx = new IsoTpEngine({ blockSize, stMinMs });
    txEngineRef.current = tx;
    rxEngineRef.current = rx;

    const frames = tx.segmentMessage(payload);
    const segmentedRows: SegmentedRow[] = [];
    rx.resetReceiver();

    let finalData: number[] = [];
    let frameCounter = 0;

    for (const rawBytes of frames) {
      const pkt = tx.parseFrame(rawBytes);
      segmentedRows.push({ index: frameCounter++, rawBytes, packet: pkt });

      const rxRes = rx.receiveFrame(rawBytes);
      if (rxRes.error) {
        appendLog('error', `Receiver error on frame #${frameCounter - 1}: ${rxRes.error}`);
      }
      if (rxRes.flowControlNeeded) {
        const fcBytes = rx.generateFlowControl(FlowStatus.CONTINUE_TO_SEND);
        const fcPkt = rx.parseFrame(fcBytes);
        segmentedRows.push({ index: frameCounter++, rawBytes: fcBytes, packet: fcPkt });
        appendLog('debug', `RX -> TX Flow Control (CTS, BS=${blockSize}, STmin=${stMinMs}ms)`);
      }
      if (rxRes.complete && rxRes.data) {
        finalData = rxRes.data;
      }
    }

    setRows(segmentedRows);
    setReassembled(finalData);

    const isMatch =
      finalData.length === payload.length &&
      finalData.every((b, idx) => b === payload[idx]);
    setMatchStatus(isMatch ? 'match' : 'mismatch');

    appendLog(
      isMatch ? 'info' : 'error',
      `Segmented ${payload.length} bytes into ${frames.length} data frame(s). Reassembly ${
        isMatch ? 'VERIFIED (100% byte match)' : 'FAILED'
      }.`
    );
  }, [hexInput, blockSize, stMinMs, appendLog]);

  const handleLoadPreset = useCallback((preset: 'sf' | 'vin' | 'long') => {
    if (preset === 'sf') {
      setHexInput('22 F1 90');
    } else if (preset === 'vin') {
      setHexInput('62 F1 90 57 56 57 5A 5A 5A 31 4B 5A 41 57 31 32 33 34 35 36');
    } else {
      const arr = Array.from({ length: 45 }, (_, i) => formatHexByte((i + 1) & 0xff));
      setHexInput(arr.join(' '));
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#0d1117] p-6 font-mono text-[#e6edf3]">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="border-b border-[#30363d] pb-4">
          <div className="flex items-center gap-2 text-xs text-violet-400 uppercase tracking-widest mb-1">
            <span>ISO 15765-2</span>
            <span>/</span>
            <span>Transport Layer</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-100">
            ISO-TP Segmentation &amp; Flow Control Lab
          </h1>
          <p className="mt-1 text-xs text-[#8b949e]">
            Test Single Frame (SF ≤ 7B), First Frame (FF), Consecutive Frames (CF), and Flow Control (FC) handshakes.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Controls */}
          <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Payload Configuration
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleLoadPreset('sf')}
                  className="rounded border border-[#30363d] bg-[#0d1117] px-2 py-0.5 text-[10px] text-blue-300 hover:border-blue-500/50"
                >
                  SF (3B)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadPreset('vin')}
                  className="rounded border border-[#30363d] bg-[#0d1117] px-2 py-0.5 text-[10px] text-violet-300 hover:border-violet-500/50"
                >
                  VIN (20B)
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadPreset('long')}
                  className="rounded border border-[#30363d] bg-[#0d1117] px-2 py-0.5 text-[10px] text-indigo-300 hover:border-indigo-500/50"
                >
                  45B
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#8b949e]">
                Payload Hex Bytes (max 4095 bytes)
              </label>
              <textarea
                rows={4}
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                className="w-full rounded border border-[#30363d] bg-[#0d1117] p-2.5 text-xs text-gray-200 focus:border-cyan-500 focus:outline-none"
                placeholder="e.g. 22 F1 90 ..."
              />
              <div className="mt-1 text-[11px] text-[#8b949e]">
                Parsed length: {parseHexInput(hexInput).length} bytes
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#8b949e]">Block Size (BS)</label>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={blockSize}
                  onChange={(e) => setBlockSize(Number(e.target.value))}
                  className="w-full rounded border border-[#30363d] bg-[#0d1117] px-2.5 py-1.5 text-xs text-gray-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#8b949e]">STmin (ms)</label>
                <input
                  type="number"
                  min={0}
                  max={127}
                  value={stMinMs}
                  onChange={(e) => setStMinMs(Number(e.target.value))}
                  className="w-full rounded border border-[#30363d] bg-[#0d1117] px-2.5 py-1.5 text-xs text-gray-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunSimulation}
              className="w-full rounded border border-cyan-500/40 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/25"
            >
              Segment &amp; Reassemble
            </button>

            {matchStatus !== 'idle' && (
              <div
                className={`rounded border px-3 py-2 text-xs font-semibold ${
                  matchStatus === 'match'
                    ? 'border-green-500/40 bg-green-500/10 text-green-400'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                }`}
              >
                {matchStatus === 'match'
                  ? `Reassembly Verified (${reassembled.length} bytes match)`
                  : 'Reassembly Mismatch'}
              </div>
            )}
          </div>

          {/* Segmented Frame Table */}
          <div className="lg:col-span-2 rounded-lg border border-[#30363d] bg-[#161b22] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                CAN Bus Frame Sequence
              </span>
              <span className="text-xs text-[#8b949e]">{rows.length} frames</span>
            </div>

            <div className="overflow-x-auto rounded border border-[#30363d] bg-[#0d1117]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#30363d] text-[#8b949e]">
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Seq / Info</th>
                    <th className="px-3 py-2">Len</th>
                    <th className="px-3 py-2">Raw CAN Frame (8 Bytes)</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-[#8b949e]">
                        Click &quot;Segment &amp; Reassemble&quot; to inspect ISO-TP frames.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const badge = FRAME_BADGE[row.packet.frameType] ?? {
                        label: 'UNK',
                        cls: 'border-gray-500/40 bg-gray-500/15 text-gray-300',
                      };
                      const info =
                        row.packet.frameType === IsoTpFrameType.CONSECUTIVE_FRAME
                          ? `SN=${row.packet.sn}`
                          : row.packet.frameType === IsoTpFrameType.FLOW_CONTROL
                          ? `FS=${row.packet.fs} BS=${row.packet.bs} ST=${row.packet.stMin}ms`
                          : `DL=${row.packet.dl}`;

                      return (
                        <tr key={row.index} className="border-b border-[#30363d]/50 last:border-0">
                          <td className="px-3 py-2 text-[#8b949e]">{row.index}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-300">{info}</td>
                          <td className="px-3 py-2 text-gray-400">{row.packet.payload.length}B</td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {row.rawBytes.map((b, i) => (
                                <span
                                  key={i}
                                  className={`rounded border px-1.5 py-0.5 text-[11px] ${
                                    i === 0 ||
                                    (row.packet.frameType === IsoTpFrameType.FIRST_FRAME && i === 1)
                                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                                      : 'border-[#30363d] bg-[#161b22] text-gray-200'
                                  }`}
                                >
                                  {formatHexByte(b)}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {reassembled.length > 0 && (
          <HexDump data={reassembled} label="Reassembled Diagnostic Payload" />
        )}

        <ConsoleLog entries={logs} maxHeight="180px" />
      </div>
    </div>
  );
}
