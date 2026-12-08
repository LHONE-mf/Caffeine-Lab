# Caffeine-Lab
Caffeine tracking on your watch.

Target: Huawei Watch GT 6 Pro, Lite Wearable (FA, JavaScript/HML/CSS). This is the platform-independent calculation core, not a HAP and not a complete Huawei project. No dependencies, no server, no user data transmission.

Run `npm test` (Node.js 22); GitHub Actions also runs the tests.

## Model
Each intake is represented by `{mg, at}` (milligrams, Unix time in milliseconds). Estimated remaining amount is the sum of exponentially decaying doses, with a configurable half-life (default assumption: 5 hours). Future entries do not contribute until their timestamp. The threshold forecast assumes no further intake. `consumedMg` accepts a caller-defined time interval, so local-day boundaries can be handled by the UI. This estimates amount, not blood concentration or safety of intake; absorption is not modeled and actual elimination varies. The threshold is a user-selected display target, not a clinical recommendation.

## Next steps
- Establish reproducible Huawei SDK build using an official Lite Wearable sample and Linux command-line tools.
- Confirm target API, package name and device support in AppGallery Connect.
- Verify signed HAP installation using official tools on the paired phone; OnePlus compatibility is not established.
- Implement the 466×466 UI, drink logging, persistent local storage, settings and Russian/English localization.
- Request paid-download eligibility for Sports watch before formal release. Confirm payment type before release.
- Keep signing keys, credentials and real device IDs out of Git.
