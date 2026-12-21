# Page gaps and visual acceptance

Use the [route inventory](UXP-00-baseline-audit.md) for exact files and the [reference readings](design-reference-analysis.md) for image details. Only the public pages, 404 and unavailable response were observed locally. Assessments of protected screens describe source structure. All proposed checks below remain future acceptance work. Complexity reflects risk to the workflow as well as layout effort.

## Public and entry flows

| Surface · phase · complexity | Current implementation → visual direction | Preserve and exclude | Reflow, accessibility and evidence needed |
| --- | --- | --- | --- |
| Landing and footer · 01 image · UXP-03 · medium | Plain header, static introduction and three nested feature blocks → stronger headline, one focal violet action, more scannable capabilities, restrained hero decoration and grouped SiteFooter. | Keep AcadyraLogo, both existing entry points, Help, ownership and independence text. Avoid mock student records, decorative menu buttons and unimplemented links. | Stack reading order on phones, give the current wide tablet column shorter lines, split at desktop. Capture both themes, focus order, CTA path, logo and wrapped footer links. |
| Help and Contact · UXP-03 · low | PublicInfo and InfoSection have a long single article. Clarify steps, FAQ hierarchy, support and manual mail instructions with spacing and headings. | Keep skip target, support mailto, redaction advice and links. No ticket form. | Check 360px stacked header vs 390px inline, keyboard skip, contact wrapping, readable measure on tablet/desktop and logo name against visible tagline. |
| Privacy and Terms · UXP-03 · low | Shared card and long divided sections → calm reading surface with consistent lists and heading rhythm. | Keep text, dates, notices and destinations. No new claims or policy edits. | Keep one column at all widths. Check 200% zoom, heading navigation, mail links, footer and axe retest on both pages. |
| Login and signup · UXP-04 · medium | Redirects lead to entry-panel states. Refine centred form, heading, provider action and feedback. No dedicated reference. | Keep W/page.tsx and entry.css, provider gates, redirect, callback, confirmation and recovery behaviour. Never expose a local-only method on hosted entry. | Full-width phone controls and bounded centred tablet/desktop form. Verify keyboard, password manager, long errors and unavailable, pending and return states in authorized environments. |
| Student onboarding · UXP-04 · medium | Shared entry panel → clear name step and next action. | Retain verified profile branch, field requirements and submit action. No implied photo or college verification. | Single-column with capped width. Check focus, keyboard-open submission, validation announcement, long name and sign-out. |
| Subject onboarding · UXP-04 · high | Semester picker and grouped selections compete visually. Separate approved fixed list, required choices and final confirmation. | Preserve GET load, allocation groups, hidden fields, branch eligibility, explicit choices and start action. No inferred enrollment. | Stack selects on mobile. Pair fixed list and choices on wider screens with logical tab order. Test no catalogue, long alternatives, invalid selection and successful setup. |

## Student workspace

### Shell · UXP-02 · high

