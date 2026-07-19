# MingLiStudio Cross-Review Report

## Purpose

This report records a full-project review of MingLiStudio, prepared for an independent cross-review. It is not a patch proposal. Each finding includes the observed behavior, a minimal reproduction, the relevant code, and the point that should be independently verified.

## Scope And Baseline

- Repository branch reviewed: `main`
- Working tree at review start: clean
- Review type: full-project static review plus targeted runtime reproduction
- Primary areas reviewed: profile normalization, true-solar-time calculation, lunar input controls, name generation/comparison, localStorage restore, export paths, routing, and E2E coverage

## Summary

The project has a solid test base and a working primary UI flow, but several correctness defects can change a user's birth chart or silently compare a different name from the one selected. The highest-risk findings are all in input normalization and date/name transformations rather than in presentation styling.

## Findings

### 1. [Must Fix] `null` longitude is treated as `0`, producing incorrect true-solar-time charts

**Files**

- `src/domain/profile.js:25-27`
- `src/domain/storage.js:17`
- `src/views/HomeView.vue:209-223`
- `src/views/CompareView.vue:240-252`

**Evidence**

`normalizeProfile()` accepts an explicit longitude when `Number.isFinite(Number(input.birthLongitude))` is true. In JavaScript, `Number(null) === 0`, so the default persisted value `birthLongitude: null` becomes `0` instead of falling back to city/province lookup.

The normalized default persisted state produced:

```json
{
  "persistedLongitude": null,
  "normalizedDefaultState": 0,
  "normalizedCityWithNull": 0,
  "normalizedCityWithoutLongitude": 116.4
}
```

For a Beijing profile with input hour 09:00, this changes the true solar hour from about 08:43 at 116.4E to about 00:58 at 0E. In the rendered default flow, the UI showed input `巳时` but calculated `子时`.

**User impact**

The hour pillar, ten gods, day-strength analysis, pattern, yong/ji element selection, scores, and generated names can all be wrong on first use or after storage migration.

**Recommended direction**

Treat only non-null, non-empty, in-range numeric values as explicit longitude. Otherwise derive longitude from the current submitted city/province. Do not preserve a stale explicit longitude when a user changes location in either form.

**Cross-review focus**

Confirm whether the product intends to support manual longitude entry. If not, remove it from persisted profile state or always recalculate it from location.

### 2. [Must Fix] True solar time wraps the hour but does not adjust the calendar date

**Files**

- `src/domain/bazi/pillars.js:46-49`
- `src/domain/bazi/index.js:22-26`

**Evidence**

`calcTrueSolarHour()` returns a value in `[0, 24)` using modulo arithmetic. The caller continues to use the original solar date for `calcPillars()`, `calcSolarTermContext()`, and subsequent calculations.

Reproduction input:

```js
{
  surname: '李',
  birthDate: '2024-05-20',
  birthHour: 1,
  birthLongitude: 75.9,
  useTrueSolarTime: true
}
```

Observed result:

```json
{
  "correctedHour": 22.01855216144173,
  "implementation": { "day": "庚申", "hour": "丁亥" },
  "expectedWithDateRollover": { "day": "己未", "hour": "乙亥" }
}
```

The corrected time belongs to the previous local calendar day, but the implementation uses the original day's day pillar.

**User impact**

For western longitudes and times near midnight, the day pillar and all dependent calculations are wrong.

**Recommended direction**

Return a complete corrected local datetime or an hour plus day offset from the solar-time function. Use that same corrected datetime consistently for pillars, solar terms, fortunes, and display labels.

**Cross-review focus**

Verify the desired historical convention for the `子时` boundary, then make the date-shift implementation match that convention consistently.

### 3. [Must Fix] Three-character given names are silently transformed during comparison

**Files**

- `src/domain/generation.js:117-139`
- `src/domain/generation.js:196-202`
- `src/domain/generation.js:346-350`

**Evidence**

The generator creates three-character given names for compound surnames. The comparison pipeline truncates originals with `slice(0, 2)` and targets to their final two characters.

Reproduction:

```js
const generated = generateNames({ surname: '欧阳', count: 80, ...profile }).names;
const source = generated.find(name => [...name.givenName].length === 3);
const result = compareName({
  ...profile,
  surname: '欧阳',
  originalName: source.fullName,
  compareTargetNames: [source.fullName]
});
```

Observed values:

```json
{
  "generated": {
    "fullName": "欧阳思承钧",
    "givenName": "思承钧",
    "zongge": 61
  },
  "compareOriginal": {
    "fullName": "欧阳思承",
    "givenName": "思承",
    "zongge": 49
  },
  "compareTarget": {
    "fullName": "欧阳承钧",
    "givenName": "承钧",
    "zongge": 52
  }
}
```

**User impact**

A selected candidate is scored and reported as two different names. The comparison result, final advice, and downloaded report are not about the user's requested name.

**Recommended direction**

Either support all lengths emitted by `generateNames()` throughout scoring/comparison, or explicitly limit both generation and UI input to the same maximum given-name length.

**Cross-review focus**

Verify intended nomenclature: the code comments call this a three-character name for a compound surname, but it currently creates a five-character full name with a three-character given name.

### 4. [Must Fix] Switching from a long lunar month to a short month resets the date to day 1

**Files**

- `src/views/HomeView.vue:175-183`
- `src/views/CompareView.vue:212-220`

**Evidence**

Both views rebuild the day `<select>` and mark an option selected only when its value matches the previous day. If the previous day is greater than the target month's maximum, no option is selected and the browser falls back to the first option.

Stable Playwright reproduction:

1. Select lunar year `2023`.
2. Select regular month `02` and day `30`.
3. Switch the month to leap month `L02`, which has 29 days.

