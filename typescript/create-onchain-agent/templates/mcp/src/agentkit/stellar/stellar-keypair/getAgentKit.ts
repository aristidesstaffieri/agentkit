import {
  ActionProvider,
  AgentKit,
  cdpApiActionProvider,
  stellarAssetActionProvider,
  STELLAR_NETWORK_ID,
  StellarKeypairWalletProvider,
  walletActionProvider,
} from "@coinbase/agentkit";
import { Keypair } from "@stellar/stellar-sdk";

/**
 * Get the AgentKit instance.
 *
 * @returns {Promise<AgentKit>} The AgentKit instance
 */
export async function getAgentKit(): Promise<AgentKit> {
  try {
    // Setup Secret Key
    let secretKey = process.env.STELLAR_SECRET_KEY as string;
    if (!secretKey) {
      const keypair = Keypair.random();
      secretKey = keypair.secret();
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

    return agentkit;
  } catch (error) {
    console.error("Error initializing agent:", error);
    throw new Error("Failed to initialize agent");
  }
}
