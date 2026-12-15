param(
 [Parameter(Mandatory)][string]$Wix,
 [string]$Player = "$PSScriptRoot\..\target\release\aoi.exe",
 [string]$Out = "$PSScriptRoot\..\target\setup",
 [switch]$TestPackage
)
$ErrorActionPreference = 'Stop'
$Player = (Resolve-Path -LiteralPath $Player).Path
$Wix = (Resolve-Path -LiteralPath $Wix).Path
$root = (Resolve-Path -LiteralPath "$PSScriptRoot\..").Path
$Out = (New-Item -ItemType Directory -Force -Path $Out).FullName
$fx = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$version = (Get-Item -LiteralPath $Player).VersionInfo.ProductVersion
if ($version -notmatch '^\d+\.\d+\.\d+$' -or (!$TestPackage -and $version -ne (Get-Content -Raw -LiteralPath "$root\tauri.conf.json"|ConvertFrom-Json).version)){throw 'Build the matching release first.'}
$name = 'aoi'
$product = [guid]::NewGuid().ToString('B').ToUpperInvariant()
$codes = @('ABE91487-7947-4F85-9906-CC75FEFB592E','DB4F39E7-A75B-4956-81C2-BC5A93DD9272','6BE4E286-953A-4FD7-9315-44D5B6393AA1','34426626-7602-440C-9948-260F8F688B65','3B56682F-B23D-49AF-9679-90F872101F2A')
$flags = '/define:RELEASE'
if($TestPackage){
 $name='aoi QA 41'
 $codes=$codes -replace '^.', '0'
 $flags='/define:QA'
}
& "$Wix\candle.exe" -nologo -arch x64 "-dPlayer=$Player" "-dIcon=$root\icons\icon.ico" "-dName=$name" "-dProductCode=$product" "-dVersion=$version" "-dUpgrade=$($codes[0])" "-dPlayerCode=$($codes[1])" "-dSettingsCode=$($codes[2])" "-dStartCode=$($codes[3])" "-dDesktopCode=$($codes[4])" -out "$Out\player.wixobj" "$PSScriptRoot\player.wxs"
if ($LASTEXITCODE){throw 'candle failed'}
& "$Wix\light.exe" -nologo -sval -spdb -out "$Out\player.msi" "$Out\player.wixobj"
if ($LASTEXITCODE){throw 'light failed'}
$sha=(Get-FileHash -LiteralPath $Player).Hash
$msihash=(Get-FileHash -LiteralPath "$Out\player.msi").Hash
$size=(Get-Item -LiteralPath $Player).Length
@"
[assembly:System.Reflection.AssemblyVersion("$version.0")]
[assembly:System.Reflection.AssemblyInformationalVersion("$version")]
[assembly:System.Reflection.AssemblyProduct("aoi")]
[assembly:System.Reflection.AssemblyTitle("aoi setup")]
static class Build {
 public const string App="$name", Product="$product", Version="$version", Hash="$sha", MsiHash="$msihash";
 public const long Size=$size;
}
"@ | Set-Content -LiteralPath "$Out\Version.cs" -Encoding UTF8
& "$fx\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 $flags "/win32icon:$root\icons\icon.ico" "/resource:$Out\player.msi,player.msi" "/resource:$PSScriptRoot\Setup.xaml,Setup.xaml" "/reference:$fx\WPF\PresentationFramework.dll" "/reference:$fx\WPF\PresentationCore.dll" "/reference:$fx\WPF\WindowsBase.dll" "/reference:$fx\System.Xaml.dll" "/reference:$fx\System.Windows.Forms.dll" "/out:$Out\aoi-setup.exe" "$Out\Version.cs" "$PSScriptRoot\Setup.cs" "$PSScriptRoot\Artwork.cs"
if ($LASTEXITCODE){throw 'Setup compilation failed'}
Get-FileHash -LiteralPath "$Out\aoi-setup.exe"
