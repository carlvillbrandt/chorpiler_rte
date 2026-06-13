# Diamond Forward Engineering

Chorpiler generates an ERC-2535 Diamond contract set from BPMN choreography
models. The workflow is intentionally one-way: BPMN is the source of truth, and
custom Solidity changes are never synchronized back into BPMN.

Mark custom tasks with `customFacet`, `customFacetName`, and `customFunction`
Camunda properties, then run:

```bash
chorpiler generate --bpmn path/to/model.bpmn --out path/to/project
```

`contracts/generated` is replaced during regeneration.
`contracts/custom` is developer-owned and existing files are preserved.

The generator also emits selector metadata, selector differences, initial
deployment code, and upgrade cuts. The simulator and Diamond runtime tests call
the generated process through the proxy address.

For the complete workflow and test commands, see the workspace-level
`diamond-rte.md`.
