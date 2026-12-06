# Root filesystem

* `packages.txt` – package selection passed to the OpenWrt 19.07.10 ath79/tiny Image Builder (`PACKAGES="..."`).
* `packages.manifest` – exact package versions in the published image (`kernel`/`kmod-*` entries are installed by the Image Builder but their module files are deleted, see `delete.list`).
* `overlay/` – files copied over the Image Builder root: web UI (`www/`), `usr/sbin/webui-apply`, `webui-watchdog`, init scripts (`etc/init.d/*`),
  hotplug, `etc/sysctl.d/90-lowmem.conf`, `etc/config/webui` (all settings: defaults live here), `etc/uci-defaults/98-webui` (first boot), patched `network`/`log`/`sysctl` init scripts and `mac80211.sh`.
* `symlinks.list` – the symlinks in `overlay/` (`<path> <target>`), recreated by `build.sh` in case the repository was unpacked on a system without symlinks.
* `delete.list` – files of the Image Builder root that are removed (kernel modules: ath9k/mac80211/cfg80211 are built into the kernel; autostart links for cron/sysntpd/dnsmasq/urngd).
* `rootfs.manifest` – every entry of the published squashfs: `<sha256>  <path>` for files, `-> <target>  <path>` for symlinks, `(dir)  <path>` for directories.
  A rebuild must give the same file tree (checked).
