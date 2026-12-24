## [Unreleased]

### Security

- Bump vite to 8.4.3 (via lockfile refresh) to fix CVE-2026-140097 / GHSA-p4f5-76q4-ffq7 in the dev server (WYREAI-2194).
- Requests now time out. Every `fetch` (API calls and the token request) carries `AbortSignal.timeout`, 30 s by default and configurable with the new `timeoutMs` client option. A timed-out API call throws the new `DattoRmmTimeoutError` and is never retried; for a write the message says the outcome is unknown. A timed-out token request throws `DattoRmmAuthenticationError`. A 429, or a 403 soon after one, is still reported with its wait when only its body is late.
- A pagination URL (`pageDetails.nextPageUrl`) is only followed on the configured API origin. Any other URL is refused with a `DattoRmmError` before a request is made, so the bearer token is never sent to another host. A plain-http URL for the same host is followed over https.

### Fixed

- A 429 is no longer retried. Datto RMM blocks the source IP with a 403 (about 5 minutes) when requests continue after a 429, and the client used to retry up to three times.
- A 403 within the IP-block window after a 429 is reported as `DattoRmmIpBlockedError`, and later requests fail locally until the block has passed. The marker is cleared only by a successful JSON or empty response to a request sent after the last 429, so a rejected 2xx (for example an HTML challenge page) or an older request finishing late does not end the protection.

### Changed

- `DattoRmmRateLimitError` reads `Datto RMM rate-limited the request (HTTP 429 Too Many Requests). Not retried: … Try again in N s.`, and `retryAfter` (ms) comes from `Retry-After` (seconds or HTTP date), or 60 s without one.
- `DattoRmmIpBlockedError` reads `Datto RMM blocked this IP after rate-limit violations (HTTP 403 Forbidden). Try again in N s.`; a request refused locally during the block says it was not sent.

### Deprecated

- `rateLimit.maxRetries` and `rateLimit.retryAfterMs`: a 429 is never retried, so they no longer apply. Kept for compatibility.

## [2.0.2](https://github.com/WYRE-AI/node-datto-rmm/compare/v2.0.1...v2.0.2) (2026-10-13)


### Bug Fixes

