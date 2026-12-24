@echo off
echo =======================================================
echo   CONG CU DONG GOI TIEN ICH: OB CSKH VNPT NGHE AN
echo =======================================================
echo.

where node >nul 2>nul
if %errorlevel% equ 0 (
    node "%~dp0pack_crx.mjs"
    if %errorlevel% neq 0 (
        echo [LOI] Dong goi that bai. Vui long kiem tra thong bao loi o tren.
        pause
        exit /b 1
    )
    pause
    exit /b 0
)

echo [LOI] Khong tim thay Node.js tren may tinh!
echo Vui long mo chrome://extensions/ va bam "Dong goi tien ich" ^(Pack extension^).
pause
exit /b 1
