import { z } from "zod";
import type { Address, Hex } from "viem";

/**
 * Messages between the phone and the agent. They travel as the `body` of a Bridgewise Mesh
 * app data message (at most 2048 bytes), JSON encoded. Amounts are decimal strings in tUSD8 units.
 */

const bytes32 = z.string().regex(/^0x[0-9a-fA-F]{64}$/);
const address = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
const uint = z.string().regex(/^[0-9]{1,78}$/);

export const VOUCHER_CT = "application/vnd.bwpay.voucher+json";
export const STATUS_CT = "application/vnd.bwpay.status+json";
export const RECEIPT_CT = "application/vnd.bwpay.receipt+json";

export const voucherMessage = z.object({
  t: z.literal("voucher"),
  chainId: z.number().int(),
  vault: address,
  v: z.object({
    sessionId: bytes32,
    payee: address,
    amount: uint,
    maxFee: uint,
    nonce: bytes32,
    validBefore: z.number().int().nonnegative(),
  }),
  r: bytes32,
  s: bytes32,
});

export const statusMessage = z.object({
  t: z.literal("status"),
  sessionId: bytes32,
  nonce: bytes32,
});

/**
 * "What is my balance now?" A phone with no signal asks this over the mesh, so it can spend
 * money it received while offline. sessionId is the phone's own session (or zero for none).
 */
export const stateMessage = z.object({
  t: z.literal("state"),
  owner: address,
  sessionId: bytes32,
});

/** "My payments, please" (a page of history). before: [block, logIndex] of the last item already held. */
export const historyMessage = z.object({
  t: z.literal("history"),
  owner: address,
  before: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]).optional(),
});

export const phoneMessage = z.discriminatedUnion("t", [voucherMessage, statusMessage, stateMessage, historyMessage]);

export type VoucherMessage = z.infer<typeof voucherMessage>;
export type StatusMessage = z.infer<typeof statusMessage>;
export type StateMessage = z.infer<typeof stateMessage>;
export type HistoryMessage = z.infer<typeof historyMessage>;

/**
 * A page of an owner's payments, signed: History(owner, itemsHash, readAt), where itemsHash is
 * keccak256 of the UTF-8 JSON of `items` exactly as sent.
 */
export type HistoryPage = {
  t: "history";
  owner: Address;
  items: unknown[];
  more: boolean;
  readAt: number;
  agent: Address;
  sig: Hex;
};

/**
 * The agent's answer to a state message: the owner's balances as read from the chain at
 * `block`, signed (EIP-712, same domain as receipts). `incoming` (recent money paid to the
 * owner) is for display only and is not signed. Every amount the phone spends from still has
 * to pass the vault's own balance check, so a wrong statement can never move money.
 */
export type Statement = {
  t: "statement";
  owner: Address;
  sessionId: Hex;
  vaultUnits: string;
  walletUnits: string;
  remainingToday: string;
  revoked: boolean;
  block: string;
  readAt: number; // unix seconds, when the agent read the chain
  incoming: { nonce: Hex; amount: string; from: Address | null; time: number | null }[];
  agent: Address;
  sig: Hex;
};

export type Voucher = {
  sessionId: Hex;
  payee: Address;
  amount: bigint;
  maxFee: bigint;
  nonce: Hex;
  validBefore: bigint;
};

export function toVoucher(m: VoucherMessage): Voucher {
  return {
    sessionId: m.v.sessionId as Hex,
    payee: m.v.payee as Address,
    amount: BigInt(m.v.amount),
    maxFee: BigInt(m.v.maxFee),
    nonce: m.v.nonce as Hex,
    validBefore: BigInt(m.v.validBefore),
  };
}

/**
 * - submitted: sent to the chain, not yet mined. Ask again with a status message.
 * - confirmed: mined; the payee has the money.
 * - rejected: the vault refused it (see reason). It will never settle.
 * - retry: the agent could not reach the chain. Send the same voucher again later; it is safe.
 * - unknown: the agent has never seen this voucher.
 */
export type SettlementStatus = "submitted" | "confirmed" | "rejected" | "retry" | "unknown";

export type Receipt = {
  t: "receipt";
  sessionId: Hex;
  nonce: Hex;
  status: SettlementStatus;
  reason?: string;
  txHash?: Hex;
  block?: string;
  fee?: string;
  agent: Address;
  issuedAt: number;
  sig?: Hex;
};
