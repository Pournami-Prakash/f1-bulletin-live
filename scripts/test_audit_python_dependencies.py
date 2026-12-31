import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    'audit_python_dependencies', Path(__file__).with_name('audit-python-dependencies.py'))
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


def entry(name='pillow', version='13.0.0', advisory='GHSA-rr9w-vmjp-9cg9', fixes=()):
    return {'name': name, 'version': version,
            'vulns': [{'id': 'CVE-2026-137940', 'aliases': [advisory], 'fix_versions': list(fixes)}]}


class AcceptedAdvisoryTests(unittest.TestCase):
    def test_unfixed_pillow_advisory_is_accepted(self):
        self.assertEqual(audit.unaccepted([entry()]), [])

    def test_everything_else_still_fails(self):
        for finding in (entry(fixes=['13.0.1']), entry(version='13.0.1'), entry(name='other'),
                        entry(advisory='GHSA-other'), {'name': 'local', 'skip_reason': 'not on PyPI'}):
            with self.subTest(finding=finding):
                self.assertEqual(audit.unaccepted([finding]), [finding])

    def test_a_second_pillow_advisory_is_kept(self):
        both = entry()
        other = entry(advisory='GHSA-other')['vulns'][0]
        both['vulns'].append(other)
        self.assertEqual(audit.unaccepted([both])[0]['vulns'], [other])


if __name__ == '__main__':
    unittest.main()
