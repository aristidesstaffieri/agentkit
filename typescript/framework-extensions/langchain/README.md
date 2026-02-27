# Agentkit Extension - LangChain

LangChain extension of AgentKit. Enables agentic workflows to interact with onchain actions.

## Setup

### Prerequisites

- [CDP API Key](https://portal.cdp.coinbase.com/access/api)
- [Anthropic API Key](https://console.anthropic.com/settings/keys)
- Node.js 18 or higher

### Installation

```bash
npm install @coinbase/agentkit-langchain @coinbase/agentkit @langchain @langchain/langgraph @langchain/anthropic
```

### Environment Setup

Set the following environment variables:

```bash
export ANTHROPIC_API_KEY=<your-anthropic-api-key>
```

## Usage

### Basic Setup

```typescript
import { getLangChainTools } from "@coinbase/agentkit-langchain";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { ChatAnthropic } from "@langchain/anthropic";
import { AgentKit } from "@coinbase/agentkit";

const agentKit = await AgentKit.from({
  cdpApiKeyId: "CDP API KEY NAME",
  cdpApiKeySecret: "CDP API KEY SECRET",
});

const tools = await getLangChainTools(agentKit);

const llm = new ChatAnthropic({
    model: "claude-sonnet-4-20250514",
});

const agent = createReactAgent({
    llm,
    tools,
});
```

## Contributing

See [CONTRIBUTING.md](../../../CONTRIBUTING.md) for detailed setup instructions and contribution guidelines.
