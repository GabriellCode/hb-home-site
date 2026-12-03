@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title HB / HEAD BLACK — Reiniciar Site (Backend + Frontend)

echo ============================================================================
echo   HB / HEAD BLACK — REINICIANDO SITE (SPRING BOOT + REACT/VITE)
echo ============================================================================

echo [1/3] Encerrando instancias anteriores do HB-Home-Site...

REM Fecha janelas abertas anteriormente pelo launcher
taskkill /FI "WINDOWTITLE eq HB-Backend-SpringBoot*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq HB-Frontend-React*" /T /F >nul 2>&1

REM Encerra apenas processos Java/Node/CMD vinculados a pasta deste projeto (nao afeta Cornelius na 8080)
powershell -NoProfile -Command ^
  "$root = [System.IO.Path]::GetFullPath('%~dp0').TrimEnd('\').ToLower(); " ^
  "$targets = Get-CimInstance Win32_Process | Where-Object { " ^
  "  ($_.Name -match '^(java|javaw|node|cmd)\.exe$') -and " ^
  "  $_.CommandLine -and " ^
  "  $_.CommandLine.ToLower().Contains($root) -and " ^
  "  ($_.ProcessId -ne $PID) " ^
  "}; " ^
  "foreach($p in $targets){ try{ Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }catch{} }" >nul 2>&1

REM Encerra tambem qualquer processo escutando na porta salva em backend\data\active-port.txt
if exist "%~dp0backend\data\active-port.txt" (
    set /p LAST_PORT=<"%~dp0backend\data\active-port.txt"
    if not "!LAST_PORT!"=="" (
        powershell -NoProfile -Command ^
          "$conn = Get-NetTCPConnection -LocalPort !LAST_PORT! -State Listen -ErrorAction SilentlyContinue; " ^
          "foreach($c in $conn){ try{ $p = Get-CimInstance Win32_Process -Filter ('ProcessId='+$c.OwningProcess); if($p -and $p.Name -match '^java'){ Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue } }catch{} }" >nul 2>&1
    )
)

timeout /t 2 /nobreak >nul

echo [2/3] Verificando portas disponiveis (Auto-Port)...
for /f %%P in ('powershell -NoProfile -Command "$p=8085; while($p -lt 8150){ try{ $l=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any,$p); $l.Start(); $l.Stop(); Write-Output $p; break }catch{ $p++ } }"') do set BACKEND_PORT=%%P
if "%BACKEND_PORT%"=="" set BACKEND_PORT=8085

for /f %%P in ('powershell -NoProfile -Command "$p=5173; while($p -lt 5250){ try{ $l=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any,$p); $l.Start(); $l.Stop(); Write-Output $p; break }catch{ $p++ } }"') do set FRONTEND_PORT=%%P
if "%FRONTEND_PORT%"=="" set FRONTEND_PORT=5173

if not "%BACKEND_PORT%"=="8085" (
    echo [AUTO-PORT] Porta 8085 ocupada. Backend realocado automaticamente para a porta %BACKEND_PORT%.
)
if not "%FRONTEND_PORT%"=="5173" (
    echo [AUTO-PORT] Porta 5173 ocupada. Frontend realocado automaticamente para a porta %FRONTEND_PORT%.
)

if not exist "%~dp0frontend\node_modules" (
    echo [INFO] Instalando dependencias do Frontend pela primeira vez...
    pushd "%~dp0frontend"
    call npm.cmd install
    popd
)

echo [3/3] Iniciando novamente Backend (Porta %BACKEND_PORT%) e Frontend (Porta %FRONTEND_PORT%)...
start "HB-Backend-SpringBoot" /D "%~dp0backend" cmd /k "set PORT=%BACKEND_PORT%& call mvnw.cmd spring-boot:run"
start "HB-Frontend-React" /D "%~dp0frontend" cmd /k "set BACKEND_PORT=%BACKEND_PORT%& set FRONTEND_PORT=%FRONTEND_PORT%& call npm.cmd run dev -- --port %FRONTEND_PORT%"

echo.
echo [OK] Site reiniciado com sucesso!
echo  - Site Principal:       http://localhost:%FRONTEND_PORT%
echo  - Cornelius.AI:         http://localhost:%FRONTEND_PORT%/cornelius
echo  - ErrorCause:           http://localhost:%FRONTEND_PORT%/errorcause
echo  - Painel Admin:         http://localhost:%FRONTEND_PORT%/hb-admin
echo  - Rota de Warnings:     http://localhost:%FRONTEND_PORT%/sentinel-warnings
echo  - API Gateway Opaco:    http://localhost:%BACKEND_PORT%/api/v1/public/bootstrap
echo.
pause
