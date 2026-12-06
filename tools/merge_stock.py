#!/usr/bin/env python3
"""Build a flashable 8 MiB (W25Q64FV) image for the ZUXIANG REP9345 from

  * the firmware-only image in release/ (flash offset 0x20000 .. 0x7A0000), and
  * YOUR OWN stock flash dump (bootloader, SBI, ART calibration + MAC, license).

The vendor bootloader and the device-unique data (Wi-Fi calibration, MAC
addresses, license/uid/signature) are NOT distributed with this project. They
are copied from your dump:

    0x000000-0x020000   from your dump  (u-boot, SBI, ART/CAL @0x1D000, custom/license @0x1E000)
    0x020000-0x7A0000   from the firmware-only image (kernel, squashfs, empty jffs2 overlay)
    0x7A0000-0x7F0000   0xFF
    0x7F0000-0x800000   from your dump: 4 KiB ART/CAL copy (0x1D000..0x1E000), rest 0xFF

Usage:
    python3 merge_stock.py my_stock_dump.bin
    python3 merge_stock.py my_stock_dump.bin -f ../release/<fw>.bin -o merged_8M.bin

The dump may be of the original 2 MiB chip or of an 8 MiB chip (any size
>= 128 KiB); only its first 128 KiB are used. Never publish the merged image.
"""
import argparse, glob, hashlib, os, sys

FW_BASE, FW_END = 0x20000, 0x7A0000
ART, ART_LEN = 0x1D000, 0x1000
ART2 = 0x7F0000
FLASH = 0x800000
HEAD = 0x20000


def die(msg):
    sys.exit('ERROR: ' + msg)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('stock', help='your own full dump of the original flash (read with CH341A)')
    ap.add_argument('-f', '--firmware', help='firmware-only image (default: newest *fw-only* in ../release)')
    ap.add_argument('-o', '--output', default='rep9345_openwrt_8M_MERGED_PRIVATE.bin')
    ap.add_argument('--force', action='store_true', help='continue after failed sanity checks (not recommended)')
    a = ap.parse_args()

    fw_path = a.firmware
    if not fw_path:
        here = os.path.dirname(os.path.abspath(__file__))
        c = sorted(glob.glob(os.path.join(here, '..', 'release', '*fw-only*.bin')))
        if not c:
            die('no firmware-only image found, pass -f')
        fw_path = c[-1]
    fw = open(fw_path, 'rb').read()
    if len(fw) != FW_END - FW_BASE:
        die('firmware-only image must be %#x bytes, got %#x' % (FW_END - FW_BASE, len(fw)))
    if fw[:4] != b'\x27\x05\x19\x56':
        die('firmware image does not start with a uImage header')

    stock = open(a.stock, 'rb').read()
    if len(stock) < HEAD:
        die('stock dump is too small (%d bytes)' % len(stock))
    head = stock[:HEAD]
    art = stock[ART:ART + ART_LEN]

    problems = []
    if head.count(0xFF) == len(head) or head.count(0) == len(head):
        problems.append('first 128 KiB of the dump are blank (all 0xFF/0x00)')
    if art.count(0xFF) == len(art) or art.count(0) == len(art):
        problems.append('ART area (0x1D000) is blank: the Wi-Fi calibration is missing')
    mac = art[0x202:0x208]
    if mac in (b'\xff' * 6, b'\x00' * 6) or mac[0] & 1:
        problems.append('no valid unicast MAC at ART+0x202')
    if b'REP9345' not in stock[0x1C000:0x1D000]:
        problems.append('SBI (0x1C000) does not mention REP9345: dump from another board?')
    if stock[0x20000:0x20004] == b'\x27\x05\x19\x56' and len(stock) >= 0x7A0000:
        print('note: the dump seems to already contain an OpenWrt kernel at 0x20000 (fine)')
    if problems:
        print('Sanity check problems:')
        for p in problems:
            print('  -', p)
        if not a.force:
            die('refusing to build; fix the dump or use --force if you really know what you are doing')

    img = bytearray(b'\xff' * FLASH)
    img[:HEAD] = head
    img[FW_BASE:FW_END] = fw
    img[ART2:ART2 + ART_LEN] = art
    open(a.output, 'wb').write(img)
    print('wrote %s (%d bytes)' % (a.output, len(img)))
    print('sha256 %s' % hashlib.sha256(img).hexdigest())
    print('This file contains YOUR device-unique data (calibration, MAC, license). Do not share it.')


if __name__ == '__main__':
    main()
