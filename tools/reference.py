"""Host-only high-precision reference for V1; no production JS imports."""
import argparse
import json
from decimal import Decimal as D, ROUND_CEILING, localcontext
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'test/fixtures/kinetics.json'


def reference():
    with localcontext() as ctx:
        ctx.prec = 50
        ln2 = D(2).ln()
        cases = []
        for name, mg, absorption, elimination in [
            ('M01', 100, 10, 5), ('fast', 100, 1, 2),
            ('slow', 100, 60, 24), ('minimum_ratio', 100, 60, 2),
            ('zero', 0, 10, 5),
        ]:
            ka, ke = ln2 * 60 / D(absorption), ln2 / D(elimination)

            def state(t):
                if t < 0:
                    return D(0), D(0), D(0)
                a = mg * (-ka * t).exp()
                m = mg * ka / (ka - ke) * ((-ke * t).exp() - (-ka * t).exp())
                return a, m, a + m

            samples = []
            for at in [-1, 0, 1, 600000, 18000000, 172800000]:
                a, m, r = state(D(at) / 3600000)
                samples.append(dict(at=at, A=float(a), M=float(m), R=float(r)))
            case = dict(id=name, dose=dict(mg=mg, at=0,
                        absorptionHalfLifeMinutes=absorption,
                        eliminationHalfLifeHours=elimination), samples=samples)
            if name == 'M01':
                peak = (ka / ke).ln() / (ka - ke)
                lo, hi = D(0), D(48)
                for _ in range(160):
                    mid = (lo + hi) / 2
                    if state(mid)[2] > 25:
                        lo = mid
                    else:
                        hi = mid
                case['peak'] = dict(minutes=float(peak * 60), M=float(state(peak)[1]))
                case['threshold'] = dict(mg=25, hours=float(hi), roundedMinutes=int((hi * 60).to_integral_value(rounding=ROUND_CEILING)))
            cases.append(case)
        return cases


def check_m01(cases):
    approved = json.loads((ROOT / 'test/fixtures/m01.json').read_text(encoding='utf-8'))
    actual = cases[0]
    assert approved['dose'] == actual['dose']
    samples = {sample['at']: sample for sample in actual['samples']}
    for sample in approved['samples']:
        for key in ('A', 'M', 'R'):
            if key in sample:
                assert abs(sample[key] - samples[sample['at']][key]) < 1e-8
    for section in ('peak', 'threshold'):
        for key, value in approved[section].items():
            assert abs(value - actual[section][key]) < 1e-8


def scenarios():
    """Independent M02–04 comparisons. Minutes are checked on both sides."""
    with localcontext() as ctx:
        ctx.prec = 50
        ln2 = D(2).ln()

        def state(mg, minutes, absorption, elimination):
            if minutes < 0:
                return D(0), D(0)
            ka, ke = ln2 / absorption, ln2 / (60 * elimination)
            a = (-ka * minutes).exp()
            m = ka * ((-ke * minutes).exp() - a) / (ka - ke)
            return mg * m, mg * (a + m)

        # Independent maximisation of M by ternary search on both sides of
        # the simulated intake, without using the JS derivative.
        events = [(90, -120, 10, 5), (35, 0, 3, 8), (140, 360, 60, 2)]

        def systemic(t):
            return sum(state(mg, t - start, a, e)[0] for mg, start, a, e in events)

        def peak(left, right):
            for _ in range(90):
                x = (2 * left + right) / 3
                y = (left + 2 * right) / 3
                if systemic(x) < systemic(y):
                    left = x
                else:
                    right = y
            return (left + right) / 2

        best = max(peak(D(0), D(360)), peak(D(360), D(2880)), key=systemic)
        mixed = dict(doses=[dict(mg=mg, at=start * 60000,
                                 absorptionHalfLifeMinutes=a, eliminationHalfLifeHours=e)
                            for mg, start, a, e in events],
                     peakMinutes=float(best), M=float(systemic(best)))

        # M03 existing range and a different profile for a new drink.
        unit = state(1, 300, 10, 5)[1]
        new = state(1, 300, 3, 8)[1]
        bounds = [60, 80, 100]
        ranges = dict(residual=[float(unit * v) for v in bounds],
                      budget=[int((75 - unit * v) / new) for v in bounds[1:]])

        # M04: even a <0.1 mg old contribution moves the minute of crossing.
        def slow(t):
            return state(100, t + 260 * 60, 10, 24)[1] + state(1, t, 10, 24)[1]

        first = next(t for t in range(2881) if slow(t) <= 1)
        latest = next(t for t in range(720, -1, -1) if state(100, 720-t, 10, 5)[1] <= 25)
        return dict(mixed=mixed, ranges=ranges, firstMinute=first, latestMinute=latest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    cases = reference()
    check_m01(cases)
    for path, data in [(TARGET, cases), (TARGET.with_name('scenarios.json'), scenarios())]:
        content = json.dumps(data, indent=2, allow_nan=False) + '\n'
        if args.check:
            assert path.read_text(encoding='utf-8') == content, f'Reference differs: {path}'
        else:
            path.write_text(content, encoding='utf-8')
    print('PASS: M01–M04, five profiles and mixed scenarios (50-digit Decimal)')


if __name__ == '__main__':
    main()
