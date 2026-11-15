/**
 * Master Unit Test Runner for Automotive Embedded Simulation Engines
 * Executes all domain unit test suites with native TypeScript support on Node 26.
 */

import { runOsekTests } from './osek-scheduler.test.ts';
import { runCanTests } from './can-arbitration.test.ts';
import { runJ1939Tests } from './j1939-decoder.test.ts';
import { runIsoTpTests } from './isotp-transport.test.ts';
import { runUdsTests } from './uds-server.test.ts';

async function main() {
  console.log("\n============================================================");
  console.log("  Automotive Embedded Learning App - Master Test Runner     ");
  console.log("  Testing Core Simulation Engines: OSEK, CAN, J1939, UDS   ");
  console.log("============================================================\n");

  const suites = [
    { name: "OSEK/VDX Scheduler & Priority Ceiling Protocol", fn: runOsekTests },
    { name: "CAN 2.0B / CAN FD Framing & Arbitration Race", fn: runCanTests },
    { name: "SAE J1939 Identifier & PGN/SPN Decoding", fn: runJ1939Tests },
    { name: "ISO 15765-2 (ISO-TP) Transport Protocol", fn: runIsoTpTests },
    { name: "ISO 14229-1 (UDS) Virtual Diagnostic Server", fn: runUdsTests }
  ];

  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  const failureDetails: { suite: string; name: string; error?: string }[] = [];

  for (const suite of suites) {
    console.log(`[SUITE] ${suite.name}`);
    const results = await suite.fn();
    for (const r of results) {
      totalTests++;
      if (r.passed) {
        totalPassed++;
        console.log(`  [PASS] ${r.name}`);
      } else {
        totalFailed++;
        failureDetails.push({ suite: suite.name, name: r.name, error: r.error });
        console.log(`  [FAIL] ${r.name} -> ${r.error}`);
      }
    }
    console.log("");
  }

  console.log("============================================================");
  console.log("                    TEST EXECUTION SUMMARY                  ");
  console.log("============================================================");
  console.log(`Total Test Suites: ${suites.length}`);
  console.log(`Total Unit Tests:  ${totalTests}`);
  console.log(`Passed:            ${totalPassed}`);
  console.log(`Failed:            ${totalFailed}`);

  if (totalFailed > 0) {
    console.log("\nFAILURES:");
    for (const f of failureDetails) {
      console.log(` x [${f.suite}] ${f.name}: ${f.error}`);
    }
    console.log("\n[FAILED] One or more unit tests failed.\n");
    process.exit(1);
  } else {
    console.log("\n[SUCCESS] 100% of unit tests passed across all simulation engines!\n");
    process.exit(0);
  }
}

main().catch(err => {
  console.error("Test runner encountered fatal error:", err);
  process.exit(1);
});
