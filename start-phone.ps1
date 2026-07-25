# Starts Metro for testing on a physical phone over Wi-Fi.
#
# Why this exists: Expo picks a network interface for the QR code, and on this machine the
# VirtualBox "Host-Only" adapter (192.168.56.1) kept getting picked instead of the real
# Wi-Fi address the phone can reach - so the QR encoded an unreachable IP and Expo Go failed
# with "Failed to download remote update". This finds the actual Wi-Fi IPv4 and forces both
# Metro's host (the QR) and, via src/api/config.ts, the in-app API base to use it.
#
# Run it from this folder:  .\start-phone.ps1

$wifi = Get-NetAdapter |
    Where-Object { $_.Status -eq 'Up' -and $_.PhysicalMediaType -match '802\.11|Wireless' } |
    Select-Object -First 1

if (-not $wifi) {
    Write-Host "No active Wi-Fi adapter found. Connect to Wi-Fi and try again." -ForegroundColor Red
    exit 1
}

$ip = (Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex $wifi.ifIndex |
    Where-Object { $_.IPAddress -notlike '169.254.*' } |
    Select-Object -First 1).IPAddress

if (-not $ip) {
    Write-Host "Wi-Fi adapter has no IPv4 address yet. Is it connected?" -ForegroundColor Red
    exit 1
}

Write-Host "Wi-Fi IP: $ip  ->  QR + API will use this address." -ForegroundColor Green
Write-Host "Make sure the API is running with:  dotnet run --launch-profile lan" -ForegroundColor Cyan
Write-Host ""

$env:REACT_NATIVE_PACKAGER_HOSTNAME = $ip
Set-Location -Path $PSScriptRoot
npx expo start --clear
