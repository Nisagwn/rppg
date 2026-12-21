#!/usr/bin/env python
"""Ekran görüntüleri için sabit 84 BPM'lik sentetik yüz videosu (y4m, ~140 MB; depoya eklenmez).

    python scripts/uygulama_ekranlari.py yuz.y4m      # sonra: node scripts/uygulama_ekranlari.mjs yuz.y4m
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from rppg.synthetic import make_scenario  # noqa: E402
from validate_mobile import write_y4m  # noqa: E402

if __name__ == "__main__":
    v = make_scenario("ideal", hr_start=84, hr_end=84, hr_wiggle=0, duration=40)
    write_y4m(sys.argv[1], list(v.frames()))
