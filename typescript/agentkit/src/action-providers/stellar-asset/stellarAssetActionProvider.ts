import { ActionProvider } from "../actionProvider";
import { Network } from "../../network";
import { StellarWalletProvider } from "../../wallet-providers/stellarWalletProvider";
import { z } from "zod";
import { CreateAction } from "../actionDecorator";
import { GetAssetBalanceSchema, ChangeTrustSchema, TransferAssetSchema } from "./schemas";
import { Asset, Horizon, TransactionBuilder, Operation, BASE_FEE } from "@stellar/stellar-sdk";

/**
 * StellarAssetActionProvider serves as a provider for Stellar asset actions.
 * It provides functionality for querying balances, managing trust lines,
 * and transferring Stellar assets.
 */
export class StellarAssetActionProvider extends ActionProvider<StellarWalletProvider> {
  /**
   * Creates a new StellarAssetActionProvider instance.
   */
  constructor() {
    super("stellar_asset", []);
  }

  /**
   * Get the balance of a Stellar asset for an address.
   *
   * @param walletProvider - The wallet provider to use
   * @param args - Parameters including asset code, issuer, and optional address
   * @returns A message indicating the asset balance
   */
  @CreateAction({
    name: "get_balance",
    description: `
    This tool will get the balance of a Stellar asset for an address.
    - Asset is identified by its code and issuer
    - If no address is provided, uses the connected wallet's address
    - Returns the asset balance
    `,
    schema: GetAssetBalanceSchema,
  })
  async getBalance(
    walletProvider: StellarWalletProvider,
    args: z.infer<typeof GetAssetBalanceSchema>,
  ): Promise<string> {
    try {
      const address = args.address || walletProvider.getAddress();
      const server = walletProvider.getServer();

      let account: Horizon.AccountResponse;
      try {
        account = await server.loadAccount(address);
      } catch {
        return `Balance for ${address} is 0 ${args.assetCode} (account not found)`;
      }

      const balanceLine = account.balances.find(
        (b: Horizon.HorizonApi.BalanceLine) =>
          b.asset_type !== "native" &&
          "asset_code" in b &&
          "asset_issuer" in b &&
          b.asset_code === args.assetCode &&
          b.asset_issuer === args.issuer,
      );

      if (!balanceLine) {
        return `Balance for ${address} is 0 ${args.assetCode} (no trust line)`;
      }

      return `Balance for ${address} is ${balanceLine.balance} ${args.assetCode}`;
    } catch (error) {
      return `Error getting Stellar asset balance: ${error}`;
    }
  }

  /**
   * Change a trust line for a Stellar asset.
   *
   * @param walletProvider - The wallet provider to use
   * @param args - Parameters including asset code, issuer, and optional limit
   * @returns A message indicating the trust line change result
   */
  @CreateAction({
    name: "change_trust",
    description: `
    This tool will add or remove a trust line for a Stellar asset.
    - Asset is identified by its code and issuer
    - Set limit to '0' to remove the trust line
    - If no limit is provided, sets the trust line to the maximum value
    - A trust line must exist before you can hold a non-native asset
    `,
    schema: ChangeTrustSchema,
  })
  async changeTrust(
    walletProvider: StellarWalletProvider,
    args: z.infer<typeof ChangeTrustSchema>,
  ): Promise<string> {
    try {
      const server = walletProvider.getServer();
      const networkPassphrase = walletProvider.getNetworkPassphrase();
      const sourceAddress = walletProvider.getAddress();
      const account = await server.loadAccount(sourceAddress);
      const asset = new Asset(args.assetCode, args.issuer);

      const builder = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase,
      });

      if (args.limit === "0") {
        builder.addOperation(Operation.changeTrust({ asset, limit: "0" }));
      } else if (args.limit) {
        builder.addOperation(Operation.changeTrust({ asset, limit: args.limit }));
      } else {
        builder.addOperation(Operation.changeTrust({ asset }));
      }

      const transaction = builder.setTimeout(30).build();
      const response = await walletProvider.signAndSubmitTransaction(transaction);

      const action = args.limit === "0" ? "Removed" : "Added";
      return [
        `${action} trust line for ${args.assetCode} (issuer: ${args.issuer})`,
        `Transaction hash: ${response.hash}`,
      ].join("\n");
    } catch (error) {
      return `Error changing trust line: ${error}`;
    }
  }

  /**
   * Transfer a Stellar asset to another address.
   *
   * @param walletProvider - The wallet provider to use for the transfer
   * @param args - Transfer parameters including recipient, asset code, issuer, and amount
   * @returns A message indicating success or failure with transaction details
   */
  @CreateAction({
    name: "transfer",
    description: `
    This tool will transfer a Stellar asset to another address.
    - Asset is identified by its code and issuer
    - Amount should be specified in token units (e.g. '100.50')
    - Recipient must be a valid Stellar address with a trust line for the asset
    - Returns transaction details
    `,
    schema: TransferAssetSchema,
  })
  async transfer(
    walletProvider: StellarWalletProvider,
    args: z.infer<typeof TransferAssetSchema>,
  ): Promise<string> {
    try {
      const server = walletProvider.getServer();
      const networkPassphrase = walletProvider.getNetworkPassphrase();
      const sourceAddress = walletProvider.getAddress();
      const account = await server.loadAccount(sourceAddress);
      const asset = new Asset(args.assetCode, args.issuer);

      const transaction = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase,
      })
        .addOperation(
          Operation.payment({
            destination: args.to,
            asset,
            amount: args.amount,
          }),
        )
        .setTimeout(30)
        .build();

      const response = await walletProvider.signAndSubmitTransaction(transaction);

      return [
        `Successfully transferred ${args.amount} ${args.assetCode} to ${args.to}`,
        `Asset issuer: ${args.issuer}`,
        `Transaction hash: ${response.hash}`,
      ].join("\n");
    } catch (error) {
      return `Error transferring Stellar asset: ${error}`;
    }
  }

  /**
   * Checks if the action provider supports the given network.
   * Only supports Stellar networks.
   *
   * @param network - The network to check support for
   * @returns True if the network is a Stellar network
   */
  supportsNetwork(network: Network): boolean {
    return network.protocolFamily === "stellar";
  }
}

/**
 * Factory function to create a new StellarAssetActionProvider instance.
 *
 * @returns A new StellarAssetActionProvider instance
 */
export const stellarAssetActionProvider = () => new StellarAssetActionProvider();
