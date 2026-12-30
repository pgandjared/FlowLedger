# Windows PowerShell 7. Creates an isolated, signed Android release.
[CmdletBinding()]
param([switch]$CreateSigningKey, [switch]$Offline)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
function Assert-LedgerStep([string]$name) {
    if ($LASTEXITCODE -ne 0) { throw "$name failed ($LASTEXITCODE)" }
}
$originalPassword = $env:FLOWLEDGER_SIGN_PASS
try {
    if (Test-Path -LiteralPath "$root\.tools\sdk\platforms\android-36\android.jar") {
        $env:ANDROID_HOME="$root\.tools\sdk"
        $env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
        $env:ANDROID_USER_HOME="$root\.tools\android-user"
        $env:GRADLE_USER_HOME="$root\.tools\gradle"
    }
    if (!$env:ANDROID_HOME) { throw 'Set ANDROID_HOME (SDK 36 with Build Tools 35.0.0).' }
    if (!$env:JAVA_HOME) {
        $property=(& java.exe -XshowSettings:properties -version 2>&1 | Select-String '^\s*java\.home\s*=' | Select-Object -First 1).Line
        $env:JAVA_HOME=($property -split '=',2)[1].Trim()
    }
    $tools="$env:ANDROID_HOME\build-tools\35.0.0"
    $keyDir=Join-Path $root '.signing'
    $key=Join-Path $keyDir 'flowledger.p12'
    $pass=Join-Path $keyDir 'password.txt'
    if ($CreateSigningKey) {
        if ((Test-Path -LiteralPath $key) -or (Test-Path -LiteralPath $pass)) { throw 'Refusing to replace existing signing material.' }
        $null=New-Item -ItemType Directory -Path $keyDir -Force
        $owner=[System.Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl=Get-Acl -LiteralPath $keyDir
        $acl.SetAccessRuleProtection($true,$false)
        $rule=[System.Security.AccessControl.FileSystemAccessRule]::new($owner,'FullControl','ContainerInherit, ObjectInherit','None','Allow')
        $acl.SetAccessRule($rule)
        Set-Acl -LiteralPath $keyDir -AclObject $acl
        $bytes=[byte[]]::new(36)
        $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        $rng.Dispose()
        $env:FLOWLEDGER_SIGN_PASS=[Convert]::ToBase64String($bytes)
        & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $key -alias flowledger -storetype PKCS12 -keyalg RSA -keysize 4096 -sigalg SHA256withRSA -validity 10000 -dname 'CN=FlowLedger, OU=Personal Android, O=FlowLedger' -storepass:env FLOWLEDGER_SIGN_PASS
        Assert-LedgerStep 'Signing key creation'
        [IO.File]::WriteAllText($pass,$env:FLOWLEDGER_SIGN_PASS,[Text.Encoding]::ASCII)
    }
    if (!(Test-Path -LiteralPath $key)) { throw 'Missing .signing/flowledger.p12. Restore the original key for upgrades.' }
    if (!(Test-Path -LiteralPath $pass) -and !$originalPassword) { throw 'Missing signing password.' }
    # Avoid passing credentials to npm scripts or the front-end build.
    $env:FLOWLEDGER_SIGN_PASS=$null
    & npm.cmd test
    Assert-LedgerStep 'Tests'
    & npm.cmd run build
    Assert-LedgerStep 'Type check and web build'
    & .\node_modules\.bin\cap.cmd sync android
    Assert-LedgerStep 'Capacitor sync'
    $env:FLOWLEDGER_SIGN_PASS=if (Test-Path -LiteralPath $pass) {[IO.File]::ReadAllText($pass).Trim()} else {$originalPassword}
    $arguments=@('--no-daemon','--console','plain',':app:assembleRelease')
    if ($Offline) { $arguments+='--offline' }
    & .\android\gradlew.bat -p android @arguments
    Assert-LedgerStep 'Gradle release'
    $env:FLOWLEDGER_SIGN_PASS=$null
    $apk="$root\android\app\build\outputs\apk\release\app-release.apk"
    if (!(Test-Path -LiteralPath $apk)) { throw 'Signed APK not generated.' }
    & "$tools\zipalign.exe" -c -P 16 4 $apk
    Assert-LedgerStep 'Zip alignment'
    & "$tools\apksigner.bat" verify --verbose --print-certs $apk
    Assert-LedgerStep 'APK verification'
    $permissionDump=(& "$tools\aapt.exe" dump permissions $apk | Out-String)
    Assert-LedgerStep 'Manifest permissions'
    if($permissionDump -match 'android.permission.(INTERNET|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE)'){throw 'Unexpected Android permission.'}
    Write-Output $permissionDump
    Get-FileHash -LiteralPath $apk -Algorithm SHA256 | Format-List
} finally {
    $env:FLOWLEDGER_SIGN_PASS=$originalPassword
    Pop-Location
}

