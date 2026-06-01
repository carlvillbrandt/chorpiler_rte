import { XMLBuilder, XMLParser } from "fast-xml-parser";
import { CustomFunctionBinding } from "./SolidityCustomFacetParser.js";

export interface BpmnMutationResult {
  updatedXml: string;
  tasksUpdated: number;
  warnings: string[];
}

export function applyCustomBindingsToBpmn(
  xml: string,
  bindings: CustomFunctionBinding[],
): string {
  return applyCustomBindingsToBpmnWithResult(xml, bindings).updatedXml;
}

export function applyCustomBindingsToBpmnWithResult(
  xml: string,
  bindings: CustomFunctionBinding[],
): BpmnMutationResult {
  const parser = new XMLParser({
    ignoreAttributes: false,
    removeNSPrefix: false,
  });
  const parsed = parser.parse(xml);
  const tasks = collectElements(parsed, "choreographyTask");
  const warnings: string[] = [];
  let tasksUpdated = 0;

  for (const binding of bindings) {
    const task = tasks.find(
      (candidate) =>
        candidate.element["@_id"] === binding.bindId ||
        getProperty(candidate.element, "chorpilerBind") === binding.bindId,
    );
    if (!task) {
      warnings.push(`No BPMN task found for binding ${binding.bindId}`);
      continue;
    }

    setProperties(task.element, task.prefix, {
      customFacet: "true",
      customFunction: binding.functionName,
      chorpilerBind: binding.bindId,
      customSignature: binding.signature,
      customSelector: binding.selector,
      ...Object.fromEntries(
        binding.parameters.flatMap((parameter, index) => [
          [`customParam.${index}.name`, parameter.name],
          [`customParam.${index}.type`, parameter.type],
        ]),
      ),
      ...Object.fromEntries(
        binding.returns.flatMap((result, index) => [
          [`customReturn.${index}.name`, result.name ?? ""],
          [`customReturn.${index}.type`, result.type],
        ]),
      ),
    });
    tasksUpdated++;
  }

  const builder = new XMLBuilder({
    ignoreAttributes: false,
    format: true,
    suppressEmptyNode: true,
  });

  return {
    updatedXml: builder.build(parsed),
    tasksUpdated,
    warnings,
  };
}

function collectElements(
  node: unknown,
  localName: string,
): Array<{ element: Record<string, any>; prefix: string }> {
  if (Array.isArray(node)) {
    return node.flatMap((item) => collectElements(item, localName));
  }
  if (!node || typeof node !== "object") return [];

  const record = node as Record<string, any>;
  const matches: Array<{ element: Record<string, any>; prefix: string }> = [];
  for (const [key, value] of Object.entries(record)) {
    if (localPart(key) === localName) {
      const prefix = key.includes(":") ? `${key.split(":")[0]}:` : "";
      for (const element of asArray(value)) {
        if (element && typeof element === "object") {
          matches.push({ element, prefix });
        }
      }
    }
    matches.push(...collectElements(value, localName));
  }
  return matches;
}

function getProperty(element: Record<string, any>, propertyName: string) {
  const extension = asArray(
    element["bpmn:extensionElements"] ?? element.extensionElements,
  )[0] as Record<string, any> | undefined;
  const properties = asArray(
    extension?.["camunda:properties"] ?? extension?.properties,
  )[0] as Record<string, any> | undefined;
  const entries = asArray(
    properties?.["camunda:property"] ?? properties?.property,
  ) as Array<Record<string, any>>;
  return entries.find((entry) => entry["@_name"] === propertyName)?.["@_value"];
}

function setProperties(
  element: Record<string, any>,
  bpmnPrefix: string,
  values: Record<string, string>,
) {
  const extensionKey = `${bpmnPrefix}extensionElements`;
  const extension =
    (element[extensionKey] as Record<string, any> | undefined) ??
    (element.extensionElements as Record<string, any> | undefined) ??
    {};
  element[extensionKey] = extension;

  const propertiesKey = "camunda:properties";
  const propertyKey = "camunda:property";
  const properties =
    (extension[propertiesKey] as Record<string, any> | undefined) ??
    (extension.properties as Record<string, any> | undefined) ??
    {};
  extension[propertiesKey] = properties;

  const entries = asArray(
    properties[propertyKey] ?? properties.property,
  ) as Array<Record<string, any>>;
  const byName = new Map(entries.map((entry) => [entry["@_name"], entry]));

  for (const [name, value] of Object.entries(values)) {
    const entry = byName.get(name) ?? { "@_name": name };
    entry["@_value"] = value;
    byName.set(name, entry);
  }

  properties[propertyKey] = Array.from(byName.values()).filter(
    (entry) => entry["@_name"],
  );
}

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function localPart(name: string): string {
  return name.includes(":") ? name.split(":").at(-1)! : name;
}
