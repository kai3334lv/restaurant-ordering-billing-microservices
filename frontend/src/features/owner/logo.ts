// Turns a picture the owner picks into a small PNG that can be saved and shown to customers.

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
/** Big enough to stay sharp on a phone, small enough to load at once. */
const MAX_SIDE = 256;

/** The message is written for the owner. */
export class LogoError extends Error {}

const unreadable = () => new LogoError('That picture could not be opened. Try another one.');

/** A `data:` address, not `blob:`, which the security policy of the built site does not allow. */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(unreadable());
    reader.readAsDataURL(file);
  });
}

function loadPicture(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(unreadable());
    picture.src = source;
  });
}

/** Keeps the shape of the picture and its see-through parts, and shrinks a large one. */
export async function readLogo(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new LogoError('Choose a PNG, JPG or WebP picture.');
  if (file.size > MAX_BYTES) {
    throw new LogoError('That picture is over 5 MB. Choose a smaller one.');
  }

  const picture = await loadPicture(await readAsDataUrl(file));
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw unreadable();
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
