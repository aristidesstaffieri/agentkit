import { Network } from "./types";

// CDP Network IDs
export const STELLAR_MAINNET_NETWORK_ID = "stellar-mainnet";
export const STELLAR_TESTNET_NETWORK_ID = "stellar-testnet";
export type STELLAR_NETWORK_ID =
  | typeof STELLAR_MAINNET_NETWORK_ID
  | typeof STELLAR_TESTNET_NETWORK_ID;
export const STELLAR_NETWORK_IDS: STELLAR_NETWORK_ID[] = [
  STELLAR_MAINNET_NETWORK_ID,
  STELLAR_TESTNET_NETWORK_ID,
];

// AgentKit Protocol Family
export const STELLAR_PROTOCOL_FAMILY = "stellar";

// Chain IDs - Network Passphrases (used for transaction signing)
export const STELLAR_MAINNET_PASSPHRASE = "Public Global Stellar Network ; September 2015";
export const STELLAR_TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

export type STELLAR_PASSPHRASE =
  | typeof STELLAR_MAINNET_PASSPHRASE
  | typeof STELLAR_TESTNET_PASSPHRASE;

// Horizon Server URLs
export const STELLAR_MAINNET_HORIZON_URL = "https://horizon.stellar.org";
export const STELLAR_TESTNET_HORIZON_URL = "https://horizon-testnet.stellar.org";

export const STELLAR_MAINNET_NETWORK: Network = {
  protocolFamily: STELLAR_PROTOCOL_FAMILY,
  chainId: STELLAR_MAINNET_PASSPHRASE,
  networkId: STELLAR_MAINNET_NETWORK_ID,
};

export const STELLAR_TESTNET_NETWORK: Network = {
  protocolFamily: STELLAR_PROTOCOL_FAMILY,
  chainId: STELLAR_TESTNET_PASSPHRASE,
  networkId: STELLAR_TESTNET_NETWORK_ID,
};

export const STELLAR_NETWORKS: Record<STELLAR_PASSPHRASE, Network> = {
  [STELLAR_MAINNET_PASSPHRASE]: STELLAR_MAINNET_NETWORK,
  [STELLAR_TESTNET_PASSPHRASE]: STELLAR_TESTNET_NETWORK,
};

export const STELLAR_HORIZON_URLS: Record<STELLAR_PASSPHRASE, string> = {
  [STELLAR_MAINNET_PASSPHRASE]: STELLAR_MAINNET_HORIZON_URL,
  [STELLAR_TESTNET_PASSPHRASE]: STELLAR_TESTNET_HORIZON_URL,
};

export const STELLAR_NETWORK_DISPLAY_BY_NETWORK_ID: Record<STELLAR_NETWORK_ID, string> = {
  [STELLAR_MAINNET_NETWORK_ID]: "mainnet",
  [STELLAR_TESTNET_NETWORK_ID]: "testnet",
};
