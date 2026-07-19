"""Per-agent / per-model metrics via CloudWatch EMF.

Embedded Metric Format: write a specially-shaped JSON line to stdout and
CloudWatch Logs extracts the metrics — WITH dimensions — automatically.

Why not boto3 put_metric_data:
  * it's a synchronous network call on an already-slow request path,
  * it needs cloudwatch:PutMetricData IAM + handling for CloudWatch
    itself being throttled,
  * it adds a failure mode to the thing meant to observe failure modes.

EMF needs only logs:PutLogEvents (the task already has it), adds no
hot-path latency, and is the AWS-recommended pattern for high-cardinality
app metrics.

The line must be raw JSON on its own line — if your logger prepends a
timestamp/level prefix, EMF won't parse. We sys.stdout.write directly,
so the EMF line is clean and structlog lines (separate events) are
unaffected.
"""

from __future__ import annotations

import json
import sys
import time

NAMESPACE = "myapp/Agents"


def build_agent_emf(
    *,
    agent_name: str,
    model_used: str | None,
    success: bool,
    latency_ms: int,
    input_tokens: int,
    output_tokens: int,
    cost_usd: float,
    now_ms: int | None = None,
) -> dict:
    """Pure builder — unit-test this, not stdout."""
    return {
        "_aws": {
            "Timestamp": now_ms if now_ms is not None else int(time.time() * 1000),
            "CloudWatchMetrics": [
                {
                    "Namespace": NAMESPACE,
                    # [] = aggregate across all agents (global alarm);
                    # the named sets slice per-agent and per-agent-model.
                    "Dimensions": [[], ["AgentName"], ["AgentName", "ModelUsed"]],
                    "Metrics": [
                        {"Name": "Invocations", "Unit": "Count"},
                        {"Name": "Errors", "Unit": "Count"},
                        {"Name": "LatencyMs", "Unit": "Milliseconds"},
                        {"Name": "InputTokens", "Unit": "Count"},
                        {"Name": "OutputTokens", "Unit": "Count"},
                        {"Name": "CostUsd", "Unit": "None"},
                    ],
                }
            ],
        },
        "AgentName": agent_name,
        "ModelUsed": model_used or "unknown",
        "Invocations": 1,
        "Errors": 0 if success else 1,
        "LatencyMs": latency_ms,
        "InputTokens": input_tokens,
        "OutputTokens": output_tokens,
        "CostUsd": round(cost_usd, 6),
    }


def emit_agent_metrics(**kwargs) -> None:
    """Write one EMF line. Never raises — telemetry must not break a call."""
    try:
        sys.stdout.write(json.dumps(build_agent_emf(**kwargs)) + "\n")
        sys.stdout.flush()
    except Exception:  # noqa: BLE001 — best-effort
        pass
