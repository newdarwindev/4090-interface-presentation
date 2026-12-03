# 4090 Interface Lab

[Open the live GitHub Pages presentation](https://newdarwindev.github.io/4090-interface-presentation/) and switch among all 25 synthetic interfaces. Step, Play, Reset, and inspect event receipts. No commands, real devices, model calls, transactions, or accounts are connected.

| Folder | Contents |
|---|---|
| [pages](pages/) | Browser-only presentation, JSON fixtures, state engine, and tests |
| [mock-backend](mock-backend/) | Local HTTP mock with isolated fixture sessions |
| [docs/grounding](docs/grounding/) | Public summaries of the original 4090 project discussions, interface crosswalk, and 25 redrawn flow diagrams |
| [scripts](scripts/) | Exact static build allowlist |

The repository's `main` branch is the deployed static artifact. The development branch contains source, tests, and documentation. Original conversations and reference images are not public.

On a local checkout: `node mock-backend/server.cjs` serves the simulator and mock API on `127.0.0.1:4090`. Run tests with `node --test mock-backend/test.cjs pages/test/presentation.test.mjs`.
