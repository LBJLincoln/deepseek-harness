# Make the client domain-graph check pass again

The verification division's `verify-client-domain-graph` check fails on every enterprise cycle, so the enterprise never reaches all checks passing.

Since the first cycle on 2026-12-21 the function log `data/enterprise/functions/cycle-20261221T011300Z/verification-verify-client-domain-graph.log` reports top-level non-assembly files that import another domain directly, for example `ui-input-trigger/src/client/controller.ts` importing `../core/menu.ts` and `../core/contract.ts`, and `ui-workspace/src/client/WorkspaceBrowser.tsx` importing `./rows/Rows.tsx`, where only the domain's assembly file may assemble.

Restructure those imports so they go through the domain's assembly entry point, or move the files into the domain they assemble, as the check's rule requires, without changing behaviour; then `pnpm run verify-client-domain-graph` must pass.
