@echo off
title Guitar Coach
if not exist "%~dp0app\servidor.ps1" (
  echo Primeiro extrai o ficheiro zip para uma pasta. Depois abre isto a partir dessa pasta.
  pause
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\servidor.ps1"
if errorlevel 1 pause
