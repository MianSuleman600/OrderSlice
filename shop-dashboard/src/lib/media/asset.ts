export function requireImageAssetId(assetId?: string): string {
  if (!assetId) throw new Error('The upload did not return an image asset. Please try again.');
  return assetId;
}

export function withoutImageUrl<T extends { imageUrl?: string | null }>(data: T) {
  const { imageUrl: _preview, ...payload } = data;
  return payload;
}
