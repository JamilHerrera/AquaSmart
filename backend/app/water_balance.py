"""Bounded synthetic interval balance; not a certified hydraulic model."""
import math


def balance_interval(level_percent, capacity_m3, requested_inlet, requested_outlet, elapsed_seconds):
    """Return level and available mean rates in L/min; no API or rule changes."""
    values = (level_percent, capacity_m3, requested_inlet, requested_outlet, elapsed_seconds)
    if not all(math.isfinite(value) for value in values) or capacity_m3 <= 0:
        raise ValueError("Invalid synthetic water balance")
    capacity = capacity_m3 * 1000
    stored = min(100, max(0, level_percent)) / 100 * capacity
    inlet, outlet = max(0, requested_inlet), max(0, requested_outlet)
    minutes = max(0, elapsed_seconds) / 60
    if minutes:
        outlet = min(outlet, inlet + stored / minutes)
        inlet = min(inlet, outlet + (capacity - stored) / minutes)
        stored = min(capacity, max(0, stored + (inlet - outlet) * minutes))
    else:
        if stored == 0:
            outlet = min(outlet, inlet)
        if stored == capacity:
            inlet = min(inlet, outlet)
    return stored / capacity * 100, inlet, outlet
