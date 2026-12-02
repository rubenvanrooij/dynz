---
"dynz": patch
---

`max_precision` counts decimals correctly for numbers that JavaScript prints in exponent notation (below `1e-6` and from `1e21`). Before, `0.0000001` counted as 0 decimals and passed `maxPrecision(2)`, and `1.5e21` counted as 5 decimals and failed. Precision is now the number of digits after the decimal point in the shortest round-trip form of the number, written without exponent: `1e-7` has 7, `1.5e-10` has 11 and `1.5e21` has 0. Numbers printed without exponent keep their count, including float artefacts such as `0.1 + 0.2` (17). The error message reports the corrected precision.
