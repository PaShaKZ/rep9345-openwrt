# OpenWrt-based firmware for the ZUXIANG REP9345 Wi-Fi repeater (TP9343 / AR9561, 16 MB RAM)

*Русская версия: [README_RU.md](README_RU.md)*

A small, fast-booting firmware for the cheap **ZUXIANG REP9345** (WitUnit-based, "TP9345"/TP9343-class)
2.4 GHz 300 Mbit/s repeater/AP. It is built from **OpenWrt 19.07.10** (Linux **4.14.275**) with a
kernel tuned for 16 MB of RAM and a lightweight **custom web UI** instead of LuCI.

> **Status:** build **tiny8**, verified working by the author on one unit. Use at your own risk – read the
> [disclaimer](#disclaimer) and back up your flash first.

## Hardware

| | |
|---|---|
| SoC | Qualcomm Atheros **TP9343 / QCA956x** class, MIPS 24Kc (marked "TP9345"; Linux detects `QCA956x - Dragonfly`) |
| Wi-Fi | AR9561 (2.4 GHz, 2x2 802.11n, ath9k) |
| Switch | AR8229 (`eth0` = GMII to the switch, **port 1 gigabit link**; `eth1` = MII PHY, **port 2 is 100 Mbit max**) |
| RAM | 16 MB on package (the kernel manages ≈ 11 MB) |
| Flash | stock: 2 MB GD25Q16. **This firmware needs an 8 MB W25Q64FV (JEDEC `ef4017`)** – the chip has to be swapped |
| Bootloader | vendor **WitUnit Boot 1.3.13** (kept; not distributed here) |
| UART | 115200 8N1 on the board's console pads |

> The firmware does **not** fit the stock 2 MB chip. On an 8 MB chip WitUnit Boot loads a raw uImage from
> flash offset `0x20000`; that is what this firmware uses. See [docs/flash-layout.md](docs/flash-layout.md).

## What you get

* OpenWrt 19.07.10 userspace (busybox, netifd, dropbear, uhttpd, dnsmasq, hostapd/wpa_supplicant (`wpad-mini`), relayd, iw), Linux 4.14.275 with **ath9k and mac80211 built into the kernel**.
* Only one loadable module (`gpio-button-hotplug`); no netfilter/NAT, no IPv6, no PCI, no initramfs: only what a bridged AP/repeater needs.
* A small **web UI** (vanilla JS, no dependencies, **Russian-language**) served by uhttpd, backend in POSIX shell
  (`/www/cgi-bin/api`, rpcd session login). Pages: status, operating mode, wireless (AP) settings,
  "connect to network" (scan + join an upstream), network, system (hostname, time zone, NTP, ping watchdog,
  scheduled reboot, admin password), maintenance (settings backup/restore, Wi-Fi restart, reboot, factory reset, syslog).
* Boot to a working network in ≈ 24 s (first boot a bit longer: SSH host key generation).

### Supported modes

| Mode | Status |
|---|---|
| **Access point (AP)** – wired uplink, Wi-Fi to clients, everything in one bridge | works, tested |
| **Repeater** – join an upstream Wi-Fi and re-share it (relayd bridge, one subnet) | works, tested |
| Client bridge, WDS bridge | present in the UI, **not tested** |
| Router, WISP | **removed**: the image has no NAT and no firewall |

### Defaults

| | |
|---|---|
| LAN IP | **192.168.1.10/24**, gateway and DNS **192.168.1.5**, DHCP server **off** (set a static IP on your PC in 192.168.1.0/24) |
| Wi-Fi | SSID **REP9345**, WPA2-PSK key **12345678**, channel 1, HT20, TX power 20 dBm |
| Web UI | `http://192.168.1.10/` – password **admin** |
| SSH | `root` / **admin** (dropbear) |
| Time zone | Asia/Almaty (UTC+5), changeable in *System* |

**Change the password and the Wi-Fi key right after the first login.** There is no firewall and no HTTPS.

## Measured performance (author's unit, informal)

* Wi-Fi to the internet through the upstream: **≈ 80 Mbit/s down / 15 Mbit/s up**.
* Wired file copy (1 GB) through **port 2 (100 Mbit)**: **6.6 MB/s**. A Wi-Fi copy gave 2.5 MB/s but was limited by the test laptop's own Wi-Fi.
* Port 1 negotiates gigabit; its throughput was not measured.
* Free RAM after boot ≈ 1–1.8 MB; under load the kernel drops packets rather than falling over.

## Known limitations

* **2.4 GHz channels 1–11 only.** There is no CRDA/regulatory database in the image, so country codes never apply; the country selector was removed. You are responsible for local regulations.
* **The chip runs hot.** Lower the TX power in *Wireless* if the case gets uncomfortably warm (the default is 20 dBm).
* **Repeater with an unreachable upstream keeps scanning** and the device becomes sluggish; configure a reachable upstream or switch to AP mode.
* **SSH needs legacy host-key algorithms:** `ssh -o HostKeyAlgorithms=+ssh-rsa root@192.168.1.10`.
* **No firmware upgrade through the web UI** (`sysupgrade` is not usable on this layout): re-flash with a programmer.
* Only 16 MB RAM: the kernel buffers are deliberately small (see below), peak throughput is limited.
* The UI is Russian only. Translations welcome.
* Only one unit was tested. Other REP9345 revisions or board variants may differ.

### Why the kernel is patched

On 16 MB the stock ath79 kernel ran out of atomic memory under traffic (`ath: skbuff alloc … failed`).
The changes in [`kernel/patches/`](kernel/patches) shrink the DMA rings (ath9k, ag71xx), cap the mac80211
FQ/TXQ memory (256 KiB), and replace OpenWrt's hardcoded `fq_codel` default qdisc (patch 661 also removes
`pfifo_fast`) by `pfifo`. `vm.min_free_kbytes`, queue lengths and socket buffers are tuned in
`/etc/sysctl.d/90-lowmem.conf` and `/etc/init.d/regdom`.

