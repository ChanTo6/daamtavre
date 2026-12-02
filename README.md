# Daasrule (დაასრულე)

A music collaboration app: upload lyrics or a beat, open the project to others, and finish it
together. The name is Georgian for "finish it"; it was called Daamtavre until December 2026.
Each folder is a separate project with its own dependencies, build and README.

| Folder | What it is | Stack |
|---|---|---|
| [`back/`](back/README.md) | API, database, background jobs, deployment (Docker Compose + Caddy) | ASP.NET Core (.NET 10), PostgreSQL |
| [`mobile/`](mobile/README.md) | Android and iOS app; also exports the web build the deployment serves | Expo (React Native) |
| [`web/`](web/README.md) | Angular web app (server-side rendered) | Angular 21 |

The privacy policy, terms and account-deletion pages live in the separate `daasrule-site`
repository.

CI runs per folder: a change under `back/` only runs the back workflow, and so on (see
`.github/workflows`). Deployment steps are in [`back/DEPLOY.md`](back/DEPLOY.md) and the
launch status in [`back/LAUNCH_CHECKLIST.md`](back/LAUNCH_CHECKLIST.md).

Each folder was its own repository until December 2026; its full commit history is kept here.
