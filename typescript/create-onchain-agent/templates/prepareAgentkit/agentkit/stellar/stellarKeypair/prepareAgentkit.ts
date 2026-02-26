import {
  ActionProvider,
  AgentKit,
  cdpApiActionProvider,
  stellarAssetActionProvider,
  STELLAR_NETWORK_ID,
  StellarKeypairWalletProvider,
  walletActionProvider,
  WalletProvider,
} from "@coinbase/agentkit";
import { Keypair } from "@stellar/stellar-sdk";
import fs from "fs";

/**
 * AgentKit Integration Route
 *
 * This file is your gateway to integrating AgentKit with your product.
 * It defines the core capabilities of your agent through WalletProvider
 * and ActionProvider configuration.
 *
 * Key Components:
 * 1. WalletProvider Setup:
 *    - Configures the blockchain wallet integration
 *    - Learn more: https://github.com/coinbase/agentkit/tree/main/typescript/agentkit#evm-wallet-providers
 *
 * 2. ActionProviders Setup:
 *    - Defines the specific actions your agent can perform
 *    - Choose from built-in providers or create custom ones:
 *      - Built-in: https://github.com/coinbase/agentkit/tree/main/typescript/agentkit#action-providers
 *      - Custom: https://github.com/coinbase/agentkit/tree/main/typescript/agentkit#creating-an-action-provider
 *
 * # Next Steps:
 * - Explore the AgentKit README: https://github.com/coinbase/agentkit
 * - Experiment with different LLM configurations
 * - Fine-tune agent parameters for your use case
 *
 * ## Want to contribute?
 * Join us in shaping AgentKit! Check out the contribution guide:
 * - https://github.com/coinbase/agentkit/blob/main/CONTRIBUTING.md
 * - https://discord.gg/CDP
 */

// Configure a file to persist a user's secret key if none provided
const WALLET_DATA_FILE = "wallet_data.txt";

/**
 * Prepares the AgentKit and WalletProvider.
 *
 * @function prepareAgentkitAndWalletProvider
 * @returns {Promise<{ agentkit: AgentKit, walletProvider: WalletProvider }>} The initialized AI agent.
 *
 * @description Handles agent setup
 *
 * @throws {Error} If the agent initialization fails.
 */
export async function prepareAgentkitAndWalletProvider(): Promise<{
  agentkit: AgentKit;
  walletProvider: WalletProvider;
}> {
  try {
    // Setup Secret Key
    let secretKey = process.env.STELLAR_SECRET_KEY as string;
    if (!secretKey) {
      if (fs.existsSync(WALLET_DATA_FILE)) {
        secretKey = JSON.parse(fs.readFileSync(WALLET_DATA_FILE, "utf8")).secretKey;
        console.info("Found secret key in wallet_data.txt");
      } else {
        const keypair = Keypair.random();
        secretKey = keypair.secret();
        fs.writeFileSync(WALLET_DATA_FILE, JSON.stringify({ secretKey }));
        console.log("Created new secret key and saved to wallet_data.txt");
        console.log(
          "We recommend you save this secret key to your .env file and delete wallet_data.txt afterwards.",
        );
      }
    }

    // Initialize WalletProvider: https://docs.cdp.coinbase.com/agentkit/docs/wallet-management
    // Configure Stellar Keypair Wallet Provider
    const horizonUrl = process.env.STELLAR_HORIZON_URL;
    const network = (process.env.NETWORK_ID ?? "stellar-testnet") as STELLAR_NETWORK_ID;
    const walletProvider = StellarKeypairWalletProvider.fromNetwork(network, secretKey, horizonUrl);

    // Initialize AgentKit: https://docs.cdp.coinbase.com/agentkit/docs/agent-actions
    const actionProviders: ActionProvider[] = [
      walletActionProvider(),
      stellarAssetActionProvider(),
    ];
    const canUseCdpApi = process.env.CDP_API_KEY_ID && process.env.CDP_API_KEY_SECRET;
    if (canUseCdpApi) {
      actionProviders.push(
        cdpApiActionProvider({
          apiKeyId: process.env.CDP_API_KEY_ID,
          apiKeySecret: process.env.CDP_API_KEY_SECRET,
        }),
      );
    }
    const agentkit = await AgentKit.from({
      walletProvider,
      actionProviders,
    });

    return { agentkit, walletProvider };
  } catch (error) {
    console.error("Error initializing agent:", error);
    throw new Error("Failed to initialize agent");
  }
}
