import { keccak256, recoverTypedDataAddress, toBytes, type Address, type Hex } from 'viem';
import type { AppConfig } from './config';

/** The settlement agent's answer (agent/src/messages.ts). */
export type SettlementStatus = 'submitted' | 'confirmed' | 'rejected' | 'retry' | 'unknown';

export type Receipt = {
  t: 'receipt';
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

const STATUS_CODE: Record<SettlementStatus, number> = { unknown: 0, submitted: 1, confirmed: 2, rejected: 3, retry: 4 };
const ZERO = `0x${'0'.repeat(64)}` as Hex;

export const RECEIPT_TYPES = {
  Receipt: [
    { name: 'sessionId', type: 'bytes32' },
    { name: 'nonce', type: 'bytes32' },
    { name: 'status', type: 'uint8' },
    { name: 'reason', type: 'string' },
    { name: 'txHash', type: 'bytes32' },
    { name: 'fee', type: 'uint256' },
    { name: 'issuedAt', type: 'uint64' },
  ],
} as const;

/**
 * True only if the receipt was signed by our settlement agent, for this exact voucher. The mesh
 * Cloud and every relay phone carried it, so the phone trusts the signature, not the carrier.
 */
export async function isGenuineReceipt(
  cfg: Pick<AppConfig, 'chainId' | 'vault' | 'agentAddress'>,
  r: unknown,
  expect: { sessionId: Hex; nonce: Hex },
): Promise<boolean> {
  const x = r as Partial<Receipt> | null;
  if (!x || x.t !== 'receipt' || !x.sig || !x.status || !(x.status in STATUS_CODE) || typeof x.issuedAt !== 'number') {
    return false;
  }
  if (x.sessionId?.toLowerCase() !== expect.sessionId.toLowerCase() || x.nonce?.toLowerCase() !== expect.nonce.toLowerCase()) {
    return false;
  }
  try {
    const signer = await recoverTypedDataAddress({
      domain: { name: 'Bridgewise Settlement Agent', version: '1', chainId: cfg.chainId, verifyingContract: cfg.vault },
      types: RECEIPT_TYPES,
      primaryType: 'Receipt',
      message: {
        sessionId: x.sessionId as Hex,
        nonce: x.nonce as Hex,
        status: STATUS_CODE[x.status],
        reason: x.reason ?? '',
        txHash: x.txHash ?? ZERO,
        fee: BigInt(x.fee ?? '0'),
        issuedAt: BigInt(x.issuedAt),
      },
      signature: x.sig,
    });
    return signer.toLowerCase() === cfg.agentAddress.toLowerCase();
  } catch {
    return false;
  }
}

/** Words for the person, by the agent's reason codes. */
/** A settlement or vault reason in plain words, for the person paying. */
export function explainReason(reason?: string): string {
  switch (reason) {
    case 'OverPaymentCap':
      return 'It was more than this phone may pay at once.';
    case 'OverDailyCap':
      return "Your daily limit was reached. It will go through tomorrow.";
    case 'InsufficientBalance':
      return 'There was not enough money for it.';
    case 'SessionRevokedErr':
    case 'UnknownSession':
      return 'Offline pay was turned off on this phone.';
    case 'SessionExpired':
      return 'Offline pay on this phone needs renewing. Open the app once with signal.';
    case 'VoucherExpired':
      return 'It took too long to reach a phone with signal, so it was cancelled.';
    case 'VoucherReused':
      return 'This payment was already made.';
    case 'BadSignature':
      return 'It was changed on the way, so it was refused.';
    case 'FeeTooLow':
    case 'FeeTooHigh':
      return 'The fee did not match. Please pay again.';
    case 'RateLimited':
    case 'AgentDailyCapReached':
    case 'AgentGasBudgetReached':
      return 'The payment service is busy. It will try again.';
    case 'ChainUnavailable':
      return 'The network could not be reached. It will try again.';
    case 'SettledByOther':
      return '';
    case 'VaultChanged':
      return 'It was made before an app update and was cancelled.';
    default:
      return reason ? 'Something went wrong on the network.' : '';
  }
}

// ---------------------------------------------------------------- balance statements

/**
 * The agent's signed answer to "what is my balance now?" (agent/src/messages.ts Statement). A
 * phone with no signal gets it over the mesh and spends from it, so money received while
 * offline can be spent offline. The vault still checks every payment against the real balance.
 */
export type Statement = {
  t: 'statement';
  owner: Address;
  sessionId: Hex;
  vaultUnits: string;
  walletUnits: string;
  remainingToday: string;
  revoked: boolean;
  block: string;
  readAt: number;
  incoming: { nonce: Hex; amount: string; from: Address | null; time: number | null }[];
  agent: Address;
  sig: Hex;
};

export const STATEMENT_TYPES = {
  Statement: [
    { name: 'owner', type: 'address' },
    { name: 'sessionId', type: 'bytes32' },
    { name: 'vaultUnits', type: 'uint256' },
    { name: 'walletUnits', type: 'uint256' },
    { name: 'remainingToday', type: 'uint256' },
    { name: 'revoked', type: 'bool' },
    { name: 'block', type: 'uint64' },
    { name: 'readAt', type: 'uint64' },
  ],
} as const;

const uintText = /^\d{1,78}$/;

/** True only if our agent signed this statement, for this wallet and this phone's session. */
export async function isGenuineStatement(
  cfg: Pick<AppConfig, 'chainId' | 'vault' | 'agentAddress'>,
  st: unknown,
  expect: { owner: Address; sessionId: Hex },
): Promise<boolean> {
  const x = st as Partial<Statement> | null;
  if (!x || x.t !== 'statement' || !x.sig || typeof x.readAt !== 'number' || typeof x.revoked !== 'boolean') return false;
  if (![x.vaultUnits, x.walletUnits, x.remainingToday, x.block].every(v => typeof v === 'string' && uintText.test(v))) return false;
  if (x.owner?.toLowerCase() !== expect.owner.toLowerCase() || x.sessionId?.toLowerCase() !== expect.sessionId.toLowerCase()) return false;
  try {
    const signer = await recoverTypedDataAddress({
      domain: { name: 'Bridgewise Settlement Agent', version: '1', chainId: cfg.chainId, verifyingContract: cfg.vault },
      types: STATEMENT_TYPES,
      primaryType: 'Statement',
      message: {
        owner: x.owner as Address,
        sessionId: x.sessionId as Hex,
        vaultUnits: BigInt(x.vaultUnits!),
        walletUnits: BigInt(x.walletUnits!),
        remainingToday: BigInt(x.remainingToday!),
        revoked: x.revoked,
        block: BigInt(x.block!),
        readAt: BigInt(x.readAt),
      },
      signature: x.sig,
    });
    return signer.toLowerCase() === cfg.agentAddress.toLowerCase();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- history pages

/** [direction, amount, other side, unix time, nonce, block, log index] (agent/src/activity.ts) */
export type HistoryItem = ['i' | 'o', string, Address | null, number | null, Hex, number, number];
export type HistoryPage = { t: 'history'; owner: Address; items: HistoryItem[]; more: boolean; readAt: number; agent: Address; sig: Hex };

export const HISTORY_TYPES = {
  History: [
    { name: 'owner', type: 'address' },
    { name: 'itemsHash', type: 'bytes32' },
    { name: 'readAt', type: 'uint64' },
  ],
} as const;

const isItem = (x: unknown): x is HistoryItem =>
  Array.isArray(x) &&
  x.length === 7 &&
  (x[0] === 'i' || x[0] === 'o') &&
  typeof x[1] === 'string' &&
  /^\d{1,30}$/.test(x[1]) &&
  (x[2] === null || (typeof x[2] === 'string' && /^0x[0-9a-fA-F]{40}$/.test(x[2]))) &&
  (x[3] === null || typeof x[3] === 'number') &&
  typeof x[4] === 'string' &&
  /^0x[0-9a-fA-F]{64}$/.test(x[4]) &&
  Number.isInteger(x[5]) &&
  Number.isInteger(x[6]);

/** True only if our agent signed this page for this wallet, and every item is well formed. */
export async function isGenuineHistory(cfg: Pick<AppConfig, 'chainId' | 'vault' | 'agentAddress'>, h: unknown, owner: Address): Promise<boolean> {
  const x = h as Partial<HistoryPage> | null;
  if (!x || x.t !== 'history' || !x.sig || !Array.isArray(x.items) || typeof x.readAt !== 'number' || typeof x.more !== 'boolean') return false;
  if (x.owner?.toLowerCase() !== owner.toLowerCase() || !x.items.every(isItem)) return false;
  try {
    const signer = await recoverTypedDataAddress({
      domain: { name: 'Bridgewise Settlement Agent', version: '1', chainId: cfg.chainId, verifyingContract: cfg.vault },
      types: HISTORY_TYPES,
      primaryType: 'History',
      message: { owner: x.owner as Address, itemsHash: keccak256(toBytes(JSON.stringify(x.items))), readAt: BigInt(x.readAt) },
      signature: x.sig,
    });
    return signer.toLowerCase() === cfg.agentAddress.toLowerCase();
  } catch {
    return false;
  }
}
