# V1 delivery log

Queue: [DELIVERY_PLAN.md @ f81ea55](https://github.com/LHONE-mf/Caffeine-Lab/blob/f81ea55ac170839bae2efcfb79b61eaeec6d9759/docs/DELIVERY_PLAN.md). Decisions in PRODUCT_DECISIONS.md are authoritative.

- 2026-12-13 A01–A08: accepted by owner with documented restrictions, [PR3 acceptance](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7668897614). Runtime evidence 091e18d; technical gate f5d2163. No diagnostic merge. G20 pending.
- 2026-12-13 B01: feat/v1-core based on PR2 e00c8c58, owner decisions commit a594608. CORE_CONTRACT.md and M01 fixture/contract test; legacy test explicitly labelled. No runtime change. Node CI pending, no SDK physical claim. B02/B03 next after B01 checks; actual M01 comparison remains TODO until kernel implementation.

- 2026-12-13 B01 checks: Core 49086908341 and Deslop 49086908339 PASS. B02: independent Python 3.13.5 Decimal (50 digits, analytical single-dose equations, analytical peak and 160 bisection iterations); verify all approved M01 fields to 1e-8 and generate 5 profiles / 30 samples including -1/0/+1 ms, 0 mg, extreme kinetics and ka/ke=2. Ran python3 tools/reference.py twice and --check successfully locally; generated fixture SHA256 ec858d8fc2586d9eef8e3d8a289981811ad5d0b847543797db8af2c141813e2a. CI adds --check, pending. No runtime changes, no SDK build. B03 next; actual JS vs Python comparison at B06 onward.
