# DAQ — формат v1
Все данные синтетические. DAQ использует только SolveResult(status=ok). Фиксация сцены, её истории/версии и конфигурации до запуска. Время t_i=i*dt_s — модельное, не wall-clock. Размер 2..100000 samples; dt_s>0, от 1 до 100000 фотонов на точку для фиксированного N, для лазера 0 < rateHz·dtS ≤ 100000 (допустимо дробное среднее), общий бюджет <=10^7 событий на run (Poisson: лимит ожидаемого числа и фактический cap с ошибкой, не обрезать молча). Экспорт только завершённой серии; при отмене можно сохранить partial с metadata.completed=false и фактическим n_rows.
## Режимы
time: фиксированные параметры, виден шум стационарного сигнала. scan: параметр start+(end-start)*i/(n-1), inclusive; target=elementId+phaseRad/wavelengthM (положение позже). Detector/readout columns (source_return для утверждённого идеального возвратного канала) в стабильном порядке ID, одинаковом на всех шагах. Пересчитывать сцену на каждой точке. Если статус отличается от ok, остановить запись с указанием индекса. Никаких подмен графика.
## Источник и шум
single_photon: N задан, для каждого фотона categorical, в том числе no click. laser: mean=rateHz*dtS, Poisson; можно реализовать проверенный генератор Poisson или точный эквивалент по независимым каналам с escaped/lost. Для шум-off экспорт ожидаемых дробных counts, пометить measurement_kind=expected, не выдавать за целые события. counts при shotNoise=true — целые >=0; при false — ожидаемые вещественные. signal = counts + N(0,electronicSigmaCounts²) при включённом электронном шуме, может быть отрицательным. Counts никогда не заменяются округлённым или clamped signal. Не учитывать невалидный результат. 
PRNG: детерминированный Mulberry32 (seed uint32, точный алгоритм и версия зафиксировать с golden sequence; использовать одинаковую последовательность обхода ID). Box-Muller для нормального шума, защитить log(0), выборка Poisson проверена тестами. Записать rng_version; одинаковая реализация/seed/scene/config дают те же наблюдения, timestamp записи не участвует в PRNG.
## Колонки и сериализация
Имена столбцов должны быть уникальны. Если два ID вида a и a_expected создают одноимённые колонки, измените один ID в инспекторе перед записью. Приложение не переименовывает каналы автоматически.
UTF-8 без BOM, LF, decimal dot, табы TXT, запятые CSV, строка header, без зависимой от locale записи. Пустые ячейки запрещены в числовых столбцах. time_s всегда; scan_value только в scan; по каждому детектору с ASCII ID: <id>_expected_counts, <id>_counts, <id>_signal. Дополнительно emitted_count (ожидаемое, если no shot), unregistered_count (включает escaped/lost, ожидаемое при no shot). При фиксированном N сумма count по детекторам и unregistered=N. Numeric roundtrip: достаточная точность, 15–17 значащих цифр. Индекс строки не нужен.
TXT: первая строка "# QuantumLab-DAQ v1", вторая "# metadata: " + компактный JSON одной строкой. Далее header без #, затем данные. NumPy: np.genfromtxt(..., delimiter="\t", names=True, skip_header=2). CSV: чистый CSV + обязательный скачиваемый/сохраняемый одинаковый basename.meta.json; читать pandas.read_csv. JSON: объект {metadata, columns, rows}, строки как числовые массивы; metadata по schemas/daq.schema.json. TXT содержит те же метаданные, CSV sidecar содержит только объект metadata. Все форматы хранят scene snapshot (в metadata.scene), seed, dt, mode, source mode, scan settings/units, rng, шумы, units по имени столбца, detector ids, n_rows, completed. Скриншот графика не заменяет экспорт. 
Пример examples/phase_scan.* — ручной аналитический эталон noise off, не измерение. Загружать: 
~~~python
import numpy as np
import matplotlib.pyplot as plt
a = np.genfromtxt("phase_scan.txt", delimiter="\t", names=True, skip_header=2)
plt.plot(a["scan_value"], a["d0_signal"], "o-", label="D0")
plt.xlabel("phase, rad")
plt.ylabel("counts")
plt.legend()
plt.show()
~~~
Проверки Python: FFT временного ряда с известной модуляцией (P1 time modulation; для P0 scan можно FFT по фазе), аппроксимация I=a+b cosφ+c sinφ, visibility=sqrt(b²+c²)/a при a>0, остатки, variance/mean; не путать физическую видность с амплитудой count.

## Воспроизводимость mulberry32-v1
В src/daq/random.ts генератор прибавляет 0x6d2b79f5 по модулю 2³² перед каждым перемешиванием. Эталонные первые шесть значений при seed 42 закреплены в D01. Каналы идут по возрастанию ASCII ID, незарегистрированные события замыкают распределение. Для лазера сначала разыгрывается число приходов по экспоненциальным интервалам. Затем каждое событие распределяется по каналам. Электроника использует второй поток с начальным состоянием seed XOR 0x80000000. Для каждого отсчёта берётся косинусная компонента Box–Muller. Изменение σ не меняет фотонные отсчёты.
