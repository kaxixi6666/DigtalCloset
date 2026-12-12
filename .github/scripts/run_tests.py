"""CI requires a populated suite with every test executed."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path.cwd()))
suite = unittest.defaultTestLoader.discover("tests")
result = unittest.TextTestRunner().run(suite)
if not result.testsRun or result.skipped:
    sys.exit("Required tests missing or skipped")
sys.exit(not result.wasSuccessful())
