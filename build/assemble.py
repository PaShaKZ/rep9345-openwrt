#!/usr/bin/env python3
"""Assemble the firmware-only image for the ZUXIANG REP9345 (W25Q64FV, 8 MiB).

The output starts at flash offset 0x20000 (WitUnit Boot on an 8 MiB chip boots
a raw uImage from 0x20000) and ends at 0x7A0000:

  flash 0x020000  raw uImage (kernel + DTB, lzma)   [partition "kernel", 0x1A0000]
  flash 0x1C0000  squashfs root filesystem          [partition "rootfs"]
  flash 0x2F0000  empty, pre-formatted JFFS2 overlay (64 KiB erase blocks, one
                  JFFS2 cleanmarker per block) up to 0x7A0000 (rootfs_data)

Usage: assemble.py KERNEL.uImage ROOTFS.squashfs OUT.bin
"""
import hashlib, struct, sys, binascii

FW, RO, OVL_END, ER = 0x20000, 0x1C0000, 0x7A0000, 0x10000


def jffs2_crc(b):  # JFFS2 uses crc32 without the usual pre/post inversion
    return (binascii.crc32(b, 0xFFFFFFFF) ^ 0xFFFFFFFF) & 0xFFFFFFFF


def cleanmarker():
    hdr = struct.pack('>HHI', 0x1985, 0x2003, 12)  # magic, JFFS2_NODETYPE_CLEANMARKER, totlen
    return hdr + struct.pack('>I', jffs2_crc(hdr))


def main(kernel, rootfs, out):
    k = open(kernel, 'rb').read()
    r = open(rootfs, 'rb').read()
    assert k[:4] == b'\x27\x05\x19\x56', 'kernel is not a uImage'
    assert r[:4] == b'hsqs', 'rootfs is not a (little-endian) squashfs'
    assert FW + len(k) <= RO, 'kernel does not fit before the rootfs (%d bytes)' % len(k)
    m = ((RO + len(r) + ER - 1) // ER) * ER          # first 64 KiB boundary after the squashfs
    assert m < OVL_END - 4 * ER, 'rootfs too large'
    img = bytearray(b'\xff' * (OVL_END - FW))
    img[:len(k)] = k
    img[RO - FW:RO - FW + len(r)] = r
    cm = cleanmarker()
    for off in range(m, OVL_END, ER):
        img[off - FW:off - FW + len(cm)] = cm
    open(out, 'wb').write(img)
    print('%s\n  sha256 %s\n  uImage   %#08x-%#08x (%d bytes)\n  squashfs %#08x-%#08x (%d bytes)\n  jffs2    %#08x-%#08x (%d KiB empty, pre-formatted)'
          % (out, hashlib.sha256(img).hexdigest(), FW, FW + len(k), len(k), RO, RO + len(r), len(r), m, OVL_END, (OVL_END - m) // 1024))


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
