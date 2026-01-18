
import os
import re
import json
import mmap
import argparse

# Whitelist of common test patterns or invalid placeholder data
WHITELIST = {
    '000-000-000', '123-456-789', '987-654-321',
    '000000000', '123456789', '987654321',
    '000 000 000', '123 456 789', '987 654 321'
}

# Extensive list of Canadian Area Codes for targeted detection
CA_AREA_CODES = [
    '403', '780', '587', '825',  # AB
    '604', '250', '778', '236', '672',  # BC
    '204', '431',  # MB
    '506',  # NB
    '709',  # NL
    '902', '782',  # NS/PE
    '416', '647', '437', '905', '289', '365', '519', '226', '548', '613', '343', '705', '249', '807',  # ON
    '514', '438', '450', '579', '418', '581', '819', '873',  # QC
    '306', '639',  # SK
    '867'  # North
]

# Regex Patterns
# SIN: Matches 9 digits with optional separators
SIN_REGEX = re.compile(r'\b(\d{3}[- ]?\d{3}[- ]?\d{3})\b')

# Phone: Matches various CA formats including +1, area codes in parens, etc.
PHONE_REGEX = re.compile(
    r'(?:\+1[- ]?)?\(?([2-9]\d{2})\)?[- ]?(\d{3})[- ]?(\d{4})'
)

def validate_luhn(sin_str):
    """
    Applies the Luhn Algorithm to validate a Canadian SIN.
    A SIN is 9 digits long.
    """
    digits = [int(d) for d in re.sub(r'[- ]', '', sin_str)]
    if len(digits) != 9:
        return False
    
    checksum = 0
    for i, digit in enumerate(digits):
        if i % 2 == 1:  # Even index in 1-based (2nd, 4th, etc.)
            multiplied = digit * 2
            checksum += multiplied if multiplied < 10 else (multiplied - 9)
        else:
            checksum += digit
            
    return checksum % 10 == 0

def redact(match_str, match_type):
    """Provides a redacted snippet for secure reporting."""
    clean = re.sub(r'[- ]', '', match_str)
    if match_type == 'SIN':
        # Redact middle and end for SIN
        return f"{match_str[:3]}-***-***"
    else:
        # Redact middle exchange for Phone
        return f"{match_str[:5]}***-**{match_str[-2:]}"

def scan_file(file_path):
    results = []
    try:
        with open(file_path, 'rb') as f:
            # Handle empty files
            if os.path.getsize(file_path) == 0:
                return []
                
            with mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as mm:
                line_number = 1
                # Readline from mmap is efficient for large log files
                for line_bytes in iter(mm.readline, b""):
                    try:
                        line = line_bytes.decode('utf-8', errors='ignore')
                    except Exception:
                        continue
                    
                    # Search for SINs
                    for match in SIN_REGEX.finditer(line):
                        potential_sin = match.group(1)
                        if potential_sin in WHITELIST:
                            continue
                        
                        if validate_luhn(potential_sin):
                            results.append({
                                "file_path": file_path,
                                "line_number": line_number,
                                "detected_type": "SIN",
                                "context": redact(potential_sin, "SIN")
                            })

                    # Search for Phone Numbers
                    for match in PHONE_REGEX.finditer(line):
                        area_code = match.group(1)
                        if area_code in CA_AREA_CODES:
                            full_match = match.group(0)
                            results.append({
                                "file_path": file_path,
                                "line_number": line_number,
                                "detected_type": "Phone (CA)",
                                "context": redact(full_match, "Phone")
                            })
                    
                    line_number += 1
    except Exception as e:
        # Log error in non-intrusive way for batch processing
        return [{"file_path": file_path, "error": str(e)}]
        
    return results

def main():
    parser = argparse.ArgumentParser(description="PIPEDA Safeguard 7 - Canadian Privacy DLP Scanner")
    parser.add_argument("target_dir", help="Directory to scan for sensitive data")
    parser.add_argument("--output", help="Path to save JSON results", default="scan_results.json")
    args = parser.parse_args()

    all_findings = []
    
    print(f"[*] Starting DLP Scan in: {args.target_dir}")
    
    for root, _, files in os.walk(args.target_dir):
        for file in files:
            # Basic filters: skip common binary or heavy build artifacts
            if file.endswith(('.png', '.jpg', '.exe', '.pyc', '.node', '.dll', '.so')):
                continue
                
            file_path = os.path.join(root, file)
            findings = scan_file(file_path)
            if findings:
                all_findings.extend(findings)

    # Structured Output for Compliance Review
    with open(args.output, 'w') as out_f:
        json.dump(all_findings, out_f, indent=2)

    print(f"[+] Scan Complete. Found {len(all_findings)} potential policy violations.")
    print(f"[+] Detailed report saved to: {args.output}")

if __name__ == "__main__":
    main()
