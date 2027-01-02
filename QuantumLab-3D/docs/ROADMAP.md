# Очередь разработки (этапы, не календарные оценки)
| ID | Этап / зависимости | Владелец | Проверяемый результат |
|---|---|---|---|
| 00 | Инвентаризация/решения | root + architect (read-only) | уточнения, подтверждённый план, no app code |
| 01 | Bootstrap / 00 | root | scripts, lockfile, contracts, пустой стартовый экран, CI |
| 02 | Pure physics / 01 | physicist | complex + geometry + trace + modal solve, P01–P10, preset geometry |
| 03 | 3D + UI / 01, контракты | graphics + frontend (два независимых подагента или последовательные задачи) | editor, inspector/camera, store integration; U01/02 |
| 04 | Integration / 02+03 | root | обе схемы одной физикой, live rays, validation, scene IO |
| 05 | DAQ / 04 | data_scientist | time+scan+sample+exports, D01–D06 |
| 06 | Independent review / 05 | qa + science_reviewer | findings severity и воспроизведение, U03/04, S01–03 |
| 07 | fix/release / 06 | root + нужный worker | полный набор тестов, офлайн релиз, подтверждение Mac и Windows |
## Ворота
После каждого этапа интегратор проверяет diff, команды, записи STATUS, принимает или возвращает конкретный blocker. Должны быть пройдены все P0, не заменять невозможные функции муляжами. Если Michelson возвратный порт не решён геометрически, это блокер пресета, а не разрешение на хардкод. Параллельная реализация 02 и 03 возможна после freeze contracts и только если отдельные рабочие деревья и бюджет; иначе последовательно.
## P1 backlog
event logging, blind mode, scan mirror, modulation/FFT, noise/imperfections, polarization/which-path, then multi-photon HOM and entanglement. Каждая новая модель с аналитическим oracle и новой версией формата по необходимости.

## Версия 0.2 · обсуждавшиеся направления

После этапа 07 предложено начать с Майкельсона. Связать генератор, пьезопривод, движение зеркала в 3D и сигнал детектора общей шкалой модельного времени. Сохранить регрессию по primer.txt и отдельный режим подсчёта фотонов. Затем рассмотреть шум и полосу приборов, FFT, дополнительную оптику, учебные установки и задания НТО. Очерёдность и объём этих работ ещё не утверждены.
