# V1 delivery log

Queue: [DELIVERY_PLAN.md @ f81ea55](https://github.com/LHONE-mf/Caffeine-Lab/blob/f81ea55ac170839bae2efcfb79b61eaeec6d9759/docs/DELIVERY_PLAN.md). Decisions in PRODUCT_DECISIONS.md are authoritative.

- 2026-12-13 A01–A08: accepted by owner with documented restrictions, [PR3 acceptance](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7668897614). Runtime evidence 091e18d; technical gate f5d2163. No diagnostic merge. G20 pending.
- 2026-12-13 B01: feat/v1-core based on PR2 e00c8c58, owner decisions commit a594608. CORE_CONTRACT.md and M01 fixture/contract test; legacy test explicitly labelled. No runtime change. Node CI pending, no SDK physical claim. B02/B03 next after B01 checks; actual M01 comparison remains TODO until kernel implementation.

- 2026-12-13 B01 checks: Core 49086908341 and Deslop 49086908339 PASS. B02: independent Python 3.13.5 Decimal (50 digits, analytical single-dose equations, analytical peak and 160 bisection iterations); verify all approved M01 fields to 1e-8 and generate 5 profiles / 30 samples including -1/0/+1 ms, 0 mg, extreme kinetics and ka/ke=2. Ran python3 tools/reference.py twice and --check successfully locally; generated fixture SHA256 ec858d8fc2586d9eef8e3d8a289981811ad5d0b847543797db8af2c141813e2a. CI adds --check, pending. No runtime changes, no SDK build. B03 next; actual JS vs Python comparison at B06 onward.

- 2026-12-13 B02 checks: Core 49138097698 and Deslop 49138097624 PASS. B03: validate C3.6a ranges/steps, optional positive mass, vd steps; kg/lb and ml/US fl oz conversions with explicit unit/type/range and finite result validation. Five test groups passed in isolated JS execution, including all 2700 valid kinetic pairs; Node CI pending. No runtime dependencies or new precision library. Python Decimal reference remains host-only; V1 Number absolute tolerance 0.01 mg (C7.15) unchanged. No SDK staging until B12; legacy smoke unchanged. Next B04 after CI.

- 2026-12-13 checkpoint 5c7f7ee35fe54965496d4c7a0d1aba15d835bce7: B01–B03 confirmed by code, Core 49138305237, Deslop 49138305365 and local npm test (18 pass, M01 kernel TODO), python3 tools/reference.py --check PASS. P0 accepted per A08. Next B04. Keep PR3 separate.
- B04: direct/portion/volume mg, validation and overflow. node --test test/dose.test.js PASS. Next B05.
- B05: explicit nullable endpoints, fixed manual default, validate before rounding. node --test test/dose.test.js PASS (2). Next B06.
- B06: 30 Python Decimal samples including ±1 ms, zero and ka/ke=2. node --test test/kinetics.test.js PASS. Stable small-time expression without Math.expm1. Next B07.
- B07: node --test test/kinetics.test.js PASS (3). Mixed kinetic histories, optional mass, overflow, invariants across 2700 profiles. Next B08.
- B08: node --test test/range.test.js PASS. M03 curves and incomplete endpoints, C5.9 limited status kept separate from numeric accuracy. B04–05 Core 49139122221 and Deslop 49139122342 PASS. Next B09.
- B09: node --test test/peak.test.js PASS (2). Derivative roots between dose events plus both endpoints, compared to M01 and independent minute sweep for multiple maxima. Next B10.
- B10: node --test test/budget.test.js PASS (3). Q1 nine goal states, Q2/Q3, M03, C5.9, explicit central warnings. Relative sleep minimum evaluated after conversion to mg per contract. Next B11.
- B11: node --test test/timing.test.js test/m01-contract.test.js PASS. M01 TODO replaced with executable assertions. Minute bisection with equality, M04 slow tail, no fit, unknown, 48 h. Next B12 Python cross-check, SDK and physical smoke.
- B12a: independent Decimal mixed peak (ternary search), interval budgets and exhaustive minute search added. python3 tools/reference.py --check and node --test test/reference.test.js PASS. B06–09 Core 49139284219 and Deslop 49139284224 PASS. Next B12b product wiring and physical gate.

- B12b product integration. Local npm test 38/38, no TODO (includes unchanged legacy assertions isolated from the app), python3 tools/reference.py --check and pinned deslop-please --lang js PASS. Owner requested target 6.0.1(21), compatible 5.1.0(18), SDK 6.0.1.251. Version 0.1.5 code 6 follows diagnostic code 5, same package. Baseline target 18 device acceptance does not transfer. Check PR4 SDK run at this commit and verify downloaded ZIP, HAP, packed M01 and repack before signing. No automatic release.
- B12 physical gate OPEN. GT 6 Pro HarmonyOS 6.1.0.118, owner-local Termux signing, DevEco Assistant update without uninstall. Launch before reboot. Expect Caffeine Lab, P1 / Session only, 0 mg. Tap +100 once → Today 100 mg, R 100 mg, 25 mg in 10h 15m immediately. Undo last → 0. Quickly tap +60, +100, +150 → 310 mg, about 18h 25m. Undo → 160 mg. Hide/show without terminating, verify responsive refresh. Time depends on seconds elapsed. Exit/reopen to check launch, no persistence guarantee. Stop on errors and capture the step/status without identifiers. Record SHA, signed size/hash and observations before accepting P1. C01 depends on B12. No P2 or diagnostic merge.

## P2
- 2026-12-13 21:04 MSK. Owner accepted B12 on physical GT 6 Pro for P1 0.1.5 (6), b44b996ce1e163086740fc18218def4b1f896009, artifact 16686837393, only within the [PR4 checklist](https://github.com/LHONE-mf/Caffeine-Lab/pull/4). No additional timings, signed hash or size supplied. C01 authorized on feat/v1-storage based directly on this SHA. No diagnostic merge.
- C01: node --test test/records.test.js PASS. Schema 2, explicit UTC ms, signed offset minutes, YYYYMMDD, snapshot bounds/profile/portion/source, checksum over exact serialized body. Next C02.
- C02: fake native callbacks and single-flight I/O, 100 ms one-shot spacing, cancel/late/duplicate, exact readback, quota and UTF-8 limits. node --test test/file-queue.test.js PASS. Next C03.
- C03: monthly whole-record pages, 3072-byte target / 4096 hard, multi-part December/January and RU/ZH. node --test test/pages.test.js PASS. Next C04.
- C04: copy-on-write data and index slots plus two read-verified commit roots. node --test test/store.test.js PASS, interruption, torn write and quota at every native call in a normal append. A valid newer root can commit before acknowledgement. Reload after ambiguity. Next C05.
- C05: queue capacity one, reject a second in-flight command, require exact next sequence even across restart, retry only after reconciliation. node --test test/store.test.js PASS including lost ack. Next C06.
- C06: compact profile versions in root, schedule, mass, vd, goals and immutable kinetic history. node --test test/settings.test.js PASS. Root quota rejects oversize changes, no automatic pruning. Next C07.
- C07: node --test test/journal.test.js PASS J01. Registration order and consumption time independent, current kinetics on repeat. Next C08.
- C08: node --test test/journal.test.js PASS. Move across local month staged under one root, old/new only at native fault boundaries. Same-time edits preserve kinetic snapshot. Next C09.
- C09: record/day removal, history-only clear, historical profile reset and full reset. Confirm bulk action, mirror tombstone before file deletion, repeat interrupted purge before new writes. node --test test/journal.test.js PASS. Next C10.
- C10: schema 1 fixture with one timestamped profile migrates to schema 2 on next verified write. No P1 persistent files existed. Future versions block writes. node --test test/migration.test.js PASS, interruption checks and preserved original page. Next C11.
- C11: node --test test/storage/*.test.js PASS. One history part and one index block on ordinary reads. Rebuild damaged index against committed digest, exact A/M transport per profile, current-day count/sum, on-demand rebuild and travel. Cache limited to eight groups on disk. Next C12 host stress and GT candidate.
- C12 host work: tools/stress-storage.js exercised 0/35/1825/9125/18250/100000 on fake storage and streamed all 100000 records after reopen. Startup with nonempty cached history reads two roots, tail index and tail page. No device capacity claim. Additional checks cover archived profiles (120 changes), orphan safety and every first-save boundary. Split tests and modules into storage directories. Next C12 integrated product candidate.
- C12 device candidate 0.1.6 (7). Local 61/61 npm tests, Decimal M01–M04, pinned deslop-please, synthetic 100000-write/reopen stream PASS. [Storage protocol and handoff](P2_STORAGE.md). Target GT 6 Pro, SDK 6.0.1.251 target 21 compatible 18. Check PR5 final head for packed verification, SDK run, hash and preview. C12 remains OPEN for real persistence, restart, reboot, update preservation H8 and owner acceptance. D01 depends on C12. No P3 transition.

## C12 · Приёмка P2

14.12.2026 в 06:39 МСК Андрей подтвердил на физическом GT 6 Pro «Все работает, запускай астру дальше работать». Принят C12 в пределах переданного чек-листа HAP 0.1.6 (7), SHA 4e6d18db75c03aa73934a7036e99edf6c039ac8b, [артефакт 16689364511](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49146440990/artifacts/16689364511). Разрешён D01. Измерений и предельной ёмкости нет. Обновление поверх заполненного P2 (H8) физически не подтверждено.
- D01 · Проверка реестра, дат, рынка, порций, границ и RU/EN/ZH. node --test test/registry.test.js PASS. Далее D02.
- D02 · 9 позиций, 6 категорий. Проверены EFSA, Red Bull GB, Coca-Cola US и GU US, размер порции и отсутствие границ. node --test test/registry.test.js PASS. Далее D03.
- D03 · [Научные источники](P3_SOURCES.md). Только совпадающие условия, пробелы η открыты. Далее D04 с явными входами.
- D04 · node --test test/coffee.test.js PASS. Расчёт сырья, смеси, доли и растворимого. Далее D05.
- D05 · 10 тестов PASS, восемь ручных способов и сверка Ludwig. Остальные коэффициенты не выдуманы. Далее D06.
- D06 · Копии, расчётные рецепты, избранное, частые по журналу, раздельный сброс. node --test test/library.test.js PASS, включая обрывы удаления и повтор старой дозы. Далее D07.
- D07 · 0.1.7 (8) для H8 и каталога. npm test 77/77, Decimal M01–M04, deslop-please PASS. На хосте сценарии обработчиков страницы и проба чтения файлов упакованного 0.1.6 без записи. Результат SDK и обоих упакованных BIN фиксировать в PR. [Сценарии, источники и ограничения](P3_SOURCES.md). Next D03/D05 → D07 H20, остаются источники автоматических коэффициентов или решение владельца по C1.8. H8 и физическая проверка P3 открыты. E01 не начат.

## P3 · Приёмка на часах

14.12.2026 в 07:43 МСК Андрей после переданного чек-листа GT 6 Pro сообщил «Все работает, давай дальше разработку». Принят только этот чек-лист P3 0.1.7 (8), head 20f3ec300a862f48b2f1ed73248cd31844cc5012, [артефакт 16714729900](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49208038178/artifacts/16714729900). Отдельных замеров, предельных объёмов и проверки всех вариантов обновления нет. Владелец разрешил P4 с E01. D03, D05, H20 остаются открытыми. Справочные коэффициенты не утверждены, ручные значения только по C1.9.
- E01 · [Карта P4](P4_WATCH.md), жесты и состояния. Далее E02.
- E02 · Навигация и жизненный цикл фокуса. node --test test/navigation.test.js PASS. Далее E03.
- E03 · Словари и палитры, язык системы и ручная замена. node --test test/navigation.test.js PASS. Далее E04.
- E04 · Пропуск, масса, цели, сон и язык, повторное открытие. node --test test/watch.test.js PASS. Далее E05.
- E05 · Главная с быстрым вводом, повтором, отменой, пустым состоянием и местом P5. node --test test/watch.test.js test/storage/summary.test.js PASS. Далее E06.
- E06 · Избранное, частые, каталог, порции, копии, расчёт без автоматических коэффициентов. node --test test/watch.test.js PASS. Далее E07.
- E07 · Отдельные дата, час, минута, явное смещение UTC. node --test test/watch.test.js PASS, включая повтор местного часа. Далее E08.
- E08 · Регистрация и правка через очередь, неизвестные границы, ноль, запрет будущего, контроль ошибок. TZ=UTC node --test test/watch.test.js PASS. Далее E09.
- E09 · История по три записи по дате, детали, правка, удаление. J01 через кнопки, отмена подтверждения и удаление дня. node --test test/watch.test.js PASS. Далее E10.
- E10 · Настройки, сброс профиля, смена языка и единиц, полный сброс. Тест выявил пропуск callback сброса и возврат не на настройку после полного сброса, исправлено. node --test test/watch/*.js PASS. Далее E11.
- E11 · Кандидат 0.1.8 (9), [карта и чек-лист](P4_WATCH.md). Локально npm test 88/88, Python M01–M04, deslop-please PASS. На fake file 100000 записей повторно прочитаны по порядку, при открытии с кешем 4 вызова, корень 1644 байта. Это не предел или скорость GT. Смена формата файлов не требуется. См. PR №7 для SHA, CI и фактической проверки BIN. Next E11 U01 на GT 6 Pro. D03/D05/H20 открыты, P5 не начат.
- E11 · d83583f исключён после чёрного кадра в preview. Разделены app/page, проверка 48 КиБ на файл. Повторить SDK и E11 на исправленном head. Не использовать первый артефакт.

## 14.12.2026 · E11 Favourite, P5 остановлен

- Физический GT 6 Pro 0.1.8 (9), 6383466cf665e361512dd18ef30bf9c77ecdf032, артефакт 16718843789. По сообщению владельца главная открывалась, после ввода и Favourite показаны Error / File / Retry read / Reload. Точный вариант создания напитка не сообщён. Приёмки P4 нет.
- Через упакованные кнопки этого BIN на чистом имитаторе файлов проверены ручной рецепт, копия, калькулятор и обычная позиция. Сбой самопроизвольно не воспроизведён. Одно избранное, сумма не меняется. Воспроизведена потеря причины при искусственном исключении без сообщения во время записи. Это не доказывает причину на GT.
- 0.1.9 (10) · отдельные файлы cf10_, коды этапов, без автоматического восстановления через сброс. npm test 90/90, Python M01–M04, Deslop PASS. Обрывы на A и B, скрытие произвольного текста, 4096/4097 байт с UTF-8. [Сценарий E11](P4_WATCH.md). SHA, CI и фактическую проверку упакованного HAP см. в PR №7. Next E11 Favourite на GT 6 Pro.

## E11 · 14.12.2026 · Recipe до Favourite

GT 6 Pro 0.1.9 (10), a7ab7a5f217c99400368d2143e50a1dc7963468e, artifact 16730775833. Подтверждены открытие Setup и Error / SET / Retry read / Reload после Recipe. +60 отдельно не подтверждён. Отдельные cf10_, перенос не участвует. Связь с File на Favourite сборки (9) не доказана.

Старый BIN f33076eae43e51e409a778d9be267c4fa3f00a0c31796b173210f75e09fd4cf1. Обработчики кнопок из app.js и index.js в [OpenHarmony JerryScript](https://github.com/openharmony/third_party_jerryscript/blob/3ff03a7a5472e483fed4466deff6b636e486ca1b/jerry-core/ecma/builtin-objects/ecma-builtin-array-prototype.inc.h#L61-L80), ES2015 включён, heap 512 KiB, тестовые ViewModel, время и файлы. В обеих ветвях Skip → (+60) → Add → Manual 80 → OK → Recipe получен SET, ноль записей при сохранении рецепта. session.run ставит SET после открытия и до SUM. В editor.recipe → saveRecipe размер 1, unit portion, mg=lo=hi=80 числовые, имя 80 mg #2 или #3. findIndex доступен. Array.includes отсутствует, проверка единицы бросает исключение до serving, push и записи корня. Замена только includes на indexOf в копии app.js устранила оба отказа. Стек физической прошивки неизвестен.

0.1.10 (11) меняет эту проверку с сохранением списка единиц. Локально npm test 91/91, Python M01–M04, deslop-please PASS. В проверке BIN отключён Array.includes, проверяются форма записи, ошибочный ввод, двойные касания, обе исходные суммы и перезапуск. CI и кадры фиксируются в PR #7. Следующий шаг E11 на GT 6 Pro. P5 закрыт до приёмки.

## E11 · Приёмка Recipe/Favourite в PR #7

14.12.2026 в 14:00 МСК Андрей ответил «Работает». На GT 6 Pro приняты Recipe/Favourite только по переданному чек-листу 0.1.10 (11), head `eb7c5eed3dacf82d7b3f18246d9dee73b3d9933b`, [артефакт 16739613029](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49263932619/artifacts/16739613029). Дополнительные физические тесты и замеры не подтверждены. Разрешено начать P5 с F01.

## P5 · F01

Окна, местные сутки, точки скачков и экстремумы. Node forecast/peak/reference 7/7, включая 23/25 ч и эталон M02. Следующий F02.

F02 · Canvas на запрос с главной, краткий и подробный режимы, 250 мс, без фонового таймера. До 128 точек на линию. Node forecast и watch 22/22. На устройстве не проверено. Далее F03.

F03 · Выбор точки касанием и головкой, архивный профиль через lookup, экран M и единиц. Node watch/forecast 1/1. Физические координаты открыты. Далее F04.

F04 · Ближайшее время сна по местной дате и разовый HHMM без перезаписи расписания. Node forecast 5/5, UTC, Токио, пропущенный час. Далее F05.

F05 · Вызов принятого ядра budgets, remainingRange и timeToGoal из Плана, два режима, разовый HHMM только в открытом плане. Отключённые и недоступные цели различаются. Node forecast/reference 9/9. Следующий шаг проверка F01–F05 в BIN перед F06.

## P5 · Кандидат 0.1.11 (12) · F01–F05

[Проверка и ограничения](P5_WATCH.md). Локально 100/100, Python Decimal M01–M04 и deslop-please PASS. Предварительные тесты контроллера с имитацией API проверяют отсутствие записи при просмотре, Recipe и Favourite. SDK и реальные кадры фиксируются в связанном draft. Физических результатов P5 нет. Далее F06, до F07 проверить плотность, длинную историю и реальный GT. Нет решений о медицинских нормах или новых коэффициентах.

## P5 · F06 · независимый расчёт

База [draft #8](https://github.com/LHONE-mf/Caffeine-Lab/pull/8), d8ef01fc267a975f4ba817894107390a13e9ef4e. Сборка 0.1.11 (12), [ZIP 16742274324](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49272433187/artifacts/16742274324) передана. Физическая проверка F01–F05 на GT 6 Pro открыта. Кадры Canvas в preview не подтверждают сенсор, головку или файловую систему часов.

Отдельная ветка feat/f06-simulation-core. Открытие PR с изменениями src/** запустило бы wearable-smoke, поэтому пока только ветка. В src/forecast/simulation.js функция simulate принимает факты, now, текущий профиль, один объект {at,mg,lo,hi}, флаг консервативного режима и необязательное разовое время сна в минутах от местной полуночи. Доза возвращается отдельно. Для дневной суммы учитывается её местная дата и сохранённые даты фактов. Поиск latestIntake начинается с now для сна после выбранного приёма, независимо от дневного лимита. Для прогноза при неизвестном верхе в консервативном режиме остаётся central и причина, без подстановки mg. Расчёт не вызывает запись и не меняет входы.

Локально Core 107/107, включая семь тестов F06, Python M01–M04 и Deslop PASS. Дополнительно разовая сверка 96 синтетических сочетаний против Python Decimal с поминутным перебором. Сценарии включают выключенную цель, отсутствие сна и массы, границу 48 ч, отсутствие решения, неизвестный верх, смену даты и ограниченность C5.9. Следующий шаг F06 после обратной связи по (12) — подключить расчёт к экрану моделирования. UI, запись фактической дозы, SDK и F07 в эту дельту не входят.

## P5 · Приёмка F01–F05 в PR #8

14.12.2026 в 14:56 МСК Андрей сообщил «Нормально, все работает, продолжаем». На GT 6 Pro приняты F01–F05 только в рамках переданного чек-листа 0.1.11 (12), head `d8ef01fc267a975f4ba817894107390a13e9ef4e`, [ZIP 16742274324](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49272433187/artifacts/16742274324). Отдельно видны Upper и разовый сон в 01:30 следующего дня с пересчитанным бюджетом. Производительность часов и длинная история не подтверждены. Разрешено продолжить F06.

## F06 · интеграция 0.1.12 (13)

Код ядра 4c192c378e1a3f5a4ab5b27bf6b2e8aef7ada5da, [Core 107/107](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49279363033). Один связанный draft на базе #8. Модель из Плана, одна дополнительная доза, сравнение центральных кривых R, выбор времени, отдельные дневной бюджет и последняя минута. Каталог в модели доступен только для чтения. Запись факта только с подтверждением для текущего момента. Локально 111/111, Decimal M01–M04, Deslop PASS. [Протокол](P5_WATCH.md) и результаты SDK в draft. Следующий шаг — физическая проверка F06. F07 не начат.

## F06 · Приёмка на часах

15.12.2026 в 07:57 МСК Андрей подтвердил на Huawei Watch GT 6 Pro «Да, все совпало». Принят переданный чек-лист F06 для 0.1.12 (13), [PR №9](https://github.com/LHONE-mf/Caffeine-Lab/pull/9), f2a9d527a3bf0cbbefadaf82f8d40216894daa19, [ZIP 16750991124](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49284903348/artifacts/16750991124). Проверены ручные 80 мг, Daily 20, +60 минут без Taken?, две кривые, Upper / No upper, отмена без записи, подтверждение, перезапуск, Undo, Recipe / Favorite. Длинная история и производительность не приняты.

## F07 / U02 · 0.1.13 (14) · ожидается приёмка GT

От #9. Сводка основной модели, шкала дня, компактный график, прямой вход в подробности и план, Reload. Одинаковая временная отметка при обновлении. Используется прочитанная страница либо отменяемая выборка до 128 записей. Схема хранения прежняя. При переполнении нет частичного прогноза. Без периодического таймера. Локально npm test 114/114, Python Decimal M01–M04, deslop-please --lang js и проверка обработчиков с имитацией страницы прошли. SDK, BIN, Preview и контрольные суммы фиксируются в связанном draft. [Проверка на часах](P5_WATCH.md). Next F07 — физический чек-лист. G01 не начат.

## F07 · Функции (14) приняты, читаемость открыта

15.12.2026 в 08:30 МСК Андрей подтвердил на физическом GT 6 Pro функции F07 по переданному чек-листу 0.1.13 (14), [PR №10](https://github.com/LHONE-mf/Caffeine-Lab/pull/10), ae99f9d21cc788874e18c6d3bca46dcdb39d4522, [ZIP 16845308818](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49468163718/artifacts/16845308818). **Визуальная приёмка открыта.** На главной слишком мелкие элементы, плотная сетка, низкий контраст и нижние кнопки у края круга. До P6 нужна отдельная проверка читаемости. Длинная история и производительность не приняты.

## F07 · повторная визуальная проверка (15)

Один срез в PR №10. Владелец разрешил изменить компоновку для читаемости. Остаток и выпитое за день видны одновременно. Повтор и Undo в одно касание. Компактный график и вторичные действия в «Ещё». Модель, схема и политика данных без изменений. npm test 115/115, Python Decimal M01–M04, Deslop и локальный прогон обработчиков с имитацией страницы прошли. Проверки включают RU/EN/ZH, возврат, двойное нажатие, 52 мг остатка при 100 мг выпитых, отсутствие записи при просмотре. Результаты SDK, BIN и Preview в draft. [Чек-лист](P5_WATCH.md). Next F07 — визуальная проверка (15) на GT 6 Pro. P6 не начат.

## F07 · проверка (15)

16.12.2026 в 12:13 МСК владелец сообщил о проверке [0.1.14 (15)](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49472460773/artifacts/16847123942) на GT 6 Pro, PR №10, c75d9670091960d87fb74f015c904645f3e43ea2. Функции прошли. **Визуальная приёмка не пройдена** для главной и остальных перегруженных экранов. Нужна общая переработка интерфейса до P6. Физических замеров и приёмки длинной истории нет.

## F07 · 0.1.15 (16) · кандидат

[Карта и проверки](UX16.md), [часы](P5_WATCH.md). Локально 116/116, Decimal M01–M04, Deslop, синтетические сценарии представления. CI, размеры скриптов из BIN и фактические кадры фиксируются в PR №10 для точного дерева. Следующий шаг F07 — функциональная и визуальная проверка (16) на GT 6 Pro. P6 не начат.

## F07 · финальный проход перед первой выдачей (16)

d97fd493 остался внутренним вариантом. После проверки 231 кадра изменены только управление графиком и разделение быстрых доз. Номер и тестовая область сохранены. [Карта](UX16.md), [проверка GT](P5_WATCH.md#L52). Локально 117/117, Decimal, Deslop и границы зон в прототипе. Точное дерево SDK, ZIP и Native Preview фиксируются в PR №10. Next F07 — физическая проверка функций и внешнего вида. P6 не начат.

## F07 · блокер приёмки 0.1.15 (16) · 16.12, 14:02 МСК

GT 6 Pro 6.1.0.118 API 23, PR №10, 5011c0587d9caa381cab9677bafdaf1597148e4a, ZIP 16984651379. Владелец сообщил «Дошел до 4 пункта и часы зависли». Последнее действие и восстановление уточняются. Прохождение пунктов 1–3, причина зависания и сбой ОС не установлены. Не просить повтора и не сбрасывать данные. P6 заблокирован.

Первый контроль — 15 последовательностей в JerryScript с синтетическими файлами, Canvas и головкой. Три точных BIN (15), d97fd493 и 5011c058, с фокусом и без, быстрые переходы, пустая дата, записи за предыдущие сутки. На каждом прогоне одна страница от настройки до выхода без сохранения модели, итог 60 мг, счётчик записей с начала просмотра без изменений. Проверка нативного симулятора отдельно в PR.

### Уточнение 16.12, 14:24 МСК

По уточнению владельца последнее действие — «План» после предыдущих действий пункта 4. Интерфейс GT 6 Pro сам перезапустился, сейчас часы работают. Перезагрузка ОС, утечка и конкретная причина не подтверждены. Добавлен отдельный контроль первого Graph → Plan и повторов полного маршрута в одной странице. Не запрашивать повтор на часах.

Контроль на Linux, BIN 5011c058, синтетические файлы и 60 мг. Один экземпляр, первый прямой переход с графика в план и 12 циклов, по 6 с фокусом и без. Node/V8, снимки после GC в циклах 0, 1, 2, 11, 12 — в двух загруженных скриптах 301 живая функция в плане, 309 после возврата (включая 14 функций обвязки). Количество не росло. Инструментальный JerryScript, пик JS-кучи 188408 байт с обвязкой. На контрольных границах нет активных таймеров продукта, за цикл 6 чтений, 0 записей. Счётчик отрисовок на подменённом контексте — 13 с фокусом и 12 без, всего 154 с запуском и первым входом. Отдельно 10 hide/show, включая запоздалый ответ при чтении, 1000 синтетических событий головки, фокус освобождён 10 из 10, журнал не изменился. Эти измерения не подтверждают и не исключают утечку на GT.

### Непрерывная проверка в ACE Lite

[Прогон 49782452601](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49782452601) на 964c12e, [кадры и маркеры](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49782452601/artifacts/16994085404). Первая попытка осталась без исполнителя, повторено только задание preview. Семь непрерывных маршрутов завершены. На 5011c058 — с фокусом и без, быстрый повтор, пустой день, три синтетические записи за предыдущие сутки. На c75d967 и d97fd493 — эквивалентный маршрут с фокусом через прежние кнопки. В каждом случае одна и та же страница от настройки до выхода. В final-focus после диапазона, пика, даты и обновления кадр 068 показывает график, 069 — план, 074 — модель 80 мг, 078 — главную с 60 мг. Счётчик записей после шага 2 остаётся 34, на дополнительной истории 46. Программные события вызывают обработчики из исходного BIN. Нативные таймеры, slider и Canvas, имитация файлов, даты, нажатий и поворота головки. Нажатие «План» использует готовый снимок, не запрашивает дополнительное чтение. В журналах есть сообщения запуска симулятора о trace/socket и состоянии ready → show, до обработки шагов.

### F07 · контроль прогрева на прежнем BIN

[Архив исходных 13 входов](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49786119032/artifacts/16993109939) сверен по SHA-256 d9278a24eaf1d80dea6191c0c770684857fb8106694955c8beb2c86200f2c73b. Повторять его не требуется. Новый опыт использует те же BIN 5011c058 и c75d967. Одна непрерывная страница на режим, одинаковая настройка и 60 мг. Программные события, фиксированное начало локального дня, время идёт. Общая отправная точка — первый график → план → назад. Затем 40 циклов, из них 16 прогревочных и три окна по 8. Диагностическое плато RSS — размах медиан трёх последних окон ≤128 КиБ и линейный рост ≤4 КиБ за цикл. Это критерий опыта, не порог устройства.

Режимы — полный путь без клиента кадров, тот же путь с получением кадров без сохранения JPEG, контроль с заменой команд Canvas пустыми операциями после getContext, простой на графике, выбор точек без переходов, замена поворота головки шагом без фокуса, эквивалентный маршрут на (15). В режиме (15) вместо отсутствующего меню графика выполняются паузы. Метки back относятся к устойчивому графику между циклами. Временная обвязка и счётчик входов в paint не попадают в HAP.

### F07 · один сравнительный прогон, приёмка заблокирована

[Диагностическое дерево 10d6247](https://github.com/LHONE-mf/Caffeine-Lab/commit/10d62470e502f20d72076d046251fc52abc9eb8c) · [Core](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49819137880) · [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49819137986) · [ACE Lite](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49819137952). Код src и wearable совпадает с 5011c058. Сборка пропущена. Из проверенных архивов взяты BIN (16) 931859638f7d5d7f2f0964f37f17a23e78cbda7488d38bdf2286e736e73cf06e и (15) 5306259fb7ced25e421f9fa1e1810faec748dbcb6cb8c86a2ca5e32f4109beeb. Только распакованные копии получили обвязку.

Задания preview, включая 49786119032, выполнялись на macos-15. Linux использовался отдельно для JS. Каждый процесс Simulator ведёт одну непрерывную страницу. События программные, файлы синтетические и синхронные. Шаг 310 мс с ожиданием busy. Сравнение не измеряет скорость GT или очередь физической ФС.

[Первый архив](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49819137952/artifacts/17012450027), SHA-256 c60cd813ceef579b1826e87958789cc48178b0a7583e7cc63dddcf03940940f2. Задание красное. В шести процессах без клиента за 450 с не было ни одной метки маршрута, VirtualScreen сообщил один валидный кадр и ноль отправленных. Их RSS исключён. В stream получено 1175 кадров без декодирования и сохранения JPEG. Это исключает необходимость сохранения снимков для наблюдаемого роста RSS, но не отделяет стоимость передачи. Старый 13-входовый опыт не повторяли.

На (16) первый прямой переход занял 5 мс, после прогрева медиана 1 мс, максимум 3 мс (только синхронный обработчик, без вывода кадра). В 40 интервалах от выхода из обработчика до проверки плана медианная разница RSS 0 КиБ, максимум 16. На возвратах RSS 11024 → 15648 (32) → 12000 (33) → 12944 КиБ (40). Падение между возвратами произошло до следующего нажатия «План». Первый и последний замеры JS у возврата 214144 и 217312 Б, максимум peakAllocBytes 231928 из 524280 уже в первом окне, без последующего роста. Сообщения memoryUsage асинхронны, примерно одно в секунду. Нельзя приписывать конкретному нажатию разницу этих показаний.

[Контроли d3e1a331b1a57068a468cc03d31dd9fd4c1e8f63](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49821300594) · [архив](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49821300594/artifacts/17012168118) · [Core](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49821300506) · [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49821300414). SHA-256 архива 437df3331562b3c81112cb8ab3144ea80c84cdd3a2859d78d76af9a028b11fa6. Доведены только недостающие контроли с обязательным клиентом без сохранения кадров. Вместо повтора готового stream добавлен quietPoints. Все шесть на одном другом задании macos-15, поэтому абсолютные значения между заданиями сравнивать осторожно. В plain поворот заменён кнопкой, в quietCanvas оставлена головка. В паре points и quietPoints после холодного входа только кнопки выбора точки без переходов, в idle только ожидание. В обоих quiet отключены команды рисования после получения контекста.

RSS Simulator в КиБ. Первое наблюдение back каждого цикла из samples.tsv, затем медианы неперекрывающихся окон. Наклон по всем 24 точкам после прогрева, КиБ/цикл. Пик JS в байтах. paint считает входы, включая пустой контекст в quiet-режимах.

| Режим | paint | 0 | 1–8 | 9–16 | 17–24 | 25–32 | 33–40 | Размах | Наклон | Плато | Пик JS | Кадры |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| stream | 524 | 11024 | 11680 | 12864 | 13976 | 15120 | 12456 | 2664 | -67.8 | нет | 231928 | 1175 |
| plain | 524 | 11120 | 11776 | 12944 | 14080 | 15224 | 12888 | 2336 | -33.5 | нет | 231920 | 1136 |
| quietCanvas | 524 | 11040 | 11088 | 11168 | 11184 | 11264 | 7608 | 3656 | -168.2 | нет | 231608 | 973 |
| points | 524 | 11120 | 11440 | 12024 | 12616 | 13224 | 10160 | 3064 | -86.2 | нет | 224248 | 730 |
| quietPoints | 524 | 11120 | 11184 | 11240 | 11280 | 11328 | 7440 | 3888 | -156.7 | нет | 224248 | 527 |
| idle | 4 | 11120 | 11144 | 11168 | 11224 | 11232 | 7512 | 3720 | -152.1 | нет | 224248 | 30 |
| prior | 484 | 11072 | 11672 | 12752 | 13784 | 14880 | 12224 | 2656 | -54 | нет | 202472 | 899 |

**Результат.** Сбой в ACE Lite не воспроизведён. Ни один режим не выполнил заранее заданный критерий плато. Между 276 и 278 с у всех шести контролей RSS одновременно снизился, включая простой (−3744 КиБ). Отрицательный наклон не означает стабилизацию. Ближайшие по времени замеры на том же исполнителе дают следующие разности RSS в КиБ.

| Разность | 11 с | 120 с | 240 с | 310 с |
|---|---:|---:|---:|---:|
| points − quietPoints | 0 | 960 | 2080 | 2768 |
| plain − quietCanvas | 80 | 2032 | 4192 | 5344 |
| quietCanvas − idle | −80 | −16 | 32 | 112 |

Наиболее чистая пара — points и quietPoints. По 524 входа в paint, одинаковый пик JS, после холодного возврата ноль чтений до выхода с графика. Расхождение наблюдается даже без новых переходов в план, фокуса и загрузок. Команды Canvas меняют и поток кадров (730 против 527), поэтому эти измерения не разделяют удержание команд, буферы вывода и работу аллокатора. Без головки рост сохранился. На (15) до 32-го возврата рост 4240 КиБ при 484 входах в paint за весь опыт, на (16) с головкой 4624 КиБ при 524. Это не доказывает регрессию (16).

На полных маршрутах каждое повторение дало 6 чтений, в самом переходе 0. На метках до и после обработчика, в плане и при возврате нет ожидающих таймеров продукта. Максимум один одновременно, ссылка на plot при возвратах не менялась. В stream, quietCanvas и prior зафиксировано по 40 поворотов при индикации фокуса, в plain 0. Во всех завершившихся сценариях итог 60 мг без дополнительных записей после настройки и дозы.

**Отдельная проверка JS на Linux.** На виртуальных часах JerryScript полный маршрут дал 40 захватов и 40 освобождений логической головки, 524 отрисовки, 1288 вызовов stroke, максимум один таймер продукта, 805 выполненных обратных вызовов таймеров, на выходе очередь пуста. Пик выделения JS 195640 Б с обвязкой. Снимки V8 после GC на границах 0/16/24/32/40 показали 301/302/301/301/301 живую функцию двух скриптов в плане и 309 после каждого возврата. Объект с массивом points один на графике и ни одного в плане. Служебный шаблон V8 с пустым полем points исключён. Снимки кучи сами увеличивали RSS Node (медианы последнего окна 87276 против 41312 КиБ), эти цифры не относятся к передаче кадров в Simulator.

**Путь выхода.** src/watch/planning/graph.js передаёт готовые data и функцию view. В planning.js проекция вычисляется синхронно до draw. Затем surface.js вызывает release, stopPlot отменяет ожидающий кадр и убирает обработчик, navigation.js обнуляет владельца до rotation(false). В plot.js одновременно отложен максимум один кадр. Стабильность ссылки на plot не показывает размер нативной очереди команд и не доказывает освобождение ресурсов прошивкой.

**Next F07.** На отладочной версии ACE Lite проверить счётчик живых команд и байты путей одного UICanvas до и после вывода кадра и скрытия графика, отдельно от буферов кодирования и отправки. Достаточен минимальный стенд выбора точки с синтетическим графиком, без журнала и обхода экранов. До такого свидетельства не менять прямой переход, очистку или математику. Причина перезапуска интерфейса GT 6 Pro не установлена. Без повтора на часах, сброса и выпуска HAP. P6 на паузе. Временная ветка сравнения в CI снята, штатный workflow восстановлен.

### F07 · разделение Canvas и передачи кадров · 16.12

[Диагностический код e15152cffeca18e4cfa26c33138408fea1adb9fb](https://github.com/LHONE-mf/Caffeine-Lab/commit/e15152cffeca18e4cfa26c33138408fea1adb9fb) от 9e543c2 · [Core](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49831879005) · [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49831878969) · [Native Preview](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49831879017). Обе заявки macos-15 остались без исполнителя, выполнено ноль шагов. В [bf320a888fd770f372514d1c787f74e0d5d25f12](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49838848723) изменён только хост на macos-26. [Core](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49838848204) и [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49838848463) прошли.

В OpenHarmony 6.1-LTS [ThinPreviewer](https://github.com/openharmony/ide_previewer/blob/29f6f223763db647899effa0cdf947c3e54e3614/ThinPreviewer.cpp#L96-L97) сообщает размер, занятость и пик JS-кучи. В доступной CLI Lite счётчик живых команд Canvas и байтов их буферов не найден. Флаг -d относится к JS-отладчику. Lite наследует [MemoryRefresh](https://github.com/openharmony/ide_previewer/blob/29f6f223763db647899effa0cdf947c3e54e3614/jsapp/JsApp.cpp#L178-L181), возвращающий false. Штатный [параметр -sm](https://github.com/openharmony/ide_previewer/blob/29f6f223763db647899effa0cdf947c3e54e3614/util/CommandParser.cpp#L671-L685) позволяет оставить WebSocket в обоих процессах. В static после стартового окна 300 мс [Flush](https://github.com/openharmony/ide_previewer/blob/29f6f223763db647899effa0cdf947c3e54e3614/mock/lite/VirtualScreenImpl.cpp#L249-L276) возвращается до копирования пикселей, JPEG и отправки. Поэтому сравнение охватывает весь вывод, а не только сеть.

Сценарий tools/f07-transport.py берёт исходный BIN 5011c058 из архива 16984651379 с проверкой SHA-256. В обеих временных распакованных копиях одинаковые программные нажатия и счётчик входов в paint. Настройка, синтетические 60 мг, первый график → план → назад, затем на одном графике 160 чередующихся шагов с паузой каждые 20. Метки back 1–8 обозначают только контрольные точки. После выхода на главную проверяется сохранение 60 мг. Ни SDK, ни HAP не модифицировались. Локально JerryScript с подменённым контекстом дал 160 отрисовок на участке выбора, на выходе пустую очередь. Core 117/117, Decimal и Deslop прошли.

**Один A/B, оба PASS.** [Архив 17019586355](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/49838848723/artifacts/17019586355), SHA-256 507e734ba71c78414d698da12ea47dc43c8b6d8513327d9a354a9e45f4e17c8a. OpenHarmony Previewer darwin-arm64 6.1.0.35 Release, Simulator SHA-256 d7214acb43a80d10de762442fd082a89da76252d96e9522c307e283c7de084bc. Та же версия поставки, что у опыта d3e1a33. Хеш старого Simulator для побайтовой сверки не записан. Оба процесса запущены параллельно на одном хосте. У обоих первое подключение до готовности сокета получило отказ, затем установилось. Журналы подтверждают активные режимы. В static получен один стартовый кадр до измеряемого отрезка.

Первые строки back 0 и back 8 в samples.tsv ограничивают участок выбора длиной около 62,6 с. RSS из ps только для процесса Simulator. Клиент считал бинарные сообщения без декодирования или сохранения снимков.

| Режим | Входы paint за участок | Кадры за участок | RSS до → после, КиБ | Прирост, КиБ | RSS на главной, КиБ |
|---|---:|---:|---:|---:|---:|
| dynamic | 160 | 203 | 11280 → 12192 | +912 | 12208 |
| static | 160 | 0 | 11072 → 11936 | +864 | 11952 |

RSS через каждые 20 шагов от нуля, КиБ. Dynamic 11280, 11376, 11472, 11616, 11728, 11840, 11936, 12080, 12192. Static 11072, 11152, 11280, 11360, 11488, 11568, 11664, 11792, 11936. В обоих процессах последние асинхронные показания allocBytes на границах 214416 → 215960 Б, на главной 214112 Б, пик 225696 Б. На участке по 0 чтений и записей, на контрольных точках 0 ожидающих таймеров продукта. Оба завершили сценарий с 60 мг. Главная измерена примерно через 2,9 с после последней метки графика, страница ещё жива.

**Граница F07.** Для роста RSS передача кадров не обязательна. Разность приростов 48 КиБ в одной паре не измеряет точную стоимость передачи. Результат вместе с прежним контролем пустого контекста сужает поиск до работы при рисовании до вывода кадра. Счётчик paint не показывает количество живых команд. RSS не разделяет списки команд, буферы, кэши и страницы, оставленные аллокатором. Скрытие графика не эквивалентно уничтожению Canvas. Нет доказанного дефекта приложения или объяснения перезапуска интерфейса GT. Никаких дополнительных прогонов, сброса или HAP. Код src и wearable сохранён, штатный workflow восстановлен. Доступного обезличенного журнала события GT нет. Не запрашивать воспроизведение. Физическая приёмка и P6 остаются заблокированы.

### F07 · 16.12, 23:19 МСК · курсор 0.1.16 (17)

Владелец разрешил снижение нагрузки при выборе точки. Основа PR №10 176a4dd11dd45bc2a60c2de0f9bbe2da7ceaae75, продукт 5011c058. Одна кривая R/M с диапазонами на существующем Canvas, поверх него полоса div 2×117 в stack. Белая линия текущего времени остаётся в Canvas. Подвижная полоса уходит за границу при совпадении с текущим временем и при выходе. При создании вида, смене периода, границ или возврате строится новый кадр. Расчёты и область хранения cf16_ прежние. Задача не устанавливает причину перезапуска на GT и не снимает блокировку P6.

Локальное сравнение с 5011c058 на 160 чередующихся шагах после первого кадра даёт 160 → 0 полных перерисовок. Все 160 заголовков, значений и подписей совпали. Core 118/118, Decimal и Deslop прошли. Проверка SDK, артефакт, измерения и статус приёмки фиксируются в PR №10. Следующая проверка — [короткий сценарий](P5_WATCH.md#f07-cursor) без повтора прежнего маршрута.

### F07 · 18.12 · границы текстовых кнопок

Владелец принял текущий вид после короткой проверки графика на GT 6 Pro, 0.1.16 (17), PR №10, a67cc3bc11f8aa27fef721e1425f003e1995cc75, ZIP 17045362310. Старый маршрут с «Планом» не повторялся. Причина перезапуска интерфейса на (16) не установлена. Поручение 07:37 МСК ограничено зонами нажатия. P6 не начат.

Кандидат 0.1.17 (18) отмечает границы фоном самого элемента text. На графике «Назад» и «План» 80×50 → 112×50 px, пустые места панели имеют нулевую ширину. Отступы средней кнопки по 7 px. В «Ещё» шаг трёх строк 55 → 52 px для размещения нижних скруглений внутри круга. Размеры быстрых доз и их интервалы прежние. У ползунка по 6 px зазора до «−» и «+». Расчёты, журнал, обработчики и фокус без изменений.

Локально Core 118/118, Decimal и Deslop прошли. Проверку собранного BIN, кадры RU/EN/ZH и ввод координат ACE Lite учитывать раздельно по результатам CI в PR №10. Следующий шаг — [короткая проверка зон](P5_WATCH.md#f07-touch) на GT.

### F07 · зазор на главной

Владелец установил 0.1.17 (18), ZIP 17196721146, и подтвердил на GT 6 Pro видимость границ текстовых кнопок. На главной плашка «Выпито сегодня» визуально примыкает к шкале. Приёмка относится к границам кнопок в установленной версии.

В PR №10 от 251bba3496d528fd28ff098f3a60658aeb7c0c47 добавлен отступ 8 px после плашки 50 px. Проверка готового BIN контролирует высоту плашки и шкалы и наличие отступа. Для сравнения в Native Preview используются экраны empty и home на RU/EN/ZH из одного синтетического сценария на каждое состояние. Физическая проверка зазора остаётся открытой.

### F07 · 0/200 мг на главной

Физическая проверка зазора в 0.1.17 (18) не прошла. Владелец показал пустую видимую шкалу при включённой цели 200 мг и строку «≈ Сон 0 · Бюджет 200 mg». По фото нельзя установить точный BIN, так как оба прежних варианта имеют номер (18). Причина не установлена.

В 0.1.18 (19) отдельный промежуток 14 px после плашки 50 px заменяет margin 8 px. Сравнение использует одни и те же сценарии на исходном hotfix 1c0e4dcb2347aed5d77f72a54b9d82c40e49549f и кандидате. Сценарии включают 0/200 мг с бюджетом 200 мг и синим акцентом, 100/200 мг и выключенную цель в RU/EN/ZH. Измерения на 466×466 сохраняются в home-gap.json вместе с галереей home-gap.html. Физическая проверка (19) открыта.

### G01 · расчёт завершённых дней на хосте

База 1c0e4dcb2347aed5d77f72a54b9d82c40e49549f. Модуль принимает дату начала наблюдения и записи журнала с сохранённой местной датой. Среднее включает завершённые пустые дни как ноль записанных мг. Сравнение берёт одинаковые позиции в соседних календарных периодах и только пары наблюдаемых завершённых дней. Для отсутствующих пар результат отсутствует. При нулевой базе возвращается абсолютное изменение.

Контроль среды: 100 мг в понедельник, пустой вторник, 80 мг сегодня дают 50 мг/день и один пустой завершённый день. Два пустых дня наблюдения в предыдущем периоде дают +50 мг/день без процента. Тесты также охватывают позднее начало наблюдения, заднюю дату, нулевую дозу, смену смещения, понедельник, короткий месяц, високосный день и начало года. Физическая проверка зазора F07 ведётся отдельно.

### F07 · физическая проверка зазора

20.12 в 01:11 МСК владелец принял зазор на Huawei Watch GT 6 Pro в 0.1.18 (19), PR №10, c1033b1b00cfe34018ebbb3926b7aad3d8651348, ZIP 17332173348. Подтверждение относится к зазору на главной. Физических результатов прежнего полного маршрута с «Планом» из этой проверки нет.

### G02 · цель и категории на хосте

База G01 — PR №11, 29c83e03aa0dc9c0e859b84a785e15359e961385. G02 использует окно завершённых наблюдаемых дней G01. По основной дозе в пределах последней дневной цели считаются только дни с записями и доступной целью. Пустые дни и дни с записями без доступной цели считаются отдельно. Исторический лимит мг/кг пересчитывается по переданной текущей массе, исторический лимит в мг сохраняется. В категориях учитываются записанные мг и число записей по сохранённому ID каталога или известному происхождению из кофейного калькулятора. У записей без доказуемой категории результат null. Точный контроль Q5 дал 3/4 = 75%, два пустых дня и один день с записями без цели.

Контракт для следующего read-only среза, если маршрут будет согласован. Карточка периода показывает среднее и доступную разницу G01, затем долю дней в пределах цели с числителем и знаменателем G02, отдельно пустые дни и дни с записями без доступной цели. Категории получают число записей и мг, категория null остаётся явно неизвестной. Отсутствующие среднее, разница или доля отображаются прочерком. Точный маршрут и форма экрана отдельно не утверждены.

Открытый вопрос для интеграции. Как определить границу исторического местного дня для изменения цели в поездке, если у изменений профиля есть время UTC, но нет сохранённого смещения или границы суток? Ядро принимает разрешённую дневную цель от вызывающего кода. При отсутствии доказуемой цели возвращается недоступность для соответствующего записанного дня. Проверка с известными границами суток использует штатный profileAt. PR №10 и PR №11 остаются на своих ветках, общей продуктовой базы для сборки в этом срезе нет.

### G03 · распределения, топы и ряды для графиков на хосте

База G02 — PR №12, 467af4516b9406ea225ea220614275ad53e13429. Модуль принимает проверенные записи и параметры наблюдения G01. Выдаёт шесть местных четырёхчасовых интервалов по сохранённому смещению, отдельные топы по записанным мг и числу записей, а также датированные точки для столбцов и линии. Годовой ряд содержит 12 месяцев со счётчиком наблюдаемых завершённых дней. Выбор месяца текущего местного года даёт его дневные точки и агрегаты из того же окна. День без записей, нулевая доза и отсутствие наблюдения различимы по счётчикам. Текущий день исключён.

Топы используют только сохранённый ID встроенного напитка или сохранённого рецепта. Записи без доказуемой идентичности напитка отдельно возвращают количество и мг. Это сохраняет вклад ручных доз и расчётных записей в итогах. Открытые вопросы представления — по какому принципу отображать ручные записи и записи по методу как отдельные напитки, а также кого показывать при ничьей на границе пятой позиции. Ядро возвращает всех претендентов на оставшиеся места с их числом. Отдельная неопределённость G02 о границах суток для истории целей в UTC сохраняется.

Перед интеграцией создать новую ветку от принятого F07 c1033b1b00cfe34018ebbb3926b7aad3d8651348. Перенести дельты в порядке G01 29c83e03aa0dc9c0e859b84a785e15359e961385, G02 467af4516b9406ea225ea220614275ad53e13429, затем коммит G03 из этого draft. При сведении DELIVERY_LOG сохранить подтверждение зазора и предыдущие записи F07. Сверить итоговое дерево host с head G03 и прогнать Core/Decimal и Deslop. Приёмка на HAP по G07 после G04–G06.

### G04 · круговое среднее последнего напитка на хосте

База G03 — PR №13, 88078a86d34225ade973224cf21cf1d328d5b9ea. Для каждого завершённого наблюдаемого дня с записями берётся один напиток по максимальному фактическому времени, при равном времени — по большему ID по правилу журнала. Его часы и минуты берутся из сохранённого смещения записи. Дни без записей пропускаются. Запись 0 мг участвует наравне с другими. Среднее вектора вычисляется с равным весом дней. При r < 0,1 время недоступно, при одном дне возвращается его время.

Проверены 23:50 и 00:10 → 00:00, противоположные 00:00 и 12:00 → нет значения, пустые дни, границы наблюдения, текущий день, выбор последней записи, порог и переход округления через полночь. Ядро возвращает дробную минуту в пределах суток. Канон не задаёт точное правило отображения дробной минуты среднего, поэтому в тесте проверена нормализация при округлении до ближайшей минуты, а решение отображения оставлено для UI.

Checkpoint: после G04 следующий ID G05 по утверждённому плану, зависимость G02. В общей цепочке host для будущей интеграционной ветки сохранять G01 → G02 → G03 → G04. Приёмка на HAP остаётся G07 после G04–G06.

### G05 · серии и кандидаты наград на хосте

База G02 — PR №12, 467af4516b9406ea225ea220614275ad53e13429. Модуль при открытии проверяет завершённые местные дни из переданных фактов. Суточная серия использует записанную сумму и разрешённый исторический лимит, вечерняя — расчётный R на запланированное время сна и цель, действовавшую тогда. В регулярности достаточно записи, включая реальную дозу 0 мг. День без записей прерывает все серии, неизвестная цель или недоступный R прерывают только зависимую серию. Дни до сегодняшней местной полуночи сравниваются как календарные даты, без догадок о прошлом смещении.

Новый кандидат имеет ключ «тип серии + уровень» (7/30/90/365), дата достижения служит доказательством и не входит в ключ. Просроченное открытие учитывает подтверждённое завершение серии по переданным фактам. Переданная история выдачи исключает дубли и остаётся у вызывающего кода. Ядро возвращает кандидатов, фактическое сохранение и показ подтверждения зависят от интеграции. Не определено, может ли поздняя правка или внесение задним числом впервые создать награду за уже обработанные сутки. Это отдельный вопрос G06, ранее выданные награды канон требует сохранять.

Checkpoint G06: сверить полный пересчёт с пересчётом после правки, удержать выданные ключи после очистки и исключить повтор при открытии, проверить поведение полного сброса. Для общей интеграционной ветки от принятого F07 c1033b1b00cfe34018ebbb3926b7aad3d8651348 перенести G01 → G02, затем проверенные G03 → G04 и отдельно G05 от G02. Сохранить журнал каждой ветки и сравнить host-дерево; ворота HAP остаются на G07.

### G06 · реконструкция и сохранение наград в синтетическом журнале

База G05 — PR №15, 463581d2c48af6e5af10d7c7206c0792f6dc6869. Host-тесты открывают штатные fileQueue и transaction на синтетических файлах, записывают кандидатов G05 в существующий root.awards, затем пользуются штатными edit, daily и clearData. При переносе и возврате записи 0 мг пересчитанные затронутые дни совпадают с полной свёрткой журнала. Серия 7 → 0 → 7, выданные ключи сохранены, повторного кандидата при открытии нет. После очистки истории профиль и награды остаются, серии обнуляются. Полный сброс отдельного заполненного журнала удаляет историю, профиль и награды. Два повторных открытия ничего не восстанавливают. Вечерние факты используют заранее известные местные границы и расписание, штатный профиль и расчёт R. Дельта состоит из тестов и этого журнала, продуктовая запись наград на открытии пока не подключена.

Для интеграции создать свежую ветку от принятого F07 c1033b1b00cfe34018ebbb3926b7aad3d8651348. Перенести G01 29c83e0 → G02 467af45 → G03 88078a8 → G04 eae3b2c, затем G05 463581d и G06 из отдельной ветки. Сохранить оба блока DELIVERY_LOG при сведении и сверить host и канон до сборки.

До проверяемого S07 остаются порционная загрузка истории и разрешение дневных фактов на часах, включая смену поясов при UTC-only истории целей. Отдельно нужны согласованный маршрут и представление недоступных данных, решение о первом начислении после поздней правки уже обработанного дня, штатная транзакционная связь выдачи при открытии и подтверждение после записи. Затем проверить восстановление и отсутствие дублей при настоящем повторном открытии и отказе записи, очистку и полный сброс только на испытательных данных, годовую историю и нулевую дозу по G07 на целевом HAP. G07 здесь не начат.

### P6 · общий host checkpoint после G06

Интеграционная ветка начинается с физически принятого зазора F07 0.1.18 (19), PR №10, c1033b1b00cfe34018ebbb3926b7aad3d8651348. Подтверждение относится к зазору на главной. Перенос в порядке G01 → G02 → G03 → G04 → G05 → G06.

| Дельта | Источник | Exact SHA |
|---|---|---|
| G01 | PR №11 | 29c83e03aa0dc9c0e859b84a785e15359e961385 |
| G02 | PR №12 | 467af4516b9406ea225ea220614275ad53e13429 |
| G03 | PR №13 | 88078a86d34225ade973224cf21cf1d328d5b9ea |
| G04 | PR №14 | eae3b2cb3e612138e2beabc3d35494f08f2634ae |
| G05 | PR №15, ответвление от G02 | 463581d2c48af6e5af10d7c7206c0792f6dc6869 |
| G06 | PR №16 | bbfa7b46141c9833fa3a6b77f666f1025d1993e0 |

Скопированы шесть уникальных дополнений к журналу. Проверены 11 файлов host по Git blob SHA, включая тесты. Для statistics.js эталон — G03, остальные файлы сверены с последней изменившей их дельтой. Дерево вне host и DELIVERY_LOG совпадает с F07. Готовы расчёты завершённых дней, сравнения, целей, категорий, распределений и топов, кругового среднего и серий. Реконструкция и удержание ключей наград проверены через штатные транзакции на синтетических файлах.

До S07 предстоят порционное чтение реального журнала, разрешение исторических местных суток из истории целей и решение о впервые заработанной награде после поздней правки. Стойкую выдачу при открытии нужно подключить к штатной транзакции и показывать после подтверждения записи. Для S07 остаются интерфейс, представление ничьих и записей без доказуемой идентичности, формат времени и проверка целевого HAP в SDK, Native Preview и на GT 6 Pro. Этот checkpoint закрывает сведение host G01–G06. G07 и физическая приёмка S07 открыты.

### G07/P6 · постраничное чтение статистики

База draft №17, 14809c574f0da47ae73ae2659be82f786b42f913. Session предоставляет отложенный запрос statistics({period,next,failed}) по тому же read-only каналу, что и другие фоновые чтения. Один проход по указателям страниц, чтение только подходящих местных месяцев, одна страница журнала в памяти за раз. Агрегаты хранят только дни двух сравниваемых периодов или последних 365 суток, в зависимости от более ранней границы. G01 использует тот же календарный расчёт. Регулярность сверена с G05 на полном журнале в тесте и ограничена 365 с признаком «не менее». Уже выданные награды читаются из штатного root.awards. В синтетическом открытии и сценарии переноса даты запись 60 мг переходит из января в февраль ровно один раз, исходное смещение сохраняется до явной правки. Два повторных открытия сохраняют ключ награды и не изменяют файлы. Счётчики рассчитываются по текущим страницам при запросе, поэтому перенос сразу отражается в обоих затронутых днях. Проверены реальные обработчики запуска и истории в Node, запрос статистики вызван через контроллер, маршрут экрана пока отсутствует.

История старых установок не всегда содержит дату первого запуска, поэтому используются известные дни от сохранённой границы, неизвестные ранние дни не добавляются нулями. До нового начисления нужны достоверные факты целей и решение, может ли поздняя правка или задняя запись впервые выдать награду за уже обработанные сутки. Открытый вопрос исторической даты — как определить конец дня при изменении цели в поездке, если сохранено UTC-время изменения, а исходная зона неизвестна. Штатный слот и правила сохранения не менялись.

Checkpoint экрана RU/EN/ZH: подключить read-only сводку из history по утверждённому маршруту, показывать период, среднее, разницу или прочерк, регулярность с признаком «не менее» и выданные награды. Затем отдельно подключить G02–G04 при наличии разрешённых фактов и в рамках лимитов. Ещё нужны загрузка и подтверждение на целевых часах, отказ записи для будущей выдачи, нативная проверка и упаковка с проверкой 49152 байт на JS. Предварительный runtime esbuild 43372 → 45995 байт. При неизменных накладных расходах F07 это около 48095 байт в app.js. Это оценка, точный размер BIN проверяется при SDK-сборке. В этом draft Huawei job явно пропускается, Core и Deslop остаются активны.

### G07/P6 · экран статистики из истории

База draft №18, 3584a5c9ed3bbe470a91a048bbaaa1e4fe3d3366. «Ещё» → «История» → «Статистика ›». Карточка показывает среднее за завершённые дни, разницу к сопоставимой части прошлого периода, регулярность и уже выданные награды. «Период» циклически переключает неделю, месяц и год. Награды открывают список только при наличии выданных уровней. При отсутствии данных прочерк, при ошибке доступно повторное чтение. «Назад» возвращает на сохранённый день истории. Открытие, переключение периода, ошибка и возврат использовали read-only запрос в тестах RU/EN/ZH.

Кандидат 0.1.19 (20), прежние bundle и область данных. Целевой SDK workflow проверяет собранный BIN и снимает кадры статистики из того же пакета. Физическая приёмка S07 остаётся открытой. G02–G04 ещё не подключены к экрану, вопросы исторических суток и поздних правок для выдачи сохраняются.

### P6 · категории и два топа

Основа обычного приложения — PR №19 f4efa5bbb3f503c107a215d982667aac13399a15. Владелец подтвердил пустую статистику №19 и заполненный синтетический сценарий №20 на GT 6 Pro. Прежняя физическая проверка закрывает только эти сценарии. TEST-ветка в продукт не перенесена.

«Ещё» → «История» → «Статистика ›» → «Напитки ›». «Далее» переключает категории, топ по мг и топ по числу записей для активного периода. Учитываются завершённые местные дни. Дробная порция даёт одну запись. Неустановленная категория остаётся «Неизвестно», запись без устойчивого ID участвует в категориях. При ничьей за пятое место экран показывает ничью без выбора победителя. При более чем 64 разных ID в периоде точные категории сохраняются, оба топа недоступны. Подсчёт выполняется по страницам по запросу, без загрузки всего журнала и записи дозы. Правила категории G02 и топа G03 общие с host-тестами. G04 и выдача наград здесь не меняются.

Кандидат 0.1.21 (22), прежние package ID и область данных. Синтетика существует только в Node и Native Preview. Физический сценарий с заполненным журналом остаётся открытым.

### P6 · Переходы по задачам · 0.1.22 (23)

22.12 05:47 МСК владелец подтвердил на GT 6 Pro версию 0.1.21 (22), PR №21 cf500be37c2911061a42f25b2e7fb7ab5c504aaf. Объём подтверждения не расширяем на длинную историю, все состояния топа или старый случай перезапуска. Ветка TEST №20 в продукт не включена.

Новый кандидат сохраняет расчёты и журнал. [Выбор и карта действий](UX23.md). История теперь открывается также из дневного итога. Для просмотра рейтингов не нужна новая запись. Проверку физической понятности нового интерфейса и P6 в целом оставляем открытой. Точные CI, BIN и Native Preview фиксируются в описании draft после сборки.

### 22 декабря · приёмка функций (23), геометрия открыта

Андрей, 07:11:23 МСК, подтвердил функции GT 6 Pro 0.1.22 (23), draft №22, 0544fa4865715e75f3a055e00d4a6878bd4fa975. Визуальный вид и интуитивность открыты до эскиза владельца. Он сообщил, что пустая шкала 0/200 подходит вплотную к плашке «Сохранено · Ко сну»; отмечены также варианты строки сна и бюджета. Путь до фото неизвестен. Стенд воспроизводит такой итог штатной последовательностью записи и отмен. В (24) по обе стороны шкалы одинаковый промежуток 14 px, без изменения высоты плашек и кнопок.

G03: из действующей аналитики после топа по записям доступно распределение записанных мг по шести местным 4-часовым интервалам. Страница читает завершённые дни активного периода по сохранённому смещению, пустой период отличим от нулевых значений. Графики, G04 на экране и полный S07 открыты. [Матрица P0–P8](P0-P8_STATUS.md).

### 22 декабря · приёмка (24) и G04

Андрей, 07:28 МСК, сообщил, что всё проверил на часах и одобрил обычную 0.1.23 (24), draft №22, 7a75d1cf7d9e0a07daef70975ea7b684cd60aa5a. Это подтверждение переданного короткого чек-листа сборки. Заполненные интервалы проверялись на синтетике, отдельного физического результата для них нет. 07:39 МСК — одобрен следующий срез.

В (25) «Статистика» → «Ср. время напитка» показывает круговое среднее времени последнего напитка на завершённый местный день активного периода. Измеряется время по сохранённому смещению. В UI минуты округляются с переходом через 00:00. При длине вектора меньше 0,1 или отсутствии данных виден прочерк. Повторно используется расчёт G04, одна запись на дату хранится временно в памяти во время чтения. Физическая проверка (25) открыта.

Остаток G03: столбцы и линия с выбором месяца в годовом виде. Следующий срез должен переиспользовать дневные итоги постраничного запроса, проверить год и выбранный месяц против host-контрактов и сначала измерить упакованные скрипты. Выдача наград и исторические цели остаются за пределами этого среза.

### 24 декабря · бесплатная V1 и графики статистики

Действующий main обычным FF достиг 378d4c585da6bbc04a295c5c44f9d77e4a6585a0, дерево e431bb1556e300105d30c70b49d1516e9f399df2, 0.1.24 (25). Это одобренная владельцем интеграция конкретного SHA. Физическая проверка (25) открыта. Путь G04 включён в следующую приёмку. Правило обычного FF для подтверждённых этапов закреплено в AGENTS.md. Дальше действует G21, полный бесплатный V1. Матрица P0–P8 и рабочий план обновлены.

Кандидат (26) показывает столбцы и линию записанных мг из «Выпито сегодня → Статистика → График». В годовом виде выбирается месяц, затем доступны завершённые местные дни выбранного месяца. Суммы используют общую с host логику. Пустое наблюдение видно как прочерк. Просмотр не записывает доз. Физические результаты открыты. До готовности к релизу ориентир 10–16 дней при достаточном лимите, включая минимум семь дней на финальных часах и два 48-часовых энергетических прогона. Срок модерации открыт.

### 24 декабря · (26) функционально подтверждена, внешний вид открыт

В 18:43 МСК Андрей сообщил, что G03/G04 по переданному чек-листу сработали на физических GT 6 Pro, но кнопки наезжают друг на друга. Сборка 0.1.25 (26), draft №23, dce154406655b16c498cd37453aa9ebe67274704. Приняты функции этого чек-листа. Визуальный результат отклонён для второй страницы бюджета и заполненной годовой статистики. Личные кадры не включены в репозиторий.

(27) меняет высоты строк только на бюджете и в сводке статистики. Добавлено пространство вокруг переключателя страницы, расширены строки действий, а сэкономить место помогли две информационные строки статистики. Шрифты, сами кнопки и их действия сохранены. Физически требуется проверить только затронутые экраны и короткий smoke. Ворота FF требуют применимой физической приёмки, exact CI и независимого APPROVE.

## 26 декабря · P6 G02, G05–06 · 0.1.27 (28)

Дизайн (27) принят владельцем. Независимый APPROVE P0–P2 без замечаний и выполненный FF №23 относятся к a42104f15cfbdc6e0d5de2036c16fd3da98237ed, tree 01a37423eda6f597cc3d9ddcc251539144f85c6e. На (28) не распространяются.

История → Статистика → Время и цель → В пределах цели. Q5 по завершённым дням периода. Для профилей с UTC берём только версию, действовавшую при любом допустимом смещении в конце дня. Неоднозначность, выключенная цель и недоступная масса для относительной цели исключены из знаменателя. День с записью 0 мг учитывается. Общая серия по дневной цели показана нижней границей по подтверждённым суткам. Текущая масса применяется к относительным целям.

Седьмой и более поздние дни наблюдения с регистрацией сейчас могут оставить pendingDay. При первом открытии после окончания такого дня фоновое чтение проверяет регулярность и дневную цель. Пороги 7/30/90/365 и ключ типа и уровня общие с host. Новые награды фиксируются существующей транзакцией. Просмотр отчёта только читает. Следующая пользовательская запись закрывает проверку прошедшего дня в той же транзакции. Изменения до конца дня учитываются при чтении. Внесение задним числом не инициирует выдачу, заработанное остаётся. Очистка оставляет награды, полный сброс удаляет их.

Границы среза. Ввод может прервать фоновое чтение. Следующее открытие повторяет проверку, пока маркер не заменён или снят. Полный учёт пропущенных открытий и исправлений не заявлен. Вопрос владельцу — может ли поздняя правка впервые выдать уровень за уже обработанные сутки? Историческое R к запланированному сну пока не восстанавливается на часах, вечерние награды только читаются. Нужны подтверждённые границы для неоднозначных UTC-версий. S07 открыт.

Регрессия через История → вчера → карточка → удаление выявила первую выдачу после правки при уже полученной награде за регулярность. Исправление проверяет единое место записи, повторное открытие и сохранение старого ключа. Промежуточный артефакт 17900801058 исключён из выдачи.

Локально 154 теста, Decimal и deslop прошли, включая 3/4, архив профилей на 365 датах, выдачу, повторное открытие, правку, очистку и полный сброс на синтетике. Контрольная компактизация скриптов (27) дала 46785/48053 Б вместо 49070/49038 Б, обработчики проверены в Node. Для (28) точные CI, размеры, Preview и артефакт фиксируются в связанном draft. Физический результат открыт.

## 0.1.28 (29) · исправления независимого BLOCK №24

Не устанавливать (28), ed9a689360af3c4dbd4bc73765d9320d8b988f63. На его BIN воспроизведены 100% и 5/5 вместо 85,71% и 6/7 после сохранения профиля, а также 8/8 без обоих ключей при немедленном Repeat. Контроль без прерывания дал оба ключа.

- P1. Граница определяется парой величина и единица дневной цели. Проверяются все интервалы внутри возможного местного конца суток, в том числе через архивы. Изменение цели с возвратом к прежнему значению остаётся неоднозначным. Неизвестное смещение не восстанавливается по текущей зоне.
- P2. В транзакции новой регистрации сохраняется начало незаконченной проверки. При открытии обрабатываются завершённые даты по порядку, окнами до 365 дат с предысторией до 364. Пропуски разрывают серии. Ключи и завершение проверки фиксируются вместе. Обычный просмотр не добавляет записей. Правка обработанного прошлого по-прежнему не запускает первое начисление.
- Локально 156/156, Decimal и deslop. В проверку упакованного HML включены сохранение профиля, изменение всасывания, смена цели, контроль, немедленный Repeat, превышение на следующий день, двойное прерывание и повторный запуск. Вызовы файлов синтетические. Exact CI, контрольные суммы и кадры в [draft №24](https://github.com/LHONE-mf/Caffeine-Lab/pull/24). Повторное независимое ревью и физическая приёмка (29) открыты. Вечерняя серия и политика поздней выдачи за рамками исправлений.

## 0.1.29 (30) · №24 · сохранение незавершённой проверки

BLOCK (29), 372b9a8d386725b4a487e87329293dea5ea9508a. На извлечённом BIN после 7 × 60 мг при цели 100 мг прерывание отправленного чтения через Repeat и сохранение темы удаляли обе границы 20260109–20260110. При отчёте 8/8 оставалось ноль ключей. Контроль без смены темы давал два ключа с датой 20260109. Потеря также воспроизведена с языком, единицами объёма, уведомлениями, всасыванием, рецептом и избранным.

В (30) общая запись снимает только уже завершённую проверку. Текущие регистрации продолжают ожидающий интервал в транзакции журнала. Правки завершённых суток не инициируют первую выдачу задним числом. Отказ сохранения наград не отмечает проверку завершённой. Очистка истории и полный сброс сохраняют разные правила для уже полученных ключей. Утраченные на (29) маркеры не синтезируем.

Локально Core 157/157, Decimal и deslop. Регрессия SDK вызывает Repeat при отправленном чтении, доставляет запоздалый и дублирующий callback, проверяет сохранённые настройки, обе даты, два уровня 7, отсутствие повторных записей, отказ записи и второе прерывание. Синтетика, без личных файлов. Exact CI, Preview, размеры и SHA-256 в [draft №24](https://github.com/LHONE-mf/Caffeine-Lab/pull/24). Ревью координатором и физика открыты.

## 0.1.30 (31) · №24 · Reload после частичной публикации корня

BLOCK (30), 588a04f0c88b497e1a559e9be905ccb21836175d. На BIN (30) после проверки без награды, Repeat 9 января и ошибки второй копии WB-302 или VB-DIFF штатный Reload выбирал новую A. Тема, язык, всасывание, рецепт или избранное затем удаляли pendingDay. На 10 января результат 7/7 без ключей, в контроле два ключа.

Проверка без новых ключей теперь запоминает номер прочитанного корня. Снять маркеры вправе только транзакция с этим исходным номером. Счётчик хранилища монотонен и при очистке. При восстановлении старой версии A/B результат проверки остаётся применим к ней, при выборе новой версии нет. Правила поздней выдачи, данные, интерфейс и упаковка не менялись.

Локально Core 158/158, Decimal и deslop. Тест через страницу охватывает отказ и обрыв A/B, Reload, две записи настроек и смену суток. В проверку BIN добавлены 12 сценариев с обеими ошибками B, контролем, точной датой двух ключей уровня 7 и повторным открытием без записи. Синтетические файлы. Exact CI, Preview, размеры, хеши и статус в [draft №24](https://github.com/LHONE-mf/Caffeine-Lab/pull/24). До повторного независимого APPROVE и приёмки GT не интегрировать.

## P6 G05/G06 · Исторический вечер Q6 · только Node

База [#28](https://github.com/LHONE-mf/Caffeine-Lab/pull/28) `86815ff46d85ea3c6f7f951cbe088ad9541305d2`, дерево `11a587358786d162ba153c116bf8870d5f4f14ee`. **На часах остаются две серии.** Версия (33), формат и сборка без изменений. SHA, дерево и CI результата фиксируются в описании draft `codex/p6-evening-proof`.

[Контрпример и проверка](../host/evening.test.js). В понедельник 5 января 2026 в 18:00 UTC зарегистрированы 100 мг при полупериодах 10 мин и 5 ч. Расписание 23:00, цель 55 мг. В UTC расчётный R около 51,72 мг. После поездки в UTC+2 к тому же местному часу проходит три часа, R выше 55 мг. Такой же сдвиг даёт разовый план 21:00 в UTC. Журнал и профиль во всех случаях одинаковы. Возврат в исходный пояс до открытия скрывает поездку. Даже совпадение всех смещений записей ничего не доказывает о поясе во время сна.

- `settings.js` и `db.lookup(T)` дают по UTC в том числе архивную версию цели, единицу и неделю. Смещение относится к дозе (Q4), у версий профиля его нет. В `planning.js` разовое время живёт в замыкании. Нет сохранённого подтверждения единственного T, даты и зоны сна или отсутствия разовой замены. При переносе расписания через уже прошедшее время возможны два кандидата или ни одного. Выбирать первый или последний оснований нет.
- Только фикстура подтверждает полные сутки, постоянное смещение, единственный недельный T и отсутствие замены. Проверяем дату, день недели и минуту в версии на T. Для мг/кг нужны доступная цель тогда и текущая масса для C6.8. Суммируем центральный R по первичным страницам с кинетикой каждой дозы без отсечения и округления. Запись ровно в T включена, более поздняя не меняет R. Нужна запись за дату сна, включая реальный напиток 0 мг. Это расчёт по журналу без медицинских выводов.
- Эталон читает все страницы только в тесте с заданными условиями. Без них возвращает неизвестность до чтения. Для устройства нужны сохраняемые сведения о запланированном событии и его однозначности, а также проверенный ограниченный расчёт переноса старых доз. Текущий roll после T нельзя проецировать назад. Окно из 365 дат ограничивает серию, но не вклад старых доз. Существующие pendingFrom/pendingDay не доказывают историю сна. Ретроначисление после правок остаётся открытым, старые ключи и маркеры не менялись.

Локально `node --test host/evening.test.js host/streak*.test.js test/watch/session.test.js` 45/45, включая 7/30/90/365 на готовых фактах, пропуск, полночь, DST, архив, отсутствие массы, удаление, очистку и полный сброс. Repeat, поздний callback и восстановление проверены для действующих двух серий. `npm test` 179/179, Decimal M01–M04 и deslop-please 0.2.0 прошли. Новых SDK, Preview, замеров RAM и проверки GT нет. G05/G06 и S07 остаются открыты.

<a id="sleep-source"></a>
## P6 G05/G06 · Можно ли подтвердить план при следующем открытии?

База [#29](https://github.com/LHONE-mf/Caffeine-Lab/pull/29) `99dbbef87ae0fc462a62f6f64d4d08b7544c2742`, дерево `2089419d7eb3f36b005b6fdb5e170b129f38af61`. Только Node. SHA и дерево результата в описании draft.

[Новый тест](../host/evening.test.js) проверяет даже совпадение прогноза с моментом записи. В понедельник 5 января 2026 в 15:00 UTC внесены 100 мг, цель 55 мг, прогноз на 20:00 UTC. Можно сохранить его заранее с датой и смещением. Пока приложение закрыто, часы могут перейти в UTC+1 и вернуться в UTC.

| Период UTC+1 по UTC | Следующая запись 0 мг в UTC | Когда на часах было 20:00 по местному времени |
|---|---|---|
| Без перехода | 20:00 | 20:00 UTC, R ≤ 55 |
| 18:30–19:30 | 20:00 | 19:00 UTC, R > 55, и 20:00 UTC, R ≤ 55 |
| 19:30–20:30 | 21:00 | Ни разу. Без перехода к той же записи было бы одно совпадение |

В каждой паре с одинаковым моментом записи совпали все файлы. Даже точное попадание в минуту плана подтверждает только одно совпадение. Предыдущее могло остаться незамеченным. F14/F23 и Q4 не дают истории смены зоны. В текущем пути `session.run` берёт смещение в момент запроса, `nextSleep` ищет строго будущий T. Разовая замена в `planning` теряется при выходе, хотя аудит Q4 требует привязать её к дате. Известный T позволил бы получить цель через `db.lookup(T)` по Q6/C6.8. Профиль сам по себе не подтверждает T. При пробеле наблюдения, пропуске или повторе часа (включая DST), неразрешённой замене или конфликте планов результат остаётся неизвестным. Старые даты не заполняем.

**Остановка до записи события.** Варианты для владельца, пока без утверждения.
- Сохранить требование единственности. Для автоматической записи сначала подтвердить доступность полной локальной истории смены зоны и смещений за пропуск, учесть версии расписания и датированные замены. До этого оставить две серии.
- Разрешить учитывать только явно выбранное пользователем конкретное вхождение местного времени с датой и смещением при необязательном подтверждении прошедшего плана. Отдельно решить право на первую награду после правки. Без подтверждения оставить дату неизвестной.

Разовый замер существующего `evening` на fake file с заданным T из фикстуры. 365 суток по 5 записей `sample` по 80 мг в 06/09/12/15/18 UTC до 05.01.2026 включительно, выведение 24 ч, профиль с первой записи, T в 23:00. 125 файлов, 319781 байт UTF-8. За один расчёт 63 чтения (два корня, два индекса, 59 страниц до 35 записей), 162955 байт, ноль записей. Постраничная сумма и прямой `remainingRange(all(files).value,T)` совпали в пределах 1e−9 мг. R 590,744050 мг, в том числе 147,686012 мг старше 48 ч. После правки последней дозы до 0 мг и затем сброса профиля оба дали 521,016908 мг. Очистка истории и полный сброс убрали результат. Чтение не изменило файлы. Это ограничение размера порции, расход RAM на GT не измерен.

Локально `node --test host/evening.test.js host/streak*.test.js test/watch/{session,forecast,forecast-model}.test.js test/storage/{store,settings,journal}.test.js` 72/72, `npm test` 180/180, Decimal M01–M04, deslop-please 0.2.0 прошли. Восстановление и повтор проверены для действующего хранилища. У события сна нет записи, проверки её размера, аварийного повтора и идемпотентности пока невозможны. Схема 2, версия (33), обе серии, pendingFrom/pendingDay и ключи наград без изменений. Ретронаград нет. SDK, HAP и Preview пропущены, GT недоступен. G05/G06 и S07 открыты.
