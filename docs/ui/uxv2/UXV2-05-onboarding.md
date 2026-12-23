# UXV2-05 onboarding candidate

Base: `eb3b2aa92458fd70b3295a1341619f9a5bcf2451`. PR #159 merged with all six checks successful, verified through GitHub.

Adds accessible two-stage progress derived from the existing persisted profile branch, a warning before reloading semester subjects, concise profile guidance and optional timetable access from Home when the saved timetable is empty. Existing native forms, accessible names, approved semester metadata, blank required choices, pending buttons and server actions remain intact. Returning students still enter Home directly.

No new editable profile fields or completion persistence. Editing additional profile fields during setup and a persisted completion screen require separate functional approval. The saved profile cannot be undone through a presentation-only Back control; semester review remains on the same screen.

Local npm ci passed (zero vulnerabilities; ESLint support and Prisma install-script warnings). Schema validation, Prisma generation, route type generation, typecheck, lint and production build passed (18/18 pages). Tests: 426 passed, 2 existing skips. Protected paths show no diff against the base. This candidate adds two progress rendering tests; the full requested onboarding interaction regression matrix remains incomplete. This document does not claim final acceptance.

Docker is unavailable locally. Authenticated screenshots, viewport/theme/zoom/keyboard/forced-colors verification, reload/Back/sign-out recovery and concurrent submissions have not been exercised in a disposable browser environment. Existing input and enrollment tests remain unchanged. All prior UAT, performance and owner visual acceptance blockers remain open. No release approval.
