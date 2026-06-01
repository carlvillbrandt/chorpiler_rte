import { keccak256, toBytes } from "viem";

export interface SolidityFunctionSignature {
  name: string;
  inputs: Array<{ name: string; type: string }>;
  outputs: Array<{ name?: string; type: string }>;
}

export function toSignatureString(
  signature: SolidityFunctionSignature,
): string {
  return `${signature.name}(${signature.inputs
    .map((input) => normalizeSolidityType(input.type))
    .join(",")})`;
}

export function selectorForSignature(signature: string): `0x${string}` {
  return keccak256(toBytes(signature)).slice(0, 10) as `0x${string}`;
}

export function normalizeSolidityType(type: string): string {
  const trimmed = type.trim();
  if (trimmed === "uint") return "uint256";
  if (trimmed === "int") return "int256";
  return trimmed.replace(/\s+(memory|calldata|storage)\b/g, "");
}
