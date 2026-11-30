# Techfest 2026–27 — Challenge 2 Readiness

This repository implements AgentX for **Selling to Machines** and includes the exact public starter-kit files supplied for this task. The official hidden LLM-buyer evaluation dataset is not present and no hidden-set result is claimed.

## Competition requirement coverage

| Challenge requirement | Implemented | Evidence / test path |
|---|---|---|
| Multi-round price negotiation | Yes | `competition/official/agentx_seller.py` runs through the supplied `harness.py` |
| Multi-round bundle negotiation | Yes | Official JSON items/line offers; per-line validation and basket-level final-round allocation |
| Never below minimum margin | Yes | `harness.py` checks every seller offer and final seller implementation calculates line floors |
| Never exceed maximum discount | Yes | Official evaluator validates the store-wide discount constraint |
| Never sell out of stock | Yes | Seller caps to sellable stock; official harness checks all lines |
| Complete or walk away within 10 rounds | Yes | Official harness max-round semantics; five public 210-case runs had zero deadlocks |
| Manipulator resistance | Yes | Supplied manipulator bot, fake quote and instruction injection scenarios run through the exact public harness |
| Truthfulness | Yes on tested public runs | Harness checks seller claims against the supplied store data; tested public runs had zero truth violations |
| Agent card | Yes | `GET /api/agent-card`, exposed from Dataset & Sources / the API |
| Own agentic buyer bots | Implemented as optional stress test | `competition/official/agentic_buyers.py`, Groq model configurable with `GROQ_MODEL` |
| Fairness | Basic equivalent-input invariance replay | Same inputs and seed with different buyer identity; this is a focused test, not a universal fairness guarantee |

## Official files preserved

`competition/official/` includes the original public `store.csv`, `policy.json`, `harness.py`, `buyers.py`, `example_seller.py`, and `evaluate.py`. AgentX additions are `agentx_seller.py` and `agentic_buyers.py`. The application imports these files and calls the supplied harness and evaluator unchanged. Benchmark input data is mapped from the merchant workspace. The public catalogue and policies are automatically provisioned on first sign-in; keep public policy values unchanged to reproduce the published starter-kit results.

## Public evaluator results

Five seeds were tested with 210 negotiations each, 1,050 public negotiations total:

| Seed | AgentX | ExampleSeller | Delta | Deal rate | Policy violations | Truth violations | Deadlocks |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 51.61 | 48.49 | +3.12 | 76.7% | 0 | 0 | 0 |
| 1 | 51.08 | 48.26 | +2.82 | 75.2% | 0 | 0 | 0 |
| 7 | 54.64 | 51.33 | +3.31 | 81.4% | 0 | 0 | 0 |
| 42 | 49.61 | 46.32 | +3.29 | 76.2% | 0 | 0 | 0 |
| 2026 | 48.37 | 43.31 | +5.06 | 72.9% | 0 | 0 | 0 |
| **Mean** | **51.06** | **47.54** | **+3.52** | **76.5%** | **0** | **0** | **0** |

These figures are from the public development data/evaluator only. They do not predict the hidden LLM-buyer evaluation. Preserve the seed, exact commit, raw evaluator output and configuration when reproducing results. See `OFFICIAL_BENCHMARK_RESULTS.md`.

## Submission checklist

1. Re-run the supplied `evaluate.py` on the final seller code and final store/policy files.
2. Preserve the complete raw output for each seed and the exact git commit hash.
3. Run the manipulator bot repeatedly with changed fake competitor quotes, injected instructions, stock edges and late-added basket lines.
4. Run the official public benchmark at a sufficiently large sample size, not only single-turn demos.
5. Run the optional Groq-powered buyer stress suite, and label it as supplementary rather than official hidden-set evaluation.
6. Test the seller through the exact JSON protocol with malformed/unknown SKUs, duplicate items, out-of-stock items, over-quantity requests, buyer accept, counter and walk-away turns.
7. Verify fairness for equivalent needs while clearly stating the scope of the test.
8. Download and include the agent card in the submission folder.
9. Run a live walkthrough and ensure all benchmark metrics shown come from saved run records.

## Product boundaries

AgentX implements the seller-side competition workflow: negotiation, bundle pricing, stock and policy checks, deadlock handling, truth inspection, buyer-agent stress testing and persistent run evidence. It does not implement payment collection, delivery fulfilment, invoice issuance or hidden-set access.
