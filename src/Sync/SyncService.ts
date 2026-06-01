import fs from "fs";
import {
  applyCustomBindingsToBpmnWithResult,
} from "./BpmnMutator.js";
import {
  CustomFunctionBinding,
  parseCustomFacetDirectory,
} from "./SolidityCustomFacetParser.js";

export interface SyncOptions {
  bpmnPath: string;
  customDir: string;
  outPath?: string;
  dryRun?: boolean;
}

export interface SyncResult {
  updatedXml: string;
  bindingsFound: number;
  tasksUpdated: number;
  warnings: string[];
  written: boolean;
}

export async function syncCustomFacetsToBpmn(
  options: SyncOptions,
): Promise<SyncResult> {
  const warnings: string[] = [];
  const xml = fs.readFileSync(options.bpmnPath, "utf8");
  const bindings = parseCustomFacetDirectory(options.customDir);

  if (!fs.existsSync(options.customDir)) {
    warnings.push(`Custom directory does not exist: ${options.customDir}`);
  }
  if (bindings.length === 0) warnings.push("No custom bindings found");
  warnings.push(...duplicateBindingWarnings(bindings));

  const mutation = applyCustomBindingsToBpmnWithResult(xml, bindings);
  warnings.push(...mutation.warnings);

  const outputPath = options.outPath ?? options.bpmnPath;
  const written = options.dryRun === true ? false : true;
  if (written) {
    fs.writeFileSync(outputPath, mutation.updatedXml, "utf8");
  }

  return {
    updatedXml: mutation.updatedXml,
    bindingsFound: bindings.length,
    tasksUpdated: mutation.tasksUpdated,
    warnings,
    written,
  };
}

function duplicateBindingWarnings(bindings: CustomFunctionBinding[]): string[] {
  const counts = new Map<string, number>();
  for (const binding of bindings) {
    counts.set(binding.bindId, (counts.get(binding.bindId) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([bindId]) => `Duplicate binding ID found: ${bindId}`);
}
