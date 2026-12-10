# P0 — проверка платформы и доказательства

2026-12-09. Владелец утвердил ТЗ/план и разрешил начать P0. Уточнение G19a: репозиторий остаётся public для разработки и испытаний, квота private Actions и хранения исчерпана. Не требовать private; видимость перед релизом — отдельное решение владельца. Не публиковать секреты и материалы подписи. Статус P0: в работе; ворота не пройдены. Никакого разрешения на слияние или публикацию.

## P0.1. Baseline и CI — результаты проверены

- PR #2 открыт, исходный head 973ac0165989eceb8166ddc933c38a89219aa002. Compare подтвердил, что с 215894024332966fec6c7173074748bb07019411 изменялись только AGENTS.md и документация.
- Compare bdca464ee2d11bd6777b73eed4e90f971c432cbe...baseline/gt6pro-api18-verified: identical, 0 ahead/behind. Не перемещать ветку baseline.
- [Baseline CI](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/48205026645), job 147966646291: success, SDK checksum, build, packed JS, normalized config, SDK repack, artifact. Core 48205026582, Deslop 48205026631, Lite runtime 48205026556, native preview 48205026657 — success. Физический запуск подтверждён владельцем на этой версии после перезагрузки; причина предыдущего зависания неизвестна.
- [Baseline archive](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/48205026645/artifacts/16238431001): not expired на момент запроса, 10712521 bytes, digest sha256:54f91d3123e0d67784a2c4c556c4d154d2f5ce45aa77cce1bbbbe2c9adfa7a00, expires 2026-12-16T01:28:57Z. Это ZIP с signer, не размер HAP. SDK log: исходный unsigned BIN 145261 bytes, исходный HAP 145411 bytes. Точный размер/хеш перепакованного HAP измерить по самому артефакту отдельно.
- [Prototype CI](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/48220480025): build и native preview success (jobs 148019072679, 148019597579); Core 48220480084, Deslop 48220480064 success. SDK HAP 156959 bytes, BIN 156809. Прототип session-only, физический запуск данной версии не подтверждён.
- CI 973ac0165989eceb8166ddc933c38a89219aa002: Core 48348663358, Deslop 48348663149, wearable build 48348663116 (build 148462750797, preview 148463818573) success. Не считать повторную проверку CI физическим тестом. Новые jobs не запускались вручную; обновления документации могут автоматически вызвать PR workflows. Не повторять уже успешные сборки без необходимости.
- AGENTS.md, журнал решений, аудит, ТЗ, план, GT6PRO_BASELINE.md, README, рабочие JS/HML/CSS/config, workflows и verifier проверены; правила deslop-please и Ponytail прочитаны. Сохранить SDK 6.0.1.251 с pinned SHA256, API18, FA Lite, MainAbility, CommonJS, SDK haptobin, локальную подпись в Termux.

## P0.2. Карта API — документировано, но не подтверждено на часах

