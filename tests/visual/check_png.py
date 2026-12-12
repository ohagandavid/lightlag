#!/usr/bin/env python3
"""Checks a scenario screenshot without a human looking at it.

PASS needs: the green success marker in the bottom-right corner, no red
error banner along the top, and an image that isn't blank. Standard library
only (zlib PNG decoding), so it runs on a bare Debian install.
Usage: check_png.py FILE.png   -> prints 'PASS ...' or 'FAIL reason', exit 0/1
"""
import struct, sys, zlib


def decode(path):
    data = open(path, 'rb').read()
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('not a PNG')
    pos, idat, w = 8, b'', None
    while pos < len(data):
        ln, typ = struct.unpack('>I4s', data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + ln]
        if typ == b'IHDR':
            w, h, depth, ctype, _, _, interlace = struct.unpack('>IIBBBBB', body)
            if depth != 8 or ctype not in (2, 6) or interlace:
                raise ValueError(f'unsupported PNG format depth={depth} type={ctype}')
            bpp = 3 if ctype == 2 else 4
        elif typ == b'IDAT':
            idat += body
        pos += 12 + ln
    raw, stride = zlib.decompress(idat), w * bpp
    rows, prev = [], bytearray(stride)
    for y in range(h):
        f, line = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b, c = prev[i], prev[i - bpp] if i >= bpp else 0
            if f == 1: line[i] = (line[i] + a) & 255
            elif f == 2: line[i] = (line[i] + b) & 255
            elif f == 3: line[i] = (line[i] + (a + b) // 2) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line); prev = line
    px = lambda x, y: tuple(rows[y][x * bpp:x * bpp + 3])
    return w, h, px


def check(path):
    try:
        w, h, px = decode(path)
    except Exception as e:  # missing, truncated or odd file
        return False, f'unreadable screenshot ({e})'
    red = sum(1 for x in range(0, w, max(1, w // 40)) if px(x, 4) == (255, 0, 0))
    if red > 30:
        return False, 'red error banner: the scenario threw (see the screenshot)'
    if px(w - 4, h - 4) != (0, 255, 0):
        return False, f'no success marker (got {px(w - 4, h - 4)}): page did not finish loading'
    colours, lum = set(), []
    for y in range(0, h, 12):
        for x in range(0, w, 12):
            c = px(x, y); colours.add(c); lum.append(sum(c) / 3)
    mean = sum(lum) / len(lum)
    var = sum((v - mean) ** 2 for v in lum) / len(lum)
    if len(colours) < 25 or var < 4:
        return False, f'looks blank ({len(colours)} colours, variance {var:.1f})'
    return True, f'{w}x{h}, {len(colours)} colours'


if __name__ == '__main__':
    ok, why = check(sys.argv[1])
    print(('PASS ' if ok else 'FAIL ') + why)
    sys.exit(0 if ok else 1)
