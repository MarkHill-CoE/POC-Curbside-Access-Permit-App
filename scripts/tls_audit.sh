#!/bin/bash

# Configuration
INPUT_FILE="domains.txt"
OUTPUT_FILE="tls_audit_report.md"

# Check for dependencies
if ! command -v nmap &> /dev/null; then
    echo "Error: nmap is not installed. Please install it to continue."
    exit 1
fi

if ! command -v openssl &> /dev/null; then
    echo "Error: openssl is not installed. Please install it to continue."
    exit 1
fi

if [[ ! -f "$INPUT_FILE" ]]; then
    echo "Error: $INPUT_FILE not found. Please create it with a list of domains."
    exit 1
fi

# Initialize Report
cat <<EOF > "$OUTPUT_FILE"
# TLS/SSL Compliance Audit Report
Generated on: $(date)

## Summary Table
| Domain | Supported Protocols | Weak Ciphers Found | Compliance Status |
| :--- | :--- | :--- | :--- |
EOF

echo "[*] Starting TLS/SSL audit for domains in $INPUT_FILE..."

while IFS= read -r domain || [[ -n "$domain" ]]; do
    # Skip empty lines and comments
    [[ -z "$domain" || "$domain" =~ ^# ]] && continue
    
    # Clean domain string (remove whitespace/carriage returns)
    domain=$(echo "$domain" | tr -d '\r' | xargs)
    
    echo "[*] Auditing $domain..."

    # Use nmap for comprehensive protocol and cipher enumeration
    # This script leverages nmap's engine which handles protocol negotiation more broadly than standard openssl binaries
    SCAN_RESULT=$(nmap -p 443 --script ssl-enum-ciphers "$domain" 2>/dev/null)

    if [[ -z "$SCAN_RESULT" ]]; then
        echo "| $domain | UNREACHABLE | N/A | ⚠️ ERROR |" >> "$OUTPUT_FILE"
        continue
    fi

    # Protocol Detection Logic
    PROTOCOLS=""
    WEAK_PROTOCOLS_FOUND=false
    
    # Flags for specific protocols
    [[ "$SCAN_RESULT" =~ "SSLv2" ]] && { PROTOCOLS+="SSLv2 "; WEAK_PROTOCOLS_FOUND=true; }
    [[ "$SCAN_RESULT" =~ "SSLv3" ]] && { PROTOCOLS+="SSLv3 "; WEAK_PROTOCOLS_FOUND=true; }
    [[ "$SCAN_RESULT" =~ "TLSv1.0" ]] && { PROTOCOLS+="TLS 1.0 "; WEAK_PROTOCOLS_FOUND=true; }
    [[ "$SCAN_RESULT" =~ "TLSv1.1" ]] && { PROTOCOLS+="TLS 1.1 "; WEAK_PROTOCOLS_FOUND=true; }
    [[ "$SCAN_RESULT" =~ "TLSv1.2" ]] && PROTOCOLS+="TLS 1.2 "
    [[ "$SCAN_RESULT" =~ "TLSv1.3" ]] && PROTOCOLS+="TLS 1.3 "

    # Cipher Analysis Logic
    WEAK_CIPHERS=""
    # Searching for NULL, RC4, or DES in the cipher list
    [[ "$SCAN_RESULT" =~ "NULL" ]] && WEAK_CIPHERS+="NULL "
    [[ "$SCAN_RESULT" =~ "RC4" ]] && WEAK_CIPHERS+="RC4 "
    [[ "$SCAN_RESULT" =~ "DES" ]] && WEAK_CIPHERS+="DES "

    # Compliance Status Determination
    COMPLIANCE="✅ Compliant"
    if [ "$WEAK_PROTOCOLS_FOUND" = true ] || [ -n "$WEAK_CIPHERS" ]; then
        COMPLIANCE="❌ NON-COMPLIANT"
    fi

    # Handle cases where no protocols were detected at all
    if [[ -z "$PROTOCOLS" ]]; then
        PROTOCOLS="Unknown"
        COMPLIANCE="⚠️ Review Required"
    fi

    # Format the data for Markdown
    PROTO_STR=$(echo "$PROTOCOLS" | sed 's/ $//' | sed 's/ /, /g')
    CIPHER_STR=$(echo "$WEAK_CIPHERS" | sed 's/ $//' | sed 's/ /, /g')
    [ -z "$CIPHER_STR" ] && CIPHER_STR="None"

    # Append row to summary table
    echo "| $domain | $PROTO_STR | $CIPHER_STR | $COMPLIANCE |" >> "$OUTPUT_FILE"

done < "$INPUT_FILE"

# Append Remediation Appendix
cat <<EOF >> "$OUTPUT_FILE"

---

## Appendix: Remediation Guidance

### 1. Nginx Configuration
To secure an Nginx server, update your SSL configuration to explicitly allow only modern protocols and strong ciphers. This configuration also enables HSTS to force secure connections.

\`\`\`nginx
server {
    listen 443 ssl http2;
    server_name example.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    # Protocol Support: Disable SSLv2, SSLv3, TLSv1.0, TLSv1.1
    ssl_protocols TLSv1.2 TLSv1.3;

    # Modern Cipher Suites (Mozilla Intermediate Profile)
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    # Enable HSTS (HTTP Strict Transport Security)
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
}
\`\`\`

### 2. Apache Configuration
Update your VirtualHost configuration to mitigate protocol-based vulnerabilities:

\`\`\`apache
<VirtualHost *:443>
    ServerName example.com

    SSLEngine on
    SSLCertificateFile "/path/to/cert.pem"
    SSLCertificateKeyFile "/path/to/key.pem"

    # Protocol Support: Explicitly remove weak versions
    SSLProtocol all -SSLv2 -SSLv3 -TLSv1 -TLSv1.1

    # Cipher Suites
    SSLCipherSuite ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384
    SSLHonorCipherOrder off

    # Enable HSTS
    Header always set Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
</VirtualHost>
\`\`\`
EOF

echo "[+] Audit complete. Detailed report saved to $OUTPUT_FILE"
chmod +x scripts/tls_audit.sh