* **dependabot:** ungroup msw/vitest majors from auto-merged dev-dependencies ([#96](https://github.com/WYRE-AI/node-datto-rmm/issues/96)) ([b9f92f4](https://github.com/WYRE-AI/node-datto-rmm/commit/b9f92f4bad2ac944ace89bf5d810bc032a214444))


## [2.0.1](https://github.com/WYRE-AI/node-datto-rmm/compare/v2.0.0...v2.0.1) (2026-10-08)


### Bug Fixes

* **release:** disable http.followRedirects on authenticated git commands ([#85](https://github.com/WYRE-AI/node-datto-rmm/issues/85)) ([13cf77d](https://github.com/WYRE-AI/node-datto-rmm/commit/13cf77d6bd7ae42051c0ba242b75bb744c20c5b2))
* **release:** push release/next with App token + recognize unbracketed CHANGELOG headings ([#91](https://github.com/WYRE-AI/node-datto-rmm/issues/91)) ([7215d6d](https://github.com/WYRE-AI/node-datto-rmm/commit/7215d6dac09153faf7c9fa25669a0044a74c0dc8)), closes [WYRE-AI/node-domotz#52](https://github.com/WYRE-AI/node-domotz/issues/52)


## [2.0.0](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.1.0...v2.0.0) (2026-09-15)

### Changed

* fix(activity-logs)!: correct response field and supported filter params ([#82](https://github.com/WYRE-AI/node-datto-rmm/issues/82)) ([9f8e680](https://github.com/WYRE-AI/node-datto-rmm/commit/9f8e68074940126deef08a1b4d8cb97169a8300c))
* fix(devices)!: nest QuickJobRequest componentUid/variables under jobComponent ([#81](https://github.com/WYRE-AI/node-datto-rmm/issues/81)) ([d7ebc98](https://github.com/WYRE-AI/node-datto-rmm/commit/d7ebc98914c67a55bc8bbdca425c959055e2c27b))

### Security

* **deps:** resolve js-yaml CVE-2026-84375 ([#84](https://github.com/WYRE-AI/node-datto-rmm/issues/84)) ([1cd7d49](https://github.com/WYRE-AI/node-datto-rmm/commit/1cd7d49cc42d5287902ffda0bf8c74dd631a5b1c))


### BREAKING CHANGES

* QuickJobRequest consumers must move componentUid and
variables into a nested jobComponent object, and convert variables from
a Record<string, string> map to a QuickJobVariable[] array of
{name, value} pairs. The previous flat shape never worked against the
live API (every call 400'd with "Failed to read request"), so no
working code depended on it and none can break.


Claude-Session: https://claude.ai/code/session_01TDheWRM33umHvBpF9H7gJa

Co-authored-by: Claude Opus 5 <noreply@anthropic.com>
* `ActivityLogsResponse.activityLogs` is renamed to
`ActivityLogsResponse.activities`. `ActivityLogParams` no longer accepts
`startDate`, `endDate`, `activityType`, `user`, `siteUid`, or
`deviceUid` — none of these ever had any effect against the real API,
so no working filter behaviour is lost by removing them. Callers should
migrate to `categories`, `actions`, and/or `entities` instead.


Claude-Session: https://claude.ai/code/session_01TDheWRM33umHvBpF9H7gJa

Co-authored-by: Claude Opus 5 <noreply@anthropic.com>


## [Unreleased]

### Security

- **Resolved js-yaml high-severity advisory CVE-2026-84375** (fixed in js-yaml >= 4.3.2). js-yaml is only a transitive devDependency, pulled on the 4.x line via `cosmiconfig`. Added a scoped npm `override` (`cosmiconfig` → `js-yaml ^4.3.2`) to force the patched line. `npm audit` reports 0 vulnerabilities.

# [1.1.0](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.13...v1.1.0) (2026-09-04)


### Features

* **release:** use extracted CHANGELOG notes instead of --generate-notes ([#77](https://github.com/WYRE-AI/node-datto-rmm/issues/77)) ([78ff24f](https://github.com/WYRE-AI/node-datto-rmm/commit/78ff24f1ee510185f3b78a1636a73453b81494c0))


## [1.0.13](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.12...v1.0.13) (2026-09-04)


### Bug Fixes

* declare Node globals in prepare-release.mjs for eslint ([#73](https://github.com/WYRE-AI/node-datto-rmm/issues/73)) ([9808250](https://github.com/WYRE-AI/node-datto-rmm/commit/98082506acbc176d1466b0bde78954eddad5aa59)), closes [WYRE-AI/node-atera#78](https://github.com/WYRE-AI/node-atera/issues/78)
* **release:** add contents:read to the App token for gh pr create ([#75](https://github.com/WYRE-AI/node-datto-rmm/issues/75)) ([61ccc2b](https://github.com/WYRE-AI/node-datto-rmm/commit/61ccc2baf34ea7a2421b6f916fb837677821bb96)), closes [WYRE-AI/node-crewhu#46](https://github.com/WYRE-AI/node-crewhu/issues/46)
* **release:** restore persist-credentials:false, re-auth only for release ops ([#76](https://github.com/WYRE-AI/node-datto-rmm/issues/76)) ([b69c20a](https://github.com/WYRE-AI/node-datto-rmm/commit/b69c20a81e245b7889f5a38b23906ce59cc65d84))


## [1.0.12](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.11...v1.0.12) (2026-09-03)


### Bug Fixes

* **release:** mint a GitHub App token for the release-PR step ([#72](https://github.com/WYRE-AI/node-datto-rmm/issues/72)) ([e18b96f](https://github.com/WYRE-AI/node-datto-rmm/commit/e18b96fb86339c194adfd713ee13c8320fe98199))
* **security:** resolve dependabot alerts via npm audit fix ([#68](https://github.com/WYRE-AI/node-datto-rmm/issues/68)) ([037cc26](https://github.com/WYRE-AI/node-datto-rmm/commit/037cc2645ae89242e7c4bb4d2752508180bf9a7e))


## [1.0.11](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.10...v1.0.11) (2026-09-02)


### Bug Fixes

* surface the real OAuth error body when token acquisition fails ([#67](https://github.com/WYRE-AI/node-datto-rmm/issues/67)) ([a6f727c](https://github.com/WYRE-AI/node-datto-rmm/commit/a6f727cd13afa720b2e7a898fd3e592b85a449a1))

## [1.0.10](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.9...v1.0.10) (2026-09-01)


### Bug Fixes

* surface the real Datto error body in thrown error messages ([#66](https://github.com/WYRE-AI/node-datto-rmm/issues/66)) ([77df1ac](https://github.com/WYRE-AI/node-datto-rmm/commit/77df1acc556e79f6a948cce6ef526b5a1ce67edc)), closes [connectwise-automate-mcp#54](https://github.com/connectwise-automate-mcp/issues/54)

## [1.0.9](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.8...v1.0.9) (2026-08-25)


### Bug Fixes

* **deps:** ignore undici (nested-unreachable) and esbuild (peer-capped) in dependabot ([#63](https://github.com/WYRE-AI/node-datto-rmm/issues/63)) ([399060e](https://github.com/WYRE-AI/node-datto-rmm/commit/399060e0e6223123591b71a6edc0a6bf4eb38baf))

## [1.0.8](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.7...v1.0.8) (2026-08-25)


### Bug Fixes

* migrate to WYRE-AI org (npm scope, ghcr namespace, registry) ([#62](https://github.com/WYRE-AI/node-datto-rmm/issues/62)) ([9a4cdde](https://github.com/WYRE-AI/node-datto-rmm/commit/9a4cdde9b70914a90b39b337990caa2dd7a634c4))

## [1.0.7](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.6...v1.0.7) (2026-08-13)


### Bug Fixes

* **deps:** pin typescript back to ^5.9.3, main is broken on 7.0.2 (again) ([#57](https://github.com/WYRE-AI/node-datto-rmm/issues/57)) ([1d0443e](https://github.com/WYRE-AI/node-datto-rmm/commit/1d0443ea61f8448631101298dae7815cabf53205)), closes [#54](https://github.com/WYRE-AI/node-datto-rmm/issues/54) [#49](https://github.com/WYRE-AI/node-datto-rmm/issues/49) [#43](https://github.com/WYRE-AI/node-datto-rmm/issues/43) [#49](https://github.com/WYRE-AI/node-datto-rmm/issues/49) [#49](https://github.com/WYRE-AI/node-datto-rmm/issues/49)

## [1.0.6](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.5...v1.0.6) (2026-07-21)


### Bug Fixes

* **deps:** pin typescript back to ^5.9.3, main is broken on 7.0.2 ([#49](https://github.com/WYRE-AI/node-datto-rmm/issues/49)) ([4ab6573](https://github.com/WYRE-AI/node-datto-rmm/commit/4ab65736836121665fb78302816d666b81879acc)), closes [#46](https://github.com/WYRE-AI/node-datto-rmm/issues/46) [45/#46](https://github.com/WYRE-AI/node-datto-rmm/issues/46) [#46](https://github.com/WYRE-AI/node-datto-rmm/issues/46) [#43](https://github.com/WYRE-AI/node-datto-rmm/issues/43)

## [1.0.5](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.4...v1.0.5) (2026-07-18)


### Bug Fixes

* read HTTP response bodies exactly once ([#44](https://github.com/WYRE-AI/node-datto-rmm/issues/44)) ([d22d392](https://github.com/WYRE-AI/node-datto-rmm/commit/d22d392b6cc48b3c5269eaa6159f89f66a956235))

## [1.0.4](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.3...v1.0.4) (2026-06-08)


### Bug Fixes

* **security:** bump vitest + @vitest/coverage-v8 1.x -> 3.2.6 ([#25](https://github.com/WYRE-AI/node-datto-rmm/issues/25)) ([b2a431c](https://github.com/WYRE-AI/node-datto-rmm/commit/b2a431c0642c2ad1403e5f720914ed729480b8fe))

## [1.0.3](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.2...v1.0.3) (2026-05-20)


### Bug Fixes

* repair broken package exports and standardize on Node 22 ([#2](https://github.com/WYRE-AI/node-datto-rmm/issues/2)) ([6c10201](https://github.com/WYRE-AI/node-datto-rmm/commit/6c10201da1a5afc03994aac0f57666928d901df3))

## [1.0.2](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.1...v1.0.2) (2026-04-06)


### Bug Fixes

* defensively unwrap API responses to handle direct returns ([62fa082](https://github.com/WYRE-AI/node-datto-rmm/commit/62fa082dc8ccaaea0cb4e6fcacdc36c4c3353192)), closes [wyre-technology/msp-claude-plugins#43](https://github.com/wyre-technology/msp-claude-plugins/issues/43)

## [1.0.1](https://github.com/WYRE-AI/node-datto-rmm/compare/v1.0.0...v1.0.1) (2026-03-02)


### Bug Fixes

* require Node 22+ (semantic-release@25 compatibility) ([0884c17](https://github.com/WYRE-AI/node-datto-rmm/commit/0884c17016342b041fc0165e9a29bc1efe18e553))
* require Node 22+ (semantic-release@25 compatibility) ([f9508a5](https://github.com/WYRE-AI/node-datto-rmm/commit/f9508a5f592236f4495f999e06738cd62f0f6815))

# 1.0.0 (2026-02-05)


### Bug Fixes

* Add semantic-release plugins as devDependencies ([f2d1138](https://github.com/asachs01/node-datto-rmm/commit/f2d1138f039524d12a38be783654b8b5cfe43c81))


### Features

* Initial project structure and core implementation ([6a200c8](https://github.com/asachs01/node-datto-rmm/commit/6a200c8bee492599b7d43ab6fc45067d33560077))

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-02-04

### Added

- Initial release of node-datto-rmm library
- Complete Datto RMM API v2 coverage (50+ endpoints)
- OAuth 2.0 token lifecycle management with auto-refresh
- Platform-aware configuration (6 platforms: Pinotage, Merlot, Concord, Vidal, Zinfandel, Syrah)
- Automatic pagination with nextPageUrl following
- Rate limiting with IP block protection (600 req/60s)
- All 25+ typed alert context discriminated unions
- Configurable timestamp handling (Date, Unix ms, ISO string)

#### Resources Implemented

- **Account**: get, users, sites, devices, components, alertsOpen, alertsResolved, variables CRUD, dnetSiteMappings
- **Sites**: create, get, update, devices, networkInterfaces, settings, filters, alerts, variables CRUD, proxy settings
- **Devices**: get (by UID/ID/MAC), alertsOpen, alertsResolved, move, createQuickJob, updateWarranty, setUdf
- **Alerts**: get, resolve, mute (deprecated), unmute (deprecated)
- **Audit**: device, deviceSoftware, deviceByMac, esxiHost, printer
- **Jobs**: get, results, stdout, stderr, components
- **Filters**: defaults, custom
- **System**: status, requestRate, pagination
- **Users**: resetApiKeys
- **ActivityLogs**: list

#### Error Handling

- DattoRmmError (base class)
- DattoRmmAuthenticationError (400, 401)
- DattoRmmNotFoundError (404)
- DattoRmmRateLimitError (429)
- DattoRmmIpBlockedError (403 rate limit escalation)
- DattoRmmForbiddenError (403 permission)
- DattoRmmServerError (500+)

#### Development

- Package.json with ESM and CJS dual exports
- TypeScript configuration with strict mode
- Vitest configuration with MSW for mocking
- ESLint configuration for TypeScript
- Comprehensive test suite (127 tests)
- 80%+ code coverage (excluding type definitions)

[0.1.0]: https://github.com/asachs01/node-datto-rmm/releases/tag/v0.1.0
