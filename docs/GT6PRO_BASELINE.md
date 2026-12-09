# Physical GT 6 Pro baseline

Owner-reported acceptance on 2026-12-09: installed API18-bdca464, initially froze, rebooted the watch and the app launched. Repeat launch, launch after display off/on and launch after another watch restart all passed. Root cause of the initial freeze is not proven. Reboot after installation is part of the observed successful procedure, not a proven universal requirement.

- Baseline branch: [baseline/gt6pro-api18-verified](https://github.com/LHONE-mf/Caffeine-Lab/tree/baseline/gt6pro-api18-verified)
- Exact tested commit: bdca464ee2d11bd6777b73eed4e90f971c432cbe
- SDK command-line tools: 6.0.1.251, pinned checksum in workflow.
- Target / compatible: 5.1.0(18) / 5.1.0(18).
- FA Lite Wearable, MainAbility, CommonJS package scope, normalized config and SDK haptobin.
- Signed locally in Termux with the owner's debug certificate/profile. Never upload keys.
- [Unsigned CI artifact](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/48205026645/artifacts/16238431001) (temporary, expires 2026-12-16; owner has downloaded a copy).
- Artifact ZIP SHA-256: 54f91d3123e0d67784a2c4c556c4d154d2f5ce45aa77cce1bbbbe2c9adfa7a00
- [Native simulator audit](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/48205026657) reproduced the broken pre-CommonJS screen and rendered the CJS and META reference payloads; it did not test the actual watch installer or API18 payload.
