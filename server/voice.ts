import { TRPCError } from "@trpc/server";
import { storageGetSignedUrl, storagePut } from "./storage";
import { transcribeAudio } from "./_core/voiceTranscription";

const MAX_AUDIO_BYTES = 16 * 1024 * 1024;
const SUPPORTED_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/mp3",
  "audio/mpeg",
  "audio/wav",
  "audio/wave",
  "audio/ogg",
  "audio/m4a",
  "audio/mp4",
]);

export function validateVoiceInput(base64: string, mimeType: string) {
  if (!SUPPORTED_AUDIO_TYPES.has(mimeType)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Use a WebM, MP3, WAV, OGG, or M4A recording.",
    });
  }
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "The audio recording is empty.",
    });
  if (bytes.length > MAX_AUDIO_BYTES)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Voice recordings must be 16 MB or smaller.",
    });
  return bytes;
}

export async function transcribeVoice(
  userId: number,
  input: { base64: string; mimeType: string; language?: string }
) {
  const bytes = validateVoiceInput(input.base64, input.mimeType);
  const extension =
    input.mimeType.split("/")[1]?.replace("mpeg", "mp3") ?? "webm";
  const uploaded = await storagePut(
    `voice/${userId}/${crypto.randomUUID()}.${extension}`,
    bytes,
    input.mimeType
  );
  const signedUrl = await storageGetSignedUrl(uploaded.key);
  const result = await transcribeAudio({
    audioUrl: signedUrl,
    language: input.language,
    prompt: "Transcribe the student's academic question clearly.",
  });
  if ("error" in result)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: result.error,
      cause: result,
    });
  return {
    text: result.text,
    language: result.language,
    duration: result.duration,
    segments: result.segments,
  };
}
