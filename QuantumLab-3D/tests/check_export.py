"""Run after Playwright U03 with the Python NumPy and pandas packages."""
from pathlib import Path
import json

import numpy as np
import pandas as pd

files = list(Path("test-results").glob("*/quantumlab-42.txt"))
assert len(files) == 1, "Run U03 before checking the downloaded files"
txt = files[0]
data = json.loads(txt.with_suffix(".json").read_text(encoding="utf-8"))
meta = json.loads(txt.with_suffix(".meta.json").read_text(encoding="utf-8"))
assert meta == data["metadata"] and meta["completed"] and meta["synthetic"]
assert json.loads(txt.read_text(encoding="utf-8").splitlines()[1].removeprefix("# metadata: ")) == meta
table = np.genfromtxt(txt, delimiter="\t", names=True, skip_header=2, encoding="utf-8")
frame = pd.read_csv(txt.with_suffix(".csv"), float_precision="round_trip")
assert list(table.dtype.names) == list(frame.columns) == data["columns"]
np.testing.assert_array_equal(frame.to_numpy(), data["rows"])
for name in frame.columns:
    np.testing.assert_array_equal(table[name], frame[name])
np.testing.assert_allclose(table["d0_counts"], [0, 500, 1000, 500, 0], atol=1e-5)
print(f"D06 OK: {len(frame)} rows, {len(frame.columns)} columns")
