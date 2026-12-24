@echo off
echo =======================================================
echo   CAP NHAT NHANH: TIEN ICH OB CSKH VNPT NGHE AN
echo =======================================================
echo.
echo [*] Dang tai phien ban moi nhat tu GitHub...

set "TARGET_DIR=D:\tien_ich"
if not exist "%TARGET_DIR%" mkdir "%TARGET_DIR%" >nul 2>nul

set "TMP_DIR=%TEMP%\pan_ext_update_%RANDOM%"
set "ZIP_FILE=%TMP_DIR%\main.zip"

mkdir "%TMP_DIR%" >nul 2>nul

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference = 'Stop'; [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://github.com/trinhbh/extension/archive/refs/heads/main.zip' -OutFile '%ZIP_FILE%' -UseBasicParsing; Expand-Archive -Path '%ZIP_FILE%' -DestinationPath '%TMP_DIR%\extracted' -Force; $src = Get-ChildItem -Path '%TMP_DIR%\extracted' -Directory | Select-Object -First 1; if ($src) { Get-ChildItem -Path $src.FullName | Where-Object { $_.Name -ne 'cap_nhat_nhanh.bat' -and $_.Name -ne 'temp' } | Copy-Item -Destination '%TARGET_DIR%' -Recurse -Force }"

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
echo [THANH CONG] Da cap nhat ma nguon moi nhat vao: %TARGET_DIR%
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
echo [*] Dang mo trang chrome://extensions/ de ban bam nut Tai lai...
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" "chrome://extensions/"
) else if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    start "" "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" "chrome://extensions/"
) else (
    start "" chrome "chrome://extensions/"
)
echo.
pause
