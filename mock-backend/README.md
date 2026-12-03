# Live local mock backend

Requires Node 20+, with no package install. From the repository root:

```sh
node mock-backend/server.cjs
# Open http://127.0.0.1:4090/
node --test mock-backend/test.cjs
```

GitHub Pages cannot run Node processes. The published presentation simulates fixture state in the browser; the separate loopback-only server exercises the same fixture steps as a real HTTP API without operating a real system. Public presentation files and JSON come from `pages/`; only named front-end files are served. Stop the local process with Ctrl-C. On restart, state is empty.

| HTTP request | Result |
| --- | --- |
| `GET /api/catalog` | Public fixture ID, title and steps |
| `GET /api/:id?session=tab-a` | Current snapshot, events and next step |
| `POST /api/:id/step?session=tab-a` | Advance one step; no effect after completion |
| `POST /api/:id/reset?session=tab-a` | Restore the initial state |

POST requests take no body. Session identifiers are synthetic, not authentication. State is keyed by interface and session and discarded when the process exits. At most 256 stepped sessions are stored, with the oldest inserted state evicted first. Nothing calls a provider, executes the displayed commands, manipulates devices, uses credentials or writes runtime state to disk.
