import { AppError, errorResponse } from "@/lib/server/errors";
import { requireUser } from "@/lib/server/require-user";
import { lookupYouTube } from "@/lib/server/youtube";
import { parseYouTubeId } from "@/lib/youtube/url";

/** GET /api/youtube?url=<link video> → thông tin video + phụ đề tiếng Anh (YouTubeLookup). */
export async function GET(request: Request) {
  try {
    await requireUser();
    const link = new URL(request.url).searchParams.get("url") ?? "";
    const videoId = parseYouTubeId(link);
    if (!videoId) {
      throw new AppError("Link này không phải một video YouTube. Dán link dạng youtube.com/watch?v=… hoặc youtu.be/…");
    }
    return Response.json(await lookupYouTube(videoId));
  } catch (error) {
    return errorResponse(error, "Chưa lấy được phụ đề từ YouTube. Thử lại nhé.");
  }
}
