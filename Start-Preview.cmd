@echo off
setlocal
cd /d "%~dp0"
title Blood Wood - Local Preview
node scripts\preview-chrome.mjs
if errorlevel 1 pause
