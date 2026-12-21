# Design references and product decisions

On 21 December 2026 all ten PNGs were opened and visually reviewed against `develop` at `f8c71041634e18b0cbe00168cb6312670fa881c7`. The two groups below are relative to the local `acadyra-design-kit`. The kit README calls these concepts. No binary belongs in this PR. Never paint a screenshot behind live controls. Names, courses, dates, labels, numbers and apparent institution rules are illustrative. The [page audit](page-gap-analysis.md) maps these observations to implementation boundaries.

## UI_UX_Designs

All seven use portrait canvases, rounded geometric sans lettering, weight contrast, pale text and thin violet outlines. The landing composition behaves like a wide layout despite its aspect ratio. These images establish hierarchy, not CSS pixel measurements, a font licence or a light theme. Breakpoint proposals below are interpretations. For the six workspace images the repeated upper-left white lockup and separate tagline map to existing brand components. Bells, unread dots and portraits do not establish functionality.

### 01_Landing_Page.png → / · UXP-03

A spacious branded header pairs a lavender Get started button with a bordered menu. A capsule and two heavy headline lines, the second partly violet, lead to paragraph copy and filled arrow / outlined actions. A tilted phone crosses an orbital violet ribbon at right. Three icon tiles share a divided benefits strip. A denser three-plus-two feature grid, wide closing action and multi-column footer follow. The footer repeats the lockup, shield and independence message.

Keep the actual workspace entry, help and legal destinations. One primary action per decision point suffices. Use a text-led, decorative schematic of existing capabilities if needed. Skip example attendance, duplicated conversion controls, compliance guarantees, notification claims and invented About or Feedback destinations. Use stack → two-column cards on tablet → split hero and grouped footer on desktop. The phone must never contain essential small or rotated text. Check headline contrast at the lightest glow and reading order without ornament.

### 02_Home_Dashboard.png → /app · UXP-05

White greeting with a violet name leads into a large glowing outlined card. A calendar chip, oversized figure, green target, horizontal bar and check ring compete for attention. Two smaller calendar/warning stats precede three tightly aligned timetable rows with left rails, time dividers, pin icons and code pills. An arrow-ended insight banner sits above a floating Home-active dock. A bell and round account icon sit opposite the brand.

Use today's marking progress in the hero, real priorities and the existing schedule. Prefer one progress graphic with a text equivalent. Neither a cross-subject figure, room labels, exact clock times on Home nor a next-three forecast is supplied by this dashboard. Keep period ranges. Pair schedule and priorities on tablets when space permits. On desktop constrain the hero and put subjects in columns. Wrap long names, label unknowns and keep risk visible without relying on green or amber.

### 03_Attendance.png → /app/attendance · UXP-06

The eyebrow repeats the large heading under the lockup. A dark blue wave frames a three-part raised panel with a ring, stacked target and count, then a bright marking action. A separate sparkle callout leads to five dense subject strips. Each has a square line icon, name, ratio, rail, bold percentage and red, amber or green icon badge. An outlined term selector and Attendance-active dock suggest navigation.

Preserve date selection, editable outcomes, explicit save, history, baseline warnings and actual per-subject summaries. The picture leaves most write and correction flows out. Link only to existing archive choices or planners. Omit an arbitrary term filter, overall ring and invented risk bands. Stack controls before lists on phones, split summary from detail on tablet and use a wider aligned list on desktop. Never hide a required confirmation or use colour alone. Distinguish selected date from today.

### 04_Timetable.png → /app/timetable · UXP-07

A large outlined calendar anchors a bold title. A violet arc points to seven date tiles, one pale selected tile, above a compact summary whose checks cover only five weekdays. Four broad schedule rows emphasize bold start over muted end, an icon well, type chip, pin and state pill. One outlined row and a separate Next Up card repeat urgency. The dock highlights Timetable but loses Attendance.

Keep all seven weekly jump targets separate from the selected daily date. Preserve the actual editor, optional timing, period labels and exceptions. No assignment feed, rooms, current-class clock, streak or next-up service is evidenced. Wrap day links and show an explicit selected state. On tablet pair days, on desktop separate saved schedule and weekly draft without losing the save area. Never mark a class attended based on timing. Keep keyboard order chronological.

### 05_Subjects.png → /app/subjects · UXP-08

A tall heading and muted subtitle sit below a slim curved highlight. A wide search field and square filter button precede three divided statistics. Five high-density, rounded dark cards use monitor, database, math, atom and flask glyphs, a vertical separator, compact code/category pills, prominent names, secondary faculty/credit rows and trailing rings. The first and last cards glow. Subjects is third in this dock.

Use actual active and archived counts, names, optional codes, allocation, type and editable preferences. No faculty search, filter, weekly total, credits or attendance series is supplied to this view. Omit the corresponding affordances and unearned highlighted states. Let controls and code pills wrap under titles. Pair cards on tablet and keep a readable two-column management grid on desktop, with wide progression and confirmation sections. Avoid clipping long course names, tiny ring labels and confusing a card with a button.

