/**
 * CAN Multi-Node Bus Arbitration Simulator
 * Simulates simultaneous transmissions and bitwise wired-AND arbitration.
 */

import type { CanFrame, ArbitrationResult, ArbitrationStep } from './types.ts';
import { CanFrameCodec } from './frame.ts';

export class CanBusSimulator {
  /**
   * Simulates a multi-node transmission race on a single CAN bus.
   * Compares node bits synchronously: Dominant (0) overrides Recessive (1).
   * A node that transmits a 1 but samples a 0 on the bus loses arbitration immediately.
   */
  public static simulateArbitration(nodes: Record<string, CanFrame>): ArbitrationResult {
    const nodeNames = Object.keys(nodes);
    if (nodeNames.length === 0) {
      throw new Error("Cannot arbitrate empty node map.");
    }
    if (nodeNames.length === 1) {
      const winner = nodeNames[0];
      return {
        winnerNode: winner,
        winningFrame: nodes[winner],
        totalSteps: 1,
        steps: []
      };
    }

    // Generate bit streams for each node
    const nodeStreams: Record<string, { bits: number[]; bitNames: string[] }> = {};
    let maxBits = 0;
    for (const name of nodeNames) {
      const stream = CanFrameCodec.getArbitrationBits(nodes[name]);
      nodeStreams[name] = stream;
      if (stream.bits.length > maxBits) {
        maxBits = stream.bits.length;
      }
    }

    let activeNodes = [...nodeNames];
    const steps: ArbitrationStep[] = [];

    for (let stepIdx = 0; stepIdx < maxBits; stepIdx++) {
      if (activeNodes.length <= 1) {
        break; // Winner already resolved
      }

      const transmittingBits: Record<string, number> = {};
      let dominantFound = false;

      // Sample current bit for all currently active nodes
      for (const node of activeNodes) {
        const stream = nodeStreams[node];
        const bit = stepIdx < stream.bits.length ? stream.bits[stepIdx] : 1;
        transmittingBits[node] = bit;
        if (bit === 0) {
          dominantFound = true;
        }
      }

      // Wired-AND bus level: 0 if any node transmits 0, otherwise 1
      const busLevel = dominantFound ? 0 : 1;

      // Identify losing nodes (transmitted 1 while bus had 0)
      const newlyEliminated: string[] = [];
      const remainingNodes: string[] = [];

      for (const node of activeNodes) {
        const bit = transmittingBits[node];
        if (bit === 1 && busLevel === 0) {
          newlyEliminated.push(node);
        } else {
          remainingNodes.push(node);
        }
      }

      const bitName = nodeStreams[activeNodes[0]].bitNames[stepIdx] || `BIT_${stepIdx}`;

      steps.push({
        bitIndex: stepIdx,
        bitName,
        transmittingBits,
        busLevel,
        activeNodes: [...remainingNodes],
        eliminatedNodes: newlyEliminated
      });

      activeNodes = remainingNodes;
    }

    const winner = activeNodes[0] || nodeNames[0];
    return {
      winnerNode: winner,
      winningFrame: nodes[winner],
      totalSteps: steps.length,
      steps
    };
  }
}
