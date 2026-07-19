"""One call site: the shared agent wrapper every agent inherits.

Add the EMF emit right after the existing usage-log write in
BaseAgent.execute(). Every agent gets per-agent/per-model metrics for
free — no per-agent code.
"""

from __future__ import annotations

import time


async def execute(self, input: dict, context) -> "AgentResult":  # noqa: F821
    t0 = time.perf_counter()
    try:
        result = await self.run(input, context)
    except Exception as exc:  # noqa: BLE001
        latency_ms = int((time.perf_counter() - t0) * 1000)
        self.logger.exception("agent_failed", error=str(exc))  # -> AgentFailed metric
        result = AgentResult(success=False, error=str(exc), latency_ms=latency_ms)  # noqa: F821
    else:
        if result.latency_ms == 0:
            result.latency_ms = int((time.perf_counter() - t0) * 1000)

    await self.log_usage(context, result)          # existing: DB row

    from app.services.metrics import emit_agent_metrics  # new: EMF line
    emit_agent_metrics(
        agent_name=self.name,
        model_used=result.model_used,
        success=result.success,
        latency_ms=result.latency_ms,
        input_tokens=result.input_tokens,
        output_tokens=result.output_tokens,
        cost_usd=result.cost_usd,
    )
    return result
