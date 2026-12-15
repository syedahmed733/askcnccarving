import { useEffect, useMemo, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon } from '../../components/common/Icon';
import { toConfiguration, useVisualizerStore } from '../../store/visualizerStore';
import type { RoomDefinition, SurfaceId } from '../../types/visualizer';
import { captureViews } from '../visualizer/canvas/roomCapture';
import { getSurface, partitionCameraView } from '../visualizer/rooms/livingRoom';
import { useAnnouncer } from '../visualizer/ui/announcer';
import { configurationLink, linkBase } from './configLink';
import {
  createReference,
  type CustomerDetails,
  type CustomerErrors,
  EMPTY_CUSTOMER,
  PRICE_ON_REQUEST,
  type QuoteItem,
  quoteItems,
  validateCustomer,
  whatsappChatUrl,
  whatsappMessage,
  whatsappNumber,
} from './quotation';

const OWNER_NUMBER = whatsappNumber(import.meta.env.VITE_WHATSAPP_NUMBER);
/** Public address of the website for the room link; this page when not set (e.g. while developing). */
const SITE_URL = import.meta.env.VITE_SITE_URL;

/** Customized surfaces of the room, kept in step with the store. */
function useQuoteItems(room: RoomDefinition): QuoteItem[] {
  const surfaces = useVisualizerStore((s) => s.surfaces);
  const partitionSize = useVisualizerStore((s) => s.partitionSize);
  return useMemo(() => quoteItems(room, surfaces, partitionSize), [room, surfaces, partitionSize]);
}

/** Opens the quotation dialog. Enabled once at least one surface has a design. */
export function RequestQuotationButton({ room, onClick, pill, className = '' }: {
  room: RoomDefinition;
  onClick(): void;
  /** Rounded and light, to sit over the 3D room next to the Details button. */
  pill?: boolean;
  className?: string;
}) {
  const count = useQuoteItems(room).length;
  return (
    <button
      type="button"
      disabled={count === 0}
      onClick={onClick}
      title={count === 0 ? 'Apply a design to a surface first' : undefined}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight disabled:cursor-not-allowed ${
        pill
          ? 'rounded-full bg-background text-label text-foreground shadow-md ring-1 ring-line hover:bg-surface-muted disabled:opacity-60'
          : 'rounded-md bg-primary text-sm font-medium text-on-primary shadow-sm hover:bg-primary/90 disabled:bg-neutral disabled:shadow-none'
      } ${className}`}
    >
      <Icon name="file" className="size-4" /> Request Quotation
    </button>
  );
}

interface Ready {
  reference: string;
  file: File;
  url: string;
  message: string;
  chatUrl: string | null;
  canShare: boolean;
}

type Step = { kind: 'select' } | { kind: 'working'; stage: string } | { kind: 'ready'; ready: Ready } | { kind: 'error'; message: string };

function download(ready: Ready) {
  const a = document.createElement('a');
  a.href = ready.url;
  a.download = ready.file.name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
}

const inputClass =
  'mt-1 w-full rounded-md border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-foreground-subtle focus-visible:outline-2 focus-visible:outline-highlight';

function TextField({ label, value, onChange, error, required, className = '', ...props }: {
  label: string;
  value: string;
  onChange(v: string): void;
  /** Shown under the field, which is then marked invalid. */
  error?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const errorId = props.id ? `${props.id}-error` : undefined;
  return (
    <label className={`block text-xs text-foreground-subtle ${className}`}>
      {label}
      {required ? (
        <span className="text-danger" aria-hidden="true">
          {' '}*
        </span>
      ) : (
        <span> (optional)</span>
      )}
      <input
        {...props}
        required={required}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} ${error ? 'border-danger-line' : 'border-line-strong'}`}
      />
      {error && (
        <span id={errorId} className="mt-1 block text-xs text-danger">
          {error}
        </span>
      )}
    </label>
  );
}

function Spec({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-foreground-subtle">{label}</dt>
      <dd className="min-w-0 truncate text-foreground-muted">{children}</dd>
    </>
  );
}

