@echo off
echo =======================================================
echo   DAY CODE LEN GITHUB: TRINHBH / EXTENSION
echo =======================================================
echo.

set "SCRIPT_DIR=%~dp0"
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"
for %%I in ("%SCRIPT_DIR%\..") do set "ROOT_DIR=%%~fI"

cd /d "%ROOT_DIR%"
echo [*] Thu muc du an: %ROOT_DIR%
echo.

where git >nul 2>nul
if errorlevel 1 (
    echo [LOI] May tinh chua cai dat Git! Vui long cai Git for Windows.
    pause
    exit /b 1
)

where node >nul 2>nul
if not errorlevel 1 (
    echo [*] Dang chay kiem thu tu dong truoc khi day code...
    node test_extension.js
    if errorlevel 1 (
        echo.
        echo [LOI] Kiem thu that bai! Da huy day code len Git de tranh loi.
        pause
        exit /b 1
    )
    echo.
    echo [*] Dang dong goi tu dong file Extension PAN.crx...
    node pack_crx.mjs
    if errorlevel 1 (
        echo [CANH BAO] Khong the dong goi file .crx, tiep tuc day ma nguon...
    ) else (
        if exist "..\Extension PAN.crx" (
            copy /y "..\Extension PAN.crx" "%ROOT_DIR%\Extension PAN.crx" >nul
            echo [OK] Da cap nhat file Extension PAN.crx moi nhat vao thu muc du an.
        )
    )
    echo.
)

if not exist ".git" (
    echo [*] Khoi tao Git rieng cho thu muc Extension PAN...
    git init
    git branch -M main
    git remote add origin https://github.com/trinhbh/extension.git
)

echo [*] Danh sach file thay doi:
git status -s
echo.

set "COMMIT_MSG="
set /p "COMMIT_MSG=Nhap noi dung cap nhat (nhan Enter de dung mac dinh): "
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Cap nhat phien ban moi"

echo.
echo [*] Dang dong bo va day len GitHub (branch main)...
git add .
git commit -m "%COMMIT_MSG%"
git branch -M main
git push -u origin main

if errorlevel 1 (
    echo.
    echo [LOI] Khong the day code len GitHub!
    echo Vui long kiem tra quyen dang nhap GitHub hoac ket noi mang.
    pause
    exit /b 1
)

echo.
echo =======================================================
echo [THANH CONG] Da day code len https://github.com/trinhbh/extension !
echo =======================================================
echo.
pause
