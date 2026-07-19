# Code companion — monitoring AI agents with CloudWatch


```
00-starting-point/     the DB usage row that was the whole story
01-log-metric-filters/ failure modes -> log lines -> metric filters + the throttle classifier
02-emf-metrics/        EMF helper + the one call site (per-agent/model dimensions, no PutMetricData)
03-alarms/             the AI-specific alarms (cost cap, throttling, service down, latency p95)
04-dashboard/          cost-by-agent + latency dashboard (CDK)
```

## Reading order

1. `00-starting-point/` — what "observability" was before (a DB row).
2. `01-log-metric-filters/` — the cheapest metric: one you derive from a
   log line you already write.
3. `02-emf-metrics/` — when you need dimensions (per-agent, per-model)
   without a `PutMetricData` call.
4. `03-alarms/` — what to page on, and why the thresholds differ.
5. `04-dashboard/` — the post-incident "one agent or all of them?" view.

## Notes

- Python is `boto3` + `structlog` on FastAPI; CDK is v2 (TypeScript).
- Everything here is **log-derived** — no `cloudwatch:PutMetricData`, no
  extra IAM beyond `logs:PutLogEvents` the task already has.
- EMF (`02-emf-metrics/emf.py`) is the only non-obvious bit: a JSON line
  on stdout that CloudWatch turns into dimensioned metrics. The format is
  an AWS spec, not a library.
