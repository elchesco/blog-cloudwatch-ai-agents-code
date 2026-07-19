// Failure modes -> log lines -> CloudWatch metrics. No code on the hot
// path, no IAM, no API call. The filter pattern is just the quoted event
// name your logger emits; CloudWatch matches the substring.
//
// CDK v2 (aws-cdk-lib). `intelLogGroup` is the ECS log group of the
// service that runs the agents.

import * as cdk from "aws-cdk-lib";
import * as cw from "aws-cdk-lib/aws-cloudwatch";
import * as logs from "aws-cdk-lib/aws-logs";

const NS = "myapp/Intelligence";

// 1. Budget exhausted — cost_guard logs "monthly_cost_cap_reached" and
//    returns 503 for EVERY agent. Highest-impact AI outage we have.
const costCap = new cw.Metric({
  namespace: NS,
  metricName: "MonthlyCostCapReached",
  period: cdk.Duration.minutes(5),
  statistic: "Sum",
});
new logs.MetricFilter(stack, "CostCapFilter", {
  logGroup: intelLogGroup,
  filterPattern: logs.FilterPattern.literal('"monthly_cost_cap_reached"'),
  metricNamespace: costCap.namespace,
  metricName: costCap.metricName,
  metricValue: "1",
  defaultValue: 0,
});

// 2. Bedrock throttling — see bedrock_throttle.py for the log line.
const throttled = new cw.Metric({
  namespace: NS,
  metricName: "BedrockThrottled",
  period: cdk.Duration.minutes(5),
  statistic: "Sum",
});
new logs.MetricFilter(stack, "ThrottledFilter", {
  logGroup: intelLogGroup,
  filterPattern: logs.FilterPattern.literal('"bedrock_throttled"'),
  metricNamespace: throttled.namespace,
  metricName: throttled.metricName,
  metricValue: "1",
  defaultValue: 0,
});

// 3. Agent raised — the BaseAgent.execute() wrapper logs "agent_failed".
//    Counts across ALL agents (no dimension — that's what EMF is for).
const agentFailed = new cw.Metric({
  namespace: NS,
  metricName: "AgentFailed",
  period: cdk.Duration.minutes(15),
  statistic: "Sum",
});
new logs.MetricFilter(stack, "AgentFailedFilter", {
  logGroup: intelLogGroup,
  filterPattern: logs.FilterPattern.literal('"agent_failed"'),
  metricNamespace: agentFailed.namespace,
  metricName: agentFailed.metricName,
  metricValue: "1",
  defaultValue: 0,
});

export { costCap, throttled, agentFailed };
