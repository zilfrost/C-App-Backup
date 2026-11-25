'use client';

import { useState, useCallback } from 'react';
import { CanFrameCodec } from '../../../core/can/frame.ts';
import { CanBusSimulator } from '../../../core/can/arbitration.ts';
import type { CanFrame, ArbitrationResult } from '../../../core/can/types.ts';
import { J1939Engine } from '../../../core/j1939/j1939.ts';
import type { J1939IdDecoded } from '../../../core/j1939/j1939.ts';
import { BitField } from '../../../components/domain/BitField.tsx';
import { HexDump } from '../../../components/domain/HexDump.tsx';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function parseHexBytes(str: string): number[] {
  return str.trim().split(/\s+|,/).filter(Boolean).map(h => parseInt(h, 16) & 0xff);
}

function parseHexId(str: string): number {
  return parseInt(str.replace('0x', ''), 16);
}

function toHex2(n: number) { return n.toString(16).padStart(2, '0').toUpperCase(); }
function toHex4(n: number) { return n.toString(16).padStart(4, '0').toUpperCase(); }

interface EncodeResult {
  rawBits: boolean[];
  stuffedBits: boolean[];
  stuffedCount: number;
  stuffedPositions: number[];
  crc15: number;
  rawBytes: number[];
}

function encodeFrame(frame: CanFrame): EncodeResult {
  const { bits: arbBits } = CanFrameCodec.getArbitrationBits(frame);
  // Build full bit stream: arbitration bits + control + data + CRC (simplified)
  const dlcBits: number[] = [];
  for (let i = 3; i >= 0; i--) dlcBits.push((frame.dlc >> i) & 1);

  const dataBits: number[] = [];
  for (const byte of frame.data.slice(0, frame.dlc)) {
    for (let i = 7; i >= 0; i--) dataBits.push((byte >> i) & 1);
  }

  const rawBitsNum = [...arbBits, ...dlcBits, ...dataBits];
  const crc15 = CanFrameCodec.calculateCrc15(rawBitsNum);

  const { stuffedBits: stuffedNum, stuffedCount } = CanFrameCodec.applyBitStuffing(rawBitsNum);

  // Find stuffed positions by comparing
  const stuffedPositions: number[] = [];
  let orig = 0;
  for (let i = 0; i < stuffedNum.length; i++) {
    if (orig >= rawBitsNum.length) {
      stuffedPositions.push(i);
    } else if (stuffedNum[i] !== rawBitsNum[orig]) {
      stuffedPositions.push(i);
    } else {
      orig++;
    }
  }

  return {
    rawBits: rawBitsNum.map(b => b === 1),
    stuffedBits: stuffedNum.map(b => b === 1),
    stuffedCount,
    stuffedPositions,
    crc15,
    rawBytes: frame.data.slice(0, frame.dlc),
  };
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function CanLabPage() {
  // Frame encoder state
  const [frameId, setFrameId] = useState('0x123');
  const [dlc, setDlc] = useState(4);
  const [payloadHex, setPayloadHex] = useState('DE AD BE EF');
  const [isExtended, setIsExtended] = useState(false);
  const [encodeResult, setEncodeResult] = useState<EncodeResult | null>(null);
  const [encodeError, setEncodeError] = useState('');

  // Arbitration state
  const [nodeAId, setNodeAId] = useState('0x123');
  const [nodeBId, setNodeBId] = useState('0x456');
  const [arbResult, setArbResult] = useState<ArbitrationResult | null>(null);

  // J1939 decoder state
  const [j1939Input, setJ1939Input] = useState('0CF004FE');
  const [j1939Result, setJ1939Result] = useState<J1939IdDecoded | null>(null);
  const [j1939Error, setJ1939Error] = useState('');

  const handleEncode = useCallback(() => {
    setEncodeError('');
    try {
      const id = parseHexId(frameId);
      const data = parseHexBytes(payloadHex);
      const frame: CanFrame = {
        id,
        isExtended,
        isRtr: false,
        isFd: false,
        dlc,
        data: data.slice(0, dlc),
      };
      setEncodeResult(encodeFrame(frame));
    } catch (e) {
      setEncodeError(String(e));
    }
  }, [frameId, dlc, payloadHex, isExtended]);

  const handleArbitration = useCallback(() => {
    try {
      const idA = parseHexId(nodeAId);
      const idB = parseHexId(nodeBId);
      const result = CanBusSimulator.simulateArbitration({
        NodeA: { id: idA, isExtended, isRtr: false, isFd: false, dlc: 1, data: [0] },
        NodeB: { id: idB, isExtended, isRtr: false, isFd: false, dlc: 1, data: [0] },
      });
      setArbResult(result);
    } catch (e) {
      setArbResult(null);
    }
  }, [nodeAId, nodeBId, isExtended]);

  const handleJ1939Decode = useCallback(() => {
    setJ1939Error('');
    try {
      const id = parseInt(j1939Input.replace('0x', ''), 16);
      if (isNaN(id)) throw new Error('Invalid hex ID');
      setJ1939Result(J1939Engine.decodeId(id));
    } catch (e) {
      setJ1939Error(String(e));
      setJ1939Result(null);
    }
  }, [j1939Input]);

  return (
    <div className="min-h-screen bg-[#0d1117] text-[#e6edf3]">
      {/* Header */}
      <div className="border-b border-[#30363d] bg-[#161b22] px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="rounded bg-amber-500/20 px-2 py-1 text-xs font-bold text-amber-400">CAN 2.0B</span>
          <span className="rounded bg-green-500/20 px-2 py-1 text-xs font-bold text-green-400">J1939</span>
          <h1 className="text-lg font-bold">CAN Bus Lab — Frame Encoding & Arbitration</h1>
        </div>
        <p className="mt-1 text-xs text-[#8b949e]">
          Encode CAN frames, visualise bit stuffing, run wired-AND arbitration, and decode J1939 29-bit identifiers.
        </p>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-2">
        {/* ─── Frame Encoder ─────────────────────────────────────── */}
        <div className="space-y-4 rounded border border-[#30363d] bg-[#161b22] p-4">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-amber-400">
            Frame Encoder
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-[#8b949e]">Frame ID (hex)</span>
              <input
                value={frameId}
                onChange={e => setFrameId(e.target.value)}
                className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 font-mono text-sm text-[#e6edf3] outline-none focus:border-amber-600"
                placeholder="0x123"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[#8b949e]">DLC (0–8)</span>
              <input
                type="number" min={0} max={8}
                value={dlc}
                onChange={e => setDlc(Number(e.target.value))}
                className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 font-mono text-sm text-[#e6edf3] outline-none focus:border-amber-600"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-[#8b949e]">Payload bytes (hex, space-separated)</span>
            <input
              value={payloadHex}
              onChange={e => setPayloadHex(e.target.value)}
              className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 font-mono text-sm text-[#e6edf3] outline-none focus:border-amber-600"
              placeholder="DE AD BE EF"
            />
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isExtended}
              onChange={e => setIsExtended(e.target.checked)}
              className="accent-amber-500"
            />
            <span className="text-[#8b949e]">Extended ID (29-bit)</span>
          </label>

          <button
            onClick={handleEncode}
            className="w-full rounded border border-amber-700 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-500/20"
          >
            Encode Frame →
          </button>

          {encodeError && (
            <div className="rounded border border-red-500/50 bg-red-500/10 p-2 text-xs text-red-400">{encodeError}</div>
          )}

          {encodeResult && (
            <div className="space-y-3">
              <div className="rounded border border-[#30363d] bg-[#0d1117] p-3 text-xs font-mono">
                <div className="flex justify-between">
                  <span className="text-[#8b949e]">CRC-15</span>
                  <span className="text-cyan-400">0x{toHex4(encodeResult.crc15)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8b949e]">Stuff bits inserted</span>
                  <span className="text-amber-400">{encodeResult.stuffedCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8b949e]">Total bits (stuffed)</span>
                  <span className="text-[#e6edf3]">{encodeResult.stuffedBits.length}</span>
                </div>
              </div>

              <div>
                <div className="mb-1 text-xs text-[#8b949e]">Bit stream (after stuffing — amber = stuffed)</div>
                <BitField
                  bits={encodeResult.stuffedBits}
                  stuffedIndices={encodeResult.stuffedPositions}
                />
              </div>

              <HexDump data={encodeResult.rawBytes} label="Payload bytes" />
            </div>
          )}
        </div>

        {/* ─── Arbitration + J1939 ───────────────────────────────── */}
        <div className="space-y-6">
          {/* Arbitration */}
          <div className="rounded border border-[#30363d] bg-[#161b22] p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-green-400">
              Bus Arbitration (Wired-AND)
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs text-[#8b949e]">Node A — ID (hex)</span>
                <input
                  value={nodeAId}
                  onChange={e => setNodeAId(e.target.value)}
                  className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 font-mono text-sm text-[#e6edf3] outline-none focus:border-green-600"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs text-[#8b949e]">Node B — ID (hex)</span>
                <input
                  value={nodeBId}
                  onChange={e => setNodeBId(e.target.value)}
                  className="w-full rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 font-mono text-sm text-[#e6edf3] outline-none focus:border-green-600"
                />
              </label>
            </div>
            <button
              onClick={handleArbitration}
              className="mt-3 w-full rounded border border-green-700 bg-green-500/10 px-4 py-2 text-sm font-semibold text-green-300 hover:bg-green-500/20"
            >
              Run Arbitration →
            </button>

            {arbResult && (
              <div className="mt-3 space-y-2">
                <div className="rounded border border-green-500/40 bg-green-500/10 p-3">
                  <div className="text-sm font-bold text-green-300">
                    🏆 Winner: {arbResult.winnerNode}
                  </div>
                  <div className="mt-1 text-xs text-[#8b949e]">
                    Lower ID = more dominant bits = wins arbitration
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto rounded border border-[#30363d] bg-[#0d1117] p-2">
                  <table className="w-full font-mono text-xs">
                    <thead>
                      <tr className="text-[#8b949e]">
                        <th className="text-left pb-1">Bit</th>
                        <th className="text-left pb-1">Name</th>
                        <th className="text-center pb-1">NodeA</th>
                        <th className="text-center pb-1">NodeB</th>
                        <th className="text-center pb-1">Bus</th>
                        <th className="text-left pb-1">Eliminated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {arbResult.steps.slice(0, 40).map(step => (
                        <tr key={step.bitIndex} className="border-t border-[#30363d]">
                          <td className="py-0.5 text-[#8b949e]">{step.bitIndex}</td>
                          <td className="py-0.5 text-[#e6edf3]">{step.bitName}</td>
                          <td className={`py-0.5 text-center ${step.transmittingBits['NodeA'] === 0 ? 'text-amber-400' : 'text-[#8b949e]'}`}>
                            {step.transmittingBits['NodeA']}
                          </td>
                          <td className={`py-0.5 text-center ${step.transmittingBits['NodeB'] === 0 ? 'text-amber-400' : 'text-[#8b949e]'}`}>
                            {step.transmittingBits['NodeB']}
                          </td>
                          <td className={`py-0.5 text-center font-bold ${step.busLevel === 0 ? 'text-amber-400' : 'text-cyan-400'}`}>
                            {step.busLevel} {step.busLevel === 0 ? '(D)' : '(R)'}
                          </td>
                          <td className="py-0.5 text-red-400 text-xs">
                            {step.eliminatedNodes.join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* J1939 Decoder */}
          <div className="rounded border border-[#30363d] bg-[#161b22] p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-cyan-400">
              J1939 ID Decoder
            </h2>
            <label className="block space-y-1">
              <span className="text-xs text-[#8b949e]">29-bit CAN ID (hex, e.g. 0CF004FE)</span>
              <div className="flex gap-2">
                <input
                  value={j1939Input}
                  onChange={e => setJ1939Input(e.target.value)}
                  className="flex-1 rounded border border-[#30363d] bg-[#0d1117] px-3 py-1.5 font-mono text-sm text-[#e6edf3] outline-none focus:border-cyan-600"
                  placeholder="0CF004FE"
                />
                <button
                  onClick={handleJ1939Decode}
                  className="rounded border border-cyan-700 bg-cyan-500/10 px-4 py-1.5 text-sm text-cyan-300 hover:bg-cyan-500/20"
                >
                  Decode →
                </button>
              </div>
            </label>
            {j1939Error && (
              <div className="mt-2 rounded border border-red-500/50 bg-red-500/10 p-2 text-xs text-red-400">{j1939Error}</div>
            )}
            {j1939Result && (
              <div className="mt-3 rounded border border-[#30363d] bg-[#0d1117] p-3 font-mono text-xs">
                {[
                  ['Raw ID', `0x${j1939Result.rawId.toString(16).toUpperCase().padStart(8,'0')}`],
                  ['Priority', `${j1939Result.priority} (bits 28:26)`],
                  ['Reserved', `${j1939Result.reserved}`],
                  ['Data Page', `${j1939Result.dataPage}`],
                  ['PDU Format (PF)', `0x${toHex2(j1939Result.pduFormat)} = ${j1939Result.pduFormat}`],
                  ['PDU Specific (PS)', `0x${toHex2(j1939Result.pduSpecific)}`],
                  ['Source Address', `0x${toHex2(j1939Result.sourceAddress)}`],
                  ['PDU Type', j1939Result.isPdu1 ? 'PDU1 (Peer-to-Peer)' : 'PDU2 (Broadcast)'],
                  ['Destination', j1939Result.destinationAddress !== null ? `0x${toHex2(j1939Result.destinationAddress)}` : 'N/A (broadcast)'],
                  ['PGN', `${j1939Result.pgnHex} (${j1939Result.pgn})`],
                  ['Description', j1939Result.description],
                ].map(([key, val]) => (
                  <div key={key} className="flex gap-3 border-t border-[#30363d] py-1 first:border-0">
                    <span className="w-40 shrink-0 text-[#8b949e]">{key}</span>
                    <span className={key === 'Description' ? 'text-cyan-300' : 'text-[#e6edf3]'}>{val}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
