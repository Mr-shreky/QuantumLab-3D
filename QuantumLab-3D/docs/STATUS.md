# Статус
Этап 05. Реализованы синтетические серии по времени, фазе и длине волны, графики, прогресс, прерывание, выгрузки TXT, CSV с метаданными и JSON. Работали координатор и data05.
Этап 06. Независимые проверки qa06 и science06 завершены. Координатор и phasefix устранили найденные ошибки. Подробности и ограничения в [REVIEW_06.md](REVIEW_06.md).
После чистой установки на Linux прошли ESLint, TypeScript, 116 модульных тестов, сборка, 6 сценариев Playwright на dist и сверка файлов в NumPy/pandas. Проверены D01–D06 и U03. Компоновка U04 осмотрена при 1280×800.
Этап 07 остаётся открытым. До выпуска нужны подтверждение CI на обеих системах, перенос сцены между macOS и Windows и ручные проверки WebGL на реальном оборудовании (S03, X01, X02).

## Шаблон checkpoint
- stage / commit / OS:
- scope / agents used:
- changed files:
- tests (command and exit result):
- acceptance IDs passed / failed / not run:
- blockers / assumptions:
- next step:
