"""The starting point: one DB row per agent call.

Complete data, zero operational visibility. No alarm, no dashboard, no
dimension you can slice without SQL — and the failure modes that page you
(budget gone, throttling, service down) aren't here at all.

The rest of the companion folder adds CloudWatch on top of this, without
removing it: the row stays the source of truth for billing/audit, EMF
adds the real-time operational view.
"""

from __future__ import annotations


async def log_usage(self, context, result) -> None:
    row = AgentUsageLog(  # noqa: F821 — illustrative
        agent_name=self.name,            # "summarizer", "classifier", ...
        user_id=context.user_id,
        request_id=context.request_id,
        model_used=result.model_used,    # "amazon.nova-micro-v1:0", ...
        input_tokens=result.input_tokens,
        output_tokens=result.output_tokens,
        cost_usd=result.cost_usd,
        latency_ms=result.latency_ms,
        success=result.success,
        error=result.error,
    )
    self.db.add(row)
    await self.db.flush()

    # To answer "is the summarizer slow right now?" you now write:
    #
    #   SELECT agent_name,
    #          percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)
    #   FROM agent_usage_logs
    #   WHERE created_at > now() - interval '1 hour'
    #   GROUP BY agent_name;
    #
    # ...by hand, at 02:00, with no alarm to have woken you. That's the
    # gap the CloudWatch layers close.
