# Caffeine-Lab

Local caffeine tracking for Huawei Watch GT 6 Pro. No network, server or data transmission.

## Verified baseline

The owner confirmed launch on physical GT 6 Pro after installing API18-bdca464 and rebooting the watch, then confirmed repeat launch, screen off/on and restart tests. See [baseline details](docs/GT6PRO_BASELINE.md). The working SDK, API, CommonJS mode, metadata normalization and signing procedure must remain unchanged unless justified by evidence.

## Calculation model

P1 uses absorption and elimination with individual half-lives (default 10 min and 5 h). Remaining R includes both unabsorbed A and systemic M. This is a model for adults, with no safety guarantee. The 25 mg display target is illustrative. See [calculation contract](docs/CORE_CONTRACT.md) and [delivery log](docs/DELIVERY_LOG.md).

Run `npm test` (CI Node 22) and `python3 tools/reference.py --check` (Python 3.11+). The workflow stages shared JS from src. The old exponential smoke model remains only under tools for the original regression tests.

## Product iteration

First screen: session-only quick dose entry (60/100/150 mg), daily total, estimated remaining amount, time to 25 mg and undo. Refreshes on launch/show and edits; persistence, history, settings, localization and drink presets are follow-up steps. Session data is lost when the process exits.

CI builds and verifies the actual packed page interactions with a deterministic clock; the native simulator job checks a rendered frame from the current unsigned artifact. Physical watch tests remain necessary. Never commit signing keys, credentials or device identifiers.
