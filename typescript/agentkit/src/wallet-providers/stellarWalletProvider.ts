import { WalletProvider } from "./walletProvider";
import { Horizon, Transaction } from "@stellar/stellar-sdk";

/**
 * StellarWalletProvider is the abstract base class for all Stellar wallet providers.
 *
 * @abstract
 */
export abstract class StellarWalletProvider extends WalletProvider {
  /**
   * Get the Horizon server instance.
   *
   * @returns The Horizon server instance.
   */
  abstract getServer(): Horizon.Server;

  /**
   * Get the network passphrase for the connected network.
   *
   * @returns The network passphrase.
   */
  abstract getNetworkPassphrase(): string;

  /**
   * Sign a transaction.
   *
   * @param transaction - The transaction to sign.
   * @returns The signed transaction.
   */
  abstract signTransaction(transaction: Transaction): Transaction;

  /**
   * Submit a transaction to the network.
   *
   * @param transaction - The transaction to submit.
   * @returns The transaction response.
   */
  abstract submitTransaction(
    transaction: Transaction,
  ): Promise<Horizon.HorizonApi.SubmitTransactionResponse>;

  /**
   * Sign and submit a transaction to the network.
   *
   * @param transaction - The transaction to sign and submit.
   * @returns The transaction response.
   */
  abstract signAndSubmitTransaction(
    transaction: Transaction,
  ): Promise<Horizon.HorizonApi.SubmitTransactionResponse>;
}
