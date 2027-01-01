import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

const BUCKET = "avatars";
const SITE_ASSET_BUCKET = "site-assets";
const SIZE = 320;

/** A temporary link to a stored profile picture. Only people allowed to see it get one. */
export const avatarUrlQuery = (path: string) =>
  queryOptions({
    queryKey: ["avatar-url", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 50 * 60 * 1000,
    gcTime: 55 * 60 * 1000,
    retry: false,
  });

/** Crops the picture to a centred square and shrinks it, so uploads stay small. */
async function toSquare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read the picture");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("Could not read the picture");
  return blob;
}

/** Stores a new picture for the person and returns where it was saved. */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const blob = await toSquare(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}

export async function uploadAboutAvatar(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size === 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a non-empty image smaller than 5 MB.");
  }

  const blob = await toSquare(file);
  const path = "about/developer-profile.jpg";
  const storage = supabase.storage.from(SITE_ASSET_BUCKET);
  const { error } = await storage.upload(path, blob, {
    cacheControl: "3600",
    contentType: "image/jpeg",
    upsert: true,
  });
  if (error) {
    if (/bucket not found|row-level security/i.test(error.message)) {
      throw new Error(
        "About photo uploads need the public site-assets bucket and admin upload permissions configured in Lovable Cloud.",
      );
    }
    throw new Error(`Could not upload the About photo: ${error.message}`);
  }

  const { data } = storage.getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function removeAvatarFile(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}