function ItemRow({ item, checked, onToggle }: { item: QuoteItem; checked: boolean; onToggle(): void }) {
  return (
    <li>
      <label
        className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition focus-within:outline-2 focus-within:outline-highlight ${
          checked ? 'border-highlight bg-highlight/6' : 'border-line hover:bg-surface-muted'
        }`}
      >
        <input type="checkbox" checked={checked} onChange={onToggle} className="mt-1 size-4 shrink-0 accent-highlight" />
        <img
          src={item.product.thumb}
          alt=""
          className="h-20 w-16 shrink-0 rounded-md bg-surface-muted object-contain p-1 ring-1 ring-line"
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-sm font-semibold text-foreground">{item.surfaceLabel}</span>
            <span className="text-caption text-secondary">{PRICE_ON_REQUEST}</span>
          </span>
          <span className="block truncate text-sm text-foreground">
            <span className="font-medium">{item.product.code}</span>
            <span className="text-foreground-muted"> · {item.product.name}</span>
          </span>
          <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs sm:grid-cols-[auto_1fr_auto_1fr]">
            <Spec label="Material">{item.material}</Spec>
            <Spec label="Size">{item.designSize}</Spec>
            <Spec label="Finish">{item.finish}</Spec>
            <Spec label="Backlight">{item.backlight}</Spec>
          </dl>
        </span>
      </label>
    </li>
  );
}

function SelectStep({ items, selected, setSelected, customer, setCustomer, errors }: {
  items: QuoteItem[];
  selected: Set<SurfaceId>;
  setSelected(s: Set<SurfaceId>): void;
  customer: CustomerDetails;
  setCustomer(c: CustomerDetails): void;
  /** Shown once the customer has tried to create the PDF. */
  errors: CustomerErrors;
}) {
  const allRef = useRef<HTMLInputElement>(null);
  const all = items.length > 0 && items.every((i) => selected.has(i.surfaceId));
  const some = items.some((i) => selected.has(i.surfaceId));
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = some && !all;
  }, [some, all]);

  const toggle = (id: SurfaceId) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  const field = (key: keyof CustomerDetails) => (v: string) => setCustomer({ ...customer, [key]: v });

  return (
    <div className="space-y-6">
      <section aria-labelledby="quote-designs">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 id="quote-designs" className="text-caption tracking-[0.18em] text-foreground-subtle uppercase">
            Designs to quote
          </h3>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              ref={allRef}
              type="checkbox"
              checked={all}
              onChange={() => setSelected(all ? new Set() : new Set(items.map((i) => i.surfaceId)))}
              className="size-4 accent-highlight"
            />
            Select all
          </label>
        </div>
        <ul className="space-y-2">
          {items.map((item) => (
            <ItemRow key={item.surfaceId} item={item} checked={selected.has(item.surfaceId)} onToggle={() => toggle(item.surfaceId)} />
          ))}
        </ul>
        <p className="mt-2 text-xs text-foreground-subtle" aria-live="polite">
          {selected.size} of {items.length} selected
        </p>
      </section>

      <section aria-labelledby="quote-details">
        <h3 id="quote-details" className="mb-3 text-caption tracking-[0.18em] text-foreground-subtle uppercase">
          Your details
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            id="quote-name"
            label="Name"
            required
            error={errors.name}
            value={customer.name}
            onChange={field('name')}
            autoComplete="name"
            maxLength={80}
          />
          <TextField
            id="quote-phone"
            label="Mobile number"
            required
            error={errors.phone}
            value={customer.phone}
            onChange={field('phone')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 98765 43210"
            maxLength={20}
          />
          <TextField
            label="City or location"
            value={customer.location}
            onChange={field('location')}
            autoComplete="address-level2"
            maxLength={80}
            className="sm:col-span-2"
          />
          <label className="block text-xs text-foreground-subtle sm:col-span-2">
            Additional requirements or notes <span>(optional)</span>
            <textarea
              value={customer.notes}
              onChange={(e) => field('notes')(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="e.g. wall size, timeline, installation needed"
              className={`${inputClass} resize-y border-line-strong`}
            />
          </label>
        </div>
      </section>
    </div>
  );
}

function Working({ stage }: { stage: string }) {
  return (
    <div className="grid place-items-center gap-4 py-16 text-center" role="status">
      <span
        aria-hidden="true"
        className="size-10 animate-spin rounded-full border-[3px] border-line border-t-highlight motion-reduce:animate-none"
      />
      <p className="text-sm text-foreground">{stage}</p>
      <p className="text-xs text-foreground-subtle">This takes a few seconds. Please keep this window open.</p>
    </div>
  );
}

function ActionButton({ icon, children, onClick, primary, href }: {
  icon: 'share' | 'chat' | 'download';
  children: ReactNode;
  onClick?(): void;
  primary?: boolean;
  href?: string;
}) {
  const className = `inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight ${
    primary ? 'bg-primary text-on-primary hover:bg-primary/90' : 'border border-line-strong text-foreground hover:bg-surface-muted'
  }`;
  const content = (
    <>
      <Icon name={icon} className="size-4" /> {children}
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

function ReadyStep({ ready }: { ready: Ready }) {
  const [note, setNote] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  // Phones and tablets share the file; computers download it and attach it in WhatsApp.
  const mobile = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const shareFirst = ready.canShare && mobile;

  const share = async () => {
    setNote(null);
    try {
      await navigator.share({ files: [ready.file], title: `Quotation request ${ready.reference}`, text: ready.message });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return; // closed the share sheet
      setNote('Sharing did not work on this device. Download the PDF and attach it in WhatsApp instead.');
    }
  };
  const downloadOnly = () => {
    download(ready);
    setDownloaded(true);
  };
  const downloadAndChat = () => {
    download(ready);
    setDownloaded(true);
    if (ready.chatUrl) window.open(ready.chatUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-3 rounded-lg border border-line bg-surface p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-highlight text-on-highlight">
          <Icon name="check" className="size-5" />
        </span>
        <div className="min-w-0 text-sm">
          <p className="font-medium text-foreground">Your quotation request is ready</p>
          <p className="mt-0.5 text-foreground-muted">
            Reference <span className="font-mono text-foreground">{ready.reference}</span>
          </p>
          <p className="truncate text-xs text-foreground-subtle">{ready.file.name}</p>
        </div>
      </div>

      {!ready.chatUrl && (
        <p className="rounded-md border border-danger-line p-3 text-sm text-danger">
          The WhatsApp number for this website is not set up yet. You can still download or share the PDF.
        </p>
      )}

      <div className="grid gap-2">
        {shareFirst ? (
          <>
            <ActionButton icon="share" primary onClick={() => void share()}>
              Share PDF (choose WhatsApp)
            </ActionButton>
            {ready.chatUrl && (
              <ActionButton icon="chat" href={ready.chatUrl}>
                Open WhatsApp chat with message
              </ActionButton>
            )}
            <ActionButton icon="download" onClick={downloadOnly}>
              Download PDF
            </ActionButton>
          </>
        ) : (
          <>
            {ready.chatUrl ? (
              <ActionButton icon="chat" primary onClick={downloadAndChat}>
                Download PDF and open WhatsApp
              </ActionButton>
            ) : null}
            <ActionButton icon="download" primary={!ready.chatUrl} onClick={downloadOnly}>
              Download PDF only
            </ActionButton>
            {ready.canShare && (
              <ActionButton icon="share" onClick={() => void share()}>
                Share PDF
              </ActionButton>
            )}
          </>
        )}
      </div>

      {note && <p className="text-sm text-danger">{note}</p>}

      <div className="rounded-md bg-surface-muted p-4 text-sm text-foreground-muted">
        {shareFirst ? (
          <p>
            Tap <strong className="text-foreground">Share PDF</strong> and pick WhatsApp, then send it to us. Or open the
            chat with the prefilled message and attach the PDF there.
          </p>
        ) : (
          <p>
            {downloaded ? (
              <>
                <strong className="text-foreground">{ready.file.name}</strong> is in your downloads.{' '}
              </>
            ) : null}
            In the WhatsApp chat, the message is filled in for you. Click the attachment (paperclip) icon, choose{' '}
            <strong className="text-foreground">Document</strong>, attach the downloaded PDF and send.
          </p>
        )}
        <p className="mt-2 text-xs text-foreground-subtle">
          Prices are not shown on the website. We reply with your quotation on WhatsApp.
        </p>
      </div>
    </div>
  );
}

/**
 * Request Quotation: pick the customized surfaces, add optional details, then a PDF with
 * pictures of the room is made in the browser and sent to the owner on WhatsApp.
 * Nothing is uploaded; the customer's room is not changed.
 */
export function QuotationDialog({ room, open, onClose }: { room: RoomDefinition; open: boolean; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const items = useQuoteItems(room);
  const [selected, setSelected] = useState<Set<SurfaceId>>(new Set());
  const [customer, setCustomer] = useState<CustomerDetails>(EMPTY_CUSTOMER);
  const [step, setStep] = useState<Step>({ kind: 'select' });
  // Errors appear only after a first try, not while the customer is still typing.
  const [checked, setChecked] = useState(false);
  const busy = useRef(false);
  const announce = useAnnouncer((s) => s.announce);
  const readyUrl = step.kind === 'ready' ? step.ready.url : null;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      // Every opening starts with all customized surfaces ticked; typed details are kept.
      setSelected(new Set(items.map((i) => i.surfaceId)));
      setStep({ kind: 'select' });
      setChecked(false);
      d.showModal();
    }
    if (!open && d.open) d.close();
    // Only on opening and closing, not when the room changes behind the dialog.
  }, [open]);

  // The PDF is held in memory only while it can still be downloaded.
  useEffect(() => (readyUrl ? () => URL.revokeObjectURL(readyUrl) : undefined), [readyUrl]);

  const working = step.kind === 'working';
  const chosen = items.filter((i) => selected.has(i.surfaceId));
  const errors = validateCustomer(customer);
  const detailsValid = !errors.name && !errors.phone;

  const close = () => {
    if (!busy.current) onClose();
  };

  const generate = async () => {
    if (busy.current || chosen.length === 0) return;
    if (!detailsValid) {
      setChecked(true);
      // Back to the selection if this came from "Try again", then to the first field to fix.
      setStep({ kind: 'select' });
      requestAnimationFrame(() => document.getElementById(errors.name ? 'quote-name' : 'quote-phone')?.focus());
      return;
    }
    busy.current = true;
    setStep({ kind: 'working', stage: 'Capturing your room…' });
    try {
      const state = useVisualizerStore.getState();
      const views = [
        room.defaultCamera,
        ...chosen.map((i) =>
          i.surfaceId === 'partition'
            ? partitionCameraView(state.partitionSize, state.partitionMount)
            : getSurface(i.surfaceId).cameraView,
        ),
      ];
      const [roomShot, ...surfaceShots] = await captureViews(views);

      setStep({ kind: 'working', stage: 'Creating your PDF…' });
      const { buildQuotationPdf } = await import('./pdf');
      const reference = createReference();
      const configLink = configurationLink(toConfiguration(state), linkBase(SITE_URL, window.location));
      const blob = await buildQuotationPdf({
        reference,
        date: new Date(),
        customer,
        items: chosen,
        roomShot: roomShot ?? null,
        surfaceShots,
        configLink,
      });
      const file = new File([blob], `${reference}.pdf`, { type: 'application/pdf' });
      const message = whatsappMessage({ reference, customer, items: chosen, configLink });
      let canShare = false;
      try {
        canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      } catch {
        canShare = false;
      }
      setStep({
        kind: 'ready',
        ready: {
          reference,
          file,
          url: URL.createObjectURL(file),
          message,
          chatUrl: OWNER_NUMBER ? whatsappChatUrl(OWNER_NUMBER, message) : null,
          canShare,
        },
      });
      announce(`Quotation request ${reference} is ready to send.`);
    } catch (e) {
      console.error('Quotation PDF failed', e);
      setStep({ kind: 'error', message: 'The PDF could not be created. Please try again.' });
    } finally {
      busy.current = false;
    }
  };

  const title = step.kind === 'ready' ? 'Send your request' : 'Request a quotation';

  return (
    <dialog
      ref={ref}
      aria-labelledby="quote-title"
      onClose={onClose}
      onCancel={(e) => busy.current && e.preventDefault()}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-auto hidden max-h-[calc(100dvh-1.5rem)] w-[min(44rem,calc(100%-1.5rem))] flex-col rounded-xl bg-background p-0 text-foreground shadow-2xl backdrop:bg-overlay/50 backdrop:backdrop-blur-sm open:flex"
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <p className="text-caption tracking-[0.18em] text-secondary uppercase">ASK CNC Carving &amp; Engraving</p>
          <h2 id="quote-title" className="mt-0.5 font-display text-2xl font-medium">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={close}
          disabled={working}
          aria-label="Close"
          className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface-muted disabled:opacity-40"
        >
          <Icon name="close" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        {step.kind === 'select' && (
          <SelectStep
            items={items}
            selected={selected}
            setSelected={setSelected}
            customer={customer}
            setCustomer={setCustomer}
            errors={checked ? errors : {}}
          />
        )}
        {step.kind === 'working' && <Working stage={step.stage} />}
        {step.kind === 'ready' && <ReadyStep ready={step.ready} />}
        {step.kind === 'error' && (
          <div className="py-10 text-center" role="alert">
            <p className="text-sm text-danger">{step.message}</p>
          </div>
        )}
      </div>

      {(step.kind === 'select' || step.kind === 'error' || step.kind === 'ready') && (
        <footer className="flex flex-col-reverse gap-2 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {step.kind === 'select' ? (
            <>
              <p className="text-xs text-foreground-subtle">
                <span className="text-danger">*</span> Name and mobile number are required. {PRICE_ON_REQUEST}.
              </p>
              <button
                type="button"
                disabled={chosen.length === 0}
                onClick={() => void generate()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-medium text-on-primary transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-neutral"
              >
                <Icon name="file" className="size-4" />
                {chosen.length === 0 ? 'Select at least one design' : `Create PDF (${chosen.length})`}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep({ kind: 'select' })}
                className="inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2.5 text-sm text-foreground-muted transition hover:bg-surface-muted hover:text-foreground"
              >
                <Icon name="chevronLeft" className="size-4" /> Back to selection
              </button>
              {step.kind === 'error' ? (
                <button
                  type="button"
                  onClick={() => void generate()}
                  className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-3 text-sm font-medium text-on-primary transition hover:bg-primary/90"
                >
                  Try again
                </button>
              ) : (
                <button
                  type="button"
                  onClick={close}
                  className="inline-flex items-center justify-center rounded-md border border-line-strong px-5 py-2.5 text-sm text-foreground transition hover:bg-surface-muted"
                >
                  Done
                </button>
              )}
            </>
          )}
        </footer>
      )}
    </dialog>
  );
}
