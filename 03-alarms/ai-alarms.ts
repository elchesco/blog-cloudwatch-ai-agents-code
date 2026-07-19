// AI-specific alarms. Generic infra alarms (CPU, 5xx, task count) you
// already have; these watch the failure modes of an AI workload.
//
// `costCap`, `throttled` come from 01-log-metric-filters/metric-filters.ts.
// `agentService` is the ECS FargateService running the agents.
// `alertTopic` is your SNS topic (email/PagerDuty/Slack).

import * as cdk from "aws-cdk-lib";
import * as cw from "aws-cdk-lib/aws-cloudwatch";
import * as cwactions from "aws-cdk-lib/aws-cloudwatch-actions";

const page = (a: cw.Alarm) => a.addAlarmAction(new cwactions.SnsAction(alertTopic));

// 1. Budget exhausted -> every agent 503 until the 1st. Binary + total:
//    page on the FIRST occurrence.
page(
  new cw.Alarm(stack, "CostCapReached", {
    alarmName: "myapp-intel-cost-cap-reached",
    alarmDescription: "Monthly Bedrock budget exhausted — all agents return 503.",
    metric: costCap,
    threshold: 1,
    comparisonOperator: cw.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    evaluationPeriods: 1,
    datapointsToAlarm: 1,
    treatMissingData: cw.TreatMissingData.NOT_BREACHING,
  })
);

// 2. Throttling STORM — a single throttle is auto-retried and fine.
//    Alarm on the burst, or you train yourself to ignore it.
page(
  new cw.Alarm(stack, "BedrockThrottling", {
    alarmName: "myapp-intel-bedrock-throttling",
    alarmDescription: ">=10 Bedrock throttles in 5 min — load spike or TPS quota exceeded.",
    metric: throttled,
    threshold: 10,
    comparisonOperator: cw.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
    evaluationPeriods: 1,
    datapointsToAlarm: 1,
  })
);

// 3. Service down — 0 tasks => every agent 503 at the proxy.
page(
  new cw.Alarm(stack, "IntelNoTasks", {
    alarmName: "myapp-intel-no-tasks",
    alarmDescription: "Agent service has no running tasks.",
    metric: agentService.metric("RunningTaskCount", {
      period: cdk.Duration.minutes(1),
      statistic: "Minimum",
    }),
    threshold: 1,
    comparisonOperator: cw.ComparisonOperator.LESS_THAN_THRESHOLD,
    evaluationPeriods: 2,
    datapointsToAlarm: 2,
  })
);

// 4. Systemic latency — aggregate (dimensionless) p95 from EMF. Catches
//    "all agents slow", not one heavy agent. For per-agent tuning, use
//    the ["AgentName"] dimension instead of the aggregate.
page(
  new cw.Alarm(stack, "AgentLatencyP95", {
    alarmName: "myapp-intel-agent-latency-p95",
    alarmDescription: "Agent p95 latency > 30s — Bedrock slow, throttling, or a heavy agent.",
    metric: new cw.Metric({
      namespace: "myapp/Agents",
      metricName: "LatencyMs",
      period: cdk.Duration.minutes(5),
      statistic: "p95",
    }),
    threshold: 30_000,
    comparisonOperator: cw.ComparisonOperator.GREATER_THAN_THRESHOLD,
    evaluationPeriods: 2,
    datapointsToAlarm: 2,
  })
);
