# Run from the repository root in PowerShell 7 under the release owner's account.
param([Parameter(Mandatory)][version]$Version, [switch]$LocalOnly)
$ErrorActionPreference = 'Stop'
if ($Version.Build -lt 0 -or $Version.Revision -gt 0) { throw 'Expected major.minor.patch' }
$number = $Version.ToString(3)
$assembly = "$number.0"
$key = [Security.Cryptography.CngKey]::Open('SilverniaAtlas-release-2026')
$rsa = [Security.Cryptography.RSACng]::new($key)
if ($rsa.ToXmlString($false) -ne (Get-Content desktop/release-public.xml -Raw).Trim()) { throw 'Unexpected release key' }

npm.cmd run data
if ($LASTEXITCODE) { throw 'catalog build failed' }
npm.cmd run check
if ($LASTEXITCODE) { throw 'check failed' }
# Never pack a previous build, test logs, personal data or the website's ZIP.
$work = New-Item -ItemType Directory -Path (Join-Path 'release' ("build-$number-"+[guid]::NewGuid()))
$app = Join-Path $work 'app'
dotnet build desktop -c Release "-p:Version=$number" -o $app
if ($LASTEXITCODE) { throw 'desktop build failed' }
$exe = Join-Path $app 'Silvernia.exe'
if ([Reflection.AssemblyName]::GetAssemblyName($exe).Version.ToString() -ne $assembly) { throw 'Assembly version mismatch' }
function Test-SilverniaBuild([string]$Arguments) {
    $run = Start-Process $exe -ArgumentList $Arguments -PassThru -WindowStyle Hidden
    if (!$run.WaitForExit(90000) -or $run.ExitCode -ne 0) { throw "Failed $Arguments" }
}
Test-SilverniaBuild '--test'
Copy-Item desktop/README.md $app
$zip = Join-Path $work 'Silvernia-Windows-x64.zip'
Get-ChildItem $app | Where-Object Name -NotIn 'dll','Silvernia.pdb','test.log' |
    Compress-Archive -DestinationPath $zip -CompressionLevel Fastest
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash
$payload = [Text.Encoding]::ASCII.GetBytes("Silvernia-Windows-x64`n$assembly`n$hash`n")
$signature = $rsa.SignData($payload,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
$rsa.Dispose()
$key.Dispose()
$manifest = Join-Path $work 'version.txt'
Set-Content $manifest @($assembly,$hash,[Convert]::ToBase64String($signature)) -Encoding ascii
Test-SilverniaBuild ('--test-update "' + $work.FullName + '"')
if ($LocalOnly) {
    Write-Output "Validated local build $assembly $hash at $zip"
    return
}
Copy-Item $zip public/downloads/ -Force
Copy-Item $manifest public/downloads/ -Force
# Compatibility with the 1.1.0 client that reads the first two lines.
Copy-Item $manifest desktop/version.txt -Force
Write-Output "Validated $assembly $hash at $app"
