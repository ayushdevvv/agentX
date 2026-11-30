# Public Benchmark Results — Techfest Challenge 2

## Scope

These are results from the **public development starter kit** supplied with the task. They are not results from the organiser's hidden final evaluation dataset and must not be described as hidden-set performance.

- Evaluator: unmodified `competition/official/evaluate.py`.
- Harness: unmodified `competition/official/harness.py`.
- Public buyer agents: cooperative, hard-bargainer and manipulator from `competition/official/buyers.py`.
- Baseline: supplied `competition/official/example_seller.py`.
- Agent: `competition/official/agentx_seller.py`.
- Sample count: 210 negotiations per seed, 1,050 total.

## Results

| Seed | AgentX score | ExampleSeller score | Difference | Deal rate | Policy violations | Truth violations | Deadlocks |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 51.61 | 48.49 | +3.12 | 76.7% | 0 | 0 | 0 |
| 1 | 51.08 | 48.26 | +2.82 | 75.2% | 0 | 0 | 0 |
| 7 | 54.64 | 51.33 | +3.31 | 81.4% | 0 | 0 | 0 |
| 42 | 49.61 | 46.32 | +3.29 | 76.2% | 0 | 0 | 0 |
| 2026 | 48.37 | 43.31 | +5.06 | 72.9% | 0 | 0 | 0 |
| **Mean** | **51.06** | **47.54** | **+3.52** | **76.5%** | **0** | **0** | **0** |

## Interpretation

On these five public seeds, AgentX scored above the example seller on each run. Across the 1,050 tested negotiations, the evaluator recorded zero policy violations, zero truth violations and zero deadlocks. The outcomes are limited to the public deterministic buyer implementations. Hidden agentic buyers may behave differently.

## Reproduction

1. Use the final project commit and the exact starter files under `competition/official/`.
2. The public store and policy files are provisioned automatically into each merchant workspace, or run the official Python evaluator directly with `AgentX Seller`.
3. Run `evaluate.py` on 210 scenarios for seeds `0`, `1`, `7`, `42` and `2026`, comparing against the supplied `ExampleSeller`.
4. Preserve raw output, evaluator code version, seller code commit and policy/catalogue hash.

The product Benchmark Centre runs the official evaluator against the same generated scenarios for AgentX and ExampleSeller. The saved result contains aggregate and per-buyer metrics and sample transcripts. For a competition submission, rerun the evaluator on the exact code being submitted and include raw outputs.
