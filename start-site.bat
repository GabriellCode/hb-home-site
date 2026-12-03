@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title HB / HEAD BLACK — Enterprise Full-Stack Launcher

echo ============================================================================
echo   HB / HEAD BLACK — INICIALIZANDO ECOSSISTEMA (AUTO-PORT + CYBERSAFETY)
echo ============================================================================

REM Detecta automaticamente porta livre para o Backend (a partir de 8085)
for /f %%P in ('powershell -NoProfile -Command "$p=8085; while($p -lt 8150){ try{ $l=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any,$p); $l.Start(); $l.Stop(); Write-Output $p; break }catch{ $p++ } }"') do set BACKEND_PORT=%%P
if "%BACKEND_PORT%"=="" set BACKEND_PORT=8085

REM Detecta automaticamente porta livre para o Frontend (a partir de 5173)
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

echo [1/2] Iniciando Backend Java Spring Boot (Porta %BACKEND_PORT% - Virtual Threads + CyberSafety)...
start "HB-Backend-SpringBoot" /D "%~dp0backend" cmd /k "set PORT=%BACKEND_PORT%& call mvnw.cmd spring-boot:run"

echo [2/2] Iniciando Frontend React/Vite (Porta %FRONTEND_PORT% - Proxy API %BACKEND_PORT%)...
start "HB-Frontend-React" /D "%~dp0frontend" cmd /k "set BACKEND_PORT=%BACKEND_PORT%& set FRONTEND_PORT=%FRONTEND_PORT%& call npm.cmd run dev -- --port %FRONTEND_PORT%"

echo.
echo [OK] Servidores iniciados com troca automatica de portas!
echo  - Site Principal:       http://localhost:%FRONTEND_PORT%
echo  - Cornelius.AI:         http://localhost:%FRONTEND_PORT%/cornelius
echo  - ErrorCause:           http://localhost:%FRONTEND_PORT%/errorcause
echo  - Painel Admin:         http://localhost:%FRONTEND_PORT%/hb-admin
echo  - Rota de Warnings:     http://localhost:%FRONTEND_PORT%/sentinel-warnings
echo  - API Gateway Opaco:    http://localhost:%BACKEND_PORT%/api/v1/public/bootstrap
pause
