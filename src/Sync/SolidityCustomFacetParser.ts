import fs from "fs";
import path from "path";
import parser from "@solidity-parser/parser";
import {
  normalizeSolidityType,
  selectorForSignature,
  toSignatureString,
} from "../Generator/SoliditySignature.js";

export interface CustomFunctionBinding {
  filePath: string;
  contractName: string;
  functionName: string;
  bindId: string;
  parameters: Array<{ name: string; type: string }>;
  returns: Array<{ name?: string; type: string }>;
  signature: string;
  selector: `0x${string}`;
}

export function parseCustomFacetFile(
  filePath: string,
  source: string,
): CustomFunctionBinding[] {
  parser.parse(source, { tolerant: true });

  const lines = source.split(/\r?\n/);
  const bindings: CustomFunctionBinding[] = [];
  let pendingBindId: string | null = null;
  let contractName = "";

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const contractMatch = line.match(/\b(?:contract|library)\s+([A-Za-z_]\w*)/);
    if (contractMatch) contractName = contractMatch[1];

    const bindMatch = line.match(
      /@(?:custom:)?chorpiler-bind\s+([A-Za-z0-9_.:-]+)/,
    );
    if (bindMatch) {
      pendingBindId = bindMatch[1];
      continue;
    }

    if (!pendingBindId || !line.includes("function")) continue;

    const declarationLines = [line.trim()];
    let cursor = index + 1;
    while (
      cursor < lines.length &&
      !declarationLines.join(" ").includes("{") &&
      !declarationLines.join(" ").includes(";")
    ) {
      declarationLines.push(lines[cursor].trim());
      cursor++;
    }

    const declaration = declarationLines.join(" ");
    const functionMatch = declaration.match(
      /function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)(.*?)(?:\{|;)/,
    );
    if (!functionMatch) continue;

    const returnsMatch = functionMatch[3].match(/returns\s*\(([^)]*)\)/);
    const parameters = parseParameterList(functionMatch[2]);
    const returns = parseParameterList(returnsMatch?.[1] ?? "");
    const signature = toSignatureString({
      name: functionMatch[1],
      inputs: parameters,
      outputs: returns,
    });

    bindings.push({
      filePath,
      contractName,
      functionName: functionMatch[1],
      bindId: pendingBindId,
      parameters,
      returns,
      signature,
      selector: selectorForSignature(signature),
    });
    pendingBindId = null;
  }

  return bindings;
}

export function parseCustomFacetDirectory(
  customDir: string,
): CustomFunctionBinding[] {
  if (!fs.existsSync(customDir)) return [];
  const files = collectSolidityFiles(customDir).filter(
    (file) => !file.includes(`${path.sep}generated${path.sep}`),
  );
  return files
    .flatMap((file) => parseCustomFacetFile(file, fs.readFileSync(file, "utf8")))
    .sort(
      (a, b) =>
        a.bindId.localeCompare(b.bindId) || a.filePath.localeCompare(b.filePath),
    );
}

function collectSolidityFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectSolidityFiles(fullPath);
    return entry.isFile() && entry.name.endsWith(".sol") ? [fullPath] : [];
  });
}

function parseParameterList(
  raw: string,
): Array<{ name: string; type: string }> {
  if (!raw.trim()) return [];
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const pieces = part
        .replace(/\b(memory|calldata|storage|payable)\b/g, "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (pieces.length === 1) {
        return { name: "", type: normalizeSolidityType(pieces[0]) };
      }
      return {
        name: pieces[pieces.length - 1],
        type: normalizeSolidityType(pieces.slice(0, -1).join(" ")),
      };
    });
}
