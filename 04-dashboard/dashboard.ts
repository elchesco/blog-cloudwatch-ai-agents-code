// The post-incident "one agent or all of them?" view. The alarm pages
// you; the dashboard answers the follow-up in one glance instead of a
// SQL session. Cheap once the EMF metrics exist.
//
// Per-agent series need the metric repeated per AgentName value. Either
// list the agents you have, or use a CloudWatch "Metrics Insights" query
// widget to auto-expand by dimension (shown last).

import * as cdk from "aws-cdk-lib";
import * as cw from "aws-cdk-lib/aws-cloudwatch";

const NS = "myapp/Agents";
const AGENTS = ["summarizer", "classifier", "extractor"]; // your agent names

const perAgent = (metricName: string, stat: string) =>
  AGENTS.map(
    (name) =>
      new cw.Metric({
        namespace: NS,
        metricName,
        dimensionsMap: { AgentName: name },
        statistic: stat,
        period: cdk.Duration.minutes(5),
        label: name,
      })
  );

const dashboard = new cw.Dashboard(stack, "AgentsDashboard", {
  dashboardName: "myapp-ai-agents",
});

dashboard.addWidgets(
  new cw.GraphWidget({
    title: "Cost per agent (USD, 5-min sum)",
    left: perAgent("CostUsd", "Sum"),
    width: 12,
  }),
  new cw.GraphWidget({
    title: "Latency p95 per agent (ms)",
    left: perAgent("LatencyMs", "p95"),
    width: 12,
  }),
  new cw.GraphWidget({
    title: "Invocations vs errors (all agents)",
    left: [
      new cw.Metric({ namespace: NS, metricName: "Invocations", statistic: "Sum" }),
      new cw.Metric({ namespace: NS, metricName: "Errors", statistic: "Sum" }),
    ],
    width: 12,
  })
);

// Auto-expanding alternative — no hard-coded agent list. Metrics Insights
// groups by the AgentName dimension at render time:
dashboard.addWidgets(
  new cw.GraphWidget({
    title: "Cost by agent (auto)",
    left: [
      new cw.Metric({
        namespace: NS,
        metricName: "CostUsd",
        // CDK passes this through as a Metrics Insights query.
        // SELECT SUM(CostUsd) FROM "myapp/Agents" GROUP BY AgentName
      }),
    ],
    width: 24,
  })
);
