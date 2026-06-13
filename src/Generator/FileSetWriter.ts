import fs from "fs";
import path from "path";
import { GeneratedFileSet } from "./GeneratedFile.js";

export interface WriteFileSetOptions {
  rootDir: string;
  dryRun?: boolean;
  cleanGenerated?: boolean;
}

export interface WriteFileSetResult {
  written: string[];
  skipped: string[];
  wouldWrite: string[];
}

export function writeGeneratedFileSet(
  fileSet: GeneratedFileSet,
  options: WriteFileSetOptions,
): WriteFileSetResult {
  const rootDir = path.resolve(options.rootDir);
  const result: WriteFileSetResult = {
    written: [],
    skipped: [],
    wouldWrite: [],
  };

  if (options.cleanGenerated && !options.dryRun) {
    const generatedDir = path.resolve(rootDir, "contracts/generated");
    const generatedRelative = path.relative(rootDir, generatedDir);
    if (
      generatedRelative.startsWith("..") ||
      path.isAbsolute(generatedRelative)
    ) {
      throw new Error("Generated directory escapes output root");
    }
    fs.rmSync(generatedDir, { recursive: true, force: true });
  }

  for (const file of fileSet.files) {
    if (path.isAbsolute(file.path)) {
      throw new Error(`Generated file path must be relative: ${file.path}`);
    }

    const destination = path.resolve(rootDir, file.path);
    const relative = path.relative(rootDir, destination);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error(`Generated file path escapes output root: ${file.path}`);
    }

    if (file.overwrite === "never") {
      result.skipped.push(file.path);
      continue;
    }

    if (file.overwrite === "if-missing" && fs.existsSync(destination)) {
      result.skipped.push(file.path);
      continue;
    }

    if (options.dryRun) {
      result.wouldWrite.push(file.path);
      continue;
    }

    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, file.contents, "utf8");
    result.written.push(file.path);
  }

  return result;
}
