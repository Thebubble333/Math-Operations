@echo off
rem Runs Start-ClassCode.ps1 without changing Windows' script settings (this run only).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-ClassCode.ps1" %*
