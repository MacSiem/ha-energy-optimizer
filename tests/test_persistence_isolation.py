"""Regression coverage for component-local persistence isolation."""
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
# The served file is minified since 4.1.2 (local names are shortened there), so the
# component-local helper is checked in the card sources it is built from, and the
# forbidden window singleton in both.
SHIPPED = "ha-energy-optimizer.js"
SOURCES = (
    "src/energy-insights.js",
    "src/energy-email.js",
)


class PersistenceIsolationTest(unittest.TestCase):
    def test_persistence_never_uses_a_window_singleton(self):
        for relative_path in (SHIPPED, *SOURCES):
            with self.subTest(path=relative_path):
                source = (ROOT / relative_path).read_text(encoding="utf-8")
                self.assertNotIn("window._haToolsPersistence", source)
                self.assertNotIn("_haToolsPersistence", source)
                self.assertNotIn("full impl in ha-tools-panel", source)

    def test_each_card_keeps_its_own_persistence_helper(self):
        for relative_path in SOURCES:
            with self.subTest(path=relative_path):
                source = (ROOT / relative_path).read_text(encoding="utf-8")
                self.assertIn("const haToolsPersistence = {", source)
        # The helper's storage keys survive minification unchanged.
        self.assertIn("ha-tools-", (ROOT / SHIPPED).read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
