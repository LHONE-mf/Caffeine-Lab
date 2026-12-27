# P7 · H01 · Доказательства бесплатной V1

[Один протокол для владельца](P7_GT6.md) · [критерии T01–T16 целиком](IMPLEMENTATION_PLAN.md#матрица-приёмки-и-трассировки-план-не-результаты) · [очередь H01–H09](https://github.com/LHONE-mf/Caffeine-Lab/blob/f81ea55ac170839bae2efcfb79b61eaeec6d9759/docs/DELIVERY_PLAN.md). Срез #35. Таблица собрана, G07/S07 и техническая приёмка открыты.

## H02 · К чему относятся результаты

- [#35](https://github.com/LHONE-mf/Caffeine-Lab/pull/35) 0.1.34 (35), commit `fdfa2d66abcec2c0b52b919792d068d05fb1befa`, tree `8d867598a8ae97c4531f6472c8b8a87624f5bcaa`. [Core](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444461) 189 PASS, 0 FAIL, 0 SKIP и [Python Decimal M01–M04](../tools/reference.py). [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444456) PASS. Независимый локальный APPROVE указан в #35.
- [SDK 6.0.1.251, API 21/18](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/job/161096671772) PASS. [Debug ZIP](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/artifacts/17971428654) SHA-256 `97e654ee476a8ac6fdfc651a78b1e35b63e90aadb22efe7835404b1cbf3cef17`. В нём CaffeineLab-metadata-unsigned.hap **481216 Б**, SHA-256 `993ff66d17df22f36e0e8b86b6815c0892cd0028ad0b8519197d9edf0ba6420e`. Release HAP внутри APP **237780 Б**. Оба укладываются в 500 КБ. Проверки [BIN](../wearable/verify-smoke-bin.js) исполняют упакованный JS на хосте. Сверка финального HAP по [H02](P7_H03.md), подписанный размер и воспроизводимость открыты.
- [Native Preview](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/job/161097300694), [архив](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/artifacts/17972587221) SHA-256 `7d36ceb6f577d71684a30f2f815ab6be1b5703b8e390f715c106cb895fb539a1`. По #35 в results.json 395/395, 437 кадров 466×466, touch/results.json 36/36 (24 попадания, 12 зазоров, без записи). 391 отказ подключения и 3 таймаута при захвате. Только current без подмены, прочие [пути](../tools/watch-cases.js) на копиях. Цвет и маршрут не доказывают читаемость. Сверены CI, логи и метаданные, повторного захвата нет.

## Матрица

И = инженер, В = владелец, И/В = инженер готовит, владелец проверяет. **P** PASS только названного наблюдения, **F** FAIL критерия, **S** SKIP без отдельного свидетельства на уровне, **U** физически не проверено, **B** BLOCK с причиной справа. В Node имена файлов относительно [test](../test) без `.test.js`, W = watch/session, в Preview имена сценариев. GT относится только к (35). [Старые приёмки](P0-P8_STATUS.md) ограничены своими сборками.

| ID · кто · критерий | Node | Python | SDK / BIN | Preview | GT | Документ и пробел |
|---|---|---|---|---|---|---|
| T01 И/В · GT 6 Pro, альтернативы головке | P W F07 | S | P globalX, crown | P graph, cursor | U | [P0](GT6PRO_BASELINE.md), другие GT открыты |
| T02 И/В · автономная V1, история, три языка | P watch/watch E04,E09,E10 | S | P reload, history | P home, history RU/EN/ZH | U | [G21](PRODUCT_DECISIONS.md), offline открыт, покупка исключена |
| T03 И · дозы, методы, копии, избранное | P coffee, dose, W D07 | S | P calculator Favorite | P blend, calculated, favorite | U | [H20](P3_SOURCES.md) B источники и коэффициенты |
| T04 И/В · 0, дата, повтор, правка, отмена | P watch/watch E05–09, watch/h04 | S | P repeat, edit, undo, delete | P busy, over, edit | U | [UX35](UX35.md), ложные записи |
| T05 И/В · пропуск, профиль, единицы, язык | P profile, storage/settings, watch/watch E04,E10 | S | P setup, absorption | P profile, display, reset | U | [S01](PRODUCT_SPEC_V1.md), сброс и системный язык |
| T06 И · A/M/R, границы, ошибка ≤0,01 мг | P kinetics, m01-contract, reference | P M01–04 | P P1 vectors | S | U | [Ядро](CORE_CONTRACT.md), нет полного сравнения на GT |
| T07 И/В · интервалы, неизвестная верхняя граница | P range, watch/simulation Q3 | P M03 | P missing upper | P noUpper, rangeOn | U | [Q2/Q3](REQUIREMENTS_AUDIT.md), проверить подписи |
| T08 И/В · сон, бюджет, 48 ч, минута | P budget, timing, watch/simulation | P M03–04 | P F06 | P disabled, latest, compare | U | [P5](P5_WATCH.md), прочерк и смена суток |
| T09 И/В · R/M, пик, ось, подробный график | P W F07, peak. F график и план при переполнении снимка, отдельно лимит точек | P M01–02 | P graph, peak | P long, dense | U | [Проверка #36](P7_FORECAST.md), long = 48 ч |
| T10 И/В · календарь, 3/4, топ, среднее | P W P6,G04, storage/long-log | S | P goalsReport | P statsYear, breakdown, statsGoalEmpty | U | [G07](P7_HOST.md), пояс и длинный год |
| T11 И/В · три серии, однократность, настройки | P W P6 live, watch/update | S | P daily, regularity | P statsAwards, alerts | U | [P6](DELIVERY_LOG.md#sleep-source) B вечерняя серия и ретро, без новых правил |
| T12 И/В · поколения, сбои, миграция, обновление | P storage/store, migration, watch/update | S | P failed write, restart | P error, statsError | U | [H03](P7_H03.md), сохранность и ёмкость GT |
| T13 И · общий JS, зависимости, CI | P Core, Deslop | P --check | P normalized config, BIN | P current | U | [Сборка](../.github/workflows/wearable-smoke.yml), финальный аудит логов |
| T14 И/В · F17, H17, offline, энергия, неделя | P storage/year-reentry, watch/h04 | S | P размеры HAP | P tripleMenu, touch | U 0, B 1825/9125 | [H05–08](P7_GT6.md), загрузка, RAM и замеры открыты |
| T15 В · бесплатный канал, права, поддержка | S | S | P unsigned APP | S | U | [P8](P8_PREFLIGHT.md) B магазин, политика, разрешение |
| T16 И/В · ошибки, дефекты, итоговый HAP | P W C12 failed write | S | P failed write | P invalid, error | U | [H09](P7_GT6.md) B нет финального прогона и решения по дефектам |

### Отдельная работа после проверки

[CSV CPU](P7_HOST.csv), [год](P7_YEAR.csv) и [исправления](P7_CORRECTIONS.csv) относятся к базам из [P7_HOST](P7_HOST.md). На 9125 модель очереди даёт 1400 мс перехода, 1300 записи, 12800 года, 32100 правки и 31600 удаления. Это сигналы риска. На (35) readForecast возвращает null, если очередная страница переполняет снимок из 128 строк до отбора по времени. Это затрагивает и план. Не считать быстрый отказ успехом. Физических задержек пока нет.

Локально на #35 в Node 24.22.3 с TZ=America/New_York, RU, longLog и now из tools/long-log.js через screen, fakeFile и Canvas по образцу tools/profile-long-log.js выполнить tap(12,9), обработать отложенный кадр один раз. При 128 строках graph, два plotTap с globalX 289 и 150 переводят в подробный режим и меняют время с 07:00 на 22:36 предыдущего дня. После tap(10,10) открыт plan. При 129 оба маршрута дают dense.

[Проверка на базе #36](P7_FORECAST.md) воспроизводит оба маршрута, измеряет прямой проход и показывает расхождения при группировке. T09 и F17 открыты. До изменения продукта нужны доказательство точности, оценка RAM и лимита JS, затем H02–H06 до и после. Очередь 100 мс и решение по #26 сохраняются.

[Проба на #37](P7_FORECAST.md) остановлена на хосте. После паузы 500 ч график на 9125 строках потребовал 10 684 чтения. T09/F17 остаются открыты.
