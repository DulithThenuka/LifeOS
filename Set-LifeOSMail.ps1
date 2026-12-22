[CmdletBinding()]
param([switch]$Forget)
$ErrorActionPreference = 'Stop'
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) {
    throw 'Life OS local mail storage requires Windows. Use server environment variables on other systems.'
}
$folder = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'LifeOS'
$file = Join-Path $folder 'gmail.xml'
if ($Forget) {
    if (Test-Path -LiteralPath $file) {
        Remove-Item -LiteralPath $file -ErrorAction Stop
    }
    Write-Host 'Saved Gmail settings removed. Restart Life OS in a fresh terminal.'
    return
}
if ((Test-Path -LiteralPath $file) -and (Read-Host 'Replace saved Gmail settings? Type YES to continue') -cne 'YES') {
    return
}
$address = (Read-Host 'Gmail address for sending Life OS emails').Trim()
if ($address -notmatch '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$' -or ([System.Net.Mail.MailAddress]::new($address)).Address -ne $address) {
    throw 'Enter one complete email address.'
}
function ConvertTo-LifeOSAppPassword {
    param([Security.SecureString]$InputSecret)
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($InputSecret)
    $normalized = [Security.SecureString]::new()
    try {
        for ($i = 0; $i -lt $InputSecret.Length; $i++) {
            $character = [char]([Runtime.InteropServices.Marshal]::ReadInt16($pointer, 2 * $i) -band 65535)
            if (![char]::IsWhiteSpace($character)) { $normalized.AppendChar($character) }
        }
        if ($normalized.Length -ne 16) {
            $count = $normalized.Length
            $normalized.Dispose()
            throw "Received $count characters after removing spaces. Enter the 16-character Google app password."
        }
        $normalized.MakeReadOnly()
        return $normalized
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}
$inputSecret = Read-Host 'Google app password (spaces are OK)' -AsSecureString
try { $secret = ConvertTo-LifeOSAppPassword $inputSecret } finally { $inputSecret.Dispose() }
$credential = [System.Management.Automation.PSCredential]::new($address, $secret)
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$credential | Export-Clixml -LiteralPath $file -Force
Write-Host 'Saved for this Windows user. Start Life OS in a fresh terminal to use Gmail on port 465.'
