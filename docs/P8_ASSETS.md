# Caffeine Lab · J02/J03 · бесплатная V1

**Только для проверки офлайн. Выпуск заблокирован.** На 27.12.2026 нет H09, финальных снимков GT 6 Pro и подтверждения полей AGC. Открыт вопрос о профиле FA для liteWearable. У исходной иконки непрозрачный фон.

База #39 `9ef0e7fb60d8b850be60ef1a390f76da2f3d8ec4`, дерево `0498c6edc83c6dc0b96bd312ac8af4c92c133376`. Продукт #35 `fdfa2d66abcec2c0b52b919792d068d05fb1befa`, 0.1.34 (35). Между ними нет изменений src и wearable. [План J02/J03](https://github.com/LHONE-mf/Caffeine-Lab/blob/f81ea55ac170839bae2efcfb79b61eaeec6d9759/docs/DELIVERY_PLAN.md) с поправкой G21. [Матрица T15/T16](P7_ACCEPTANCE.md) остаётся открытой.

## Кадры Native Preview

[Архив 17972587221 · run 52099444542](https://github.com/LHONE-mf/Caffeine-Lab/actions/runs/52099444542/artifacts/17972587221) скачан и сверен по SHA-256 `7d36ceb6f577d71684a30f2f815ab6be1b5703b8e390f715c106cb895fb539a1`. В results.json 395/395 expected_screen, 437 JPG вне touch. В touch/results.json 36 точек. Это проверки симулятора. Все выбранные кадры сняты на сценарных копиях с отдельным синтетическим журналом из tools/watch-cases.js. Личных данных на них нет.

| Порядок и проверенное содержание | RU | EN | ZH |
|---|---|---|---|
| 1. Главная · оценка ≈52 мг | [RU](p8/original/home-ru.jpg) | [EN](p8/original/home-en.jpg) | [ZH](p8/original/home-zh.jpg) |
| 2. Добавление · каталог и ручной ввод | [RU](p8/original/add-ru.jpg) | [EN](p8/original/add-en.jpg) | [ZH](p8/original/add-zh.jpg) |
| 3. Прогноз · к 23:00 около 23 мг | [RU](p8/original/plan-ru.jpg) | [EN](p8/original/plan-en.jpg) | [ZH](p8/original/plan-zh.jpg) |
| 4. История · 12:00, 100 мг | [RU](p8/original/history-ru.jpg) | [EN](p8/original/history-en.jpg) | [ZH](p8/original/history-zh.jpg) |

Каждый оригинал `<экран>-<язык>.jpg` совпадает побайтно с `<экран>-<язык>/frame-0.jpg` в архиве. Четвёртый экран показывает ту же запись, что и главная. У graph-en в первом кадре пустое поле графика, поэтому выбран текстовый прогноз plan.

Из корня репозитория или распакованного комплекта выполнить с новым путём вывода (sh, sha256sum, ImageMagick 7.1.1-43):

```sh
sh docs/p8/proofs.sh ../p8-preview
```

[Сценарий](p8/proofs.sh) сверяет [SHA-256 входов](p8/SHA256SUMS), затем создаёт по четыре JPEG 840 × 840 для ru/en/zh (39 061–81 710 байт). Оригиналы 466 × 466 остаются без изменений. Масштабирование сохраняет весь кадр, детализация ограничена источником. Проверить резкость на финальных снимках.

В wearable/entry/src/main/resources/base/media оба PNG непрозрачны. icon.png (114 × 114, 39 170 байт) указан в FA как $media:icon. icon_small.png (80 × 80, 19 348 байт) оставлен для сверки. Из двухцветного icon.png получен пробный PNG 216 × 216 (877 байт). Только фон #331d12 заменён на прозрачный, чашка масштабирована ближайшим соседом. Проверить видимость светлой чашки на светлом фоне и совпадение с пакетом. **Иконка не согласована.**

## Правила Huawei AppGallery

Проверены открытые документы Huawei на английском 27.12.2026. По [границе версий](https://developer.huawei.com/consumer/en/doc/doccenter-distribution/agc-help-harmonyos-releaseapp-non-next-0000002179322402/) для 5.0+ использована [ветка выпуска HarmonyOS](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-0000002271695230). Применимость к конкретному черновику проверяет владелец.

[Asset Specifications · HarmonyOS Apps → Watches](https://developer.huawei.com/consumer/en/doc/app/agc-help-app-visual-asset-spec-0000002277607976) из инструкции по локализации. Дословные значения ячеек:

| Asset | Quantity | Aspect Ratio | Resolution | Format and Max. Size | Remarks |
|---|---|---|---|---|---|
| (Mandatory) App icon | 1 | / | 216 x 216 or 1024 x 1024 | PNG: 3 MB · WebP: 100 KB (Animated images are not allowed.) | Upload a square-shaped icon with a transparent background. |
| (Mandatory) Screenshots | 4 to 8 | 1:1 | 840 x 840 | PNG, JPG, or JPEG: 2 MB · WebP: 100 KB (Animated images are not allowed.) | Upload a square-shaped screenshot. |

[Общая таблица HarmonyOS Apps для часов](https://developer.huawei.com/consumer/en/doc/app/agc-help-app-material-requirement-0000001146534651) строже по иконке — “216 x 216”, “PNG: 500 KB”. Выбран общий вариант. Строки APK и атомарных сервисов исключены. Допуск увеличенных Preview и требования к видео для часов не подтверждены.

- [Устройства](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-devicetype-0000002271592112) вне материкового Китая — “Therefore, select Smart watch or Sports watch.” Цель G21 — только Sports watch, бесплатно. [Категория](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-class-tag-0000002271695234) — “For apps running on sports watches, only a category can be set, while tags cannot.” В [общем классификаторе](https://developer.huawei.com/consumer/en/doc/distribution/app/50103) есть Apps → Lifestyle и Apps → Sports & health → Well-being. Lifestyle из #31 остаётся предложением. Список для часов и выбор владельца неизвестны.
- [Имя и иконка](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-nameicon-0000002306265009) — “The app name must be the same as that in the package and comply with rules in App Information.” “The app icon must be the same as that in the package and comply with rules in App Information and Asset Specifications.” [§1.1](https://developer.huawei.com/consumer/en/doc/app/50104-01) — “Your app name cannot exceed 15 characters when the default language is Chinese and cannot exceed 30 characters in other languages.”
- [Локализация](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-intro-0000002313477961) — “Sports watches and smart watches share the same assets, which can be uploaded on the Watch tab page.” Обязательные поля — “Describe the app features with up to 17 characters in Chinese and 80 characters in other languages to attract users.” “Describe the functions and positioning of your app, with up to 8000 characters.”
- [Пакет](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-prepare-0000002306311921) — APP “The size cannot exceed 4 GB.” Вложенный HAP “20 MB for sports watches”. “The API version of the APP package must be 10 or later.” “If the API version is 11 or later, the package must not contain debug information.” “For an app adopting the FA model, ensure that the installationFree field in src/main/config.json of every HAP is set to false.”
- [Политика](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-privacy-state-0000002278878296) — “When releasing an app, you must provide a privacy policy to inform users about how their data is collected and used.” Часы не перечислены в условиях встроенного хостинга. [Поддержка](https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-devinfo-0000002306311925) — “Email: Enter a valid email address.”

## Сверка и допуск владельцем

В [текстах #31](P8_COPY.md) сокращено только краткое описание ZH. Длина в кодовых точках Unicode с пробелами и двумя LF между абзацами, без заголовков и внешних пробелов:

| Поле | RU | EN | ZH |
|---|---:|---:|---:|
| Caffeine Lab | 12 | 12 | 12 |
| Краткое | 50/80 | 63/80 | 16/17 |
| Полное | 670/8000 | 650/8000 | 228/8000 |

- [ ] **J01 · только владелец.** Сверить в AGC черновик App ID `6917623919660253924` (со слов владельца), пакет `com.lhonemf.caffeinelab`, канал HarmonyOS, бесплатность, страны, доступные варианты GT 6 Pro и исключение остальных устройств. Проверить категорию, рейтинг, права на имя и материалы, региональные документы, языки и валидатор полей. Консоль не открывалась.
- [ ] **H09 → J02.** После физической приёмки по [протоколу](P8_PREFLIGHT.md) заменить Preview финальными оригиналами и записать короткую демонстрацию. Повторить четыре сцены на GT 6 Pro с темой 1, проверить темы 2–5, все локали, отсутствие личных данных. Сохранить SHA, версию, модель, язык, тему, размеры и хеши. Проверить различимость без обрезки и согласовать иконку.
- [ ] **J03 · владелец.** Утвердить сокращение ZH и переводы. Оставить ограничения для взрослых, локальное хранение и оценочный характер без обещаний измерения или медицинского эффекта. Сверить удаление, риск потери и отсутствие телеметрии с финальной версией. Заменить [PUBLIC_NAME], [EFFECTIVE_DATE], [SUPPORT_EMAIL], [SUPPORT_RETENTION]. После отдельного разрешения на размещение проверить [POLICY_URL_RU], [POLICY_URL_EN], [POLICY_URL_ZH] без входа, язык, требования Data subject right URL и ответ поддержки. Адреса и доступность не проверены.
- [ ] **R01/J04 · только владелец.** В wearable/build-profile.json5 target 6.0.1(21), compatible 5.1.0(18), signingConfigs пуст. Уточнить у Huawei допустимость пропуска installationFree в Lite FA (см. ниже). Сверить видимые строки и отсутствие диагностики, разрешения, формат JS и совместимость именно подписанного пакета. В #35 release HAP 237 780 байт внутри unsigned APP по P7. Процедура #25 не подтверждает подпись. Только по отдельной команде локально проверить release-профиль, сертификат, цепочку, сроки, SHA-256, размеры APP/HAP, установку и обновление с сохранением данных. Ключи остаются у владельца.
- [ ] **H27.** Зафиксировать финальный SHA, доказательства H09, страны, риски, ссылки и одобрение владельца. Загрузка, подача и публикация требуют отдельных явных разрешений.

## Метаданные 0.1.35 (36)

База #40 `71714db4be02be07122de344c0c2bdcfb30f2936`, дерево `042ad217408bca3edbdc8466f2a6a0700f1b885e`. Кадры выше относятся к (35). Для MainAbility_desc взяты краткие описания EN (base), RU и ZH. Имя Caffeine Lab и обе иконки сохранены.

**Ограничение FA.** Инструкция «Пакет» выше относится к HarmonyOS 5+ и прямо требует false для FA. Оговорка об отсутствии поля относится к Stage. В (35) оба pack.info и config.json вложенного HAP показывают deliveryWithInstall=true без installationFree. В SDK 6.0.1.251 обе схемы `sdk/default/{hms,openharmony}/toolchains/configcheck/configSchema_lite.json` допускают в module.distro только deliveryWithInstall, moduleName и moduleType. В отдельной копии (35) Hvigor 6.21.1 отклонил добавление installationFree=false на LegacyPreBuild (00303038, propertyNames). Поле из Rich не добавляли. **Это не подтверждает значение false по умолчанию или допуск AGC.**

### J01/J04 · совместимость 0.1.35 (36)

В [таблице Huawei](https://developer.huawei.com/consumer/cn/doc/harmonyos-releases/support-device) для Lite Wearable указаны следующие версии. [Минимум приложения](../wearable/build-profile.json5) — API 18.

| WATCH | HarmonyOS | Сравнение с минимумом |
| --- | --- | --- |
| GT 5 и GT 5 Pro | 5.0.5 (API 17) | Ниже |
| GT 6 и GT 6 Pro | 6.1.0 (API 23) | Выше |
| GT 4 | Не подтверждено | Нет вывода |

Версия прошивки конкретных часов, возможность установки, работа на устройстве и доступность модели в AGC остаются открытыми. Единственная цель физической проверки — GT 6 Pro.

**Черновик вопроса Huawei, не отправлен.** Для Lite Wearable FA инструкция требует `module.distro.installationFree=false`. Схема SDK 6.0.1.251 отклоняет это поле (LegacyPreBuild, 00303038), поэтому оно пропущено при `deliveryWithInstall=true`. Допускается ли такой пакет для распространения через AGC? Если нет, какой способ задания `false` поддерживается для Lite FA?
