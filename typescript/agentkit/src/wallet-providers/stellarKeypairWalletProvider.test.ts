import { StellarKeypairWalletProvider } from "./stellarKeypairWalletProvider";
import { Keypair } from "@stellar/stellar-sdk";
import {
  STELLAR_TESTNET_PASSPHRASE,
  STELLAR_MAINNET_PASSPHRASE,
  STELLAR_NETWORKS,
} from "../network/stellar";

// Use a real keypair so Keypair.fromSecret works with the real implementation
const TEST_KEYPAIR = Keypair.random();
const MOCK_PUBLIC_KEY = TEST_KEYPAIR.publicKey();
const MOCK_SECRET_KEY = TEST_KEYPAIR.secret();
const MOCK_DESTINATION = Keypair.random().publicKey();
const MOCK_TX_HASH = "mock-tx-hash-123";

const mockLoadAccount = jest.fn();
const mockSubmitTransaction = jest.fn();
const mockFriendbotCall = jest.fn();

jest.mock("../analytics", () => ({
  sendAnalyticsEvent: jest.fn().mockImplementation(() => Promise.resolve()),
}));

jest.mock("@stellar/stellar-sdk", () => {
  const actual = jest.requireActual("@stellar/stellar-sdk");
  return {
    ...actual,
    Horizon: {
      Server: jest.fn().mockImplementation(() => ({
        loadAccount: mockLoadAccount,
        submitTransaction: mockSubmitTransaction,
        friendbot: jest.fn().mockReturnValue({
          call: mockFriendbotCall,
        }),
      })),
    },
  };
});

describe("StellarKeypairWalletProvider", () => {
  let wallet: StellarKeypairWalletProvider;

  beforeEach(() => {
    jest.clearAllMocks();

    mockLoadAccount.mockResolvedValue({
      balances: [{ asset_type: "native", balance: "100.0000000" }],
      accountId: jest.fn().mockReturnValue(MOCK_PUBLIC_KEY),
      sequenceNumber: jest.fn().mockReturnValue("1234"),
      sequence: "1234",
      incrementSequenceNumber: jest.fn(),
    });

    mockSubmitTransaction.mockResolvedValue({
      hash: MOCK_TX_HASH,
    });

    mockFriendbotCall.mockResolvedValue({
      hash: MOCK_TX_HASH,
    });

    wallet = new StellarKeypairWalletProvider({
      keypair: MOCK_SECRET_KEY,
      networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
    });
  });

  describe("initialization", () => {
    it("should initialize from constructor with secret key string", () => {
      const provider = new StellarKeypairWalletProvider({
        keypair: MOCK_SECRET_KEY,
        networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
      });

      expect(provider).toBeInstanceOf(StellarKeypairWalletProvider);
      expect(provider.getNetwork()).toEqual(STELLAR_NETWORKS[STELLAR_TESTNET_PASSPHRASE]);
    });

    it("should initialize from constructor with Keypair instance", () => {
      const provider = new StellarKeypairWalletProvider({
        keypair: TEST_KEYPAIR,
        networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
      });

      expect(provider).toBeInstanceOf(StellarKeypairWalletProvider);
    });

    it("should initialize from network ID", () => {
      const provider = StellarKeypairWalletProvider.fromNetwork("stellar-testnet", MOCK_SECRET_KEY);

      expect(provider).toBeInstanceOf(StellarKeypairWalletProvider);
      expect(provider.getNetwork()).toEqual(STELLAR_NETWORKS[STELLAR_TESTNET_PASSPHRASE]);
    });

    it("should initialize with custom horizon URL", () => {
      const customUrl = "https://custom-horizon.example.com";
      const provider = new StellarKeypairWalletProvider({
        keypair: MOCK_SECRET_KEY,
        networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
        horizonUrl: customUrl,
      });

      expect(provider).toBeInstanceOf(StellarKeypairWalletProvider);
    });

    it("should throw for unknown network passphrase", () => {
      expect(
        () =>
          new StellarKeypairWalletProvider({
            keypair: MOCK_SECRET_KEY,
            networkPassphrase: "Unknown Network" as never,
          }),
      ).toThrow("Unknown network with passphrase: Unknown Network");
    });

    it("should throw for invalid network ID", () => {
      expect(() =>
        StellarKeypairWalletProvider.fromNetwork("stellar-invalid" as never, MOCK_SECRET_KEY),
      ).toThrow("is not a valid Stellar networkId");
    });
  });

  describe("wallet methods", () => {
    it("should get the address", () => {
      expect(wallet.getAddress()).toBe(MOCK_PUBLIC_KEY);
    });

    it("should get the network", () => {
      expect(wallet.getNetwork()).toEqual(STELLAR_NETWORKS[STELLAR_TESTNET_PASSPHRASE]);
    });

    it("should get the network passphrase", () => {
      expect(wallet.getNetworkPassphrase()).toBe(STELLAR_TESTNET_PASSPHRASE);
    });

    it("should get the server", () => {
      expect(wallet.getServer()).toBeDefined();
    });

    it("should get the name", () => {
      expect(wallet.getName()).toBe("stellar_keypair_wallet_provider");
    });

    it("should get the balance", async () => {
      const balance = await wallet.getBalance();
      expect(balance).toBe(BigInt(1000000000));
      expect(mockLoadAccount).toHaveBeenCalledWith(MOCK_PUBLIC_KEY);
    });

    it("should return 0 balance for unfunded account", async () => {
      mockLoadAccount.mockRejectedValueOnce(new Error("Account not found"));
      const balance = await wallet.getBalance();
      expect(balance).toBe(BigInt(0));
    });

    it("should transfer native XLM", async () => {
      const hash = await wallet.nativeTransfer(MOCK_DESTINATION, "10000000"); // 1 XLM
      expect(hash).toBe(MOCK_TX_HASH);
      expect(mockLoadAccount).toHaveBeenCalledWith(MOCK_PUBLIC_KEY);
      expect(mockSubmitTransaction).toHaveBeenCalled();
    });

    it("should sign a transaction", () => {
      const { TransactionBuilder, Networks, Operation, Asset, BASE_FEE, Account } =
        jest.requireActual("@stellar/stellar-sdk");
      const account = new Account(MOCK_PUBLIC_KEY, "1234");
      const tx = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: Networks.TESTNET,
      })
        .addOperation(
          Operation.payment({
            destination: MOCK_DESTINATION,
            asset: Asset.native(),
            amount: "1",
          }),
        )
        .setTimeout(30)
        .build();

      const signedTx = wallet.signTransaction(tx);
      expect(signedTx.signatures.length).toBeGreaterThan(0);
    });

    it("should request an airdrop on testnet", async () => {
      const hash = await wallet.requestAirdrop();
      expect(hash).toBe(MOCK_TX_HASH);
    });

    it("should throw when requesting airdrop on mainnet", async () => {
      const mainnetWallet = new StellarKeypairWalletProvider({
        keypair: MOCK_SECRET_KEY,
        networkPassphrase: STELLAR_MAINNET_PASSPHRASE,
      });

      await expect(mainnetWallet.requestAirdrop()).rejects.toThrow(
        "Friendbot is only available on testnet",
      );
    });
  });
});
