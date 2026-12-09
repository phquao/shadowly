import { AppError } from "@/lib/server/errors";

type Param = string | number | null;

interface D1Response<T> {
  success: boolean;
  errors?: { message: string }[];
  result?: { results: T[]; meta?: { changes?: number } }[];
}

function config() {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const database = process.env.CLOUDFLARE_D1_DATABASE_ID;
  const token = process.env.CLOUDFLARE_D1_API_TOKEN;
  if (!account || !database || !token) {
    throw new AppError(
      "Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, CLOUDFLARE_D1_API_TOKEN trong .env.local.",
      500,
    );
  }
  return { url: `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`, token };
}

/**
 * Chạy một câu SQL trên Cloudflare D1 qua HTTP API (app chạy trên Node, không có binding của Worker).
 * Luôn truyền giá trị qua `params` (dấu ?), không ghép chuỗi SQL.
 */
export async function d1<T = Record<string, unknown>>(
  sql: string,
  params: Param[] = [],
): Promise<{ rows: T[]; changes: number }> {
  const { url, token } = config();
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => null)) as D1Response<T> | null;
  if (!response.ok || !body?.success) {
    const message = body?.errors?.map((e) => e.message).join("; ") || `HTTP ${response.status}`;
    console.error("D1 lỗi:", message);
    throw new AppError("Máy chủ dữ liệu đang lỗi. Thử lại sau nhé.", 502);
  }
  const first = body.result?.[0];
  return { rows: first?.results ?? [], changes: first?.meta?.changes ?? 0 };
}