### 06_Settings_Profile.png → /app/settings · UXP-10

A white mark, large halo portrait with camera badge, bold identity, student chip and outlined Edit control form a profile masthead. A violet sweep leads into stacked cards with line-icon wells, strong section labels, help text, dividers and chevrons. Light, Dark and System form a segmented control. Colour dots and toggle rows precede academic links, privacy/help rows and a conspicuous gradient sign-out bar. Settings is selected.

Reuse name and existing account fields, appearance, default target, support destinations and sign-out. Exclude photo editing, accent storage, subscriptions, preferred lists, visibility controls and notification settings. Keep one appearance preference and separate actual form submission from links. On tablets group related fields, on desktop cap form width and align labels. Protect email wrapping and focus order. Make sign-out deliberate and visually distinct from saving. Never imply verified student status from a portrait or badge.

### 07_Attendance_Intelligence.png → embedded in /app/attendance · UXP-09

A back button and education capsule precede a two-line heading with large violet second line, rising decorative bars and a luminous trajectory. A warning chip, subject glyph, figure and ring occupy the priority card. A sparkle recommendation with checked calendar leads to paired absence and six-week chart panels. A final band holds stacked Review plan and Simulate actions. The dock selects Intelligence.

Prioritize existing risk reasons, counted units, safe misses, recovery and numeric simulations. No trend series, time-range selector, aggregate allowance or saved plan exists here. Omit plotted decoration that looks predictive. Use short text and linked sections, reading warning → evidence → action. Stack on phones, pair evidence and advice on tablets, constrain scenario forms next to explanations on desktop. Describe target and units once in text, with a named return destination and no implication of official eligibility.

## Conflicts resolved before implementation

| Concept | Visible dock from left to right |
| --- | --- |
| 02 | Home · Attendance · Timetable · Subjects · Settings |
| 03 | Dashboard · Attendance · Timetable · Subjects · Intelligence |
| 04 | Dashboard · Subjects · Timetable · Intelligence · Profile |
| 05 | Dashboard · Attendance · Subjects · Timetable · Intelligence |
| 06 | Home · Classes · Attendance · Insights · Settings |
| 07 | Home · Attendance · Timetable · Subjects · Intelligence |

Adopt **Home · Attendance · Timetable · Subjects · Insights** everywhere in the protected workspace. Keep Settings under the account control. The [navigation contract](design-system-specification.md#navigation-and-insights) preserves the current smoke tests and archive links.

- In 03, 203/240 rounds to 84.6% at one decimal, but the five visible rows sum to 107/128 (about 83.6%). There is no evidence of the same population. Do not average rates or infer an overall result.
- The same subject appears at 68.8%, 92% and 76.9% across 03, 05 and 07. These are independent examples. At 11/16 and a 75% target, three further attended units give 14/19, still below target. Four give 15/20. The application formatter truncates 11/16 to **68.75%**. Use its exact comparisons and formatting.
- In 07, 76.9% exceeds 75%. Its “below” description is false. A rounded percentage alone cannot establish five safe misses or the result of three more attendances. Likewise 02's 84.6 minus 75 is a difference in percentage points. At the counts shown in 03, three more would give 206/243 (about 84.8%), far from 88.9%.
- At 21/26, 03's amber warning cannot be inferred from the pictured 75% target alone. Use the configured subject target, advisory state and units from the engine. Never turn a display colour, course type or sample date into a rule.

## Brand_Kit

These are single-mark compositions. None contains an application card, control, navigation, workflow or additional product feature. Density and spacing concern silhouette and clear space. The [approved inventory](../../branding/brand-guidelines.md) supersedes generated geometry.

| Image | Visual reading | Use across sizes and risks |
| --- | --- | --- |
| 01_Brand_Symbol.png | Isolated midnight A, broad rounded strokes with an upward check cut through the crossbar. Generous surrounding space, no text or panel. | Use BrandSymbol on compact phone/tablet headers or footer, including desktop compact contexts. Preserve the cutout and ≥20px displayed height. Use inverse over dark surfaces. The check is identity, never a success state. |
| 02_Full_Brand_Logo.png | Navy A on the left and a close, heavy uppercase geometric wordmark on a wide open field, large vertical margins and no embedded tagline. | Use BrandLogo ≥24px high on tablet/desktop headers and rails. Keep natural proportions. Switch to symbol if space runs out. Set tagline separately, give a linked mark one accessible name and avoid duplicate speech. |
| 03_App_Icon.png | White oversized A/check centered in a deeply rounded midnight square, quiet inset and no text. | Retain existing icon, Apple, standard and maskable files on phone/tablet and desktop. Check actual launcher crops and favicon legibility. Do not apply a second rounded mask, use the tile as an action or replace approved artwork. |
