import type { Address, Hex } from "viem";
import type { ActivityFeed } from "./activity.js";
import type { HistoryPage, Receipt, Statement } from "./messages.js";
import { phoneMessage } from "./messages.js";
import { RateLimiter } from "./rateLimit.js";
import type { Origin, Settler } from "./settler.js";

/**
 * One answer for every phone message, whichever way it came (the mesh webhook, or straight
 * over the phone's own internet): a voucher or status question gets a signed receipt, a state
 * question gets a signed balance statement.
 */
export type PhoneAnswer = Receipt | Statement | HistoryPage | { error: string };

const RECENT_IN = 5; // keeps a statement well inside the mesh's 2 KB reply
const HISTORY_PAGE = 8; // 8 payments is about 1.5 KB

export class PhoneDesk {
  /** Statements per wallet per hour: a phone asks about once a minute while offline. */
  private perOwner = new RateLimiter(120);

  constructor(
    private readonly settler: Settler,
    private readonly feed?: ActivityFeed,
  ) {}

  async answer(raw: unknown, deadlineMs: number, origin: Origin = {}): Promise<PhoneAnswer> {
    const parsed = phoneMessage.safeParse(raw);
    if (!parsed.success) return { error: "invalid_message" };
    const m = parsed.data;
    if (m.t === "voucher") return this.settler.handleVoucher(m, deadlineMs, origin);
    if (m.t === "status") return this.settler.handleStatus(m.sessionId as Hex, m.nonce as Hex, deadlineMs);

    const owner = m.owner.toLowerCase();
    if (!this.perOwner.allows(owner)) return { error: "rate_limited" };
    this.perOwner.record(owner);
    if (m.t === "history") return this.history(m.owner as Address, m.before);
    const incoming = (this.feed?.paidTo(m.owner as Address, RECENT_IN) ?? []).map((e) => ({
      nonce: e.nonce as Hex,
      amount: e.amount ?? "0",
      from: e.from ?? null,
      time: e.time ?? null,
    }));
    try {
      return await this.settler.statement(m.owner as Address, m.sessionId as Hex, incoming);
    } catch {
      return { error: "chain_unreachable" };
    }
  }

  /** A page of payments in and out, small enough for one mesh reply. */
  async history(owner: Address, before?: [number, number]): Promise<HistoryPage | { error: string }> {
    if (!this.feed) return { error: "history_off" };
    await Promise.race([this.feed.sync(), new Promise((r) => setTimeout(r, 2_000))]).catch(() => {});
    const { items, more } = this.feed.historyOf(owner, HISTORY_PAGE, before ? { block: BigInt(before[0]), logIndex: before[1] } : undefined);
    return this.settler.signHistory(owner, items, more);
  }
}
