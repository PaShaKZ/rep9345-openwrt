#!/usr/bin/env bash
# Rebuild the ZUXIANG REP9345 firmware (OpenWrt 19.07.10 base, Linux 4.14.275) from source.
#
#   build/build.sh [fetch|kernel|rootfs|image|all]      (default: all)
#
# Host requirements (Debian/Ubuntu/Mint): build-essential git curl xz-utils patch python3 bc gawk bzip2
#   (the OpenWrt 19.07 Image Builder also checks for python2; if your distro has none, run the
#   rootfs stage with IB_FORCE=1: python2 is not used for the squashfs this project builds).
# Everything is downloaded into ./work (override with WORK=...). Downloads are checked
# against the sha256 sums in build/versions.env. Set DL=... to reuse a local download dir
# holding the three tarballs, and OPENWRT_GIT=file:///path/to/openwrt to reuse a local clone.
#
# Result: work/out/rep9345_*_fw-only_at0x20000.bin  (then see tools/merge_stock.py)
set -euo pipefail

TOP=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
# shellcheck disable=SC1091
. "$TOP/build/versions.env"
WORK=${WORK:-$TOP/work}
DL=${DL:-$WORK/dl}
JOBS=${JOBS:-$(nproc 2>/dev/null || echo 2)}
MAKE=${MAKE:-make}
OWRT=$WORK/openwrt
KDIR=$WORK/linux-$KERNEL_VERSION
SDK=$WORK/sdk
IB=$WORK/imagebuilder
OUT=$WORK/out
DTS_NAME=tp9343_zuxiang_rep9345-v1-8m-at20000

# Kernel banner (user/host/time). The published image was built with another banner, so a rebuild is
# functionally equivalent but not byte-identical (see README, "Building from source").
export KBUILD_BUILD_USER=${KBUILD_BUILD_USER:-builder}
export KBUILD_BUILD_HOST=${KBUILD_BUILD_HOST:-rep9345}
export KBUILD_BUILD_VERSION=${KBUILD_BUILD_VERSION:-1}
export KBUILD_BUILD_TIMESTAMP=${KBUILD_BUILD_TIMESTAMP:-Sun Dec 6 08:03:08 UTC 2026}

