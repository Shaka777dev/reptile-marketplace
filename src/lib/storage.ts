export type PublicBucket = "tour-images" | "operator-media";

export function publicStorageUrl(bucket: PublicBucket, path: string | null | undefined) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}
