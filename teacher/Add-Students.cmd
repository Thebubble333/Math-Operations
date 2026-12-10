@echo off
rem Runs Add-Students.ps1 without changing Windows' script settings (this run only).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Add-Students.ps1" %*
