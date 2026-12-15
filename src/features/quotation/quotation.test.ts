import { describe, expect, it } from 'vitest';
import { catalogueService } from '../../services/catalogueService';
import { SHOWCASE, toConfiguration } from '../../store/visualizerStore';
import type { AppliedDesign, DesignConfiguration, SurfaceDesigns } from '../../types/visualizer';
import { DEFAULT_PARTITION_MOUNT, DEFAULT_PARTITION_SIZE, livingRoom } from '../visualizer/rooms/livingRoom';
import { configurationLink, encodeConfiguration, linkBase, parseConfiguration } from './configLink';
import { pdfText } from './pdf';
import {
  createReference,
  EMPTY_CUSTOMER,
  quoteItems,
  SIZE_TBC,
  validateCustomer,
  whatsappChatUrl,
  whatsappMessage,
  whatsappNumber,
} from './quotation';

const grill = catalogueService.getDesigns({ surfaceType: 'partition' })[0];
const design = (productId: string, extra: Partial<AppliedDesign> = {}): AppliedDesign => ({
  productId,
  scale: 1,
  rotation: 0,
  layout: 'panels',
  panelCount: 3,
  finish: 'white',
  backlight: true,
  ...extra,
});

const room: DesignConfiguration = toConfiguration({
  roomId: 'living-room',
  surfaces: { ...SHOWCASE.surfaces, partition: design(grill.id, { finish: 'walnut', backlight: false, scale: 1.25 }) },
  paints: { 'front-wall': 'charcoal', 'left-wall': '#a1b2c3' },
  partitionSize: { width: 1.3, height: 2.2 },
  partitionMount: DEFAULT_PARTITION_MOUNT,
});

describe('quoteItems', () => {
  it('lists only surfaces with a design, in room order, with readable details', () => {
    const items = quoteItems(livingRoom, room.surfaces, room.partitionSize!);
    expect(items.map((i) => i.surfaceId)).toEqual(['front-wall', 'partition']);
    const [front, partition] = items;
    expect(front.product.code).toBe(catalogueService.getProduct('ASK-118')!.code);
    expect(front.layout).toBe('3 feature panels');
    expect(front.backlight).toBe('Yes, warm LED');
    expect(front.areaSize).toBe(SIZE_TBC);
    expect(partition.areaSize).toBe('130 x 220 cm (as entered)');
    expect(partition.scale).toBe('125%');
    expect(partition.finish).toBe('Walnut');
    expect(partition.backlight).toBe('No');
  });

  it('says "Size to be confirmed" when the catalogue has no size', () => {
    const noSize = catalogueService.getDesigns({ surfaceType: 'wall' }).find((p) => !p.sizes?.length)!;
    const [item] = quoteItems(livingRoom, { 'left-wall': design(noSize.id) }, DEFAULT_PARTITION_SIZE);
    expect(item.designSize).toBe(SIZE_TBC);
  });

  it('skips designs whose product is gone from the catalogue', () => {
    const surfaces: SurfaceDesigns = { 'left-wall': design('NOT-A-PRODUCT') };
    expect(quoteItems(livingRoom, surfaces, DEFAULT_PARTITION_SIZE)).toEqual([]);
  });
});

/** The customer's room from a real request, as the old (long) link carried it. */
const LEGACY_CODE =
  'eyJ2ZXJzaW9uIjoyLCJyb29tSWQiOiJsaXZpbmctcm9vbSIsInN1cmZhY2VzIjp7ImZyb250LXdhbGwiOnsicHJvZHVjdElkIjoiQVNLLTAwMSIsInNjYWxlIjoxLCJyb3RhdGlvbiI6MCwibGF5b3V0IjoicGFuZWxzIiwicGFuZWxDb3VudCI6MSwiZmluaXNoIjoiY3VzdG9tIiwiYmFja2xpZ2h0Ijp0cnVlLCJmaW5pc2hDb2xvciI6IiNlZGVlYmUifSwiY2VpbGluZyI6eyJwcm9kdWN0SWQiOiJBU0stMDAyIiwic2NhbGUiOjEsInJvdGF0aW9uIjowLCJsYXlvdXQiOiJmdWxsIiwicGFuZWxDb3VudCI6MywiZmluaXNoIjoid2hpdGUiLCJiYWNrbGlnaHQiOnRydWV9LCJiYWNrLXdhbGwiOnsicHJvZHVjdElkIjoiQVNLLTIwMDciLCJzY2FsZSI6MSwicm90YXRpb24iOjAsImxheW91dCI6InBhbmVscyIsInBhbmVsQ291bnQiOjEsImZpbmlzaCI6ImN1c3RvbSIsImJhY2tsaWdodCI6dHJ1ZSwiZmluaXNoQ29sb3IiOiIjZWRlZWJlIn0sImxlZnQtd2FsbCI6eyJwcm9kdWN0SWQiOiJBU0stNDAwNyIsInNjYWxlIjoxLCJyb3RhdGlvbiI6MCwibGF5b3V0IjoiZnVsbCIsInBhbmVsQ291bnQiOjMsImZpbmlzaCI6ImN1c3RvbSIsImZpbmlzaENvbG9yIjoiIzM4NmI2OCIsImJhY2tsaWdodCI6dHJ1ZX0sInJpZ2h0LXdhbGwiOnsicHJvZHVjdElkIjoiQVNLLTMwMDEiLCJzY2FsZSI6MSwicm90YXRpb24iOjAsImxheW91dCI6ImZ1bGwiLCJwYW5lbENvdW50IjozLCJmaW5pc2giOiJuYXR1cmFsIiwiYmFja2xpZ2h0IjpmYWxzZX0sInBhcnRpdGlvbiI6eyJwcm9kdWN0SWQiOiJBU0stMDE2Iiwic2NhbGUiOjAuODUsInJvdGF0aW9uIjowLCJsYXlvdXQiOiJmdWxsIiwicGFuZWxDb3VudCI6MSwiZmluaXNoIjoiY3VzdG9tIiwiZmluaXNoQ29sb3IiOiIjZWRlZWJlIiwiYmFja2xpZ2h0Ijp0cnVlfX0sInBhaW50cyI6eyJmcm9udC13YWxsIjoibmF2eSIsImNlaWxpbmciOiJzYWdlIiwiYmFjay13YWxsIjoibmF2eSIsImxlZnQtd2FsbCI6Im5hdnkifSwicGFydGl0aW9uU2l6ZSI6eyJ3aWR0aCI6MiwiaGVpZ2h0IjoyLjh9LCJwYXJ0aXRpb25Nb3VudCI6eyJ3YWxsIjoibGVmdCIsImFsb25nIjo0fX0';

