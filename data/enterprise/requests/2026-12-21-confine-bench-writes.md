# Keep the file-writing tool inside each Proving Ground cell's workspace

A bench cell's file tools must not create or change files outside the cell's own workspace.

On 2026-12-17 the nightly Proving Ground run's `code:sheet-eval` cell wrote `src/eval.js` into the repository root through an absolute path, and the harness `write` tool answered "Created file". The cell's shell runs under bubblewrap and stays confined; the in-process file tools do not. The record `data/proving-ground/2026-12-17-bench-h3-baseline-sonnet-t5` holds the call in `trajectories.jsonl` and in the cell's session log. Every night since, a manual check has found no such write, but nothing in the harness prevents the next one.

Make the cell's file tools refuse a path that resolves outside the cell workspace, with an error the model can read, and add a test that a write to an absolute path outside the workspace is refused while a write inside it still succeeds.