| Возможность | Источник и ограничение |
|---|---|
| Файлы | [@system.file](https://developer.huawei.com/consumer/en/doc/doccenter-references/api/js-apis-system-file/): writeText/readText, success/fail; readText length 1–4096 bytes, position в байтах; 202/300/301/302 возможные ошибки. |
| Операции с файлами | [Lite Wearable file storage](https://developer.huawei.com/consumer/en/doc/harmonyos-references-V3/lite-wearable-file-storage-0000001176909960-V3/): проверить нужные операции на прошивке, не предполагать атомарный move/rename или fsync. |
| Свайпы | [swiper](https://developer.huawei.com/consumer/en/doc/harmonyos-references/js-lite-components-container-swiper/): компонент документирован с API4; проверить реальный жест. |
| Головка | [Lite Wearable best practices](https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide/): List/Slider/Swiper поддерживают crown; проверить на GT6 Pro. |
| Вибрация | [@system.vibrate](https://developer.huawei.com/consumer/en/doc/harmonyos-references/js-apis-system-vibrate/): проверить короткую вибрацию и ошибки. |
| Графики, локаль, часовой пояс, RAM | Проверить документированные API, затем на устройстве; не считать результаты Node/preview эквивалентом часов. |

Следствие: нельзя без пробы считать JSON >4096 bytes доступным одним readText. Проверить чтение кусками, UTF-8 границы и объём памяти. При невозможности надёжно собрать текст использовать меньшие месячные части или подтверждённый альтернативный API. Callback success не доказывает персистентность после сбоя питания.

## P0.3. Первая воспроизводимая проба — сценарий подготовлен, сборка не создана

Отдельный минимальный диагностический экран, не коммерческий функционал. Синтетический файл internal://app/p0_storage.txt. Не обращаться к пользовательским данным, не писать при запуске. Четыре кнопки: Write A, Write B, Read, Delete. A и B — разные по длине JSON-тексты с ASCII и Unicode. При каждом действии выводить фактический callback, код ошибки и длительность; блокировать повторные нажатия до завершения. Сценарий:
1. Read до записи: зафиксировать поведение отсутствующего файла.
2. Write A, Read: точное равенство, включая Unicode.
3. Выйти, открыть, Read без записи; перезагрузить часы, Read без записи.
4. Write B (не append), Read: точное равенство B, отсутствие хвоста A.
5. Delete, Read: отсутствующий файл, код ошибки.
6. Повторить с данными 1/2/4 КБ и >4 КБ, позиционным чтением и UTF-8 на границе; проверить точное равенство, без ложного success при обрезке. Отдельно ограниченная безопасная нагрузка; не заполнять всё хранилище.
7. Проверить обновление поверх старого пакета с сохранением A/B, прерывание операций. Проверить доступные file list/get/move/copy и директории либо плоские имена. Выбрать минимальный протокол фиксации только по результатам.

Подготовка сборки: изолированная диагностическая ветка, один SDK build на проверяемый набор изменений, не менять подтверждённый baseline. Не публиковать ключи. Verifier должен проверять именно диагностический экран и нужные вызовы, а не только наличие HAP. Синтетические mock/Node проверки и native preview не заменяют реальный API. При ошибке upload не повторять SDK build автоматически, зафиксировать доступность артефакта и использовать уже подготовленный артефакт если возможно.

Следующие пробы: chart (две кривые, скачок, пунктир, диапазон, касание); swiper/crown/сенсорная альтернатива; вибрация; числовой ввод и время/локаль. Не менять несколько неподтверждённых механизмов в одном шаге. Для каждой пробы зафиксировать commit, workflow/job, SHA256 HAP, прошивку, наблюдение/код, pass/fail/blocked. Измерить baseline cold start 20+ раз до готового интерактивного экрана, median/p95; не подменять временем build.

## P0.4. Внешние ограничения

G19a: public подтверждён метаданными и владельцем, не блокер. Квота private Actions/артефактов исчерпана по сообщению владельца; текущий баланс не проверялся. Не добавлять платный сервис, не дублировать сборки и хранение.

G20: [Huawei payment documentation](https://developer.huawei.com/consumer/en/doc/doccenter-distribution/agc-help-harmonyos-releaseapp-non-next-0000002179322402/) описывает платную загрузку и Merchant Service, доступ для часов по приглашению. [Prerequisites](https://developer.huawei.com/consumer/en/doc/app/digital-moneyproducts-0000002252375793/) — запрос developer@huawei.com. Наличие paid GT для аккаунта, регионов, выплаты/цены и бесплатное обновление V2 не подтверждены. Запрос не отправлен. Не выпускать бесплатно.

Следующее действие: собрать первую минимальную диагностическую пробу хранения с тестами; затем испытать на GT6 Pro. P0 не закрывать без фактических результатов хранения, UI, способа сборки/подписи/установки и выбранного подтверждённого протокола. P1–P8 не начаты.

## P0.3a. Diagnostic candidate — 2026-12-09

- Isolated branch `diag/p0-storage-probe` from PR #2 head `e00c8c58f0e4e32433cd58862ce3de8d68fa8137`. Baseline and PR #2 unchanged. PR #2 Core 48352875909 and Deslop 48352875774 success; build 48352875750 queued at check. No manual reruns.
- API contract cross-checked against [Huawei system.file](https://developer.huawei.com/consumer/en/doc/doccenter-references/api/js-apis-system-file/) and [OpenHarmony SDK declaration](https://github.com/openharmony/interface_sdk-js/blob/master/api/@system.file.d.ts): writeText options uri/text/append=false, readText position=0/length=4096, result.text, delete uri, fail(message, code). SDK declaration inspection added to the existing SDK job; the exact installed SDK has not yet been inspected. No additional SDK download.
- First probe replaces the session-only diagnostic page only on this branch. Synthetic A/B JSON, exact comparison across reopening/reboot (no in-memory expected-state dependency), callback/throw diagnostics and elapsed time, no automatic operation, busy guard. The default UTF-8 encoding is used. Missing callbacks remain visibly pending, not false success. Source and packed VM use the same deterministic mock checks; mocks do not prove file semantics. Existing metadata-only repack comparison retained. Native simulator job omitted for this probe because it cannot confirm storage on GT6 Pro. One candidate archive, 7-day retention. Do not merge this diagnostic branch into product development.
- Status: code prepared; CI and physical tests NOT yet confirmed. Next: open diagnostic PR targeting feat/wearable-smoke, check source/packed verifier and deslop, capture run/job/artifact SHA, then owner installs and runs steps 1–5 of P0.3. Subsequent size/position/interruption probes are separate.

## P0.3b. Size and UTF-8 probe — 2026-12-09

P0.3a physical evidence: [PR checkpoint](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7559380217). Candidate b91c297: successful owner-reported launch and nine ordered photos, timings 12/18/19/17/26/25/20/18/18 ms. A/B exact, overwrite without suffix, delete/301; lifecycle steps inferred from photo order. Signed HAP hash and firmware not rechecked. This is not a statistical timing sample or proof of atomicity.

Next isolated candidate on the same diagnostic branch: one Run action runs bounded writes of 1024, 2048, 4096, 4097, 8192, 16384 ASCII bytes with exact positional reads of at most 4096 bytes, using a distinct synthetic p0_size.txt. Then probe explicit length 4097 on an 8192-byte file and byte-aligned versus split UTF-8 reads on a 4101-byte file. Record exact/fail/mismatch independently; no expected result forced on device. W/R numbers are callback elapsed ms for write/sum of read chunks; failure records the position and code. Last action deletes only synthetic size file. Results remain in RAM, two pages, Next flips, no automatic operations on launch, no parallel suites. At most 16 KiB file requested; not a maximum capacity determination. Prior p0_storage.txt untouched. Update preservation, move/list/get/copy, interruption and statistical performance remain separate. Existing SDK pipeline retained, native preview omitted. Source/packed mock checks and deslop pending; physical result pending. Capture both result pages. No merge.

## P0.3b incident and P0.3c guarded recovery probe

Owner reported system home screen restart and reload after pressing Run on 52ab865; [incident](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7561127055). No completed size results. Reject that candidate, do not repeat it. Actual cause unknown: nested native calls, string allocations, large requests and invalid length were confounded. Do not equate reported launcher restart with confirmed full OS reboot. Prior short-file physical evidence remains valid.

Official references reviewed: [Huawei system.file](https://developer.huawei.com/consumer/en/doc/doccenter-references/api/js-apis-system-file/) (read length 1–4096 bytes; no documented maximum write size in this reference); [Lite Wearable best practices](https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide/) (FA lifecycle, memory-related installation guidance; synchronous security API note is not a general file API guarantee); [JS syntax](https://developer.huawei.com/consumer/cn/doc/harmonyos-references-V5/js-lite-framework-syntax-js-V5/); [Huawei debugging tool](https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/test-commission-tool/) (export device logs; availability on owner's device not tested). The official security isolation description [Lite Wearable pay solution](https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-pay-solution/) describes app memory pool and allocation failure leading to app crash, not proof of cause here.

Recovery probe uses known-good P0.3a screen and single-operation structure. No Run suite, automatic continuation, native calls from callbacks, timer, out-of-range length or >1 KiB payload. One distinct p0_safe.txt; one explicit Write then Read per size, starting 128 ASCII bytes; Next size only after exact read, doubles through 256/512/1024, no I/O on Next or startup; no access to previous diagnostic files. Any failure/mismatch halts progression for that session, no automatic retry. Read length size+1 (129–1025), exact equality. Stop at first unexpected behavior. Manual Delete after successful read ends session. This is a conservative engineering bound, not Huawei-guaranteed safe size. Immediate and deferred mock callback checks, no nested calls, gate and failures tested by CI; native simulator still omitted for storage. SDK packing unchanged. Physical tests pending; if instability recurs stop and obtain logs, do not increase sizes. No merge.

## P0.3d — manual 2–16 KiB probe (2026-12-10)

P0.3c candidate 34ddf0f / artifact 16317466922: owner reports all steps passed, including explicit write/exact read of 128, 256, 512 and 1024 ASCII bytes and final Delete. [Physical acceptance](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7572822945). Individual timings, firmware and signed HAP checksum not rechecked. Prior incident root cause remains unknown.

Owner requested manual tests up to 16 KiB in one candidate. Extend verified single-operation probe to 2048, 4096, 8192, 16384 bytes; distinct synthetic p0_16k.txt, title P0 16K. Write is one explicit call for each size (experimental larger allocation; not guaranteed safe); each Read click requests at most 4096 bytes, position advances only after exact equality; each 4 KiB block has distinct ASCII content to detect incorrect offset. Next size allowed only after all chunks passed; no chaining, no startup I/O, no automatic progression. For 2 KiB request one additional byte, for full 4 KiB windows exact read is not proof of EOF; metadata/EOF and multibyte boundary tests remain separate. Stop immediately at any anomaly; do not retry failed candidate. No auto series or undocumented read length. Mock tests check bounds, synchronous/deferred callbacks, nonzero offset mismatch, gate and failures. CI and physical acceptance pending. Pipeline unchanged, no merge.

## P0.3e — UTF-8 and get/EOF (2026-12-10)

P0.3d physical acceptance: [owner report](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7573035045), 2/4/8/16 KiB round trips and positional reads, approximately <=22–25 ms per operation, no failure reported. Prior crash cause remains unproven.

[Storage/UI design proposal](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7573389020): target 3072 UTF-8 bytes per independent JSON page, hard <=4096, monthly partitions, bounded indexes/cache, no automatic history pruning; larger containers only after measured need and recovery validation. F17 unchanged. Owner agreed to continue P0, not to waive acceptance criteria or finalize limits. Per-model app heap/quota and combined UI/storage budget unverified.

New probe uses a synthetic valid JSON p0_utf8.json of 4103 bytes: 4095 ASCII bytes, then Cyrillic 2-byte and Chinese 3-byte characters plus ASCII suffix (8 bytes). Huawei [file reference](https://developer.huawei.com/consumer/en/doc/doccenter-references/api/js-apis-system-file/) documents get length in bytes, position in bytes, readText length 1–4096. One Step per explicit operation: write, get (4103 bytes/type file), read first 4095, read tail 8 at 4095, read one byte at EOF. Expected exact aligned reads; EOF empty is a hypothesis, actual failure recorded and stops. Optional separate Split button only after successful EOF, reads a single leading byte of Cyrillic at 4095, classification observed, not a production strategy; stop on anomaly. No native chaining, automatic I/O, deletion or >4096-byte read. Keep file for update-preservation test; next candidate must read before writing. No production data. Mock tests check byte lengths, exact offsets, immediate/deferred callbacks, errors, no auto calls. CI/physical evidence pending. No merge.

## P0.3f — update preservation and copy/move (2026-12-10)

[Physical P0.3e](https://github.com/LHONE-mf/Caffeine-Lab/pull/3#issuecomment-7578578371): owner confirms write/get 4103/exact 4095+8-byte aligned reads; photo confirms EOF read at position 4103 length 1 returned FAIL 200 in 21 ms. EOF empty hypothesis rejected. Do not call read at or beyond known size; code 200 not universal EOF. Split not tested; production pages must not split UTF-8 code points. File retained.

Bump app version 4/0.1.3 to 5/0.1.4; same bundle identity and signing method. Owner must install over previous version without uninstall. First three explicit steps get and exact read both portions of existing p0_utf8.json before any mutation; failure blocks progression. Then copy to distinct synthetic file, get/verify both parts, move only copy to distinct destination, get old copy expecting 301, get/verify moved file. Original never modified or deleted. No auto operations, native chaining, invalid read length or EOF call; one Step per operation. Mock verifies synchronous/deferred callbacks, exact byte ranges, failure gates, source absence, retained original. Copy/move signatures checked against Huawei system.file documentation. Copy/move success return destination URI per docs; actual variant to observe if mismatch. List, arbitrary split, interruption, atomicity and safe scheduling still unverified. CI and physical acceptance pending; no merge.