Current WorkspaceNav combines mobile dock, desktop rail and sign-out. Header and banner add vertical space. The concepts reorder core tasks. Keep protection, landmarks, skip target, ThemeControl and existing sign-out ownership. Follow the [navigation proposal](design-system-specification.md#navigation-and-insights) for the account link and real destination. Check 320px labels, tablet dock, sidebar transition, zoom, keyboard, safe areas, deep links, archive context and last actionable content.

### Dashboard · 02 · UXP-05 · medium

DashboardWelcome and DashboardOverview already supply a daily ring, metrics, schedule, priorities, subject progress and history. Emphasize one daily action and put critical subjects beside the schedule. Use existing marked/planned values, per-subject targets and date link. Keep all completeness checks and the read-only boundary. Omit overall attendance, fabricated times, locations, bells and predictive copy.

Verify one-column schedule with compact metrics, paired tablet panels and bounded desktop grid. Test long names, native progress names, no schedule, holiday, unknown subject, below target, overlap, failed reads and archive links. Check the primary action navigates without writing.

### Attendance · 03 · UXP-06 · high

The long page puts date, MarkEditor, records, risk, summaries, planners and history in sequence. Make the chosen date and draft/save state prominent. Group per-subject evidence with counts, targets and accessible progress. Use disclosures for detail without burying overlap warnings, permissions or correction reasons. Keep quick outcomes, native selects, bulk remainder, partial confirmation, manual additions, cutoffs, correction/void and audit actions. No general term filter, auto-save or overall percentage.

Stack editor and saved records on phones. Pair comparisons on tablet and separate current work from review at wide widths. Verify press state, keyboard and select parity, no clipped date, confirmation above dock, holiday/manual, occupied, future, partial save, server rejection, past corrections, unmeasured subjects and read-only history.

### Timetable · 04 · UXP-07 · high

WeeklyEditor shows seven recurring groups and a draft form, followed by timing and daily exception tools. Style weekday anchors as jump links and daily rows as a clear chronology. Separate unsaved week from saved day and keep missing times explicit. Retain ordering, overlap checks, expected IDs, empty-week confirmation, discard, restore, extra classes and archive restrictions. No live clock, rooms, assignments or implied attendance.

Wrap weekday anchors, pair days on tablets and balance editor and saved context on desktop. Check all seven destinations, focus below sticky header, consecutive periods, conflict alert, optional times, dirty versus saved, cancellation, holiday, extra, out-of-bounds and empty-day views.

### Subjects · 05 · UXP-08 · high

The subject grid already has identity, active/archived counts and management forms. Emphasize name, code, allocation and type before target and counting controls. Keep the original preference form, custom subjects, replacements, archive notice, suggestions and progression. A replacement retains attendance and baseline while removing associated timetable entries and exceptions. Keep that warning at confirmation. No new search, aggregate, faculty, credit or ring data.

Use stacked phone forms, equal-width tablet cards and bounded desktop columns. Verify visible labels and errors, long names, absent codes, empty and retired groups, valid alternatives only, unavailable progression, rollover confirmation and read-only archive.

### Insights · 07 · UXP-09 · high

The current ordered risk list, recommendation list and per-subject disclosures are spread through Attendance. Group priorities near the Insights anchor. Present the limiting subject, target, evidence and applicable action together while keeping both existing orderings and logic. Keep provenance, Prediction, LeavePlanner, RecoveryPlanner and GoalSimulator in their subject context. Omit invented trends, saved plans and date-based promises.

Stack advice before scenarios, use two panels only if the input labels fit and constrain desktop line length. Verify fragment arrival, focus and Back, no data, zero safe units, unreachable target, conflicting reference/configured targets, period vs session, invalid inputs and archive restrictions. Compare exact values to engine outputs. Simulating must issue no save.

### Settings and profile · 06 · UXP-10 · medium

The current account panel and single profile form lack the concept's visual grouping. Distinguish signed-in identity, editable fields, default target and existing appearance control. Keep saveSettings, optional fields, save feedback and sign-out. Default target affects new subjects. The password link exists while password mode is local-policy gated. Flag the hosted experience for separate review without changing policy. No photos, notifications, new privacy controls or colour selector.

Stack on mobile, pair secondary inputs on tablets, cap the desktop form. Verify email wrapping, accurate accessible names, theme persistence, input-to-save with the keyboard open, server-confirmed success and uncertain-save recovery.

## Shared states · UXP-11 and UXP-12 · medium

There are no dedicated state mockups. Extend the existing busy fallbacks, empty explanations, notices and workspace error recovery with stable spacing. The local 404 lacked navigation and main. Propose a branded, semantic 404 with a real home link. Preserve the 404 status and keep the proxy's plain 503 outside this UI work. Verify keyboard recovery, forced colours, static reduced-motion loading, alert announcement once, zoom and no change to submitted data.
