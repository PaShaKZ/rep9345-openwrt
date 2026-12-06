# Kernel sources

Base: vanilla Linux **4.14.275** + the **OpenWrt 19.07.10** ath79 patch series (not copied here; `build/build.sh kernel` applies it from the pinned
OpenWrt tag in the order `generic/files`, `generic/{backport,pending,hack}-4.14`, `ath79/patches-4.14`, `ath79/files`).
On top of that, apply `patches/*.patch` in the order of `patches/series` (`patch -p1`; they are `git format-patch` output):

1. `ath9k: ahb: add OF (device tree) probe support` – in-kernel ath9k on ath79 (derived from OpenWrt's mac80211 package patches)
2. `ath9k: shrink DMA/buffer rings` – RXBUF 48, TXBUF 64, TXBUF_RESERVE 2, BCBUF 2
3. `ag71xx: shrink DMA rings` – TX 16, RX 32
4. `mac80211: cap the FQ/TXQ memory` – 256 flows, 256 packets, 256 KiB, CoDel 5/50 ms
5. `net/sched: default qdisc is pfifo` – replaces OpenWrt hack 661's hardcoded fq_codel

* `config-4.14.275-rep9345` – full `.config` (copy to `.config`, then `make ARCH=mips olddefconfig`)
* `config.diff-vs-openwrt-ath79-tiny` – unified diff against OpenWrt's stock ath79/tiny kernel config
* `dts/tp9343_zuxiang_rep9345-v1-8m-at20000.dts` – device tree for the 8 MiB flash layout with the kernel at 0x20000
  (preprocess with `cpp`, compile with the kernel's `scripts/dtc/dtc`, append to `vmlinux.bin`, lzma, `mkimage` – see `build/build.sh`)
