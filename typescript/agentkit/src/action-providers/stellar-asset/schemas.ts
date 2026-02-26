import { z } from "zod";

/**
 * Schema for getting a Stellar asset balance.
 */
export const GetAssetBalanceSchema = z
  .object({
    assetCode: z.string().describe("The asset code (e.g. 'USDC')"),
    issuer: z.string().describe("The issuer's Stellar public key"),
    address: z
      .string()
      .optional()
      .describe(
        "Optional address to check balance for. If not provided, uses the wallet's address",
      ),
  })
  .describe("Get Stellar asset balance for an address");

/**
 * Schema for changing a trust line for a Stellar asset.
 */
export const ChangeTrustSchema = z
  .object({
    assetCode: z.string().describe("The asset code (e.g. 'USDC')"),
    issuer: z.string().describe("The issuer's Stellar public key"),
    limit: z
      .string()
      .optional()
      .describe(
        "Optional trust line limit. Set to '0' to remove the trust line. If not provided, uses the maximum value.",
      ),
  })
  .describe("Add or remove a trust line for a Stellar asset");

/**
 * Schema for transferring a Stellar asset.
 */
export const TransferAssetSchema = z
  .object({
    to: z.string().describe("The recipient's Stellar public key"),
    assetCode: z.string().describe("The asset code (e.g. 'USDC')"),
    issuer: z.string().describe("The issuer's Stellar public key"),
    amount: z.string().describe("Amount of the asset to transfer (e.g. '100.50')"),
  })
  .describe("Transfer a Stellar asset to another address");
