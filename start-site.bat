@echo off
chcp 65001 >nul
title HB / HEAD BLACK — Enterprise Full-Stack Launcher

echo ============================================================================
echo   HB / HEAD BLACK — INICIALIZANDO ECOSSISTEMA (REACT + SPRING BOOT + POSTGRES)
echo ============================================================================

echo [1/2] Iniciando Backend Java Spring Boot (Porta 8085 - Virtual Threads + CyberSafety)...
start "HB-Backend-SpringBoot" cmd /k "cd /d %~dp0backend && call mvnw.cmd spring-boot:run"

echo [2/2] Iniciando Frontend React/Vite (Porta 5173)...
start "HB-Frontend-React" cmd /k "cd /d %~dp0frontend && call npm.cmd install && call npm.cmd run dev"

echo.
echo [OK] Servidores iniciados!
echo  - Site Principal:       http://localhost:5173
echo  - Painel Admin:         http://localhost:5173/hb-admin
echo  - Rota de Warnings:     http://localhost:5173/sentinel-warnings
echo  - API Gateway Opaco:    http://localhost:8085/api/v1/public/bootstrap
pause
