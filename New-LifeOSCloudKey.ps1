[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) {
    throw 'Use Windows PowerShell on your trusted PC.'
}
$directory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'LifeOS'
New-Item -ItemType Directory -Force -Path $directory | Out-Null
$path = Join-Path $directory 'cloud-key.xml'
if (Test-Path -LiteralPath $path) {
    $secret = Import-Clixml -LiteralPath $path
} else {
    $rsa = [System.Security.Cryptography.RSA]::Create()
    try {
        $rsa.KeySize = 3072
        $req = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
            'CN=LifeOS Cloud Key', $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256,
            [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
        $now = [DateTimeOffset]::UtcNow
        $cert = $req.CreateSelfSigned($now.AddMinutes(-5), $now.AddYears(10))
        $bytes = $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, '')
        $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
        $secret | Export-Clixml -LiteralPath $path -NoClobber
    } finally {
        if ($cert) { $cert.Dispose() }
        $rsa.Dispose()
    }
}
if ($secret -isnot [Security.SecureString]) { throw 'Unexpected key format.' }
Write-Host 'A private certificate is saved for your Windows account. Never share it or commit it.'
if ((Read-Host 'Copy Cloud__KeyPfx to your clipboard? Disable clipboard sync/history first. Type COPY') -ceq 'COPY') {
    Set-Clipboard -Value ([System.Net.NetworkCredential]::new('', $secret).Password)
    Write-Host 'Save a separate copy in a password manager and paste into Render. Clear the clipboard afterward.'
}
