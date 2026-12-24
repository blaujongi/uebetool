"""Ersatz für das Paket onnxruntime im Browser.

Leitet InferenceSession-Aufrufe an onnxruntime-web weiter. homr selbst bleibt unverändert.
"""
import os
import sys
import types

import numpy as np
import js
from pyodide.ffi import run_sync, to_js

_bridge = js.ortBridge
decoder_confidence = []


def _to_tensor(a):
    a = np.ascontiguousarray(a)
    return _bridge.tensor(str(a.dtype), to_js(a.reshape(-1)), to_js(list(a.shape)))


def _to_numpy(t):
    dims = [int(d) for d in _bridge.dims(t).to_py()]
    return np.asarray(_bridge.data(t).to_py()).reshape(dims)


class OrtValue:
    def __init__(self, tensor):
        self.tensor = tensor

    @staticmethod
    def ortvalue_from_numpy(a, *_):
        return OrtValue(_to_tensor(a))

    def numpy(self):
        return _to_numpy(self.tensor)


class _IOBinding:
    def __init__(self):
        self.inputs, self.outputs, self.results = {}, [], []

    def bind_cpu_input(self, name, a):
        self.inputs[name] = _to_tensor(a)

    def bind_ortvalue_input(self, name, v):
        self.inputs[name] = v.tensor

    def bind_output(self, name, *_):
        if name not in self.outputs:
            self.outputs.append(name)

    def get_outputs(self):
        return self.results


def _top(logits):
    x = logits.reshape(-1, logits.shape[-1])[-1].astype(np.float64)
    e = np.exp(x - x.max())
    return float(e.max() / e.sum())


class InferenceSession:
    def __init__(self, path, *_, **__):
        self.id = run_sync(_bridge.load(os.path.basename(path)))
        self.output_names = list(_bridge.outputNames(self.id).to_py())

    def io_binding(self):
        return _IOBinding()

    def get_providers(self):
        return ["CPUExecutionProvider"]

    def _run(self, feeds, names):
        res = run_sync(_bridge.run(self.id, to_js(list(feeds.keys())), to_js(list(feeds.values())), to_js(names)))
        return [res[i] for i in range(len(names))]

    def run_with_iobinding(self, iobinding):
        b = iobinding
        b.results = [OrtValue(t) for t in self._run(b.inputs, b.outputs)]
        if "rhythms" in b.inputs:
            decoder_confidence.append(tuple(_top(b.results[i].numpy()) for i in (0, 1, 2)))

    def run(self, names, inputs):
        names = names or self.output_names
        return [_to_numpy(t) for t in self._run({k: _to_tensor(v) for k, v in inputs.items()}, names)]


def install():
    m = types.ModuleType("onnxruntime")
    m.InferenceSession, m.OrtValue = InferenceSession, OrtValue
    m.get_available_providers = lambda: ["CPUExecutionProvider"]
    m.set_default_logger_severity = lambda *_: None
    sys.modules["onnxruntime"] = m

    # Titelerkennung und PDF-Import von homr werden im Browser nicht benötigt.
    t = types.ModuleType("homr.title_detection")

    class _NoTitle:
        def result(self, *_):
            return ""

    t.detect_title = lambda *_a, **_k: _NoTitle()
    t.download_ocr_weights = lambda *_: None
    sys.modules["homr.title_detection"] = t
    p = types.ModuleType("homr.pdf_utils")

    def _no_pdf(*_a, **_k):
        raise ValueError("PDF")

    p.render_pdf_to_image = _no_pdf
    sys.modules["homr.pdf_utils"] = p
    sys.modules.setdefault("requests", types.ModuleType("requests"))


def recognise(path):
    """Liest eine Seite. Ergebnis: (MusicXML, Liste mit Bildposition und Sicherheit je Zeichen)."""
    import json

    import homr.main as hm
    from homr.music_xml_generator import XmlGeneratorArguments
    from homr.transformer import decoder_inference as di

    if not hasattr(di.ScoreDecoder, "_orig_generate"):
        di.ScoreDecoder._orig_generate = di.ScoreDecoder.generate

        def generate(self, *a, **k):
            decoder_confidence.clear()
            symbols = di.ScoreDecoder._orig_generate(self, *a, **k)
            for s, c in zip(symbols, decoder_confidence):
                s.browser_confidence = c
            js.ortBridge.progress("staff")
            return symbols

        di.ScoreDecoder.generate = generate

    sizes = {
        "enable_debug": False, "enable_cache": False, "write_staff_positions": False,
        "read_staff_positions": False, "selected_staff": -1, "segnet_use_gpu": False,
        "transformer_use_gpu": False, "coreml_encoder": False, "title_detection": False,
    }
    import dataclasses

    fields = {f.name: f for f in dataclasses.fields(hm.ProcessingConfig)}
    args = {}
    for name, f in fields.items():
        if name in sizes:
            args[name] = sizes[name]
        else:
            args[name] = -1 if f.type in (int, "int") else False
    staffs, title = hm.read_page(path, hm.ProcessingConfig(**args))
    xml_path = hm.write_page(path, staffs, title, XmlGeneratorArguments(False, None, None), None)
    with open(xml_path, encoding="utf-8") as f:
        xml = f.read()
    info = []
    for si, staff in enumerate(staffs):
        for s in staff:
            c = getattr(s, "browser_confidence", None)
            if s.image_coordinates is not None and c is not None:
                x, y = s.image_coordinates
                info.append([si, round(float(x)), round(float(y)), s.rhythm, s.pitch, [round(v, 3) for v in c]])
    return json.dumps({"xml": xml, "symbols": info})
