"""micro:bit V2, MicroPython. USB-powered visual control, no external pins.
Tilt the nonconductive cradle sideways. Slowly reverse to trigger a fading trail.
A advances a digit in display mode. B switches modes.
"""

from microbit import Image, accelerometer, button_a, button_b, display, sleep


def step(x, side, glow):
    next_side = 1 if x > 340 else -1 if x < -340 else side
    if next_side and side and next_side != side:
        glow = 18
    else:
        glow = max(0, glow - 1)
    return next_side, glow


def trail(side, glow):
    frame = Image(5, 5)
    for i in range(5):
        x = i if side < 0 else 4 - i
        for y in range(5):
            frame.set_pixel(x, y, max(0, min(9, (glow + 1) // 2 - i - 2 * abs(y - 2))))
    return frame


def run():
    side = glow = digit = 0
    numeric = False
    while True:
        if button_b.was_pressed():
            numeric = not numeric
            side = glow = 0
        if button_a.was_pressed() and numeric:
            digit = (digit + 1) % 10
        if numeric:
            display.show(str(digit))
        else:
            side, glow = step(accelerometer.get_x(), side, glow)
            display.show(trail(side, glow))
        sleep(50)


if __name__ == "__main__":
    run()