Observed:

```json
{
  "sourceDay": "30",
  "targetValue": "01",
  "targetDays": ["1日", "2日", "...", "29日"]
}
```

Expected value: `29`.

**User impact**

The application silently changes the birth day, changing every downstream chart and recommendation.

**Recommended direction**

Clamp the retained day before rendering the options, for example with `Math.min(Number(prev), max)`, then explicitly select that clamped value. Extract the duplicated selector logic to one shared component/helper to prevent divergence.

**Cross-review focus**

Check both year-change and month-change paths, including leap month disappearing when the selected year changes.

### 5. [Suggested Change] Public solar date is displayed and exported one day early in China Standard Time

**Files**

- `src/domain/bazi/index.js:49-52`

**Evidence**

`parseLunarInput()` constructs a local `Date`, then the analysis uses `date.toISOString().slice(0, 10)`. ISO serialization converts CST midnight to the prior UTC day.

For lunar input `2024-05-20`:

```json
{
  "local": "Tue Jun 25 2024 00:00:00 GMT+0800 (China Standard Time)",
  "iso": "2024-06-24T16:00:00.000Z",
  "label": "2024-06-24",
  "lunar": "甲辰年五月二十"
}
```

The correct local converted solar date is `2024-06-25`, while the UI and exports show `2024-06-24`.

**User impact**

Reports contain a wrong public Gregorian date, creating an auditability and trust issue even when the underlying local `Date` calculation is otherwise correct.

**Recommended direction**

Format local date components or use the lunar library's `toYmd()` output instead of `toISOString()`.

### 6. [Suggested Change] Malformed but syntactically valid `localStorage` state can blank the application

**Files**

- `src/domain/storage.js:68-74`
- `src/App.vue:22-25`

**Evidence**

`mergeState()` validates only that `favorites` and `recent` are arrays. It does not validate their elements.

With this state injected before loading:

```js
localStorage.setItem('mingli-studio-v1', JSON.stringify({
  profile: { surname: '李', birthDate: '2024-05-20' },
  favorites: [null],
  recent: [null]
}));
```

Vue throws:

```text
TypeError: Cannot read properties of null (reading 'key')
```

After the error, `#app` contains only an empty comment node and the page body shows only the skip link.

**User impact**

A stale schema, partial write, browser extension, or manual storage edit can make the application unusable until the user manually clears site storage.

**Recommended direction**

Validate/filter each persisted favorite and recent entry before exposing state to Vue. Consider versioned migration and recovery that removes invalid saved state.

### 7. [Suggested Change] The E2E suite is currently failing because it assumes every scenario has an “优选” candidate

**Files**

- `tests/e2e/app.spec.js:46-48`

**Evidence**

The test selects `top` and always expects a visible `.name-card`. Current generated output for the test profile was:

```json
{
  "稳妥": 4,
  "可用": 15,
  "备选": 1,
  "优选": 0
}
```

`npm run test:e2e` result at review time:

```text
1 passed, 2 failed
```

One failure is the genuine lunar-date defect above. The other is this invalid test assumption.

**User impact**

The build cannot rely on E2E as a release gate, and a future real empty-state regression would be hard to distinguish from this expectation failure.

**Recommended direction**

Assert the result count semantics and deliberately test the empty state when no `优选` results exist. Avoid assuming that a score threshold is populated for every chart.

### 8. [Suggested Change] The skip link changes the hash but does not move keyboard focus into main content

**Files**

- `index.html:15`
- `src/App.vue:29`
- `src/router.js:5-8`

**Evidence**

After focusing the skip link and pressing Enter, the observed state was:

```json
{
  "active": { "id": "", "tag": "BODY" },
  "hash": "#main-content"
}
```

The hash router treats `main-content` as invalid and routes to `home`; `<main>` is not programmatically focusable.

**User impact**

Keyboard users cannot use the advertised skip-navigation behavior to bypass the sidebar.

**Recommended direction**

Give main content `tabindex="-1"`, avoid treating the accessibility anchor as an application route, and focus the main element after activation.

## Positive Observations

- The codebase has a clear domain/UI split and extensive unit coverage for core calculations.
- User-controlled strings in the print-report HTML path are generally escaped using `escapeHtml()`.
- `npm audit --omit=dev --audit-level=high` found no high-severity production dependency vulnerabilities.
- No runtime errors were observed for clean-state desktop and 390px mobile first-view rendering.

## Verification Evidence

Commands run during review:

```bash
npm test
npm run build
npm run test:e2e
npm audit --omit=dev --audit-level=high
```

Results at review time:

| Check | Result |
| --- | --- |
| Unit tests | Passed: 17 test files, 138 tests |
| Production build | Passed |
| E2E tests | Failed: 1 passed, 2 failed |
| Production dependency audit | Passed: 0 high-severity vulnerabilities |
| Desktop/mobile smoke check | Clean-state first view rendered with no relevant runtime errors |

## Suggested Cross-Review Checklist

1. Reproduce each finding from a clean profile and from persisted state.
2. Validate date behavior at east/west longitudes, near both midnight boundaries, and at the selected `子时` convention boundary.
3. Confirm the intended maximum name length for single and compound surnames, then enforce it uniformly in generation, manual comparison, favorites, exports, and reports.
4. Test lunar month transitions across normal/leap months and across a year change where a leap month disappears.
5. Re-run `npm test`, `npm run build`, and `npm run test:e2e` after any changes.
6. Add regression tests for every confirmed cross-review finding before merging fixes.

## Review Limits

- This was a source-level and local browser review. It did not validate traditional naming/astrology rules as domain truth.
- The report does not claim all possible defects are listed; it prioritizes reproducible correctness, resilience, and test-gating issues.
