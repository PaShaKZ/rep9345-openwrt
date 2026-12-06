# Changelog

## tiny8 (current release, verified on hardware)
* Web UI: fixed the "connect to network" (scan) tab not opening – the "mode after connect" list still contained the removed WISP mode (JS `TypeError`). Same kernel as tiny7.

## tiny7
* Kernel: default qdisc is `pfifo` (OpenWrt hack 661 hardcoded `fq_codel` in `attach_one_default_qdisc` and unregistered `pfifo_fast`), so eth0/eth1 are created with a `txqueuelen`-bound queue; packet-allocation failures under traffic are gone.
* `sysctl` init applies keys line by line and continues after errors; `default_qdisc=pfifo`, `vm.min_free_kbytes=1024`, `vm.watermark_scale_factor=300`, `net.core.netdev_max_backlog=64`.
* Network up after ≈ 24 s (was 44 s): removed the early `request_module` stall.

## tiny6
* Wi-Fi scan uses a temporary interface with a different MAC (the old one shared the AP's MAC and returned an empty list); `ping` tool no longer uses a huge regex (OOM).
* `net.ipv6.*` removed from sysctl (IPv6 is not in the kernel), so the network limits are applied for the first time.
* Removed the country wait loops (no regdb/CRDA in the image, the country never applies); channels 1–11.
* Fixed double AP start (`wifi-late` no longer calls `wifi up` when netifd already did).
* Router and WISP modes removed (no NAT/firewall in the image); status poll 5 s → 10 s.

## tiny5
* mac80211 FQ/TXQ capped (flows 256, limit 256 packets, memory 256 KiB; CoDel 5/50 ms), ath9k `ATH_RXBUF` 48, ag71xx rings TX 16 / RX 32, `txqueuelen` 32 via sysfs, bridge multicast snooping off.
* Base: OpenWrt 19.07.10 ath79/tiny, Linux 4.14.275 with ath9k/mac80211 built in, custom lightweight web UI, raw uImage at flash `0x20000`, squashfs at `0x1C0000`, pre-formatted JFFS2 overlay.
