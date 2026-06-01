const SOLIDITY_RESERVED_WORDS = new Set([
  "address",
  "bool",
  "contract",
  "else",
  "event",
  "function",
  "if",
  "mapping",
  "modifier",
  "return",
  "returns",
  "string",
  "uint",
]);

export type SolidityIdentifierStyle = "camel" | "pascal";

export function sanitizeSolidityIdentifier(
  input: string | undefined,
  fallback: string,
  style: SolidityIdentifierStyle = "camel",
): string {
  const source = input && input.trim().length > 0 ? input : fallback;
  const parts = source
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const fallbackParts = fallback
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const words = parts.length > 0 ? parts : fallbackParts;
  let identifier =
    style === "pascal"
      ? words.map(capitalizeIdentifierPart).join("")
      : [
          lowerFirst(words[0] ?? "generated"),
          ...words.slice(1).map(capitalizeIdentifierPart),
        ].join("");

  if (identifier.length === 0) identifier = "generated";
  if (/^\d/.test(identifier)) identifier = `_${identifier}`;
  if (SOLIDITY_RESERVED_WORDS.has(identifier)) identifier = `${identifier}_`;
  return identifier;
}

export function customFacetNameForProcess(modelID: string): string {
  return `${sanitizeSolidityIdentifier(modelID, "Process", "pascal")}CustomFacet`;
}

export function customFunctionNameForTask(
  taskName: string | undefined,
  taskId: string,
): string {
  return sanitizeSolidityIdentifier(taskName, taskId, "camel");
}

export function interfaceNameForCustomTasks(modelID: string): string {
  return `I${sanitizeSolidityIdentifier(modelID, "Process", "pascal")}CustomTasks`;
}

export function shortStableSuffix(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0").slice(0, 6);
}

function capitalizeIdentifierPart(part: string): string {
  const lower = part.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function lowerFirst(part: string): string {
  const lower = part.toLowerCase();
  return lower.charAt(0).toLowerCase() + lower.slice(1);
}
