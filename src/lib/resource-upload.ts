import { supabase } from "@/integrations/supabase/client";
import type { LearningResource } from "@/lib/platform-queries";

export const RESOURCE_BUCKET = "classroom-files";

export type ResourceSubmissionKind = "pdf" | "image" | "link";

export const PDF_MAX_BYTES = 50 * 1024 * 1024; // 50 MB
export const IMAGE_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024; // 100 MB

const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const ALLOWED_IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

const ALLOWED_DOC_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const ALLOWED_DOC_EXT = new Set(["pdf", "doc", "docx"]);

function getExtension(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? (parts.pop() ?? "") : "";
}

/** Validates an external link and ensures only safe http(s) URLs are accepted. */
export function normalizeSafeResourceUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a valid website or resource link." };

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "Enter a valid URL (for example, https://example.com/resource)." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Only http:// and https:// links are allowed." };
  }

  if (!parsed.hostname || !parsed.hostname.includes(".")) {
    return { ok: false, error: "Enter a full web address including a domain name." };
  }

  return { ok: true, url: parsed.toString() };
}

/** Returns a safe http(s) URL or null if unsafe/invalid. */
export function getSafeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function isImageFile(file: { type?: string | null; name?: string | null }): boolean {
  if (file.type && ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) return true;
  return file.name ? ALLOWED_IMAGE_EXT.has(getExtension(file.name)) : false;
}

export function isPdfFile(file: { type?: string | null; name?: string | null }): boolean {
  if (file.type?.toLowerCase() === "application/pdf") return true;
  return file.name ? getExtension(file.name) === "pdf" : false;
}

export function validateResourceFile(
  file: File,
  mode: "pdf" | "image" | "video" | "any",
): { ok: true } | { ok: false; error: string } {
  const ext = getExtension(file.name);
  const mime = file.type.toLowerCase();

  if (mode === "pdf") {
    if (!ALLOWED_DOC_MIME.has(mime) && !ALLOWED_DOC_EXT.has(ext)) {
      return { ok: false, error: "Please select a PDF or Word document (.pdf, .doc, .docx)." };
    }
    if (file.size > PDF_MAX_BYTES) {
      return { ok: false, error: "Document size exceeds the 50 MB limit." };
    }
    return { ok: true };
  }

  if (mode === "image") {
    if (!ALLOWED_IMAGE_MIME.has(mime) && !ALLOWED_IMAGE_EXT.has(ext)) {
      return { ok: false, error: "Please select an image file (PNG, JPG, WebP, or GIF)." };
    }
    if (file.size > IMAGE_MAX_BYTES) {
      return { ok: false, error: "Image size exceeds the 25 MB limit." };
    }
    return { ok: true };
  }

  if (mode === "video") {
    if (!mime.startsWith("video/") && !["mp4", "webm", "mov", "ogg"].includes(ext)) {
      return { ok: false, error: "Please select a video file (MP4, WebM, MOV, or OGG)." };
    }
    if (file.size > VIDEO_MAX_BYTES) {
      return { ok: false, error: "Video size exceeds the 100 MB limit." };
    }
    return { ok: true };
  }

  const validDoc = ALLOWED_DOC_MIME.has(mime) || ALLOWED_DOC_EXT.has(ext);
  const validImg = ALLOWED_IMAGE_MIME.has(mime) || ALLOWED_IMAGE_EXT.has(ext);
  if (!validDoc && !validImg) {
    return {
      ok: false,
      error: "Supported files: PDF, Word (.doc/.docx), or Images (PNG, JPG, WebP, GIF).",
    };
  }
  const limit = validImg ? IMAGE_MAX_BYTES : PDF_MAX_BYTES;
  if (file.size > limit) {
    return {
      ok: false,
      error: `File exceeds the ${validImg ? "25 MB image" : "50 MB document"} limit.`,
    };
  }
  return { ok: true };
}

export async function uploadResourceFile(
  userId: string,
  file: File,
): Promise<{ filePath: string; fileName: string; fileSizeBytes: number; mimeType: string }> {
  if (!userId) throw new Error("Sign in before uploading a resource.");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "resource";
  const uniqueId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `${userId}/resources/${uniqueId}-${safeName}`;

  const { error } = await supabase.storage.from(RESOURCE_BUCKET).upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (error) {
    if (error.message.toLowerCase().includes("row-level security")) {
      throw new Error(
        `Storage RLS denied this upload. The '${RESOURCE_BUCKET}' INSERT policy must allow authenticated users to upload only under their own '<user-id>/resources/' folder. ${error.message}`,
      );
    }
    throw new Error(
      error.message ||
        `Could not upload file. Ensure the '${RESOURCE_BUCKET}' storage bucket exists in Supabase.`,
    );
  }

  return {
    filePath: path,
    fileName: file.name,
    fileSizeBytes: file.size,
    mimeType: file.type || "application/octet-stream",
  };
}

export async function removeUploadedResourceFile(userId: string, filePath: string): Promise<void> {
  if (!userId || !filePath.startsWith(`${userId}/`)) {
    throw new Error("Cannot remove a resource file outside your upload folder.");
  }
  const { error } = await supabase.storage.from(RESOURCE_BUCKET).remove([filePath]);
  if (error) {
    throw new Error(error.message || "Could not remove the failed resource upload.");
  }
}

/** Resolves either an external safe URL or a short-lived signed URL for a stored file. */
export async function resolveResourceAccessUrl(
  resource: Pick<LearningResource, "external_url" | "file_path">,
): Promise<string | null> {
  const directExternal = getSafeHref(resource.external_url);
  if (directExternal) return directExternal;

  if (!resource.file_path) return null;

  const directFile = getSafeHref(resource.file_path);
  if (directFile) return directFile;

  const { data, error } = await supabase.storage
    .from(RESOURCE_BUCKET)
    .createSignedUrl(resource.file_path, 3600);

  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
