from __future__ import annotations

import unittest
from pathlib import Path


APP_ROOT = Path(__file__).resolve().parents[1]


class AccessibilityContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.main_source = (APP_ROOT / "src/main.ts").read_text(encoding="utf-8")

    def test_evidence_drawer_is_a_named_modal_dialog(self) -> None:
        self.assertIn('role="dialog"', self.main_source)
        self.assertIn('aria-modal="true"', self.main_source)
        self.assertIn('aria-labelledby="drawer-title"', self.main_source)
        self.assertIn('<h2 id="drawer-title">', self.main_source)

    def test_modal_navigation_is_isolated_and_focus_is_restored(self) -> None:
        self.assertIn(
            'document.querySelectorAll<HTMLElement>("header, main, footer")',
            self.main_source,
        )
        self.assertIn("region.inert = true", self.main_source)
        self.assertIn("region.inert = false", self.main_source)
        self.assertIn("trapDrawerFocus(event)", self.main_source)
        self.assertIn("drawerReturnFocus?.focus()", self.main_source)


if __name__ == "__main__":
    unittest.main()
