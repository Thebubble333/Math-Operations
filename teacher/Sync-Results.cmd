@echo off
rem Runs Sync-Results.ps1 without changing Windows' script settings (this run only).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Sync-Results.ps1" %*
