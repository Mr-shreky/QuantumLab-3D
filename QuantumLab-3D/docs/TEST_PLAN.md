# Критерии приёмки
Тесты в Vitest (pure unit + integration) и Playwright Chromium (E2E). Не утверждать прохождение теста, пока не выполнен. Аналитические oracle вычисляются независимо. До реализации — это критерии, не выполненные тесты.
| ID | Проверка | Успех |
|---|---|---|
| P01 | Complex arithmetic, нормировка B, R=0, .2, .5, 1 | ошибка < 1e-12 |
| P02 | Пересечение плоскости/апертуры, nearest, parallel, backface detector | корректный hit/no hit, tolerance 1e-7 м |
| P03 | Reflection 3D, поворот всей сцены, epsilon | направление unit, закон отражения, неизменная true length |
| P04 | MZI φ=0, π/2, π, 2π | d0/d1 = 0/1, .5/.5, 1/0, 0/1; abs 1e-8 |
| P05 | MZI R=.2, phase scan | формула PHYSICS, abs 1e-8 |
| P06 | Michelson, зеркальный ΔL=λ/4 | перестановка светлого и тёмного, abs 1e-8 |
| P07 | Два различных направления в один детектор | incoherent sum; совмещённые mode — coherent sum |
| P08 | Открытый луч, η=.7, blocked arm | полная сумма исходов 1±1e-8; missing counts не исчезают |
| P09 | Цикл/слишком много путей, coincident surfaces, 2 источника | явная диагностика, нет валидного DAQ |
| P10 | Геометрическое изменение длины, λ, phase plate | аналитический относительный фазовый сдвиг |
| D01 | PRNG gold sequence, повторный run | одинаковые rows при одинаковых вводных |
| D02 | 10000 окон фиксированного N, p=.3 | mean, variance, covariance согласуются с multinomial (порог заранее: mean ±5 SE, variance/cov ±10% при N=100); fixed seed |
| D03 | Poisson λ=100, p=.3 | mean ±5 SE, variance ±10%, отсутствие отрицательных counts |
| D04 | Gaussian σ=5 over 10000 windows | mean residual ±5 SE; std ±5%; counts не меняются |
| D05 | scan/time endpoints, partial/cancel, limits | точное число строк, dt и bounds; нет изменения исходной сцены |
| D06 | TXT/CSV/JSON parity, numeric precision | одинаковые metadata и rows, np.genfromtxt/pandas читают |
| S01 | Save/load/save | эквивалентная модель и физические результаты |
| S02 | Malformed/oversized JSON, duplicate IDs, unknown version/type, bad R | безопасный отказ, старая сцена сохранена |
| S03 | Scene saved on Mac imported on Windows | geometry and outputs match, UTF-8 titles |
| U01 | Add/select/translate/rotate/duplicate/delete/undo | корректная история и пересчёт |
| U02 | Camera and layer toggle | same solve probabilities; inspector numeric edits match geometry |
| U03 | Preset → scan → export → import scene | E2E, файл реально скачан и прочитан |
| U04 | 1280×800, keyboard focus, 20 objects | нет перекрытий; ручной осмотр, responsive viewport |
| X01 | npm ci, typecheck, lint, test, build | всё зелёное на macOS и Windows |
| X02 | Offline localhost release, WebGL | без внешних запросов; real Mac + Windows manual |
CI план: матрица macos-latest, windows-latest, Node major из engines, npm ci, lint/typecheck/test/build. Установка Playwright chromium и e2e; отдельно фиксировать renderer/WebGL доступность. Не игнорировать сбои GPU тестов; при невозможности запуска блок ручной проверки остаётся открытым. Ручной тест провести на Chrome/Edge Windows и Chrome macOS; Safari как дополнительная проверка. Записать OS, архитектуру, браузер, GPU, разрешение, commit, дату, команды, статус. При релизе обязательны P0 и X01/02; остальные P1 явно deferred.
