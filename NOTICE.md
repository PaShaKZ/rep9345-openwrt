# Licensing, redistribution and source-code notice

## What this repository distributes

| Item | License / origin |
|---|---|
| `release/*.bin` (firmware-only image) | **Aggregate** of GPL-2.0 software (Linux 4.14.275 incl. OpenWrt patches, busybox, …), other free software from the unmodified OpenWrt 19.07.10 packages (hostapd/wpa_supplicant, dnsmasq, dropbear, uhttpd, netifd, procd, ubox, relayd, iw, musl, … each under its own licence, see the `LICENSE`/`PKG_LICENSE` fields of the OpenWrt package Makefiles) plus this project's files. |
| `kernel/patches/*.patch`, `kernel/config-*`, `kernel/dts/*` | Linux kernel changes: **GPL-2.0**. The DTS is `GPL-2.0-or-later OR MIT`. The ath9k AHB OF patch is derived from OpenWrt's mac80211 package patches (ISC/GPL-2.0, Qualcomm Atheros/ath9k authors). |
| `rootfs/overlay/*` (web UI, init scripts, sysctl) | **GPL-2.0** (this project) |
| `build/*`, `tools/*` | **GPL-2.0** (this project) |

The complete licence text is in [LICENSE](LICENSE). The licence choice for the project's own files was made by the project author; contributors keep their copyright.

## Corresponding source

* **Linux 4.14.275**: `linux-4.14.275.tar.xz` from kernel.org (sha256 in `build/versions.env`) + the OpenWrt 19.07.10 ath79 kernel patches (git tag `v19.07.10` of https://github.com/openwrt/openwrt, `target/linux/generic/{backport,pending,hack}-4.14`, `target/linux/ath79/{patches-4.14,files}`, `target/linux/generic/files`) + `kernel/patches/` + `kernel/config-4.14.275-rep9345` + `kernel/dts/`. `build/build.sh kernel` applies them in order.
* **Userspace**: all packages in the squashfs are the unmodified OpenWrt 19.07.10 binary packages (`rootfs/packages.manifest` lists the exact versions); their source is the OpenWrt 19.07.10 source tree/feeds and the upstream tarballs listed there (mirror: https://sources.openwrt.org/ and https://downloads.openwrt.org/releases/19.07.10/). The only modified files are in `rootfs/overlay/` (see `rootfs/delete.list` for removed files).
* **Toolchain**: OpenWrt 19.07.10 SDK for ath79/tiny (gcc 7.5.0, musl, binutils from the OpenWrt toolchain, `mips_24kc`).

### Written offer
For three years after the publication of a release, anyone who received the binary image may ask the maintainers (via an issue in this repository)
for a complete machine-readable copy of the corresponding source code of every GPL/LGPL-licensed component in it, for a charge no more than the cost of
physically performing the distribution (GPL-2.0 §3(b)).

## What is deliberately NOT included (and why)

* **WitUnit Boot (vendor bootloader, flash 0x000000–0x01C000), the SBI block (0x01C000) and the vendor `custom`/license block (0x01E000):** proprietary vendor code/data without a redistribution licence. Users keep their own copy from their own device; `tools/merge_stock.py` copies it from the user's dump.
* **ART calibration (0x01D000, copy at 0x7F0000):** per-device Wi-Fi calibration and MAC addresses.
* **Vendor stock firmware (`.spkg`, "Sp" package):** proprietary; the rollback tool rebuilds the image from the user's own dump instead.
* Nothing in the firmware image is derived from vendor firmware code. No binary blobs/firmware files are required by ath9k.

## Trademarks
ZUXIANG, WitUnit, TP-Link, COMFAST, Qualcomm, Atheros, OpenWrt and Linux are trademarks of their respective owners. This project is independent and not endorsed by any of them.
