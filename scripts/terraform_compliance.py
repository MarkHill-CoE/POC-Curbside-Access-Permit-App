
import re
import sys
import argparse
from typing import List, Dict

# Compliance Standards
PRIMARY_REGION = "ca-central-1"
COMPLIANT_REGIONS = [PRIMARY_REGION, "canada-central"]

def audit_terraform_content(content: str) -> List[Dict]:
    """
    Parses Terraform HCL content to identify resources and check regional compliance.
    """
    results = []
    
    # 1. Extract the default provider region
    provider_match = re.search(r'provider\s+"aws"\s*\{[^}]*region\s*=\s*"([^"]+)"', content)
    default_region = provider_match.group(1) if provider_match else "unknown"

    # 2. Extract targeted resources (S3, RDS, Lambda)
    resource_pattern = re.compile(
        r'resource\s+"(aws_s3_bucket|aws_db_instance|aws_lambda_function)"\s+"([^"]+)"\s*\{([\s\S]*?)\}',
        re.MULTILINE
    )

    for match in resource_pattern.finditer(content):
        res_type = match.group(1)
        res_name = match.group(2)
        res_body = match.group(3)

        # Look for explicit region overrides (e.g., in provider alias or resource tags)
        region_attr_match = re.search(r'region\s*=\s*"([^"]+)"', res_body)
        res_region = region_attr_match.group(1) if region_attr_match else default_region

        # Determine Compliance Status
        is_compliant = res_region in COMPLIANT_REGIONS
        status = "✅ COMPLIANT" if is_compliant else "❌ WARNING: SHADOW IT"

        results.append({
            "Resource Name": res_name,
            "Type": res_type,
            "Region": res_region,
            "Status": status
        })

    return results

def generate_compliance_report(findings: List[Dict]):
    """
    Generates a Markdown report mapping resources to regions and flagging non-compliant infrastructure.
    """
    if not findings:
        print("# Terraform Compliance Audit\n\nNo audited resources (S3, RDS, Lambda) found in configuration.")
        return

    print("# Infrastructure Compliance Audit Report")
    print(f"Organization Policy: Data Sovereignty Preference (Canada)\n")
    
    print("## Resource Mapping Table")
    print("| Resource Name | Resource Type | Region | Compliance Status |")
    print("| :--- | :--- | :--- | :--- |")
    
    violations = []
    for f in findings:
        print(f"| {f['Resource Name']} | {f['Type']} | {f['Region']} | {f['Status']} |")
        if "SHADOW IT" in f['Status']:
            violations.append(f)
            
    print(f"\n## Compliance Audit Verdict")
    if violations:
        print(f"🚩 **NON-COMPLIANT**: {len(violations)} resource(s) detected in undisclosed foreign regions.")
        print("\n### Shadow IT Risks:")
        for v in violations:
            print(f"- **{v['Resource Name']}**: Provisioned in `{v['Region']}`. Cross-border data transfer may violate sovereignty policies.")
    else:
        print("✅ **COMPLIANT**: All audited resources are provisioned within approved Canadian regions.")

def main():
    parser = argparse.ArgumentParser(description="Audit .tf files for Canadian data sovereignty compliance.")
    parser.add_argument("--file", help="Path to the Terraform file")
    args = parser.parse_args()

    content = ""
    if args.file:
        with open(args.file, 'r') as f:
            content = f.read()
    elif not sys.stdin.isatty():
        content = sys.stdin.read()
    else:
        print("Error: No input provided. Use --file or pipe content to stdin.")
        return

    findings = audit_terraform_content(content)
    generate_compliance_report(findings)

if __name__ == "__main__":
    main()
