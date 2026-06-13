#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { writeGeneratedFileSet } from "./Generator/FileSetWriter.js";
import { SelectorEntry } from "./Generator/SelectorDiff.js";
import SolDiamondContractGenerator from "./Generator/target/Sol/DiamondGenerator.js";
import { INetFastXMLParser } from "./Parser/FastXMLParser.js";

interface GenerateArgs {
  bpmnPath?: string;
  outDir?: string;
  previousSelectorsPath?: string;
  dryRun: boolean;
  events: boolean;
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command !== "generate") {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const options = parseArgs(args);
  if (!options.bpmnPath || !options.outDir) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  try {
    const outDir = path.resolve(options.outDir);
    const previousSelectors = readPreviousSelectors(
      options.previousSelectorsPath ??
        path.join(outDir, "contracts/generated/deployment/selectors.json"),
    );
    const parser = new INetFastXMLParser();
    const nets = await parser.fromXML(fs.readFileSync(options.bpmnPath));
    const mainNets = nets.filter((net) => !net.isCalled);
    if (mainNets.length !== 1) {
      throw new Error(
        `Expected exactly one main choreography, found ${mainNets.length}`,
      );
    }

    const generator = new SolDiamondContractGenerator(mainNets[0]);
    const fileSet = await generator.compileFiles({
      events: options.events,
      previousSelectors,
    });
    const result = writeGeneratedFileSet(fileSet, {
      rootDir: outDir,
      dryRun: options.dryRun,
      cleanGenerated: true,
    });

    const action = options.dryRun ? "Would write" : "Wrote";
    console.log(
      `${action} ${result.written.length + result.wouldWrite.length} files`,
    );
    if (result.skipped.length > 0) {
      console.log(`Preserved ${result.skipped.length} existing custom files`);
    }
    console.log(`Output root: ${outDir}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

function parseArgs(args: string[]): GenerateArgs {
  const parsed: GenerateArgs = {
    dryRun: false,
    events: false,
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--bpmn") parsed.bpmnPath = args[++i];
    else if (arg === "--out") parsed.outDir = args[++i];
    else if (arg === "--previous-selectors") {
      parsed.previousSelectorsPath = args[++i];
    } else if (arg === "--dry-run") parsed.dryRun = true;
    else if (arg === "--events") parsed.events = true;
  }
  return parsed;
}

function readPreviousSelectors(filePath: string): SelectorEntry[] | undefined {
  if (!fs.existsSync(filePath)) return undefined;
  const metadata = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
    functions?: SelectorEntry[];
  };
  return Array.isArray(metadata.functions) ? metadata.functions : undefined;
}

function printUsage() {
  console.error(
    "Usage: chorpiler generate --bpmn path/to/model.bpmn --out path/to/project [--previous-selectors path/to/selectors.json] [--events] [--dry-run]",
  );
}

await main();
