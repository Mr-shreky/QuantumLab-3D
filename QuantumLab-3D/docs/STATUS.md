# Статус
Этап 04. Реализованы локальные открытие и сохранение сцен v1, восстановление камеры и слоёв, отмена импорта, направления лучей, размеры апертуры и разбор путей по модам. Оба пресета используют один решатель. Сохранение ручное.
Координатор выполнил интеграцию и проверки редактора, qa подготовил независимые тесты S01/S02. Linux, Node 24, Chromium с программным WebGL 2. Проверены P01–P10, U01/U02, S01/S02, включая скачивание и повторное открытие файла из браузера. S03 требует macOS и Windows.
Следующий этап 05 — DAQ. Принимать только status=ok. См. DATA_FORMAT и D01–D06.

## Шаблон checkpoint
- stage / commit / OS:
- scope / agents used:
- changed files:
- tests (command and exit result):
- acceptance IDs passed / failed / not run:
- blockers / assumptions:
- next step:
