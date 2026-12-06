<!-- Draft for forum.openwrt.org, category: "Installing and Using OpenWrt" > "Device Support" / "Unsupported hardware".
     Replace https://github.com/PaShaKZ/rep9345-openwrt before posting. Do not post the vendor bootloader or any dump. -->

# [Community build] ZUXIANG REP9345 (TP9343/AR9561, 16 MB RAM, 8 MB flash mod) – OpenWrt 19.07.10 based AP/repeater firmware

Hi all,

this is not an official OpenWrt device and not a "supported" port – it is a **community build for an unsupported cheap repeater**, shared in case somebody else owns the same unit. Source and release: https://github.com/PaShaKZ/rep9345-openwrt

**Device**

* ZUXIANG REP9345 v1.0 (WitUnit-based, "TP9345"), Qualcomm Atheros **TP9343/QCA956x** class SoC (Linux prints `QCA956x - Dragonfly`), AR9561 2.4 GHz 2x2 (ath9k), AR8229 switch (port 1 gigabit link, port 2 100M PHY), **16 MB RAM**
* Stock flash is a 2 MB GD25Q16; the build needs an **8 MB W25Q64FV** (chip swap, CH341A or similar programmer)
* Bootloader: vendor *WitUnit Boot 1.3.13* (kept, not distributed). On an 8 MB chip it boots a **raw uImage from 0x20000**; the firmware is flashed with an SPI programmer

**What it is**

* OpenWrt **19.07.10**, ath79/tiny userspace, **Linux 4.14.275** with ath9k + mac80211 built in (no modules, no netfilter/NAT, no IPv6, no PCI)
* A tiny custom web UI instead of LuCI (vanilla JS + POSIX-sh CGI backend; Russian text only, translations welcome)
* Modes: **AP** and **repeater (relayd bridge)**. Router/WISP removed because there is no NAT/firewall
* Defaults: 192.168.1.10/24, gw/DNS 192.168.1.5, DHCP off, SSID `REP9345` / `12345678`, root + web password `admin` (**change it**)

**Why a custom kernel config/patches** (16 MB is tight, ~11 MB managed by the kernel):

* ath9k `ATH_RXBUF` 512→48, `ATH_TXBUF` 512→64; ag71xx rings TX 128→16, RX 256→32
* mac80211 FQ: flows 4096→256, limit 256 packets, memory 256 KiB (the default 4 MiB non-VHT limit alone ate the free memory under Wi-Fi↔Ethernet forwarding)
* `661-use_fq_codel_by_default.patch` hardcodes `fq_codel` in `attach_one_default_qdisc()` and unregisters `pfifo_fast`; with that, `sysctl net.core.default_qdisc=pfifo_fast` fails (ENOENT) and busybox `sysctl -p` aborts, leaving the other tunables unapplied. Patch: default qdisc = `pfifo` (honours txqueuelen 32). After that the `ath: skbuff alloc failed` / GFP_ATOMIC failures under traffic were gone
* In-kernel ath9k AHB OF support (derived from the mac80211 package patches) because the backports package is not used

**Measured (one unit, informal)**: ≈ 80 Mbit/s down / 15 Mbit/s up over Wi-Fi via the upstream; 6.6 MB/s wired through the 100M port; boot to network in ≈ 24 s; ~1–1.8 MB free RAM at idle.

**Known issues**: channels 1–11 only (no regdb/CRDA in the image), the chip runs hot (lower TX power), repeater with an unreachable upstream keeps scanning and gets sluggish, dropbear needs `-o HostKeyAlgorithms=+ssh-rsa`, no web upgrade (flash with a programmer), only one unit tested.

**Flashing / redistribution note**: the release contains **only the firmware part (flash 0x20000–0x7A0000)**. The vendor bootloader and the device-unique ART calibration / MAC / license areas are *not* included: you dump your own flash first (twice, compare), and `tools/merge_stock.py` builds the full 8 MiB image from your dump. A rollback helper for the stock firmware (built from *your* dump) is included. Please back up before writing anything.

**Source**: kernel patches, config, DTS, rootfs overlay (web UI + init scripts), build scripts (`build/build.sh`, based on the OpenWrt 19.07.10 SDK/Image Builder) – all in the repo under GPL-2.0. See `NOTICE.md`.

Feedback welcome, especially from owners of other REP9345/“TP9345” revisions. If someone wants to take this towards a proper OpenWrt device support (newer release, DTS for `ath79`), the DTS and the findings are in the repo.

*Disclaimer: use at your own risk; flashing can brick the device. Check your local radio regulations (2.4 GHz channels 1–11).*
