@echo off
echo =======================================================
echo   CAP NHAT NHANH: TIEN ICH OB CSKH VNPT NGHE AN
echo =======================================================
echo.
echo [*] Dang tai phien ban moi nhat tu GitHub...

set "SCRIPT_DIR=%~dp0"
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"
for %%I in ("%SCRIPT_DIR%\..") do set "TARGET_DIR=%%~fI"

set "TMP_DIR=%TEMP%\pan_ext_update_%RANDOM%"
set "ZIP_FILE=%TMP_DIR%\main.zip"

mkdir "%TMP_DIR%" >nul 2>nul

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'Stop'; [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://github.com/trinhbh/extension/archive/refs/heads/main.zip' -OutFile '%ZIP_FILE%' -UseBasicParsing; Expand-Archive -Path '%ZIP_FILE%' -DestinationPath '%TMP_DIR%\extracted' -Force; $src = Get-ChildItem -Path '%TMP_DIR%\extracted' -Directory | Select-Object -First 1; if ($src) { Get-ChildItem -Path $src.FullName | Where-Object { $_.Name -ne 'temp' } | Copy-Item -Destination '%TARGET_DIR%' -Recurse -Force }"

if errorlevel 1 (
    echo.
    echo [LOI] Khong the tai hoac giai nen ban cap nhat tu GitHub!
    echo Vui long kiem tra ket noi mang hoac thu lai sau.
    rmdir /s /q "%TMP_DIR%" >nul 2>nul
    pause
    exit /b 1
)

rmdir /s /q "%TMP_DIR%" >nul 2>nul

echo.
echo =======================================================
echo [THANH CONG] Da cap nhat ma nguon moi nhat!
echo.
echo Buoc tiep theo:
echo   1. Mo Chrome va truy cap: chrome://extensions/
echo   2. Bat cong tac "Che do danh cho nha phat trien" o goc tren ben phai.
echo   3. Bam nut "Tai lai" (bieu tuong xoay vong) tai tien ich "Tien ich ob CSKH VNPT Nghe An".
echo.
echo   * Neu tim khong thay tien ich trong danh sach:
echo     - Bam nut "Tai tien ich da giai nen" o goc tren ben trai
echo     - Chon thu muc chua code tien ich: %TARGET_DIR%
echo     - Sau khi nap xong, the tien ich se hien ra kem bieu tuong Tai lai o goc duoi!
echo =======================================================
echo.
pause
