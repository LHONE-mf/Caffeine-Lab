# Caffeine-Lab

Local caffeine tracking for Huawei Watch GT 6 Pro. No network, server or data transmission.

## Verified baseline

The owner confirmed launch on physical GT 6 Pro after installing API18-bdca464 and rebooting the watch, then confirmed repeat launch, screen off/on and restart tests. See [baseline details](docs/GT6PRO_BASELINE.md). The working SDK, API, CommonJS mode, metadata normalization and signing procedure must remain unchanged unless justified by evidence.

## Calculation model

Each intake is represented by `{mg, at}` (milligrams, Unix time in milliseconds). Estimated remaining amount is the sum of exponentially decaying doses, with a default half-life of 5 hours. Future entries do not contribute until their timestamp. The threshold forecast assumes no further intake. This estimates amount, not blood concentration or safety of intake; absorption is not modeled and actual elimination varies. The 25 mg display target is not a clinical recommendation.

Run `npm test` (Node.js 22). The wearable build copies the same canonical `src/caffeine.js` into the Lite JS project before compilation. Do not edit the generated copy.

## Product iteration

First screen: session-only quick dose entry (60/100/150 mg), daily total, estimated remaining amount, time to 25 mg and undo. Refreshes on launch/show and edits; persistence, continuous refresh, history, settings, localization and drink presets are follow-up steps. Session data is lost when the process exits.

CI builds and verifies the actual packed page interactions with a deterministic clock; the native simulator verifies a rendered frame from the current unsigned artifact. Physical watch tests remain necessary. Never commit signing keys, credentials or device identifiers.
