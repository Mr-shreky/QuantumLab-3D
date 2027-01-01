# Архитектура
## Технологии
React + TypeScript strict + Vite; Three.js (React Three Fiber допустим после оценки, не дублировать две сцены), Vitest, Playwright для chromium, ESLint; npm lockfile. KaTeX/графики только если полезно и доступны offline; простой canvas/SVG график достаточно. Node LTS одинаковой major на двух машинах. Версии выбрать на bootstrap, закрепить package-lock и engines. Не добавлять пакет ради тривиальной функции.
## Данные и зависимости
UI -> store/command history -> immutable SceneDocument -> physics.trace+solve -> SolveResult -> view/DAQ.
DAQ -> snapshot сцены + config -> solver -> PRNG/measurement -> dataset -> graph/export.
Storage валидирует SceneDocument, не выполняет код. Scene rendering получает данные через store, без физических вычислений. Общий contracts слой не зависит от React/Three.js. UI отвечает за преобразование единиц на границе. Browser adapters владеют скачиванием Blob, чтением File и autosave.
## Модули и владелец
- src/contracts/ — архитектор: versioned interfaces, IDs, единицы, validation primitives.
- src/physics/ — physicist: complex, geometry intersections, tracing, modal sum, probabilities, аналитические тесты.
- src/scene/ — graphics: optical breadboard, original meshes, camera, picking, gizmos, hit visuals.
- src/ui/ — frontend: inspector, toolbar, DAQ settings/plots, diagnostics, shortcuts; src/state/ (архитектор + согласованные команды).
- src/daq/ — data_scientist: sampling, PRNG, serialisation, streaming/batch worker; не собственная физика.
- src/storage/ — архитектор: schema validation, safe import/export, versioning.
- src/presets/ — physicist предлагает параметры, архитектор интегрирует после тестов.
- tests/unit/, tests/integration/, tests/e2e/ — qa; tests/fixtures/ общие только по согласованию.
- docs/ и package* — интегратор.
## Контракты (проект соглашения, не код)
SceneDocument v1 по schemas/scene.schema.json. Position — [x,y,z] м, rotationRad — Euler XYZ с явно зафиксированным порядком Three.js Euler XYZ (intrinsic), normal local +Z, source/detector local +Z (детектор принимает луч, направленный против normal). Преобразование матриц в физике независимо от renderer, сверить тестом.
SolverOptions: maxInteractions=32, maxPaths=4096, positionToleranceM=1e-7, angularToleranceRad=1e-5; толерансы для численных совпадений, не физический overlap. Порог самопересечения относится к поискy столкновений, не к оптической длине.
TraceSegment: pathId, fromM, toM, wavelengthM, amp complex, depth, sourceId, elementId, portId.
PathContribution: detectorId, modeId (source coherence group, wavelength, position/direction), opticalLengthM, amplitude Complex, elementIds. TerminalOutcome: detection, unregistered, escaped; probability, diagnostic. SolveResult: status(ok/unsupported/truncated/invalid), segments, contributions, detector/ideal readout probabilities (map ID; source_return зарезервирован для подтверждённого Michelson readout), unregistered probability, diagnostics, revision. Для нескольких независимых источников P0 выдаёт ошибку unsupported, не суммирует нормы сверх 1.
DAQConfig: mode(time/scan), nSamples, dtS, seed uint32, source emission mode, photonsPerSample или rateHz из сцены, noise options, optional scan target ID+param+start/end. Generate(record): Dataset v1 из DATA_FORMAT. Revision и snapshot неизменны на протяжении записи; изменённая сцена не меняет текущий эксперимент.
## Принципы
Geometry — физические конечные апертуры элементов, renderer использует те же размеры. Валидация параметров и сцен до трассировки; ошибки структурированы. Сложные сцены рассчитывать в worker или пакетами после проверки простого sync ядра. Не округлять фазу для вычисления, не считать длину по визуальному смещению луча. Прекратить при превышении лимитов; invalid/truncated не экспортировать как валидные измерения. GPU материалы только для изображения.
При импорте: parse (лимит) -> структурная схема -> семантическая проверка -> атомарная замена store -> solve. Запрещены auto-eval/HTML/assets по URL. Если файл новой версии, отказ с понятным сообщением.
## Запуск и CI
Bootstrap создаёт package.json со scripts dev, build, preview, lint, typecheck, test (одноразовый), test:e2e. Обязательный CI macOS/Windows с npm ci и проверками; E2E Chromium с указанием программного GPU при необходимости и честным skip на недоступном WebGL. Ручной GPU-тест отдельно. Отложить desktop packaging.
