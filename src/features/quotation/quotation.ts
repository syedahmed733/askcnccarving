import { catalogueService } from '../../services/catalogueService';
import type { Product } from '../../types/catalogue';
import type {
  AppliedDesign,
  PartitionSize,
  RoomDefinition,
  SurfaceDefinition,
  SurfaceDesigns,
  SurfaceId,
} from '../../types/visualizer';
import { resolveFinish } from '../visualizer/materials/finishes';

export const BRAND = 'ASK CNC Carving & Engraving';
export const SIZE_TBC = 'Size to be confirmed';
export const PRICE_ON_REQUEST = 'Price on Request';

/** Name and phone are required (see validateCustomer); location and notes are optional, empty when not given. */
export interface CustomerDetails {
  name: string;
  phone: string;
  location: string;
  notes: string;
}

export const EMPTY_CUSTOMER: CustomerDetails = { name: '', phone: '', location: '', notes: '' };

/** Problems with the required details, by field. Empty when the details can be sent. */
export type CustomerErrors = Partial<Record<'name' | 'phone', string>>;

/** Digits, spaces, dashes, dots and brackets, with an optional + at the start (also inside a bracket: "(+91)"). */
const PHONE_CHARS = /^\(?\+?[\d\s().-]+$/;

/**
 * Name: at least 2 letters. Phone: 10 to 15 digits, so a 10-digit Indian mobile and
 * a number with its country code (+91 ...) both pass.
 */
export function validateCustomer(c: CustomerDetails): CustomerErrors {
  const errors: CustomerErrors = {};
  const name = c.name.trim();
  if (!name) errors.name = 'Please enter your name.';
  else if (name.replace(/[^\p{L}]/gu, '').length < 2) errors.name = 'Please enter your full name.';

  const phone = c.phone.trim();
  const digits = phone.replace(/\D/g, '');
  if (!phone) errors.phone = 'Please enter your mobile number.';
  else if (!PHONE_CHARS.test(phone) || digits.length < 10 || digits.length > 15)
    errors.phone = 'Please enter a valid mobile number, e.g. 98765 43210 or +91 98765 43210.';
  return errors;
}

/** One customized surface, with every detail the quotation shows already written out. */
export interface QuoteItem {
  surfaceId: SurfaceId;
  surfaceLabel: string;
  product: Product;
  design: AppliedDesign;
  category: string;
  material: string;
  /** Sizes from the catalogue, or SIZE_TBC. */
  designSize: string;
  /** Size of the area to cover: the partition size the customer entered, otherwise SIZE_TBC. */
  areaSize: string;
  thickness: string;
  finish: string;
  layout: string;
  scale: string;
  direction: string;
  backlight: string;
  /** The catalogue gives no size for this design: what the room shows is a preview. */
  previewOnly: boolean;
}

function layoutLabel(surface: SurfaceDefinition, d: AppliedDesign): string {
  if (surface.type === 'partition') return 'One board filling the frame';
  if (surface.hole) return 'Framed boards on the ceiling border';
  if (d.layout === 'panels') return `${d.panelCount} feature panel${d.panelCount > 1 ? 's' : ''}`;
  return surface.type === 'ceiling' ? 'Full ceiling' : 'Full wall';
}

const cm = (metres: number) => Math.round(metres * 100);

/** Surfaces of the room that have a design, in room order. Designs whose product is no longer in the catalogue are left out. */
export function quoteItems(room: RoomDefinition, surfaces: SurfaceDesigns, partitionSize: PartitionSize): QuoteItem[] {
  const items: QuoteItem[] = [];
  for (const surface of room.surfaces) {
    const design = surfaces[surface.id];
    const product = design && catalogueService.getProduct(design.productId);
    if (!design || !product?.design) continue;
    const finish = resolveFinish(product.design.kind, design.finish, design.finishColor);
    items.push({
      surfaceId: surface.id,
      surfaceLabel: surface.label,
      product,
      design,
      category: catalogueService.getCategory(product.categoryId)?.name ?? '',
      material: product.material ?? 'On request',
      designSize: product.sizes?.length ? product.sizes.join(', ') : SIZE_TBC,
      areaSize:
        surface.type === 'partition' ? `${cm(partitionSize.width)} x ${cm(partitionSize.height)} cm (as entered)` : SIZE_TBC,
      thickness: product.thickness?.length ? product.thickness.join(', ') : 'To be confirmed',
      finish: finish.id === 'custom' ? `Custom colour ${finish.color.toUpperCase()}` : finish.label,
      layout: layoutLabel(surface, design),
      scale: `${Math.round(design.scale * 100)}%`,
      direction: design.rotation === 90 ? 'Horizontal' : 'Vertical',
      backlight: design.backlight ? 'Yes, warm LED' : 'No',
      previewOnly: product.design.tileSizeSource === 'preview-default',
    });
  }
  return items;
}

/** No 0/O or 1/I, so the code can be read out over the phone. */
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join('');
}

/** Reference such as `ASK-Q-20250114-7KQ2M`: the date, then a random part. */
export function createReference(now: Date = new Date(), random: string = randomCode(5)): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `ASK-Q-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${random}`;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The prefilled WhatsApp message to the owner. */
export function whatsappMessage({ reference, customer, items, configLink }: {
  reference: string;
  customer: CustomerDetails;
  items: Pick<QuoteItem, 'surfaceLabel' | 'product'>[];
  configLink: string;
}): string {
  const or = (value: string, fallback: string) => value.trim() || fallback;
  return [
    `Hello ${BRAND},`,
    '',
    'I have customized a room using your website and would like to request a quotation for the selected designs.',
    '',
    `Reference ID: ${reference}`,
    '',
    `Customer Name: ${or(customer.name, 'Not provided')}`,
    `Location: ${or(customer.location, 'Not provided')}`,
    '',
    'Selected Designs:',
    ...items.map((i) => `- ${i.surfaceLabel} – ${i.product.code}`),
    '',
    `Additional Requirements: ${or(customer.notes, 'None')}`,
    '',
    `Design Configuration: ${configLink}`,
    '',
    'Please provide a quotation for the selected designs.',
    '',
    'Thank you.',
  ].join('\n');
}

/**
 * The owner's number as wa.me needs it: country code and number, digits only.
 * Null when it is missing or cannot be a phone number (8 to 15 digits).
 */
export function whatsappNumber(raw: string | undefined): string | null {
  const digits = (raw ?? '').replace(/\D/g, '').replace(/^00/, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function whatsappChatUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
