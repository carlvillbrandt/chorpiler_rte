#!/usr/bin/env node
import { syncCustomFacetsToBpmn } from "./Sync/SyncService.js";

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command !== "sync") {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const options = parseArgs(args);
  if (!options.bpmnPath || !options.customDir) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  try {
    const result = await syncCustomFacetsToBpmn({
      bpmnPath: options.bpmnPath,
      customDir: options.customDir,
      outPath: options.outPath,
      dryRun: options.dryRun,
    });
    console.log(`Custom functions found: ${result.bindingsFound}`);
    console.log(`BPMN tasks updated: ${result.tasksUpdated}`);
    for (const warning of result.warnings) {
      console.warn(`Warning: ${warning}`);
    }
    console.log(
      result.written
        ? `Wrote ${options.outPath ?? options.bpmnPath}`
        : "Dry run complete; no file written",
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

function parseArgs(args: string[]) {
  const parsed: {
    bpmnPath?: string;
    customDir?: string;
    outPath?: string;
    dryRun?: boolean;
  } = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--bpmn") parsed.bpmnPath = args[++i];
    else if (arg === "--custom") parsed.customDir = args[++i];
    else if (arg === "--out") parsed.outPath = args[++i];
    else if (arg === "--dry-run") parsed.dryRun = true;
  }
  return parsed;
}

function printUsage() {
  console.error(
    "Usage: chorpiler sync --bpmn path/to/model.bpmn --custom contracts/custom [--out path/to/model.bpmn] [--dry-run]",
  );
}

await main();