die() { echo "ERROR: $*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "missing host tool: $1"; }

fetch_file() { # url file sha256
  mkdir -p "$DL"
  if [ ! -f "$DL/$2" ]; then
    curl -fL --retry 3 -o "$DL/$2.part" "$1" || die "cannot download $1"
    mv -f "$DL/$2.part" "$DL/$2"
  fi
  echo "$3  $DL/$2" | sha256sum -c - >/dev/null || die "sha256 mismatch for $DL/$2"
}

do_fetch() {
  need git; need curl; need tar; need xz; need sha256sum
  mkdir -p "$WORK"
  if [ ! -d "$OWRT/.git" ]; then
    git clone --quiet --depth 1 --branch "$OPENWRT_TAG" "$OPENWRT_GIT" "$OWRT"
  fi
  [ "$(git -C "$OWRT" rev-parse --short=7 HEAD)" = "$OPENWRT_COMMIT" ] || die "unexpected OpenWrt commit in $OWRT"
  fetch_file "$KERNEL_URL" "linux-$KERNEL_VERSION.tar.xz" "$KERNEL_SHA256"
  fetch_file "$SDK_URL" "$SDK_FILE" "$SDK_SHA256"
  fetch_file "$IB_URL" "$IB_FILE" "$IB_SHA256"
  [ -d "$SDK/staging_dir" ] || { mkdir -p "$SDK"; tar -C "$SDK" --strip-components=1 -xf "$DL/$SDK_FILE"; }
  [ -d "$IB/staging_dir" ]  || { mkdir -p "$IB";  tar -C "$IB"  --strip-components=1 -xf "$DL/$IB_FILE"; }
}

setup_path() {
  export STAGING_DIR=$SDK/staging_dir
  export PATH="$SDK/staging_dir/$TOOLCHAIN_DIR/bin:$PATH:$IB/staging_dir/host/bin"
}

do_kernel() {
  need patch; need "$MAKE"; need gcc; need cpp; need python3
  setup_path
  local T=$OWRT/target/linux
  rm -rf "$KDIR"; mkdir -p "$WORK"
  tar -C "$WORK" -xf "$DL/linux-$KERNEL_VERSION.tar.xz"
  cd "$KDIR"
  # 1. OpenWrt 19.07.10 kernel tree: generic + ath79 files, then the patch series in OpenWrt's order
  cp -af "$T"/generic/files/* .
  local d p
  for d in generic/backport-4.14 generic/pending-4.14 generic/hack-4.14 ath79/patches-4.14; do
    for p in $(ls "$T/$d"/*.patch | sort); do patch -p1 -s -N < "$p" || die "OpenWrt patch failed: $p"; done
  done
  cp -af "$T"/ath79/files/* .
  # 2. our patches
  for p in "$TOP"/kernel/patches/*.patch; do patch -p1 -s < "$p" || die "patch failed: $p"; done
  # 3. config + build
  cp "$TOP/kernel/config-$KERNEL_VERSION-rep9345" .config
  local M=("$MAKE" ARCH=mips CROSS_COMPILE=mips-openwrt-linux-musl-)
  "${M[@]}" olddefconfig
  cmp -s .config "$TOP/kernel/config-$KERNEL_VERSION-rep9345" || echo "WARNING: olddefconfig changed the config"
  "${M[@]}" -j"$JOBS" vmlinux
  "${M[@]}" vmlinux.bin
  # 4. device tree (appended to the kernel, as OpenWrt's ath79 does)
  mkdir -p "$OUT"
  cpp -nostdinc -x assembler-with-cpp -I "$T/ath79/dts" -I "$KDIR/include" -undef -D__DTS__ \
      "$TOP/kernel/dts/$DTS_NAME.dts" > "$OUT/$DTS_NAME.dts.pp"
  "$KDIR/scripts/dtc/dtc" -O dtb -i "$T/ath79/dts" -o "$OUT/$DTS_NAME.dtb" "$OUT/$DTS_NAME.dts.pp"
  cat arch/mips/boot/vmlinux.bin "$OUT/$DTS_NAME.dtb" > "$OUT/kernel.bin"
  lzma e "$OUT/kernel.bin" -lc1 -lp2 -pb2 "$OUT/kernel.bin.lzma"
  mkimage -A mips -O linux -T kernel -C lzma -a 0x80060000 -e 0x80060000 \
          -n "MIPS OpenWrt Linux-$KERNEL_VERSION" -d "$OUT/kernel.bin.lzma" "$OUT/kernel.uImage"
  echo "kernel: $OUT/kernel.uImage"
}

do_rootfs() {
  need "$MAKE"; setup_path
  mkdir -p "$IB/tmp"
  [ -z "${IB_FORCE:-}" ] || { mkdir -p "$IB/staging_dir/host" "$IB/tmp"; touch "$IB/staging_dir/host/.prereq-build"; }  # skip the python2/gawk check
  mkdir -p "$OUT"
  # clean base root fs with the exact package set, no custom FILES
  rm -rf "$IB/build_dir/target-mips_24kc_musl/root-ath79" "$WORK/ib-empty" "$WORK/ib-out"
  mkdir -p "$WORK/ib-empty"
  ( cd "$IB" && "$MAKE" image PROFILE="$IB_PROFILE" FILES="$WORK/ib-empty" BIN_DIR="$WORK/ib-out" \
      PACKAGES="$(grep -v '^#' "$TOP/rootfs/packages.txt" | tr '\n' ' ')" ) >"$WORK/ib.log" 2>&1 \
      || { tail -20 "$WORK/ib.log"; die "Image Builder failed (see $WORK/ib.log)"; }
  local R=$WORK/rootfs-tree
  rm -rf "$R"; cp -a "$IB/build_dir/target-mips_24kc_musl/root-ath79" "$R"
  # our files on top, then the removals (ath9k/mac80211 are built into the kernel; no cron/ntp/dnsmasq autostart)
  cp -a "$TOP/rootfs/overlay/." "$R/"
  chmod 600 "$R/etc/config/uhttpd"      # git only keeps the exec bit; the stock mode of this file is 0600
  mkdir -p "$R/usr/lib/webui"          # empty dir that git/zip do not keep
  while read -r l t; do [ -n "$l" ] && ln -sfn "$t" "$R/$l"; done < "$TOP/rootfs/symlinks.list"   # (zip on Windows loses symlinks)
  while read -r f; do [ -n "$f" ] && rm -f "$R/$f"; done < "$TOP/rootfs/delete.list"
  rmdir "$R/lib/modules/"*/ 2>/dev/null || true
  "$IB/staging_dir/host/bin/mksquashfs4" "$R" "$OUT/rootfs.squashfs" -nopad -noappend -root-owned \
      -comp xz -Xpreset 9 -Xe -Xlc 0 -Xlp 2 -Xpb 2 -b 256k \
      -p '/dev d 755 0 0' -p '/dev/console c 600 0 0 5 1' -processors 1 >/dev/null
  echo "rootfs: $OUT/rootfs.squashfs ($(stat -c %s "$OUT/rootfs.squashfs") bytes, limit 1245184)"
}

do_image() {
  python3 "$TOP/build/assemble.py" "$OUT/kernel.uImage" "$OUT/rootfs.squashfs" \
      "$OUT/rep9345_openwrt19.07.10_tiny8_fw-only_at0x20000.bin"
  ( cd "$OUT" && sha256sum rep9345_openwrt19.07.10_tiny8_fw-only_at0x20000.bin | tee SHA256SUMS )
}

case "${1:-all}" in
  fetch) do_fetch ;;
  kernel) do_kernel ;;
  rootfs) do_rootfs ;;
  image) do_image ;;
  all) do_fetch; do_kernel; do_rootfs; do_image ;;
  *) die "usage: $0 [fetch|kernel|rootfs|image|all]" ;;
esac
