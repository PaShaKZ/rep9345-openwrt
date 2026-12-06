<#
 Windows (PowerShell 5+, no Python needed) equivalent of merge_stock.py.
 Usage (in PowerShell, from this folder):
   .\merge_stock.ps1 -Stock C:\path\my_stock_dump.bin -Firmware ..\release\<fw-only>.bin -Out merged_8M.bin
 If scripts are blocked:  powershell -ExecutionPolicy Bypass -File .\merge_stock.ps1 ...
 Layout: 0x0-0x20000 from your dump; 0x20000-0x7A0000 firmware; 0x7A0000-0x7F0000 FF;
         0x7F0000 = 4 KiB ART copy (0x1D000 of your dump), rest FF.
#>
param(
  [Parameter(Mandatory=$true)][string]$Stock,
  [Parameter(Mandatory=$true)][string]$Firmware,
  [string]$Out = 'rep9345_openwrt_8M_MERGED_PRIVATE.bin',
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
$stock = [System.IO.File]::ReadAllBytes((Resolve-Path $Stock))
$fw    = [System.IO.File]::ReadAllBytes((Resolve-Path $Firmware))
if ($fw.Length -ne 0x780000) { throw "firmware-only image must be 7864320 bytes, got $($fw.Length)" }
if ($fw[0] -ne 0x27 -or $fw[1] -ne 0x05 -or $fw[2] -ne 0x19 -or $fw[3] -ne 0x56) { throw 'firmware image does not start with a uImage header' }
if ($stock.Length -lt 0x20000) { throw 'stock dump is too small' }
# sanity: ART must not be blank, MAC must be unicast, SBI must mention REP9345
$artBlank = $true; for ($i=0; $i -lt 0x1000; $i++) { if ($stock[0x1D000+$i] -ne 0xFF -and $stock[0x1D000+$i] -ne 0) { $artBlank=$false; break } }
$mac0 = $stock[0x1D000+0x202]
$sbi = [System.Text.Encoding]::ASCII.GetString($stock, 0x1C000, 0x1000)
$problems = @()
if ($artBlank) { $problems += 'ART area (0x1D000) is blank' }
if (($mac0 -band 1) -eq 1) { $problems += 'MAC at ART+0x202 is multicast/invalid' }
if (-not $sbi.Contains('REP9345')) { $problems += 'SBI (0x1C000) does not mention REP9345' }
if ($problems.Count -gt 0 -and -not $Force) { throw ('Sanity check failed: ' + ($problems -join '; ') + '  (use -Force to override)') }
$img = New-Object byte[] 0x800000
for ($i=0; $i -lt 0x10000; $i++) { $img[$i] = 0xFF }
$n = 0x10000; while ($n -lt $img.Length) { [Buffer]::BlockCopy($img, 0, $img, $n, $n); $n = $n * 2 }
[Array]::Copy($stock, 0, $img, 0, 0x20000)
[Array]::Copy($fw, 0, $img, 0x20000, $fw.Length)
[Array]::Copy($stock, 0x1D000, $img, 0x7F0000, 0x1000)
[System.IO.File]::WriteAllBytes((Join-Path (Get-Location) $Out), $img)
$sha = (Get-FileHash -Algorithm SHA256 -Path $Out).Hash.ToLower()
"wrote $Out ($($img.Length) bytes)`nsha256 $sha`nThis file contains YOUR device-unique data. Do not share it."
