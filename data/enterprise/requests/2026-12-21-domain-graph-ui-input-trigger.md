# Route ui-input-trigger's core imports through the domain's assembly file

`verify-client-domain-graph` still fails after T-0044 fixed `ui-workspace`. The function log `data/enterprise/functions/cycle-20261221T051300Z/verification-verify-client-domain-graph.log` reports four violations in `ui-input-trigger`: `src/client/controller.ts` imports `../core/detect.ts`, `../core/menu.ts` and `../core/contract.ts`, and `src/client/slots.ts` imports `../core/contract.ts`. Each is a top-level non-assembly file importing domain `core`, which only the package's apply/index assembly file may do.

Move `controller.ts` and `slots.ts` into the `core` domain, or have the assembly file pass them what they need, without changing behaviour. Done when `pnpm run verify-client-domain-graph` no longer lists any `ui-input-trigger` file and the package's tests pass.
