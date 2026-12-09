/**
 * Browser-side image helpers: shrink a picked photo, then upload it to
 * storage (/api/upload). When storage is not available the compressed
 * data-URL itself is returned so the photo still works.
 */
export async function shrinkImage(file: File, maxWidth: number, maxBytes = 600_000): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bmp.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  let q = 0.85;
  let url = canvas.toDataURL('image/jpeg', q);
  while (url.length > maxBytes && q > 0.4) {
    q -= 0.1;
    url = canvas.toDataURL('image/jpeg', q);
  }
  return url;
}

export async function uploadImage(file: File, maxWidth: number): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('শুধু ছবি দেওয়া যাবে');
  const dataUrl = await shrinkImage(file, maxWidth);
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const fd = new FormData();
    fd.append('files', new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const d = await res.json().catch(() => ({}));
    const url: string | undefined = res.ok && Array.isArray(d.urls) ? d.urls[0] : undefined;
    if (url && url.startsWith('https://')) return url;
  } catch {
    /* fall back to the data URL */
  }
  return dataUrl;
}
