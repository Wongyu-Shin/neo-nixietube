"""Real scale of the two mirrored plates. No metal is in the reading gap."""


def make(api):
    view = api.view
    mask = api.surface(
        "Grounded nickel", (0.13, 0.16, 0.195), 0.83, 0.30, grain=0.00049
    )
    cu = api.surface("Raised copper", (0.93, 0.424, 0.185), 0.98, 0.242, grain=0.00065)
    shield = api.surface("Backplane", (0.295, 0.330, 0.37), 0.87, 0.326, grain=0.00051)
    glass = api.surface("Polished glass", (0.99, 0.997, 1.0), 0, 0.007, 1.482)
    cream = api.surface("Ceramic edge", (0.63, 0.63, 0.595), 0, 0.31, grain=0.001)
    for name, g, v, f in api.cad("mirror"):
        if view == "macro" and g in ("upper", "upperguard", "window", "lid", "case"):
            continue
        material = (
            cu
            if g in ("lower", "upper")
            else mask
            if g.endswith("guard")
            else glass
            if g in ("floor", "window")
            else cream
            if g == "rail"
            else shield
        )
        edge = 0.003 if g not in ("rail", "floor", "window") else 0.065
        o = api.mesh(name, v, f, material, g, edge)
        if view not in ("open", "glb") and g in ("floor", "window"):
            o.location.z = 0.002
        if view == "open":
            o.location.z = {
                "case": -9,
                "floor": 0,
                "lower": -4,
                "lowerguard": -4,
                "upper": 5,
                "upperguard": 5,
                "window": 7.5,
                "lid": 10,
            }.get(g, 0.0)
            if g == "rail":
                o.location.x = 2.5 * (-1 if name.endswith("1") else 1)
        if view == "front" and g in ("case", "lid"):
            o.hide_render = True
        if view == "front" and g in ("upper", "upperguard", "window"):
            o.location.z += 6.5
            o.location.y = 5.0
    if view == "glb":
        return
    api.studio()
    if view == "front":
        api.panel((47, 84, 69), 49, 35, 15800, (0.93, 0.95, 1.0))
    if view == "macro":
        api.panel((-19, -31, 68), 49, 38, 7100, (0.93, 0.96, 1.0))
    if view == "open":
        api.panel((-47, 87, 65), 62, 34, 18300, (0.93, 0.96, 1.0))
    api.panel((-7, 14, 19), 28, 3, 1000, (1, 0.91, 0.82))
    api.panel((8, -33, 6), 4, 17, 800, (0.65, 0.83, 1))
    if view == "open":
        api.camera((49, -116, 62), (0, 0, 0), 40, 1.43)
    elif view == "front":
        api.camera((-48, -81, 71), (0, 1.6, 3.6), 35, 1.46)
    elif view == "macro":
        api.camera((19, 40, 68), (0.5, 7.65, -1), 10.2, 1.54)
    elif view == "side":
        api.camera((-18, -75, 8), (0, 0, 0), 16, 2.68)
    else:
        raise ValueError(view)
