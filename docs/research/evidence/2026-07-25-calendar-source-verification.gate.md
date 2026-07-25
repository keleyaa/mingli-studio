# Evidence Gate v1

## Document
- schema: evidence-gate/v1
- kind: calendar-source-verification
- id: 2026-07-25-calendar-source-verification
- current-status: blocked
- verified-on: 2026-07-25
- notes-link: [Supporting notes](./2026-07-25-calendar-source-verification.md)
- production-input: denied
- candidate-generation: denied
- computational-alpha: denied

## Question Q-03
- current-status: blocked

## Question Q-04
- current-status: blocked

## Risk spring-festival
- current-status: blocked
- primary-link: [HKO lunar date](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2026-02-17)
- independent-link: unavailable
- frozen-input: gregorian-2026-02-17
- comparison: not-compared
- time-scale: unresolved
- precision: unresolved
- source-owner: hko
- source-chain: hko-lunar-api
- independent-owner: unavailable
- independent-chain: unavailable
- independence: unverified
- next-step: obtain-independent-lunar-output

## Risk leap-month
- current-status: blocked
- primary-link: [HKO leap month date](https://data.weather.gov.hk/weatherAPI/opendata/lunardate.php?date=2025-07-25)
- independent-link: unavailable
- frozen-input: gregorian-2025-07-25
- comparison: not-compared
- time-scale: unresolved
- precision: unresolved
- source-owner: hko
- source-chain: hko-lunar-api
- independent-owner: unavailable
- independent-chain: unavailable
- independence: unverified
- next-step: obtain-independent-leap-month-output

## Risk solar-term-boundary
- current-status: research-continue
- primary-link: [HKO solar term](https://www.hko.gov.hk/en/gts/astronomy/data/files/24SolarTerms_2026.xml)
- independent-link: [NAOJ monthly calendar](https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/monthly_pc.cgi)
- frozen-input: solar-term-2026-03-20
- comparison: not-comparable
- time-scale: utc-candidate
- precision: minute-unresolved
- source-owner: hko
- source-chain: hko-solar-terms
- independent-owner: naoj
- independent-chain: naoj-monthly-calendar
- independence: unverified
- next-step: freeze-comparable-inputs

## Risk zi-hour-day-rollover
- current-status: blocked
- primary-link: [IANA theory](https://data.iana.org/time-zones/tzdb-2026c/theory.html)
- independent-link: unavailable
- frozen-input: asia-shanghai-2024-02-10
- comparison: no-output
- time-scale: local-civil
- precision: unresolved
- source-owner: iana
- source-chain: iana-tzdb
- independent-owner: unavailable
- independent-chain: unavailable
- independence: unverified
- next-step: obtain-versioned-zi-rule

## Risk daylight-saving-time
- current-status: research-continue
- primary-link: [IANA Asia rules](https://data.iana.org/time-zones/tzdb-2026c/asia)
- independent-link: [State Council archive](https://www.gov.cn/gongbao/shuju/1986/)
- frozen-input: prc-dst-1986-1991
- comparison: no-output
- time-scale: local-civil
- precision: unresolved
- source-owner: iana
- source-chain: iana-tzdb
- independent-owner: china-state-council
- independent-chain: state-council-archive
- independence: unverified
- next-step: obtain-readable-government-record

## Risk true-solar-time
- current-status: research-continue
- primary-link: [HKO solar transit](https://www.hko.gov.hk/en/gts/astronomy/data/files/Sun_Transit_2026.xml)
- independent-link: [NOAA solar calculator](https://gml.noaa.gov/grad/solcalc/)
- frozen-input: solar-transit-2026-03-20
- comparison: not-comparable
- time-scale: utc-candidate
- precision: minute-unresolved
- source-owner: hko
- source-chain: hko-sun-transit
- independent-owner: noaa
- independent-chain: noaa-solar-calculator
- independence: unverified
- next-step: freeze-shared-wgs84-input

## Risk unknown-birth-time
- current-status: blocked
- primary-link: [IANA theory](https://data.iana.org/time-zones/tzdb-2026c/theory.html)
- independent-link: unavailable
- frozen-input: birth-time-unknown
- comparison: no-output
- time-scale: unavailable
- precision: unavailable
- source-owner: iana
- source-chain: iana-tzdb
- independent-owner: unavailable
- independent-chain: unavailable
- independence: unverified
- next-step: independent-calendar-validation
- hour-pillar: unavailable
- candidate-hour: denied
- hour-dependent-conclusion: denied