describe('configuration link', () => {
  it('round-trips the room', () => {
    const link = configurationLink(room, 'https://example.com/');
    expect(link).toMatch(/^https:\/\/example\.com\/\?design=[A-Za-z0-9_-]+#visualizer$/);
    expect(parseConfiguration(encodeConfiguration(room))).toEqual(room);
  });

  it('still opens old long links, and makes them short', () => {
    const old = parseConfiguration(LEGACY_CODE)!;
    expect(Object.keys(old.surfaces)).toHaveLength(6);
    expect(old.surfaces.partition).toMatchObject({ productId: 'ASK-016', scale: 0.85, finish: 'custom', finishColor: '#edeebe' });
    expect(old.partitionMount).toEqual({ wall: 'left', along: 4 });

    const code = encodeConfiguration(old);
    expect(code).toBe(
      'F001-p1xedeebel_L4007-f3x386b68l_R3001-f3a_B2007-p1xedeebel_C002-f3wl_P016-f1xedeebels85_KFn_KLn_KBn_KCs_Zl200x280a400',
    );
    expect(LEGACY_CODE.length).toBeGreaterThan(1000);
    expect(parseConfiguration(code)).toEqual(old);
  });

  it('keeps every option', () => {
    const all: DesignConfiguration = {
      ...room,
      surfaces: {
        'back-wall': design('ASK-118', { layout: 'full', panelCount: 2, finish: 'gold', backlight: false, rotation: 90, scale: 0.5 }),
        partition: design(grill.id, { finish: 'custom' }), // custom without a colour picked yet
      },
      paints: { 'back-wall': 'ivory', ceiling: '#00ff7f' },
    };
    expect(parseConfiguration(encodeConfiguration(all))).toEqual(all);
  });

  it('drops unknown products, designs that do not fit and bad values', () => {
    const relief = catalogueService.getDesigns({ surfaceType: 'wall' }).find((p) => p.design?.kind === 'relief')!;
    const parsed = parseConfiguration(
      ['F118-p3qs999', 'L9999-f3w', `P${relief.id.slice(4)}-f1a`, 'KFq', 'KBs', 'Zr999x9a1'].join('_'),
    )!;
    expect(Object.keys(parsed.surfaces)).toEqual(['front-wall']); // relief boards do not go on the partition
    expect(parsed.surfaces['front-wall']).toMatchObject({ scale: 2, finish: 'white' });
    expect(parsed.paints).toEqual({ 'back-wall': 'sage' });

    // Old links are checked the same way.
    const legacy = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const old = parseConfiguration(
      legacy({
        roomId: 'living-room',
        surfaces: {
          'front-wall': { ...design('ASK-118'), scale: 99, finish: 'lava', finishColor: 'red', panelCount: 7, rotation: 45 },
          kitchen: design('ASK-118'),
        },
        paints: { 'front-wall': 'url(javascript:alert(1))' },
      }),
    )!;
    expect(Object.keys(old.surfaces)).toEqual(['front-wall']);
    expect(old.surfaces['front-wall']).toMatchObject({ scale: 2, finish: 'white', panelCount: 3, rotation: 0 });
    expect(old.surfaces['front-wall']!.finishColor).toBeUndefined();
    expect(old.paints).toEqual({});
  });

  it('rejects codes that are not a configuration', () => {
    expect(parseConfiguration('')).toBeNull();
    expect(parseConfiguration('%%%')).toBeNull();
    expect(parseConfiguration('F118-p3w_hello')).toBeNull();
    expect(parseConfiguration('eyJub3QganNvbg')).toBeNull();
    expect(parseConfiguration('a'.repeat(20_000))).toBeNull();
  });

  it('points at the public website when it is set', () => {
    const here = { origin: 'http://localhost:5173', pathname: '/' };
    expect(linkBase('https://askcnc.example/', here)).toBe('https://askcnc.example/');
    expect(linkBase('https://askcnc.example/shop?x=1#y', here)).toBe('https://askcnc.example/shop');
    expect(linkBase(undefined, here)).toBe('http://localhost:5173/');
    expect(linkBase('', here)).toBe('http://localhost:5173/');
    expect(linkBase('javascript:alert(1)', here)).toBe('http://localhost:5173/');
    expect(linkBase('not a url', here)).toBe('http://localhost:5173/');
  });
});
describe('WhatsApp', () => {
  it('writes the message in the agreed format', () => {
    const items = quoteItems(livingRoom, room.surfaces, room.partitionSize!);
    const text = whatsappMessage({
      reference: 'ASK-Q-20250114-ABCDE',
      customer: { ...EMPTY_CUSTOMER, name: 'Ali', notes: '  ' },
      items,
      configLink: 'https://example.com/?design=x#visualizer',
    });
    expect(text).toBe(
      [
        'Hello ASK CNC Carving & Engraving,',
        '',
        'I have customized a room using your website and would like to request a quotation for the selected designs.',
        '',
        'Reference ID: ASK-Q-20250114-ABCDE',
        '',
        'Customer Name: Ali',
        'Location: Not provided',
        '',
        'Selected Designs:',
        `- Front Wall – ${items[0].product.code}`,
        `- Partition – ${items[1].product.code}`,
        '',
        'Additional Requirements: None',
        '',
        'Design Configuration: https://example.com/?design=x#visualizer',
        '',
        'Please provide a quotation for the selected designs.',
        '',
        'Thank you.',
      ].join('\n'),
    );
    expect(text).not.toMatch(/price|rs\.?\s?\d|pkr|\$/i);
  });

  it('reads the owner number and builds the chat link', () => {
    expect(whatsappNumber('+92 300 123-4567')).toBe('923001234567');
    expect(whatsappNumber('0092 300 1234567')).toBe('923001234567');
    expect(whatsappNumber('')).toBeNull();
    expect(whatsappNumber(undefined)).toBeNull();
    expect(whatsappNumber('12345')).toBeNull();
    expect(whatsappChatUrl('923001234567', 'a & b\nc')).toBe('https://wa.me/923001234567?text=a%20%26%20b%0Ac');
  });
});

describe('required customer details', () => {
  const ok = { ...EMPTY_CUSTOMER, name: 'Ali Raza', phone: '+91 88011 16801' };

  it('accepts a name and a mobile number, with or without country code', () => {
    expect(validateCustomer(ok)).toEqual({});
    expect(validateCustomer({ ...ok, phone: '8801116801' })).toEqual({});
    expect(validateCustomer({ ...ok, phone: '(+91) 880-111-6801' })).toEqual({});
    expect(validateCustomer({ ...ok, name: 'سید احمد' })).toEqual({});
  });

  it('requires both, ignoring blank space', () => {
    expect(Object.keys(validateCustomer(EMPTY_CUSTOMER))).toEqual(['name', 'phone']);
    expect(validateCustomer({ ...ok, name: '   ' }).name).toBe('Please enter your name.');
    expect(validateCustomer({ ...ok, phone: '  ' }).phone).toBe('Please enter your mobile number.');
  });

  it('rejects numbers that are too short, too long or not numbers, and one-letter names', () => {
    expect(validateCustomer({ ...ok, phone: '98765' }).phone).toMatch(/valid mobile/);
    expect(validateCustomer({ ...ok, phone: '1234567890123456' }).phone).toMatch(/valid mobile/);
    expect(validateCustomer({ ...ok, phone: '98765abc43210' }).phone).toMatch(/valid mobile/);
    expect(validateCustomer({ ...ok, name: 'A' }).name).toMatch(/full name/);
    expect(validateCustomer({ ...ok, name: '12' }).name).toMatch(/full name/);
  });
});

describe('reference and PDF text', () => {
  it('makes a dated reference', () => {
    expect(createReference(new Date(2025, 0, 4), 'K7Q2M')).toBe('ASK-Q-20250104-K7Q2M');
    expect(createReference()).toMatch(/^ASK-Q-\d{8}-[A-HJ-NP-Z2-9]{5}$/);
  });

  it('keeps PDF text within the built-in font', () => {
    expect(pdfText('Front Wall – ASK 118 · “Café”…')).toBe('Front Wall - ASK 118 - "Café"...');
    expect(pdfText('علی')).toBe('???');
  });
});
