# Route the client runtime's cross-domain imports through contract/

`verify-client-domain-graph` reports ten violations in the client `runtime` package (log `data/enterprise/functions/cycle-20261221T051300Z/verification-verify-client-domain-graph.log`): `contract/session.ts`, `contract/sessions.ts` and `contract/workspaces.ts` import `sessions/`, `agents/` and `workspaces/` implementation files; `sessions/service.ts` imports `agents/scope.ts`; and `workspaces/manager.ts` and `workspaces/workspace.ts` import `sessions/notifier.ts`.

`contract/` should hold the types and interfaces the domains share, so the domains depend on `contract/` and not on each other. Move the shared declarations into `contract/`, without changing behaviour. Done when `pnpm run verify-client-domain-graph` lists no `runtime` file and the package's tests pass.
