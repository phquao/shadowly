import { AwsClient } from "aws4fetch";
import { AppError } from "@/lib/server/errors";

let client: { aws: AwsClient; base: string } | null = null;

function r2() {
  if (client) return client;
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET;
  if (!account || !accessKeyId || !secretAccessKey || !bucket) {
    throw new AppError("Chưa cấu hình R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET trong .env.local.", 500);
  }
  client = {
    aws: new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" }),
    base: `https://${account}.r2.cloudflarestorage.com/${bucket}`,
  };
  return client;
}

const objectUrl = (key: string) => `${r2().base}/${key.split("/").map(encodeURIComponent).join("/")}`;

/**
 * Link có chữ ký, sống `expiresIn` giây: trình duyệt tải file thẳng lên/xuống R2,
 * không đi qua máy chủ Next (Vercel giới hạn body 4,5 MB). Bucket cần CORS cho origin của app.
 */
export async function presign(method: "GET" | "PUT", key: string, expiresIn = 600, contentType?: string) {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expiresIn));
  const signed = await r2().aws.sign(url.toString(), {
    method,
    headers: contentType ? { "Content-Type": contentType } : undefined,
    aws: { signQuery: true },
  });
  return signed.url;
}

/** Có file hay chưa (HEAD) */
export async function objectExists(key: string): Promise<boolean> {
  const response = await r2().aws.fetch(objectUrl(key), { method: "HEAD" });
  if (response.status === 404) return false;
  if (!response.ok) throw new AppError("Kho file đang lỗi. Thử lại sau nhé.", 502);
  return true;
}

export const audioKey = (userId: string, id: string) => `users/${userId}/audio/${id}`;
