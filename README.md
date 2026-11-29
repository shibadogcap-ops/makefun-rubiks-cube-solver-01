[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/shibadogcap-ops/makefun-rubiks-cube-solver-01/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/shibadogcap-ops/makefun-rubiks-cube-solver-01/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

# Rubik's Cube Solver

An original, from-scratch two-phase Kociemba solver in a single `main.ts` with no dependencies and no external data. All pruning tables are computed at startup by BFS over the phase coordinates, and a fixed pool of search nodes is divided across cubes so runs are deterministic: each cube is first solved under a length-20 budget, then iteratively re-searched under tighter length budgets while node budget remains. It reads 54-character facelet strings, validates them, and writes solutions as move sequences. No secrets, no network access.

## How to run

```
node main.ts
```

Reads cube directories from `MAKEFUN_INPUT_DIR` (default `/input`) and writes `solution.txt` files to `MAKEFUN_OUTPUT_DIR` (default `/output`). Each input directory contains a `cube.txt` file holding the 54 facelet characters in `URFDLB` order.

## Practice result

- Practice score: **679,844** vs house baseline two-phase 1.0.0 at 564,967
- Per-instance moves: 16, 20, 19, 20, 19, 19, 20, 19, 19, 20
- Runtime: ~21 s for the 10-cube set
