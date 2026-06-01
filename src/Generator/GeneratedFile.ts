import { TriggerEncoding } from "./Encoding/TriggerEncoding.js";

export type GeneratedFileOverwrite = "always" | "if-missing" | "never";
export type GeneratedFileKind = "solidity" | "typescript" | "json" | "text";

export interface GeneratedFile {
  path: string;
  contents: string;
  overwrite: GeneratedFileOverwrite;
  kind: GeneratedFileKind;
}

export interface GeneratedFileSet {
  files: GeneratedFile[];
  encoding: TriggerEncoding;
}

export function generatedSol(path: string, contents: string): GeneratedFile {
  return {
    path,
    contents,
    overwrite: "always",
    kind: "solidity",
  };
}

export function customSol(path: string, contents: string): GeneratedFile {
  return {
    path,
    contents,
    overwrite: "if-missing",
    kind: "solidity",
  };
}

export function jsonFile(
  path: string,
  contents: string,
  overwrite: GeneratedFileOverwrite = "always",
): GeneratedFile {
  return {
    path,
    contents,
    overwrite,
    kind: "json",
  };
}

export function typescriptFile(path: string, contents: string): GeneratedFile {
  return {
    path,
    contents,
    overwrite: "always",
    kind: "typescript",
  };
}
