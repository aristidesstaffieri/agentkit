import { StellarWalletProvider } from "./stellarWalletProvider";
import { Network } from "../network";
import {
  Keypair,
  Horizon,
  Transaction,
  TransactionBuilder,
  Networks,
  Operation,
  Asset,
  BASE_FEE,
} from "@stellar/stellar-sdk";
import {
  STELLAR_PASSPHRASE,
  STELLAR_NETWORKS,
  STELLAR_HORIZON_URLS,
  STELLAR_NETWORK_ID,
  STELLAR_MAINNET_NETWORK_ID,
  STELLAR_TESTNET_NETWORK_ID,
  STELLAR_MAINNET_PASSPHRASE,
  STELLAR_TESTNET_PASSPHRASE,
} from "../network/stellar";

/**
 * StellarKeypairWalletProvider is a wallet provider that uses a local Stellar keypair.
 *
 * @augments StellarWalletProvider
 */
export class StellarKeypairWalletProvider extends StellarWalletProvider {
  #keypair: Keypair;
  #server: Horizon.Server;
  #networkPassphrase: STELLAR_PASSPHRASE;

  /**
   * Creates a new StellarKeypairWalletProvider
   *
   * @param args - Configuration arguments
   * @param args.keypair - A Stellar Keypair instance or a secret key string (starting with 'S')
   * @param args.networkPassphrase - The network passphrase for the Stellar network
   * @param args.horizonUrl - Optional custom Horizon server URL
   */
  constructor({
    keypair,
    networkPassphrase,
    horizonUrl,
  }: {
    keypair: Keypair | string;
    networkPassphrase: STELLAR_PASSPHRASE;
    horizonUrl?: string;
  }) {
    super();

    this.#keypair = typeof keypair === "string" ? Keypair.fromSecret(keypair) : keypair;

    if (!(networkPassphrase in STELLAR_NETWORKS)) {
      throw new Error(`Unknown network with passphrase: ${networkPassphrase}`);
    }
    this.#networkPassphrase = networkPassphrase;

    const serverUrl = horizonUrl || STELLAR_HORIZON_URLS[networkPassphrase];
    this.#server = new Horizon.Server(serverUrl);
  }

  /**
   * Create a new StellarKeypairWalletProvider from a Stellar network ID and a keypair
   *
   * @param networkId - The Stellar network ID
   * @param keypair - A Stellar Keypair instance or a secret key string
   * @param horizonUrl - Optional custom Horizon server URL
   * @returns The new StellarKeypairWalletProvider
   */
  static fromNetwork(
    networkId: STELLAR_NETWORK_ID,
    keypair: Keypair | string,
    horizonUrl?: string,
  ): StellarKeypairWalletProvider {
    let networkPassphrase: STELLAR_PASSPHRASE;
    switch (networkId) {
      case STELLAR_MAINNET_NETWORK_ID:
        networkPassphrase = STELLAR_MAINNET_PASSPHRASE;
        break;
      case STELLAR_TESTNET_NETWORK_ID:
        networkPassphrase = STELLAR_TESTNET_PASSPHRASE;
        break;
      default:
        throw new Error(`${networkId} is not a valid Stellar networkId`);
    }
    return new StellarKeypairWalletProvider({ keypair, networkPassphrase, horizonUrl });
  }

  /**
   * Get the Horizon server instance
   *
   * @returns The Horizon server instance
   */
  getServer(): Horizon.Server {
    return this.#server;
  }

  /**
   * Get the network passphrase
   *
   * @returns The network passphrase
   */
  getNetworkPassphrase(): string {
    return this.#networkPassphrase;
  }

  /**
   * Get the address (public key) of the wallet
   *
   * @returns The Stellar public key of the wallet
   */
  getAddress(): string {
    return this.#keypair.publicKey();
  }

  /**
   * Get the network
   *
   * @returns The network
   */
  getNetwork(): Network {
    return STELLAR_NETWORKS[this.#networkPassphrase];
  }

  /**
   * Get the name of the wallet provider
   *
   * @returns The name of the wallet provider
   */
  getName(): string {
    return "stellar_keypair_wallet_provider";
  }

  /**
   * Get the balance of the wallet in stroops (1 XLM = 10^7 stroops)
   *
   * @returns The balance in stroops as bigint
   */
  async getBalance(): Promise<bigint> {
    try {
      const account = await this.#server.loadAccount(this.#keypair.publicKey());
      const nativeBalance = account.balances.find(
        (b: Horizon.HorizonApi.BalanceLine) => b.asset_type === "native",
      );
      if (!nativeBalance) {
        return BigInt(0);
      }
      // Convert from XLM string (e.g. "100.0000000") to stroops
      const parts = nativeBalance.balance.split(".");
      const whole = parts[0];
      const fractional = (parts[1] || "").padEnd(7, "0").slice(0, 7);
      return BigInt(whole + fractional);
    } catch {
      // Account not found (unfunded) returns 0
      return BigInt(0);
    }
  }

  /**
   * Transfer native XLM from the wallet to another address
   *
   * @param to - The Stellar public key to transfer XLM to
   * @param value - The amount to transfer in stroops (1 XLM = 10,000,000 stroops)
   * @returns The transaction hash
   */
  async nativeTransfer(to: string, value: string): Promise<string> {
    const stroops = BigInt(value);
    const xlmAmount = this.stroopsToXlm(stroops);

    const account = await this.#server.loadAccount(this.#keypair.publicKey());

    const transaction = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.#networkPassphrase,
    })
      .addOperation(
        Operation.payment({
          destination: to,
          asset: Asset.native(),
          amount: xlmAmount,
        }),
      )
      .setTimeout(30)
      .build();

    transaction.sign(this.#keypair);

    const response = await this.#server.submitTransaction(transaction);
    return response.hash;
  }

  /**
   * Sign a transaction
   *
   * @param transaction - The transaction to sign
   * @returns The signed transaction
   */
  signTransaction(transaction: Transaction): Transaction {
    transaction.sign(this.#keypair);
    return transaction;
  }

  /**
   * Submit a transaction to the network
   *
   * @param transaction - The transaction to submit
   * @returns The transaction response
   */
  async submitTransaction(
    transaction: Transaction,
  ): Promise<Horizon.HorizonApi.SubmitTransactionResponse> {
    return this.#server.submitTransaction(transaction);
  }

  /**
   * Sign and submit a transaction to the network
   *
   * @param transaction - The transaction to sign and submit
   * @returns The transaction response
   */
  async signAndSubmitTransaction(
    transaction: Transaction,
  ): Promise<Horizon.HorizonApi.SubmitTransactionResponse> {
    this.signTransaction(transaction);
    return this.submitTransaction(transaction);
  }

  /**
   * Request XLM tokens from the Stellar testnet Friendbot.
   * This method only works on the testnet network.
   *
   * @returns A Promise that resolves to the transaction hash from the Friendbot funding
   */
  async requestAirdrop(): Promise<string> {
    if (this.#networkPassphrase !== Networks.TESTNET) {
      throw new Error("Friendbot is only available on testnet");
    }
    const response = await this.#server.friendbot(this.#keypair.publicKey()).call();
    return response.hash;
  }

  /**
   * Convert stroops to XLM string with 7 decimal places
   *
   * @param stroops - The amount in stroops
   * @returns The XLM amount as a string
   */
  private stroopsToXlm(stroops: bigint): string {
    const STROOPS_PER_XLM = BigInt(10_000_000);
    const whole = stroops / STROOPS_PER_XLM;
    const fractional = stroops % STROOPS_PER_XLM;
    return `${whole}.${fractional.toString().padStart(7, "0")}`;
  }
}
