# Flash layout (W25Q64FV, 8 MiB, JEDEC ef4017)

WitUnit Boot 1.3.13 on an 8 MiB chip boots a **raw uImage from 0x20000**. The layout used by this
firmware (`kernel/dts/tp9343_zuxiang_rep9345-v1-8m-at20000.dts`):

| Offset | End | Size | MTD name | Content | In this repo? |
|---|---|---|---|---|---|
| 0x000000 | 0x01C000 | 112 KiB | `u-boot` | WitUnit Boot (vendor, proprietary) | **no** – keep your own |
| 0x01C000 | 0x01D000 | 4 KiB | `sbi` | vendor board info block (`REP9345 v1.0/...`) | **no** – keep your own |
| 0x01D000 | 0x020000 | 12 KiB | `art` | Wi-Fi calibration (ath9k EEPROM @ +0x200, MAC @ +0x202) and, from 0x1E000, vendor `custom`/license data with a device uid and signature | **no** – unique per device |
| 0x020000 | 0x1C0000 | 1.625 MiB | `kernel` | raw uImage: lzma(Linux 4.14.275 + DTB) | yes |
| 0x1C0000 | 0x2EC36E | 1.17 MiB | `rootfs` | squashfs (xz, 256 KiB blocks), read-only root | yes |
| ~0x2F0000 | 0x7A0000 | 4800 KiB | `rootfs_data` | JFFS2 overlay (settings). Shipped empty but pre-formatted: one JFFS2 cleanmarker per 64 KiB erase block | yes |
| 0x7A0000 | 0x7F0000 | 320 KiB | `witunit-tail` | WitUnit elog/config/config2/custom/DTB slots – left at 0xFF | (blank) |
| 0x7F0000 | 0x800000 | 64 KiB | `art2` | second copy of the 4 KiB ART/CAL block (0x1D000..0x1E000), rest 0xFF | **no** – copied from your dump |

`rootfs` and `rootfs_data` are one DTS partition (0x1C0000..0x7A0000); OpenWrt's `mtd` parser splits
the JFFS2 part off after the squashfs (next 64 KiB boundary).

## What the files in `release/` contain

`release/rep9345_openwrt19.07.10_tiny8_fw-only_at0x20000.bin` is exactly the flash range
**0x020000..0x7A0000** (7 864 320 bytes): kernel, squashfs, pre-formatted empty overlay.
It contains no bootloader and no device-unique data.

`tools/merge_stock.py` (or `.ps1` / `.sh`) builds the full 8 MiB image:

```
0x000000-0x020000   copied from YOUR stock dump (u-boot, SBI, ART/CAL, license)
0x020000-0x7A0000   firmware-only image
0x7A0000-0x7F0000   0xFF
0x7F0000-0x800000   4 KiB ART copy from YOUR dump (0x1D000), rest 0xFF
```

The author's tested full image (`a98fcb1a…`) is bit-identical to what `merge_stock.py` produces from
the author's own dump – that is how the merge was verified.

## Rollback image for an 8 MiB chip

`tools/make_stock_rollback_8m.py` moves the vendor firmware package from 0x28000 (2 MiB layout) to
0x20000 so that the original firmware boots on an 8 MiB chip. See the README.
