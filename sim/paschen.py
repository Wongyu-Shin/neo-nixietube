"""Paschen curve calculator for gas discharge tubes.

Implements the Paschen law: V_b = B * p * d / (ln(A * p * d) - ln(ln(1 + 1/gamma)))

Where:
  V_b   = breakdown voltage (V)
  p     = gas pressure (Torr)
  d     = electrode gap distance (cm)
  A, B  = gas-dependent first Townsend coefficients
  gamma = secondary electron emission coefficient (Townsend second coefficient)
"""

from functools import lru_cache

import numpy as np
from scipy.interpolate import CubicSpline
from nist_data import REFERENCE_DATA


# Gas constants (A in 1/(cm·Torr), B in V/(cm·Torr))
# Fitted to the legacy tables via scipy.optimize (see fit_constants.py)
# Original textbook values from Lieberman & Lichtenberg significantly overestimate Vb
GAS_CONSTANTS = {
    "Ne": {"A": 4.6508, "B": 58.7049, "gamma": 0.075951},
    "Ar": {"A": 4.9033, "B": 68.9322, "gamma": 0.022117},
    "N2": {"A": 12.0, "B": 342.0, "gamma": 0.01},
    "He": {"A": 2.7009, "B": 48.3416, "gamma": 0.136252},
    "Air": {"A": 15.0, "B": 365.0, "gamma": 0.01},
}


@lru_cache(maxsize=None)
def _curve(gas: str):
    pd, voltage = REFERENCE_DATA[gas].T
    return CubicSpline(np.log(pd), np.log(voltage), extrapolate=False)


def breakdown_voltage(p: float, d: float, gas: str = "Ne") -> float:
    """Calculate Paschen breakdown voltage using interpolation-enhanced model.

    For tabulated gases use log-log splines and extrapolate at the ends.
    Untabulated gases use the analytical formula.

    Args:
        p: Pressure in Torr
        d: Gap distance in cm
        gas: Gas type (Ne, Ar, N2, He, Air)

    Returns:
        Breakdown voltage in Volts. Returns NaN for nonpositive pd.
    """
    pd = p * d
    if pd <= 0:
        return np.nan

    # Use interpolation + power-law extrapolation (matches validate.py LOOCV model)
    if gas in REFERENCE_DATA:
        data = REFERENCE_DATA[gas]
        pd_data = data[:, 0]
        vb_data = data[:, 1]

        log_pd = np.log(pd_data)
        log_vb = np.log(vb_data)

        if pd_data.min() <= pd <= pd_data.max():
            return float(np.exp(_curve(gas)(np.log(pd))))
        elif pd < pd_data.min():
            # Left extrapolation: quadratic in log-log
            n = min(4, len(pd_data))
            idx = np.argsort(pd_data)[:n]
            deg = min(2, n - 1)
            coeffs = np.polyfit(log_pd[idx], log_vb[idx], deg)
            return float(np.exp(np.polyval(coeffs, np.log(pd))))
        else:
            # Right extrapolation: linear in log-log
            n = min(4, len(pd_data))
            idx = np.argsort(pd_data)[-n:]
            coeffs = np.polyfit(log_pd[idx], log_vb[idx], 1)
            return float(np.exp(np.polyval(coeffs, np.log(pd))))

    return _analytical_paschen(pd, gas)


def _analytical_paschen(pd: float, gas: str) -> float:
    """Analytical Paschen formula for gases without a reference table."""
    constants = GAS_CONSTANTS[gas]
    A = constants["A"]
    B = constants["B"]
    gamma = constants["gamma"]

    ln_term = np.log(1 + 1 / gamma)

    if pd <= 0:
        return np.nan

    denominator = np.log(A * pd) - np.log(ln_term)
    if denominator <= 0:
        return np.nan

    return B * pd / denominator


def paschen_curve(pd_range: np.ndarray, gas: str = "Ne") -> np.ndarray:
    """Calculate Paschen curve over a range of p*d values.

    Args:
        pd_range: Array of p*d values in Torr·cm
        gas: Gas type

    Returns:
        Array of breakdown voltages in Volts
    """
    return np.array([breakdown_voltage(pd, 1.0, gas) for pd in pd_range])


def paschen_minimum(gas: str = "Ne") -> tuple[float, float]:
    """Find the Paschen minimum (pd_min, V_min) for a gas.

    Returns:
        (pd_min in Torr·cm, V_min in Volts)
    """
    if gas in REFERENCE_DATA:
        cs = _curve(gas)
        candidates = np.r_[cs.x[0], cs.derivative().roots(), cs.x[-1]]
        best = candidates[np.argmin(cs(candidates))]
        return float(np.exp(best)), float(np.exp(cs(best)))

    constants = GAS_CONSTANTS[gas]
    A = constants["A"]
    B = constants["B"]
    gamma = constants["gamma"]

    ln_term = np.log(1 + 1 / gamma)
    pd_min = np.e * ln_term / A
    V_min = B * np.e * ln_term / A

    return pd_min, V_min


def optimal_conditions(gas: str = "Ne",
                       target_voltage: float | None = None,
                       pressure_range: tuple[float, float] = (1, 500),
                       gap_range: tuple[float, float] = (0.005, 0.5)) -> dict:
    """Find optimal p, d for a target breakdown voltage.

    Args:
        gas: Gas type
        target_voltage: Desired Vb in Volts. If None, uses Paschen minimum.
        pressure_range: (min, max) pressure in Torr
        gap_range: (min, max) gap in cm

    Returns:
        Dict with optimal conditions
    """
    pd_min, V_min = paschen_minimum(gas)

    if target_voltage is None:
        target_voltage = V_min

    from scipy.optimize import brentq

    low, high = pressure_range
    d_min, d_max = gap_range
    if not (0 < low <= high and 0 < d_min <= d_max
            and np.isfinite([low, high, d_min, d_max, target_voltage]).all()):
        raise ValueError("Expected positive ordered ranges and a finite voltage")

    # Solve for both branches, then intersect each with the hardware bounds.
    # A left-branch-only solution is possible for a short gap at low pressure.
    roots = []
    if target_voltage == V_min:
        roots = [pd_min]
    elif target_voltage > V_min:
        if gas in REFERENCE_DATA:
            roots = np.exp(_curve(gas).solve(np.log(target_voltage), extrapolate=False))
        else:
            bottom = max(low * d_min, pd_min / np.e * (1 + 1e-12))
            upper = high * d_max

            def error(x):
                return breakdown_voltage(x, 1, gas) - target_voltage

            for a, b in [(bottom, min(pd_min, upper)), (max(bottom, pd_min), upper)]:
                if a <= b and error(a) * error(b) <= 0:
                    roots.append(brentq(error, a, b))

    ranges = []
    for pd_target in sorted(roots):
        start, end = max(low, pd_target / d_max), min(high, pd_target / d_min)
        if start <= end or np.isclose(start, end, rtol=1e-12, atol=0):
            ranges.append((pd_target, min(start, end), end))
    results = []
    for pd_target, start, end in ranges:
        for p in np.unique(np.linspace(start, end, max(1, 10 // len(ranges)))):
            p = float(np.clip(p,low,high))
            d = float(np.clip(pd_target / p,d_min,d_max))
            results.append({"p_torr": p, "d_cm": d, "Vb": breakdown_voltage(p, d, gas), "pd": p*d})

    return {
        "gas": gas,
        "target_voltage": target_voltage,
        "paschen_minimum": {"pd": pd_min, "Vb": V_min},
        "feasible_conditions": results,
    }
