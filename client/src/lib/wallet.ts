export const currencies = [
  { code: "USD", name: "US Dollar", symbol: "$", digits: 2, usd: "1" },
  { code: "INR", name: "Indian Rupee", symbol: "₹", digits: 2, usd: "0.0117647059" },
  { code: "EUR", name: "Euro", symbol: "€", digits: 2, usd: "1.08" },
  { code: "GBP", name: "British Pound", symbol: "£", digits: 2, usd: "1.27" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", digits: 0, usd: "0.0067" },
  { code: "AED", name: "UAE Dirham", symbol: "د.إ", digits: 2, usd: "0.2723" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", digits: 2, usd: "0.735" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", digits: 2, usd: "0.66" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", digits: 2, usd: "0.743" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF ", digits: 2, usd: "1.12" },
] as const;
export type CurrencyCode = (typeof currencies)[number]["code"];
export type TxType = "DEPOSIT" | "WITHDRAWAL" | "CONVERSION" | "TRANSFER";
export type WalletState = {
  balances: Record<string, string>;
  base: CurrencyCode;
  premium: boolean;
  transactions: Transaction[];
  updatedAt: string;
};
export type Transaction = {
  id: string; type: TxType; source: CurrencyCode; destination?: CurrencyCode;
  amount: string; received?: string; rate?: string; fee?: string; status: "SUCCESS"; date: string;
};

const SCALE = 100_000_000n;
const usdUnits = (code: string) => {
  const c = currencies.find((item) => item.code === code);
  if (!c) throw new Error("Choose a supported currency.");
  const [whole, fraction = ""] = c.usd.split(".");
  return BigInt(whole) * SCALE + BigInt((fraction + "00000000").slice(0, 8));
};
export function currency(code: string) {
  const result = currencies.find((item) => item.code === code);
  if (!result) throw new Error("Choose a supported currency.");
  return result;
}
function factor(digits: number) { return 10n ** BigInt(digits); }
export function toMinor(value: string, code: string): bigint {
  const digits = currency(code).digits;
  const text = value.trim().replace(/,/g, "");
  if (!/^\d+(\.\d*)?$/.test(text)) throw new Error("Enter a valid positive amount.");
  const [whole, frac = ""] = text.split(".");
  if (frac.length > digits && /[^0]/.test(frac.slice(digits))) throw new Error(`Use up to ${digits} decimal places for ${code}.`);
  const rounded = frac.slice(0, digits).padEnd(digits, "0");
  return BigInt(whole || "0") * factor(digits) + BigInt(rounded || "0");
}
export function fromMinor(amount: bigint, code: string): string {
  const digits = currency(code).digits;
  const scale = factor(digits);
  const whole = amount / scale;
  const fraction = (amount % scale).toString().padStart(digits, "0");
  return digits ? `${whole}.${fraction}` : `${whole}`;
}
export function formatMoney(value: string | bigint, code: string): string {
  const c = currency(code);
  const minor = typeof value === "bigint" ? value : toMinor(value, code);
  const scale = factor(c.digits);
  const whole = minor / scale;
  const remainder = (minor % scale).toString().padStart(c.digits, "0");
  const grouped = new Intl.NumberFormat("en-US").format(whole);
  return `${c.symbol}${grouped}${c.digits ? `.${remainder}` : ""}`;
}
export type RateMap = Record<string, string>;
const rateUnits = (code: string, rates?: RateMap) => {
  if (rates?.[code]) {
    const [whole, fraction = ""] = rates[code].split(".");
    return BigInt(whole) * SCALE + BigInt((fraction + "00000000").slice(0, 8));
  }
  return usdUnits(code);
};
export function convertMinor(amount: bigint, from: string, to: string, rates?: RateMap): bigint {
  if (from === to) return amount;
  const numerator = amount * rateUnits(from, rates) * factor(currency(to).digits);
  const denominator = rateUnits(to, rates) * factor(currency(from).digits);
  return (numerator + denominator / 2n) / denominator;
}
export function getRate(from: string, to: string, rates?: RateMap): string {
  if (from === to) return "1.000000";
  const top = rateUnits(from, rates) * 1_000_000n;
  const bottom = rateUnits(to, rates);
  const millionths = (top + bottom / 2n) / bottom;
  const whole = millionths / 1_000_000n;
  const fraction = (millionths % 1_000_000n).toString().padStart(6, "0");
  return `${whole}.${fraction}`;
}
export function feeMinor(received: bigint, premium: boolean): bigint {
  const denominator = 10_000n;
  const basisPoints = premium ? 50n : 100n;
  return (received * basisPoints + denominator / 2n) / denominator;
}
export function totalInBase(state: WalletState, target = state.base): bigint {
  return Object.entries(state.balances).reduce((sum, [code, balance]) => sum + convertMinor(toMinor(balance, code), code, target), 0n);
}
const now = Date.now();
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
export function defaultState(): WalletState {
  return {
    balances: { USD: "4820.50", INR: "157500.00", EUR: "2150.00", GBP: "980.00", JPY: "125000", AED: "0.00", CAD: "0.00", AUD: "0.00", SGD: "0.00", CHF: "0.00" },
    base: "USD", premium: false,
    updatedAt: new Date(now - 6 * 60_000).toISOString(),
    transactions: [
      { id: "TX-8K2M4P", type: "DEPOSIT", source: "USD", amount: "250.00", received: "250.00", status: "SUCCESS", date: ago(34) },
      { id: "TX-6A9F1D", type: "CONVERSION", source: "USD", destination: "INR", amount: "100.00", received: "8415.00", rate: "85.000000", fee: "85.00", status: "SUCCESS", date: ago(220) },
      { id: "TX-3J7N5Q", type: "TRANSFER", source: "EUR", destination: "GBP", amount: "180.00", received: "151.19", rate: "0.850000", fee: "0.76", status: "SUCCESS", date: ago(920) },
      { id: "TX-5C4W8B", type: "WITHDRAWAL", source: "INR", amount: "2500.00", received: "2500.00", status: "SUCCESS", date: ago(1540) },
      { id: "TX-2R6L0S", type: "DEPOSIT", source: "EUR", amount: "500.00", received: "500.00", status: "SUCCESS", date: ago(2800) },
      { id: "TX-1T9H3E", type: "CONVERSION", source: "GBP", destination: "USD", amount: "75.00", received: "93.71", rate: "1.270000", fee: "0.95", status: "SUCCESS", date: ago(4600) },
    ],
  };
}
const STORAGE_KEY = "atlas-wallet-demo-v1";
export function loadState(): WalletState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WalletState;
      if (parsed?.balances && Array.isArray(parsed.transactions) && currencies.some((c) => c.code === parsed.base)) return parsed;
    }
  } catch { /* Browser storage can be unavailable; keep a clean in-memory session. */ }
  return defaultState();
}
export function saveState(state: WalletState) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Continue in memory if storage is full or blocked. */ }
}
export function newTransaction(data: Omit<Transaction, "id" | "date" | "status">): Transaction {
  return { ...data, id: `TX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, status: "SUCCESS", date: new Date().toISOString() };
}
export function transactionLabel(type: TxType) {
  return ({ DEPOSIT: "Demo deposit", WITHDRAWAL: "Withdrawal", CONVERSION: "Conversion", TRANSFER: "Transfer" })[type];
}

const RATE_CACHE_KEY = "atlas-frankfurter-rates-v2";
export function loadRateCache(): { rates: RateMap; date: string } | null {
  try { const raw = localStorage.getItem(RATE_CACHE_KEY); return raw ? JSON.parse(raw) as { rates: RateMap; date: string } : null; } catch { return null; }
}
export async function fetchReferenceRates(): Promise<{ rates: RateMap; date: string }> {
  const quotes = currencies.map((c) => c.code).filter((code) => code !== "USD").join(",");
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?base=USD&quotes=${quotes}`, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Rate service returned ${response.status}`);
  const rows = await response.json() as Array<{ base: string; quote: string; rate: number; date: string }>;
  const rates: RateMap = { USD: "1" };
  let date = "";
  for (const row of rows) {
    if (row.base === "USD" && currencies.some((c) => c.code === row.quote) && Number.isFinite(row.rate) && row.rate > 0) {
      rates[row.quote] = String(1 / row.rate);
      if (row.date > date) date = row.date;
    }
  }
  if (Object.keys(rates).length < 4 || !date) throw new Error("Reference rate data is incomplete");
  const result = { rates, date };
  try { localStorage.setItem(RATE_CACHE_KEY, JSON.stringify(result)); } catch { /* cache is optional */ }
  return result;
}
