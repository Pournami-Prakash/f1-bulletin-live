#!/usr/bin/env python3
"""Audit installed packages, including the upstream baseline of our local fork.

The SignalR Python code is identical to upstream 1.0.2. Audit that public version
explicitly so PyPI's absence of the local packaging tag cannot skip its code.
MessagePack is audited independently at its actual installed patched version.
"""
from importlib.metadata import distributions
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

# (package, version, advisory) accepted only while no fixed release exists.
# Pillow: ImageMath divide/modulo crash. It is a transitive dependency here and
# nothing in this repository calls ImageMath. A fix, a new version or any other
# advisory fails the audit again.
ACCEPTED_UNFIXED = {('pillow', '13.0.0', 'GHSA-rr9w-vmjp-9cg9')}


def unaccepted(entries):
    """Drop accepted advisories; keep every other vulnerability and skipped package."""
    remaining = []
    for entry in entries:
        vulns = [
            vuln for vuln in entry.get('vulns', [])
            if vuln.get('fix_versions') or not any(
                (entry['name'].lower(), entry.get('version'), advisory) in ACCEPTED_UNFIXED
                for advisory in [vuln['id'], *vuln.get('aliases', [])])
        ]
        if vulns or entry.get('skip_reason'):
            remaining.append({**entry, 'vulns': vulns} if 'vulns' in entry else entry)
    return remaining


def main():
    requirements = []
    for package in distributions():
        name, version = package.metadata['Name'], package.version
        if name.lower() == 'signalrcore' and version == '1.0.2+f1.1':
            manifest = json.loads((Path(__file__).resolve().parents[1] / 'vendor/signalrcore/source-sha256.json').read_text())
            actual = {str(path.relative_to(package.locate_file(''))): hashlib.sha256(path.read_bytes()).hexdigest()
                      for path in package.locate_file('signalrcore').rglob('*.py')}
            if actual != manifest:
                raise RuntimeError('SignalR source differs from the verified upstream baseline; review and audit the fork before continuing')
            version = '1.0.2'
            print('Auditing local SignalR fork code against upstream signalrcore==1.0.2; auditing installed MessagePack separately.', flush=True)
        requirements.append(f'{name}=={version}')

    with TemporaryDirectory(prefix='f1-audit-') as temporary:
        inventory = Path(temporary) / 'requirements.txt'
        inventory.write_text('\n'.join(sorted(set(requirements))) + '\n')
        result = subprocess.run([sys.executable, '-m', 'pip_audit', '--no-deps', '--disable-pip',
                                 '--progress-spinner', 'off', '--format', 'json', '-r', str(inventory)],
                                capture_output=True, text=True)
        if not result.stdout:
            print(result.stderr, file=sys.stderr)
            sys.exit(result.returncode or 1)
        report = json.loads(result.stdout)
        reported = [entry for entry in report['dependencies'] if entry.get('vulns') or entry.get('skip_reason')]
        findings = unaccepted(reported)
        if findings != reported:
            print('Accepted advisories with no fixed release:', ', '.join(sorted(a for _, _, a in ACCEPTED_UNFIXED)), flush=True)
        print(json.dumps({'auditedPackages': len(report['dependencies']), 'findingsOrSkippedPackages': findings}))
        # pip-audit exits 1 when it reports vulnerabilities; any other failure must still fail here.
        failed_without_report = result.returncode != 0 and not reported
        sys.exit(1 if findings or failed_without_report or result.returncode not in (0, 1) else 0)


if __name__ == '__main__':
    main()
