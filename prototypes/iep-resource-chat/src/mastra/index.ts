import { Mastra } from "@mastra/core";
import { challengeDifferentiationWorkflow } from "@/challenge/workflow";
import { iepResourceAgent } from "@/mastra/agents/iep-resource-agent";

export const mastra = new Mastra({
  agents: {
    iepResourceAgent,
  },
  workflows: {
    challengeDifferentiationWorkflow,
  },
});
