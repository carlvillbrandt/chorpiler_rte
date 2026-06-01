export interface CustomLogicBinding {
  requiresCustomLogic: boolean;
  facetName?: string;
  functionName?: string;
  bindId?: string;
  selector?: string;
  source?: "bpmn-extension" | "sync" | "default";
}
