$ErrorActionPreference = "Stop"
$env:PATH = "$env:LOCALAPPDATA\Programs\nodejs;" + $env:PATH
Set-Location "$PSScriptRoot\frontend"
& "$env:LOCALAPPDATA\Programs\nodejs\npm.cmd" run dev
