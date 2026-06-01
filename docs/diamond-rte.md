# Diamond RTE Workflow

Chorpiler now has an opt-in Diamond generator for round-trip engineering.

## Forward Trip

Mark BPMN choreography tasks with Camunda extension properties:

```xml
<bpmn:extensionElements>
  <camunda:properties>
    <camunda:property name="customFacet" value="true" />
    <camunda:property name="customFacetName" value="TaxFacet" />
    <camunda:property name="customFunction" value="calculateTax" />
  </camunda:properties>
</bpmn:extensionElements>
```

Use `generators.sol.DiamondContractGenerator` and write the returned file set.
Files under `contracts/generated` are machine-owned and overwritten. Files under
`contracts/custom` are scaffolds and are only written when missing.

The generated deployment helper cuts in `DiamondLoupeFacet`,
`ProcessLogicFacet`, and any generated custom facets, calls `DiamondInit`, and
writes `contracts/generated/deployment/addresses.json`. Passing previous
selector metadata to the Diamond generator emits `selector-diff.json` and an
upgrade helper with add, replace, and remove cuts.

## Custom Facets

Generated custom scaffolds implement the generated `ICustomTasks` interface:

```solidity
/// @custom:chorpiler-bind Task_0x4b2
function calculateTax(uint256 amount) external override {
  require(amount > 0, "amount must be positive");
}
```

Custom hooks are called through the Diamond address, so the process flow state
remains in generated logic unless advanced storage access is intentionally added.

## Simulation

`Simulator.simulateDiamondExecution` writes a temporary Diamond Hardhat project,
compiles it, deploys the proxy and facets, and replays encoded tasks through the
Diamond address. If an XES path is supplied, the simulator maps trace events to
the trigger encoding before calling `enact`.

## Backward Trip

After editing custom facets, run:

```bash
chorpiler sync --bpmn path/to/model.bpmn --custom contracts/custom --out path/to/model.bpmn
```

The sync command reads `@custom:chorpiler-bind` NatSpec tags, while still
accepting legacy `@chorpiler-bind` comments, and updates BPMN extension metadata
such as:

```xml
<camunda:property name="customSignature" value="calculateTax(uint256)" />
<camunda:property name="customSelector" value="0x..." />
```
