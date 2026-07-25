# Evidence Gate Format v1

## Purpose and authority

An Evidence Gate is a deliberately small, fail-closed record for machine-readable research state. A gate file is the only machine status source for Q-01 through Q-04, production input, candidate generation, computational Alpha, and automatic unblocking.

The adjacent long Markdown files are supporting notes only. They can explain observations and gaps, but they never change a gate value, close a question, permit an input, or authorize Alpha. An index or explanatory note never unblocks anything automatically.

The v1 parser is scripts/evidence-gate.mjs. It performs no network access and no file writes. It only exports parseGateDocument(text, sourcePath) and validateEvidenceBundle(bundle).

## File set

The only v1 gate paths are:

- docs/research/evidence/2026-07-25-primary-data-source-verification.gate.md
- docs/research/evidence/2026-07-25-calendar-source-verification.gate.md
- docs/research/evidence/2026-07-25-evidence-closure-index.gate.md

Each file has one adjacent supporting note with the same basename and the .md suffix. A notes-link may point only to that exact adjacent note. The closure gate may additionally link only to the two exact adjacent gate files.

## Lexical grammar

The first line is exactly:

    # Evidence Gate v1

Every following non-empty line is exactly one of these forms:

    ## Document
    ## Question Q-01
    ## Candidate iana-tzdb
    ## Risk spring-festival
    - ascii-key: value

Only the fixed section type, identifier, field set, and field order listed below are valid. A value cannot have leading or trailing whitespace. Field keys are lowercase ASCII tokens joined with hyphens.

The parser rejects CR characters, C0 or C1 control characters, bidirectional controls, raw HTML, HTML comments, entities, emphasis, inline code, fenced code, indented code, blockquotes, tables, images, escape syntax, free prose, unknown or duplicate sections, unknown or duplicate fields, and fields in the wrong order. The parser is not a general Markdown parser and does not emulate browser visibility or CSS.

Links are inline Markdown links with an ASCII label. A source link must contain a canonical HTTPS URL: no credentials, fragment, non-HTTPS scheme, host-case variation, or URL spelling that normalizes to a different URL. Relative links are allowed only where this format names one exact relative target.

## Shared Document section

All gate files begin with Document. Its fixed field order is:

1. schema: evidence-gate/v1
2. kind
3. id
4. current-status: blocked
5. verified-on: 2026-07-25
6. notes-link
7. production-input: denied
8. candidate-generation: denied
9. computational-alpha: denied

The closure gate adds these fields immediately after computational-alpha:

10. primary-gate-link
11. calendar-gate-link
12. auto-unblock: denied

The three valid kind and id pairs are primary-data-source-verification with 2026-07-25-primary-data-source-verification, calendar-source-verification with 2026-07-25-calendar-source-verification, and evidence-closure-index with 2026-07-25-evidence-closure-index.

## Primary data gate

The primary gate contains these sections in this exact order:

1. Question Q-01 with only current-status: blocked.
2. Question Q-02 with only current-status: blocked.
3. Candidate iana-tzdb.
4. Candidate unicode-unihan.
5. Candidate cc-cedict.
6. Candidate geonames.
7. Candidate china-administrative-division.

Every Candidate has this exact field order:

1. current-status: blocked
2. primary-link: canonical HTTPS Markdown link
3. source-owner: lowercase token
4. source-chain: lowercase token
5. version: compact version token or unavailable
6. license-status: incomplete
7. reproducibility-status: incomplete
8. independence-status: unverified
9. allowed-use: research-only
10. conclusion-status: blocked

No candidate is a production input or candidate-generation authorization.

## Calendar gate

The calendar gate contains Question Q-03 and Question Q-04 first, each with only current-status: blocked. It then contains the following risks in order:

1. spring-festival
2. leap-month
3. solar-term-boundary
4. zi-hour-day-rollover
5. daylight-saving-time
6. true-solar-time
7. unknown-birth-time

Every risk has this exact field order:

1. current-status: blocked, research-continue, or cross-validated
2. primary-link: canonical HTTPS Markdown link
3. independent-link: unavailable or canonical HTTPS Markdown link
4. frozen-input: lowercase token
5. comparison: not-compared, not-comparable, no-output, or match
6. time-scale: unresolved, unavailable, local-civil, utc-candidate, or utc-comparable
7. precision: unresolved, unavailable, minute-unresolved, or comparable
8. source-owner: lowercase token
9. source-chain: lowercase token
10. independent-owner: lowercase token
11. independent-chain: lowercase token
12. independence: unverified or verified
13. next-step: lowercase token

unknown-birth-time adds exactly these three fields after next-step:

14. hour-pillar: unavailable
15. candidate-hour: denied
16. hour-dependent-conclusion: denied

The seven current records are only blocked or research-continue; none is cross-validated.

cross-validated is allowed only when all of the following are simultaneously true:

- independent-link is not unavailable and both links are different canonical HTTPS URLs.
- Both URLs carry a frozen-input query parameter equal to the frozen-input field.
- source-owner and independent-owner differ and neither is unavailable or a mirror token.
- source-chain and independent-chain differ and neither is unavailable or a mirror token.
- comparison is match, time-scale is utc-comparable, precision is comparable, and independence is verified.

A mirror, repeated owner, repeated chain, different URL input, or free-text assertion is not independent evidence.

## Closure gate and bundle binding

The closure gate has Question Q-01, Q-02, Q-03, and Q-04 in that order, each with only current-status: blocked. Its primary-gate-link and calendar-gate-link bind it to the two other gate files. Its question statuses must match the question owned by the primary or calendar gate:

- Q-01 and Q-02 bind to the primary gate.
- Q-03 and Q-04 bind to the calendar gate.

validateEvidenceBundle returns ok: false and diagnostics for a missing or duplicate gate, mismatched question, wrong closure link, changed safety boundary, changed candidate conclusion, or changed unknown-birth-time safety contract. It returns the supplied structured records without reading external files.
