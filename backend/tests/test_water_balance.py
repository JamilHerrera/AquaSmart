import math
import pytest
from app.water_balance import balance_interval


@pytest.mark.parametrize("level", [0, 15, 50, 65, 100])
@pytest.mark.parametrize("seconds", [0, 2, 3600, 200000])
def test_interval_bounds_and_mass_conservation(level, seconds):
    result, inlet, outlet = balance_interval(level, 50, 12, 32, seconds)
    assert 0 <= result <= 100
    assert 0 <= inlet <= 12 and 0 <= outlet <= 32
    assert math.isclose(result / 100 * 50000, level / 100 * 50000 + (inlet-outlet)*seconds/60, abs_tol=1e-8)


def test_empty_tank_does_not_publish_unavailable_demand():
    level, inlet, outlet = balance_interval(0, 50, 12, 32, 2)
    assert level == 0 and inlet == outlet == 12
    assert balance_interval(0, 50, 0, 32, 2) == (0, 0, 0)


def test_full_tank_limits_accepted_inlet_without_inventing_overflow():
    assert balance_interval(100, 50, 12, 10, 2) == (100, 10, 10)


def test_small_positive_level_can_supply_flow_even_if_ui_rounds_to_zero():
    level, inlet, outlet = balance_interval(.04, 50, 12, 32, 2)
    assert 0 < level < .04 and inlet == 12 and outlet == 32


@pytest.mark.parametrize("capacity", [0, -1, float("nan"), float("inf")])
def test_invalid_capacity_is_rejected(capacity):
    with pytest.raises(ValueError):
        balance_interval(50, capacity, 12, 10, 2)
