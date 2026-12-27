"""Unit tests for CSV validation and deduplication in import_csv.py."""

import io
import unittest
from pathlib import Path

from import_csv import parse_csv

HEADER = "date,symbol,name,sector,open,high,low,close,volume\n"


class TestImportCsv(unittest.TestCase):
    def test_valid_rows_and_whitespace_normalization(self) -> None:
        csv_text = HEADER + "2026-12-17, alphaeng , Alpha Engineering Ltd , Capital Goods ,100.00,105.00,99.50,104.25,12000\n"
        result = parse_csv(io.StringIO(csv_text))
        self.assertEqual(result.total_rows, 1)
        self.assertEqual(len(result.valid_rows), 1)
        self.assertEqual(result.invalid_rows, 0)
        self.assertEqual(result.duplicate_rows, 0)
        self.assertEqual(result.valid_rows[0].symbol, "ALPHAENG")

    def test_skips_invalid_date_negative_close_missing_volume_and_bad_ohlc(self) -> None:
        csv_text = (
            HEADER
            + "2026-13-01,CORALBANK,Coral Bank Ltd,Banking,850,855,845,852,1400000\n"
            + "2026-12-11,BHARATCHEM,Bharat Chemicals Ltd,Chemicals,600.1,604,596.2,601.5,\n"
            + "2026-12-04,EVERGREENFMCG,Evergreen FMCG Ltd,FMCG,2100,2090,2110,-5,90000\n"
            + "2026-12-05,ALPHAENG,Alpha Engineering Ltd,Capital Goods,100,101,99,105,1000\n"
        )
        result = parse_csv(io.StringIO(csv_text))
        self.assertEqual(len(result.valid_rows), 0)
        self.assertEqual(result.invalid_rows, 4)

    def test_invalid_row_does_not_mask_later_valid_row(self) -> None:
        csv_text = (
            HEADER
            + "2026-12-11,BHARATCHEM,Bharat Chemicals Ltd,Chemicals,600.1,604,596.2,601.5,\n"
            + "2026-12-11,BHARATCHEM,Bharat Chemicals Ltd,Chemicals,687.09,687.69,683.82,684.39,447803\n"
        )
        result = parse_csv(io.StringIO(csv_text))
        self.assertEqual(result.invalid_rows, 1)
        self.assertEqual(result.duplicate_rows, 0)
        self.assertEqual(len(result.valid_rows), 1)
        self.assertEqual(result.valid_rows[0].volume, 447803)

    def test_deduplicates_valid_duplicate_rows(self) -> None:
        csv_text = (
            HEADER
            + "2026-11-04,ALPHAENG,Alpha Engineering Ltd,Capital Goods,1186.66,1210.54,1186.33,1207.5,173314\n"
            + "2026-11-04,ALPHAENG,Alpha Engineering Ltd,Capital Goods,1186.66,1210.54,1186.33,1207.5,173314\n"
        )
        result = parse_csv(io.StringIO(csv_text))
        self.assertEqual(len(result.valid_rows), 1)
        self.assertEqual(result.duplicate_rows, 1)
        self.assertEqual(result.invalid_rows, 0)

    def test_missing_required_column_raises(self) -> None:
        with self.assertRaises(ValueError):
            parse_csv(io.StringIO("date,symbol,close\n2026-12-17,ALPHAENG,100\n"))

    def test_sample_csv_produces_expected_counts(self) -> None:
        sample_path = Path(__file__).resolve().parent.parent / "data" / "sample_prices.csv"
        if not sample_path.exists():
            self.skipTest("sample_prices.csv not present")
        with sample_path.open("r", encoding="utf-8-sig", newline="") as handle:
            result = parse_csv(handle)
        self.assertEqual(result.total_rows, 445)
        self.assertEqual(len(result.valid_rows), 441)
        self.assertEqual(result.invalid_rows, 3)
        self.assertEqual(result.duplicate_rows, 1)


if __name__ == "__main__":
    unittest.main()
