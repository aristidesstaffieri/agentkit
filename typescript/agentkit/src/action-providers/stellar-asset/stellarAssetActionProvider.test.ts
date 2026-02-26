import { StellarAssetActionProvider } from "./stellarAssetActionProvider";
import { StellarWalletProvider } from "../../wallet-providers/stellarWalletProvider";
import { Network } from "../../network";
import { Keypair } from "@stellar/stellar-sdk";

const MOCK_SOURCE_ADDRESS = Keypair.random().publicKey();
const MOCK_DESTINATION = Keypair.random().publicKey();
const MOCK_ISSUER = Keypair.random().publicKey();
const MOCK_TX_HASH = "mock-tx-hash-456";

const mockLoadAccount = jest.fn();
const mockSubmitTransaction = jest.fn();

jest.mock("@stellar/stellar-sdk", () => {
  const actual = jest.requireActual("@stellar/stellar-sdk");
  return {
    ...actual,
    Horizon: {
      Server: jest.fn().mockImplementation(() => ({
        loadAccount: mockLoadAccount,
        submitTransaction: mockSubmitTransaction,
      })),
    },
  };
});

jest.mock("../../wallet-providers/stellarWalletProvider");

describe("StellarAssetActionProvider", () => {
  let actionProvider: StellarAssetActionProvider;
  let mockWallet: jest.Mocked<StellarWalletProvider>;

  beforeEach(() => {
    jest.clearAllMocks();

    const { Horizon } = jest.requireMock("@stellar/stellar-sdk");
    const mockServer = new Horizon.Server("https://horizon-testnet.stellar.org");

    mockLoadAccount.mockResolvedValue({
      balances: [
        {
          asset_type: "credit_alphanum4",
          asset_code: "USDC",
          asset_issuer: MOCK_ISSUER,
          balance: "1000.0000000",
        },
        { asset_type: "native", balance: "500.0000000" },
      ],
      accountId: jest.fn().mockReturnValue(MOCK_SOURCE_ADDRESS),
      sequenceNumber: jest.fn().mockReturnValue("1234"),
      sequence: "1234",
      incrementSequenceNumber: jest.fn(),
    });

    mockWallet = {
      getServer: jest.fn().mockReturnValue(mockServer),
      getNetworkPassphrase: jest.fn().mockReturnValue("Test SDF Network ; September 2015"),
      getAddress: jest.fn().mockReturnValue(MOCK_SOURCE_ADDRESS),
      getNetwork: jest.fn().mockReturnValue({
        protocolFamily: "stellar",
        networkId: "stellar-testnet",
      }),
      getName: jest.fn().mockReturnValue("mock-stellar-wallet"),
      getBalance: jest.fn().mockResolvedValue(BigInt(5000000000)),
      nativeTransfer: jest.fn(),
      signTransaction: jest.fn(),
      submitTransaction: jest.fn(),
      signAndSubmitTransaction: jest.fn().mockResolvedValue({ hash: MOCK_TX_HASH }),
    } as unknown as jest.Mocked<StellarWalletProvider>;

    actionProvider = new StellarAssetActionProvider();
  });

  describe("constructor", () => {
    it("should create a provider with correct name", () => {
      expect(actionProvider["name"]).toBe("stellar_asset");
    });
  });

  describe("supportsNetwork", () => {
    it("should return true for Stellar networks", () => {
      const network: Network = {
        protocolFamily: "stellar",
        networkId: "stellar-testnet",
      };
      expect(actionProvider.supportsNetwork(network)).toBe(true);
    });

    it("should return false for non-Stellar networks", () => {
      const network: Network = {
        protocolFamily: "evm",
        networkId: "ethereum-mainnet",
      };
      expect(actionProvider.supportsNetwork(network)).toBe(false);
    });

    it("should return false for SVM networks", () => {
      const network: Network = {
        protocolFamily: "svm",
        networkId: "solana-mainnet",
      };
      expect(actionProvider.supportsNetwork(network)).toBe(false);
    });
  });

  describe("getBalance", () => {
    it("should get balance for connected wallet", async () => {
      const result = await actionProvider.getBalance(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
      });

      expect(result).toBe(`Balance for ${MOCK_SOURCE_ADDRESS} is 1000.0000000 USDC`);
      expect(mockLoadAccount).toHaveBeenCalledWith(MOCK_SOURCE_ADDRESS);
    });

    it("should get balance for specified address", async () => {
      const result = await actionProvider.getBalance(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
        address: MOCK_DESTINATION,
      });

      expect(result).toBe(`Balance for ${MOCK_DESTINATION} is 1000.0000000 USDC`);
      expect(mockLoadAccount).toHaveBeenCalledWith(MOCK_DESTINATION);
    });

    it("should return 0 when no trust line exists", async () => {
      const result = await actionProvider.getBalance(mockWallet, {
        assetCode: "BTC",
        issuer: MOCK_ISSUER,
      });

      expect(result).toBe(`Balance for ${MOCK_SOURCE_ADDRESS} is 0 BTC (no trust line)`);
    });

    it("should handle account not found", async () => {
      mockLoadAccount.mockRejectedValueOnce(new Error("Account not found"));

      const result = await actionProvider.getBalance(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
      });

      expect(result).toBe(`Balance for ${MOCK_SOURCE_ADDRESS} is 0 USDC (account not found)`);
    });
  });

  describe("changeTrust", () => {
    it("should add a trust line", async () => {
      const result = await actionProvider.changeTrust(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
      });

      expect(result).toContain("Added trust line for USDC");
      expect(result).toContain(`Transaction hash: ${MOCK_TX_HASH}`);
      expect(mockWallet.signAndSubmitTransaction).toHaveBeenCalled();
    });

    it("should add a trust line with limit", async () => {
      const result = await actionProvider.changeTrust(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
        limit: "10000",
      });

      expect(result).toContain("Added trust line for USDC");
      expect(result).toContain(`Transaction hash: ${MOCK_TX_HASH}`);
    });

    it("should remove a trust line", async () => {
      const result = await actionProvider.changeTrust(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
        limit: "0",
      });

      expect(result).toContain("Removed trust line for USDC");
      expect(result).toContain(`Transaction hash: ${MOCK_TX_HASH}`);
    });

    it("should handle errors", async () => {
      mockWallet.signAndSubmitTransaction.mockRejectedValueOnce(new Error("Transaction failed"));

      const result = await actionProvider.changeTrust(mockWallet, {
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
      });

      expect(result).toBe("Error changing trust line: Error: Transaction failed");
    });
  });

  describe("transfer", () => {
    it("should successfully transfer a Stellar asset", async () => {
      const result = await actionProvider.transfer(mockWallet, {
        to: MOCK_DESTINATION,
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
        amount: "100",
      });

      expect(result).toContain("Successfully transferred 100 USDC");
      expect(result).toContain(`to ${MOCK_DESTINATION}`);
      expect(result).toContain(`Asset issuer: ${MOCK_ISSUER}`);
      expect(result).toContain(`Transaction hash: ${MOCK_TX_HASH}`);
      expect(mockWallet.signAndSubmitTransaction).toHaveBeenCalled();
    });

    it("should handle transfer errors", async () => {
      mockWallet.signAndSubmitTransaction.mockRejectedValueOnce(new Error("Insufficient balance"));

      const result = await actionProvider.transfer(mockWallet, {
        to: MOCK_DESTINATION,
        assetCode: "USDC",
        issuer: MOCK_ISSUER,
        amount: "100",
      });

      expect(result).toBe("Error transferring Stellar asset: Error: Insufficient balance");
    });
  });
});
