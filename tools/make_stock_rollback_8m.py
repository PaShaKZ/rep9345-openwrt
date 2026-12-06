#!/usr/bin/env python3
"""Rebuild a *stock-firmware* image for an 8 MiB W25Q64FV from YOUR OWN dump of the
original 2 MiB chip (GD25Q16).

Why: WitUnit Boot on an 8 MiB chip loads the firmware package from 0x20000, while the
stock 2 MiB layout keeps it at 0x28000. Writing the plain 2 MiB dump into an 8 MiB chip
therefore does not boot. This script moves the vendor firmware package from 0x28000 to
0x20000 (everything below 0x20000, i.e. bootloader/SBI/ART/license, is unchanged):

    0x000000-0x020000  your dump [0x00000:0x20000]
    0x020000-0x1F0000  your dump [0x28000:0x1F8000]   (vendor 'Sp' firmware package)
    rest               0xFF

Usage: python3 make_stock_rollback_8m.py my_2MB_stock_dump.bin [-o stock_on_8M.bin]
(If you simply re-solder your original 2 MiB chip, write your dump to it unchanged instead.)
This was verified byte-for-byte against the author's own rollback image, but only with the
author's dump; treat it as best effort.
"""
import argparse, hashlib, sys

ap = argparse.ArgumentParser()
ap.add_argument('dump')
ap.add_argument('-o', '--output', default='rep9345_stock_on_8M_PRIVATE.bin')
a = ap.parse_args()
s = open(a.dump, 'rb').read()
if len(s) != 0x200000:
    sys.exit('expected a 2 MiB (2097152 byte) dump of the ORIGINAL chip, got %d bytes' % len(s))
if s[0x28000:0x28002] != b'Sp':
    sys.exit('no vendor "Sp" package at 0x28000: this does not look like a stock dump')
img = bytearray(b'\xff' * 0x800000)
img[:0x20000] = s[:0x20000]
img[0x20000:0x20000 + 0x1F8000 - 0x28000] = s[0x28000:0x1F8000]
open(a.output, 'wb').write(img)
print('wrote %s\nsha256 %s' % (a.output, hashlib.sha256(img).hexdigest()))
