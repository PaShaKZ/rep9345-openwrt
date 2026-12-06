#!/bin/sh
# POSIX shell/dd equivalent of merge_stock.py (no sanity checks except sizes).
# Usage: ./merge_stock.sh my_stock_dump.bin ../release/<fw-only>.bin merged_8M.bin
set -eu
STOCK=${1:?stock dump}; FW=${2:?firmware-only image}; OUT=${3:-rep9345_openwrt_8M_MERGED_PRIVATE.bin}
[ "$(wc -c < "$FW")" -eq 7864320 ] || { echo "firmware-only image must be 7864320 bytes" >&2; exit 1; }
[ "$(wc -c < "$STOCK")" -ge 131072 ] || { echo "stock dump too small" >&2; exit 1; }
# 8 MiB of 0xFF
dd if=/dev/zero bs=65536 count=128 2>/dev/null | tr '\000' '\377' > "$OUT"
dd if="$STOCK" of="$OUT" bs=4096 count=32 conv=notrunc 2>/dev/null              # 0x00000-0x20000
dd if="$FW"    of="$OUT" bs=4096 seek=32 conv=notrunc 2>/dev/null               # 0x20000-0x7A0000
dd if="$STOCK" of="$OUT" bs=4096 skip=29 seek=2032 count=1 conv=notrunc 2>/dev/null  # art2 @0x7F0000 <- 0x1D000
[ "$(wc -c < "$OUT")" -eq 8388608 ] || { echo "bad output size" >&2; exit 1; }
sha256sum "$OUT"
echo "This file contains YOUR device-unique data. Do not share it."