## Installing (CH341A programmer)

> You need to **read, write and understand SPI flash by hand**. A mistake can brick the repeater.
> A CH341A and a clip or soldering are needed; you can also desolder the chip.

1. **Hardware.** The firmware requires an **8 MB W25Q64FV** (3.3 V). If your unit has the 2 MB GD25Q16, replace it (dump it first, see 2).
   Many cheap "black" CH341A boards drive the I/O lines at **5 V**: use a board that is modded/fixed for 3.3 V or a level adapter
   (the repeater's SoC and flash are 3.3 V parts). In-circuit programming may need the board unpowered/isolated; if reading is unstable, desolder the chip.
2. **BACK UP FIRST – twice.** Read the original flash two times and check that both reads are identical. Keep the file offline.
   ```
   flashrom -p ch341a_spi -r stock_dump_1.bin
   flashrom -p ch341a_spi -r stock_dump_2.bin
   sha256sum stock_dump_1.bin stock_dump_2.bin        # must match
   ```
   The dump holds your **device-unique Wi-Fi calibration, MAC addresses and license** and the **vendor bootloader**.
   They cannot be regenerated and are **not** part of this project.
3. **Build the full 8 MiB image from your dump** (Python 3; or `merge_stock.ps1` on Windows with plain PowerShell, or `merge_stock.sh` with dd):
   ```
   python3 tools/merge_stock.py stock_dump_1.bin
   # -> rep9345_openwrt_8M_MERGED_PRIVATE.bin   (8 388 608 bytes, contains YOUR unique data: never share it)
   ```
   Windows without Python: `powershell -ExecutionPolicy Bypass -File tools\merge_stock.ps1 -Stock stock_dump_1.bin -Firmware release\rep9345_openwrt19.07.10_tiny8_fw-only_at0x20000.bin`.
   The script refuses dumps without calibration/MAC/REP9345 board info.
4. **Flash** (erase + write + verify), then power-cycle the board:
   ```
   flashrom -p ch341a_spi -w rep9345_openwrt_8M_MERGED_PRIVATE.bin
   ```
   On Windows use your usual programmer GUI (e.g. AsProgrammer/NeoProgrammer) with the same file; select W25Q64FV.
5. **First boot.** Wait ~1 minute (jffs2 overlay is pre-formatted; SSH keys are generated). Put your PC on a static `192.168.1.x/24`
   address (e.g. 192.168.1.20), plug into either LAN port, open `http://192.168.1.10/`, log in with `admin`, **change the password**.
   If anything looks wrong, a UART log at 115200 8N1 shows the boot.

## Rollback to stock

* **Best:** put your original chip back (or write your original 2 MiB dump to a 2 MiB chip).
* **Stock firmware on an 8 MiB chip:** WitUnit Boot loads the firmware from `0x20000` on 8 MiB flash, the stock layout keeps it at `0x28000`.
  `python3 tools/make_stock_rollback_8m.py stock_dump_1.bin` builds an 8 MiB image with the vendor firmware moved to 0x20000
  (bootloader, SBI, ART and license untouched). Verified byte-for-byte against the author's own rollback image.
* Or simply re-run `merge_stock.py` with a newer release.

## Building from source

Everything needed to rebuild the kernel and root filesystem is in this repository (see [NOTICE.md](NOTICE.md) for licenses).

```
build/build.sh all                 # fetch + kernel + rootfs + image, result in work/out/
```

* Needs: `build-essential git curl xz-utils patch python3 bc gawk bzip2`. (The OpenWrt 19.07 Image Builder also checks for `python2`; if you do not have it, run `IB_FORCE=1 build/build.sh rootfs`.)
* Inputs are pinned in [`build/versions.env`](build/versions.env): OpenWrt tag `v19.07.10` (commit `d03dc49`), `linux-4.14.275.tar.xz`
  (sha256 `100a9960…`), the **OpenWrt 19.07.10 ath79/tiny SDK** (gcc 7.5.0, musl, `mips_24kc`) and Image Builder.
* Kernel: vanilla 4.14.275 + OpenWrt 19.07.10 ath79 patch series + [`kernel/patches/*.patch`](kernel/patches), config
  [`kernel/config-4.14.275-rep9345`](kernel/config-4.14.275-rep9345) (diff against OpenWrt's ath79/tiny config in
  `kernel/config.diff-vs-openwrt-ath79-tiny`), DTS [`kernel/dts/`](kernel/dts).
* Root filesystem: Image Builder base with the packages in [`rootfs/packages.txt`](rootfs/packages.txt), our files from
  [`rootfs/overlay/`](rootfs/overlay) (web UI in `www/`, init scripts, sysctl) on top, files listed in `rootfs/delete.list`
  removed (modules – ath9k is built in, cron/ntp/dnsmasq autostart), packed with `mksquashfs4 -comp xz -b 256k`.
* Reproducibility: the DTB and the kernel code/data are reproducible. A rebuilt `vmlinux.bin` is byte-identical to the published one when
  built with the same `KBUILD_BUILD_USER/HOST/VERSION/TIMESTAMP` (the kernel banner), except for two 20-byte GNU build-id notes (verified);
  with the defaults in `build.sh` the banner is shorter/longer, which shifts addresses, so the bytes differ. The squashfs is *content*-identical
  (`rootfs/rootfs.manifest` lists every file's sha256; a rebuild gives an identical file tree) but is packed by a different `mksquashfs` build/option set, so its
  bytes differ. A rebuilt image is therefore functionally equivalent but **not hardware-tested** unless you test it.
* `build/assemble.py` places kernel, squashfs and an empty pre-formatted JFFS2 overlay (cleanmarkers) into the firmware-only image.

## Repository layout

```
release/        firmware-only image (flash 0x20000-0x7A0000) + SHA256SUMS
tools/          merge_stock.{py,ps1,sh}  make_stock_rollback_8m.py
kernel/         config, patches (ath9k OF/lowmem, ag71xx, mac80211 FQ, pfifo default), DTS
rootfs/         overlay (web UI, init scripts), packages, delete list, manifests
build/          build.sh, assemble.py, versions.env
docs/           flash layout
posts/          forum post drafts
```

## Credits

* The [OpenWrt](https://openwrt.org) project (19.07.10 base, ath79 target, Image Builder/SDK) and the Linux kernel / ath9k / mac80211 developers.
* The in-kernel ath9k AHB device-tree support is derived from OpenWrt's mac80211 package patches.
* Reverse engineering of the flash layout, boot process and tuning: the project author and testers; web UI written for this project.
* ZUXIANG, WitUnit, TP-Link, COMFAST, Qualcomm Atheros and other names are trademarks of their owners; this project is not affiliated with them.
  The UI is a lightweight design in the spirit of a vendor UI and contains no vendor code.

## License

GPL-2.0 (see [LICENSE](LICENSE)); third-party components keep their own licenses, see [NOTICE.md](NOTICE.md).
The DTS is `GPL-2.0-or-later OR MIT`, as marked in the file.

## Disclaimer

This software is provided **as is**, without warranty of any kind. Flashing firmware can permanently damage your device, void its warranty and
violate local radio regulations. You do this at your own risk. The authors are not responsible for bricked devices, data loss or any other damage.
No vendor bootloader, vendor firmware, calibration data or license data are distributed here.
