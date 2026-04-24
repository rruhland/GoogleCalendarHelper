param(
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path,
  [string]$PluginRoot = (Join-Path $HOME "plugins\google-calendar-helper"),
  [string]$MarketplacePath = (Join-Path $HOME ".agents\plugins\marketplace.json"),
  [switch]$EnableInCodexConfig = $true
)

$ErrorActionPreference = "Stop"

function Write-JsonFile {
  param(
    [string]$Path,
    [object]$Value
  )

  $json = $Value | ConvertTo-Json -Depth 20
  $json | Set-Content -Path $Path -Encoding UTF8
}

function Ensure-Directory {
  param([string]$Path)
  New-Item -ItemType Directory -Force -Path $Path | Out-Null
}

$repoEnvPath = Join-Path $RepoRoot ".env"
$distServerPath = Join-Path $RepoRoot "dist\mcp.js"

Ensure-Directory -Path (Join-Path $PluginRoot ".codex-plugin")
Ensure-Directory -Path (Split-Path $MarketplacePath)

$pluginManifest = [ordered]@{
  name = "google-calendar-helper"
  version = "0.1.0"
  description = "A Codex-friendly Google Calendar assistant for vague, context-aware scheduling."
  author = [ordered]@{
    name = "Ryan Ruhland"
    email = "rruhland9@gmail.com"
    url = "https://github.com/"
  }
  homepage = "https://github.com/"
  repository = "https://github.com/"
  license = "MIT"
  keywords = @(
    "calendar",
    "scheduling",
    "productivity",
    "google-calendar",
    "mcp"
  )
  mcpServers = "./.mcp.json"
  interface = [ordered]@{
    displayName = "Google Calendar Helper"
    shortDescription = "Vague, context-aware scheduling for Codex"
    longDescription = "Use this plugin to plan and create Google Calendar events from casual requests with the same inference, title shortening, and safety rules as the local CLI."
    developerName = "Ryan Ruhland"
    category = "Productivity"
    capabilities = @("Interactive", "Write")
    websiteURL = "https://workspace.google.com/products/calendar/"
    privacyPolicyURL = "https://policies.google.com/privacy"
    termsOfServiceURL = "https://policies.google.com/terms"
    defaultPrompt = @("Turn vague calendar requests into concise, specific events")
    brandColor = "#4285F4"
    screenshots = @()
  }
}

$mcpLauncher = [ordered]@{
  mcpServers = [ordered]@{
    "google-calendar-helper" = [ordered]@{
      command = "node"
      args = @($distServerPath)
      env = [ordered]@{
        GOOGLE_CAL_HELPER_ENV_PATH = $repoEnvPath
      }
    }
  }
}

Write-JsonFile -Path (Join-Path $PluginRoot ".codex-plugin\plugin.json") -Value $pluginManifest
Write-JsonFile -Path (Join-Path $PluginRoot ".mcp.json") -Value $mcpLauncher

$marketplace = if (Test-Path $MarketplacePath) {
  Get-Content -Path $MarketplacePath -Raw | ConvertFrom-Json
} else {
  [ordered]@{
    name = "local-plugins"
    interface = [ordered]@{
      displayName = "Local Plugins"
    }
    plugins = @()
  }
}

if (-not $marketplace.plugins) {
  $marketplace | Add-Member -NotePropertyName plugins -NotePropertyValue @() -Force
}

$existing = @($marketplace.plugins | Where-Object { $_.name -eq "google-calendar-helper" })
if ($existing.Count -eq 0) {
  $marketplace.plugins += [ordered]@{
    name = "google-calendar-helper"
    source = [ordered]@{
      source = "local"
      path = "./plugins/google-calendar-helper"
    }
    policy = [ordered]@{
      installation = "AVAILABLE"
      authentication = "ON_INSTALL"
    }
    category = "Productivity"
  }
}

Write-JsonFile -Path $MarketplacePath -Value $marketplace

if ($EnableInCodexConfig) {
  $codexConfigPath = Join-Path $HOME ".codex\config.toml"
  $configText = if (Test-Path $codexConfigPath) { Get-Content -Path $codexConfigPath -Raw } else { "" }
  $pluginSection = "[plugins.`"google-calendar-helper@local-plugins`"]"
  if ($configText -notmatch [regex]::Escape($pluginSection)) {
    if ($configText.Length -gt 0 -and -not $configText.EndsWith("`n")) {
      $configText += "`n"
    }
    $configText += "`n$pluginSection`nenabled = true`n"
    Set-Content -Path $codexConfigPath -Value $configText -Encoding UTF8
  }
}

Write-Host "Installed Google Calendar Helper plugin at $PluginRoot"
Write-Host "Marketplace entry written to $MarketplacePath"
if ($EnableInCodexConfig) {
  Write-Host "Codex config updated at $HOME\.codex\config.toml"
}
