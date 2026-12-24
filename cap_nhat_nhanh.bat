@echo off
echo =======================================================
echo   CAP NHAT NHANH: TIEN ICH OB CSKH VNPT NGHE AN
echo =======================================================
echo.
echo [*] Dang tai phien ban moi nhat tu GitHub...

set "TARGET_DIR=%~dp0"
if "%TARGET_DIR:~-1%"=="\" set "TARGET_DIR=%TARGET_DIR:~0,-1%"
set "TMP_DIR=%TEMP%\pan_ext_update_%RANDOM%"
set "ZIP_FILE=%TMP_DIR%\main.zip"

mkdir "%TMP_DIR%" >nul 2>nul

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'Stop'; [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://github.com/trinhbh/extension/archive/refs/heads/main.zip' -OutFile '%ZIP_FILE%' -UseBasicParsing; Expand-Archive -Path '%ZIP_FILE%' -DestinationPath '%TMP_DIR%\extracted' -Force; $src = Get-ChildItem -Path '%TMP_DIR%\extracted' -Directory | Select-Object -First 1; if ($src) { Copy-Item -Path ($src.FullName + '\*') -Destination '%TARGET_DIR%' -Recurse -Force }"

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
echo Buoc tiep theo:
echo   1. Mo Chrome va truy cap: chrome://extensions/
echo   2. Bam nut "Tai lai" (bieu tuong xoay vong) tai tien ich.
echo =======================================================
echo.
pause
