# P7 · H01 · Доказательства бесплатной V1

[Один протокол для владельца](P7_GT6.md) · [критерии T01–T16 целиком](IMPLEMENTATION_PLAN.md#матрица-приёмки-и-трассировки-план-не-результаты) · [очередь H01–H09](https://github.com/LHONE-mf/Caffeine-Lab/blob/f81ea55ac170839bae2efcfb79b61eaeec6d9759/docs/DELIVERY_PLAN.md). Таблица собрана, G07/S07 и техническая приёмка открыты.

## H02 · 28 декабря 2026 · блокирующая ошибка установки

**FAIL (36).** В 11:27 МСК владелец сообщил об ошибке HDEA на GT 6 Pro при установке подписанной 0.1.35 из #41. Имя файла верное, «Installation failed:34. Internal error.» повторилась после перезагрузки часов и перезапуска HDEA. SHA-256 подписанного файла неизвестен. Запуск и приёмка не состоялись. [Huawei, ошибка 34](https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide/) рекомендует не более 48 КБ на страницу JS. Причина не установлена.

Распакованные байты app.js / pages/index/index.js. Других JS, включая отдельные языковые файлы, в этих BIN нет. Переводы встроены. Карты .js.map не исполняются.

| Unsigned | app.js | index.js | HAP / BIN |
|---|---:|---:|---:|
| [#23 (27), установка состоялась](P7_H03.md), ZIP 17782408457 | 49070 | 49038 | 473045 / 472895 |
| #32 (34), ZIP 17958420988 | 48877 | 48930 | 480740 / 480590 |
| [#41 (36), debug до сжатия JS, лог SDK](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52144281098/job/161240135780) | 78791 | 69888 | — |
| #41 (36), debug после нормализации, ZIP 17989319415 | 48916 | 49042 | 481544 / 481394 |
| #41 (36), release до / после сжатия JS по логу, итог сверен с архивом #44 | 51564 / 48916 | 50292 / 49040 | 238108 / — |

У (27) app.js даже больше, чем у (36). Нельзя вывести порог установщика из этих данных. Для **0.1.36 (37)** ограничение 45 000 Б на скрипт действует после LegacyCompileLiteJS до первой упаковки и повторно при чтении каждого пакета. Вход компактора измеряется отдельно и не отгружается как исполняемый JS. Штатный SDK собирает ту же страницу. Временные оригиналы вне полезной нагрузки нужны для повторной сверки и тестов VM. Результаты CI и суммы (37) в описании draft. [Проверка на часах](P7_GT6.md) открыта. Удаление приложения и сброс данных исключены.

### Архив H02 · 27 декабря 2026 · 0.1.35 (36)

Владельцу был выдан пакет [#41](https://github.com/LHONE-mf/Caffeine-Lab/pull/41) `fa6b7c42af57db25cf2a8072565dc99a8157587a`. [#42](https://github.com/LHONE-mf/Caffeine-Lab/pull/42) `2bc8980cdaf25032017115702e16688889b91871`, дерево `e4fccd6c36380e3f42439fa9b26a9811598dcb1e`, меняет проверку на хосте, тест и документацию. Исходники приложения и профиль сборки прежние. [Core и Decimal](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52162382963) 195/195 тестов Node, Decimal M01–M04 PASS, [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52162382976) и [SDK 6.0.1.251 с Preview](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52162382930) PASS с первой попытки. Независимый APPROVE зафиксирован в #42. [Preview](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52162382930/artifacts/17997577011) в сравнение не входит.

| Unsigned | Байт #41 → #42 | SHA-256 [#41](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52144281098/artifacts/17989319415) | SHA-256 [#42](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52162382930/artifacts/17996937510) |
|---|---:|---|---|
| ZIP | 10 799 887 → 10 799 408 | `b70536d08ee7e121f448706aed2e54346afc67031fd183103cee7b04aec7da03` | `80fb7d33b6e3571f8133e9550677f2e9684d24570d05dc90a1fa602f9c883074` |
| Debug HAP | 481 544 | `9b4e371679072e5254e0d516c73018de37ad87c6358c67beea8a745387b8e18a` | `1c5c73112ac7216adf505596acec5353caeefc2ce19260aaeb215039cabd8a02` |
| Debug BIN | 481 394 | `d2b8c008cdb1d3de415dd6d996bcd25769830000c5f5ccd4961f83c8f296594c` | `ae4ba2bd4f0701d78092640e3db29bf0acf37273434f4543dfdbe70f4c9612d0` |
| Release APP | 47 533 → 47 543 | `a8ecf85f3a2614755ec9e5b15f1dbf766c636779f6167f66dce4887b6e1decb8` | `29d8c4f85aa4bd98e960ab92d43c45bd2444b9f34b336948f74a1e3059e98cd2` |
| Release HAP | 238 108 | `0fd68ad548a43fd94e78b6d6daa34ac628e1d0ed7ad96744bfdded6129cd618c` | `5a9d5dd4f47084d0b3de514d13d7411524e1d89ec3da15f2aa90ac43b6f94baa` |

**Debug.** В обоих ZIP одинаковый набор из трёх файлов. Времена записей различаются, JAR идентичен, в SHA256SUMS меняется строка HAP. В каждом HAP один `entry-default-unsigned.bin`. Помимо времени ZIP различается порядок записей внутри BIN. При разборе по [формату BIN](../wearable/verify-smoke-bin.js) совпали bundle и байты всех 12 файлов по пути (SHA-256 каждого сверен). Это config.json, manifest.json, resources.index, обе иконки и их BIN, image_convert_result.txt, app.js, pages/index/index.js и обе карты исходников.

**Release.** APP и вложенный HAP в этих ZIP не сохранены. По [логу #41](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52144281098/job/161240135780) и [логу #42](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52162382930/job/161298099017) совпадают SHA-256 app.js (48 916 Б) и pages/index/index.js (49 040 Б) между release-сборками. Обе прошли [проверку](../wearable/verify-release.js) состава APP/HAP и значений config.json, manifest.json, pack.info и pac.json. Побайтовой сверки ресурсов и JSON нет. Причина разницы в 10 Б у APP неизвестна.

**P8 · архив unsigned release [#44](https://github.com/LHONE-mf/Caffeine-Lab/pull/44).** [Сборка SDK](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52176698057/job/161344314569) на `cf3c1c4ed42c906657e2b1a6db1ffa7493d6c984`, дерево `0c8216cb91075618bbd54d3ab2952f30768b1893`. Отдельный [ZIP caffeinelab-release-unsigned-52176698057](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52176698057/artifacts/18002257992) хранится 30 дней. В скачанном ZIP только APP, HAP и SHA256SUMS. SHA-256 ZIP совпал с GitHub, обе суммы пакетов совпали с файлом и логом CI. Отдельный HAP побайтно совпал с `entry-default.hap` внутри APP. Повторный запуск `verify-smoke-bin.js` на скачанном APP прошёл без пересборки.

| Файл | Байт | SHA-256 |
|---|---:|---|
| ZIP | 88492 | `b8ce23d4e41f0121f364e10d280dd6931f2431db19c6487641cb0cea9d977eff` |
| wearable-default-unsigned.app | 47531 | `0d7002709ace2c2c4998eb20e632ad28476bb847e33b1c343b621baf764f9411` |
| entry-default.hap | 238108 | `5b800c82a805d6d949d448bd96658cfd2b2f996f9f0a770d587d9fee171e6b02` |

Состав APP и HAP по распакованным байтам. Третий файл APP — HAP из таблицы выше. Из содержимого HAP с логами #41 и #42 можно сверить SHA-256 только двух JS, оба совпали. Старые release-пакеты недоступны для полной сверки.

| Путь | Байт | SHA-256 |
|---|---:|---|
| APP / pac.json | 54 | `9a4baf65e2647a0e7a866fcc92cfb55b6d9a3cf5ca75028789ae20569de1ef3f` |
| APP / pack.info | 653 | `2b52e9567cdf5b09bf1eaa59f29c7ae2a7a492d213b6e2d0b56b23273eadea29` |
| HAP / assets/entry/resources.index | 738 | `800a70811daaa44a6f46fd6269ac4f142ad94baccb67c30d93cafcba73f12bf0` |
| HAP / assets/entry/resources/base/media/icon.png | 39170 | `5c43e39fefcdafe8390030ca8a850a45ecf113656585ab3d3c0445eb3b54efd0` |
| HAP / assets/entry/resources/base/media/icon.png.bin | 51992 | `a3c545d6300c971278fc58b202c94785e28ef43a28be860d16b0208bf9900fb5` |
| HAP / assets/entry/resources/base/media/icon_small.png | 19348 | `0c482d33ed6a65a955b1d04567ee489989b25161083a84ea4c7a094db4bf862b` |
| HAP / assets/entry/resources/base/media/icon_small.png.bin | 25608 | `e6e466859d2f55a6a8ee625948bff773b42ab0b0764dd57986fff5a016af72d1` |
| HAP / assets/js/MainAbility/app.js | 48916 | `d58578528123e82613ca900e6a130ef23d423860f526f5ee29b60106accb45dd` |
| HAP / assets/js/MainAbility/image_convert_result.txt | 12 | `49ab4dfe7ddef300e71fa70066a6afa9833d776a840213fb08e1cb22d2eea686` |
| HAP / assets/js/MainAbility/manifest.json | 197 | `c4583615926ad276c0f68c5c6222483b49ed5724a3ab783e468a10c0e2b904e9` |
| HAP / assets/js/MainAbility/pages/index/index.js | 49040 | `8576818037be537919f652d9f54b6312252d40ebc8510784f670d725a09ae2d4` |
| HAP / config.json | 802 | `460b777756a2c471c8bc362fe5004bd51ee12821c81e37ca7961be35edb1983f` |
| HAP / pack.info | 653 | `2b52e9567cdf5b09bf1eaa59f29c7ae2a7a492d213b6e2d0b56b23273eadea29` |

**H02 открыт.** Побайтовой воспроизводимости пакетов нет. Размер и SHA-256 фактического подписанного файла ещё предстоит сверить. Отсутствие заявленных разрешений не доказывает приватность во время работы.

### Исторические результаты (35)

- [#35](https://github.com/LHONE-mf/Caffeine-Lab/pull/35) 0.1.34 (35), commit `fdfa2d66abcec2c0b52b919792d068d05fb1befa`, tree `8d867598a8ae97c4531f6472c8b8a87624f5bcaa`. [Core](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444461) 189 PASS, 0 FAIL, 0 SKIP и [Python Decimal M01–M04](../tools/reference.py). [Deslop](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444456) PASS. Независимый локальный APPROVE указан в #35.
- [SDK 6.0.1.251, API 21/18](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/job/161096671772) PASS. [Debug ZIP](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/artifacts/17971428654) SHA-256 `97e654ee476a8ac6fdfc651a78b1e35b63e90aadb22efe7835404b1cbf3cef17`. В нём CaffeineLab-metadata-unsigned.hap **481216 Б**, SHA-256 `993ff66d17df22f36e0e8b86b6815c0892cd0028ad0b8519197d9edf0ba6420e`. Release HAP внутри APP **237780 Б**. Оба укладываются в 500 КБ. Проверки [BIN](../wearable/verify-smoke-bin.js) исполняют упакованный JS на хосте. Сверка финального HAP по [H02](P7_H03.md), подписанный размер и воспроизводимость открыты.
- [Native Preview](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/job/161097300694), [архив](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/artifacts/17972587221) SHA-256 `7d36ceb6f577d71684a30f2f815ab6be1b5703b8e390f715c106cb895fb539a1`. По #35 в results.json 395/395, 437 кадров 466×466, touch/results.json 36/36 (24 попадания, 12 зазоров, без записи). 391 отказ подключения и 3 таймаута при захвате. Только current без подмены, прочие [пути](../tools/watch-cases.js) на копиях. Цвет и маршрут не доказывают читаемость. Сверены CI, логи и метаданные, повторного захвата нет.

## Матрица

И = инженер, В = владелец, И/В = инженер готовит, владелец проверяет. **P** PASS только названного наблюдения, **F** FAIL критерия, **S** SKIP без отдельного свидетельства на уровне, **U** физически не проверено, **B** BLOCK с причиной справа. В Node имена файлов относительно [test](../test) без `.test.js`, W = watch/session, в Preview имена сценариев. GT относится к (37). Для (36) установка F, до запуска дело не дошло. Сценарии Node, SDK и Preview ниже сохраняют исходную привязку к (35) и указанным проверкам. Итоги CI #42 приведены выше. [Старые приёмки](P0-P8_STATUS.md) ограничены своими сборками.

| ID · кто · критерий | Node | Python | SDK / BIN | Preview | GT | Документ и пробел |
|---|---|---|---|---|---|---|
| T01 И/В · GT 6 Pro, альтернативы головке | P W F07 | S | P globalX, crown | P graph, cursor | U | [P0](GT6PRO_BASELINE.md), другие GT открыты |
| T02 И/В · автономная V1, история, три языка | P watch/watch E04,E09,E10 | S | P reload, history | P home, history RU/EN/ZH | U | [G21](PRODUCT_DECISIONS.md), offline открыт, покупка исключена |
| T03 И · дозы, методы, копии, избранное | P coffee, dose, W D07 | S | P calculator Favorite | P blend, calculated, favorite | U | [H20](P3_SOURCES.md) B владелец подтверждает источники и коэффициенты |
| T04 И/В · 0, дата, повтор, правка, отмена | P watch/watch E05–09, watch/h04 | S | P repeat, edit, undo, delete | P busy, over, edit | U | [UX35](UX35.md), ложные записи |
| T05 И/В · пропуск, профиль, единицы, язык | P profile, storage/settings, watch/watch E04,E10 | S | P setup, absorption | P profile, display, reset | U | [S01](PRODUCT_SPEC_V1.md), сброс и системный язык |
| T06 И · A/M/R, границы, ошибка ≤0,01 мг | P kinetics, m01-contract, reference | P M01–04 | P P1 vectors | S | U | [Ядро](CORE_CONTRACT.md), нет полного сравнения на GT |
| T07 И/В · интервалы, неизвестная верхняя граница | P range, watch/simulation Q3 | P M03 | P missing upper | P noUpper, rangeOn | U | [Q2/Q3](REQUIREMENTS_AUDIT.md), проверить подписи |
| T08 И/В · сон, бюджет, 48 ч, минута | P budget, timing, watch/simulation | P M03–04 | P F06 | P disabled, latest, compare | U | [P5](P5_WATCH.md), прочерк и смена суток |
| T09 И/В · R/M, пик, ось, подробный график | P W F07, peak. F график и план при переполнении снимка, отдельно лимит точек | P M01–02 | P graph, peak | P long, dense | U | [F17 · проверки #36–37](P7_FORECAST.md), long = 48 ч |
| T10 И/В · календарь, 3/4, топ, среднее | P W P6,G04, storage/long-log | S | P goalsReport | P statsYear, breakdown, statsGoalEmpty | U | [G07](P7_HOST.md), пояс и длинный год |
| T11 И/В · три серии, однократность, настройки | P W P6 live, watch/update | S | P daily, regularity | P statsAwards, alerts | U | [P6](DELIVERY_LOG.md#sleep-source) B Q6 и ретро требуют решения владельца |
| T12 И/В · поколения, сбои, миграция, обновление | P storage/store, migration, watch/update | S | P failed write, restart | P error, statsError | U | [H03](P7_H03.md), сохранность и ёмкость GT |
| T13 И · общий JS, зависимости, CI | P Core, Deslop | P --check | P normalized config, BIN | P current | U | [Сборка](../.github/workflows/wearable-smoke.yml), финальный аудит логов |
| T14 И/В · F17, H17, offline, энергия, неделя | P storage/year-reentry, watch/h04 | S | P размеры HAP | P tripleMenu, touch | U 0, B 1825/9125 | [H05–08](P7_GT6.md), загрузка, RAM и замеры открыты |
| T15 В · бесплатный канал, права, поддержка | S | S | P unsigned APP | S | U | [P8](P8_PREFLIGHT.md) B [допуск Lite FA в AGC](P8_ASSETS.md), подпись и разрешение владельца |
| T16 И/В · ошибки, дефекты, итоговый HAP | P W C12 failed write | S | P failed write | P invalid, error | U | [H09](P7_GT6.md) B нет финального прогона и решения по дефектам |

### Отдельная работа после проверки

[CSV CPU](P7_HOST.csv), [год](P7_YEAR.csv) и [исправления](P7_CORRECTIONS.csv) относятся к базам из [P7_HOST](P7_HOST.md). На 9125 модель очереди даёт 1400 мс перехода, 1300 записи, 12800 года, 32100 правки и 31600 удаления. Это сигналы риска. На (35) readForecast возвращает null, если очередная страница переполняет снимок из 128 строк до отбора по времени. Это затрагивает и план. Не считать быстрый отказ успехом. Физических задержек пока нет.

Локально на #35 в Node 24.22.3 с TZ=America/New_York, RU, longLog и now из tools/long-log.js через screen, fakeFile и Canvas по образцу tools/profile-long-log.js выполнить tap(12,9), обработать отложенный кадр один раз. При 128 строках graph, два plotTap с globalX 289 и 150 переводят в подробный режим и меняют время с 07:00 на 22:36 предыдущего дня. После tap(10,10) открыт plan. При 129 оба маршрута дают dense.

[Проверка на базе #36](P7_FORECAST.md) воспроизводит оба маршрута, измеряет прямой проход и показывает расхождения при группировке. T09 и F17 открыты. До изменения продукта нужны доказательство точности, оценка RAM и лимита JS, затем H02–H06 до и после. Очередь 100 мс и решение по #26 сохраняются.

[Проба на #37](P7_FORECAST.md) остановлена на хосте. После паузы 500 ч график на 9125 строках потребовал 10 684 чтения. T09/F17 остаются открыты.
