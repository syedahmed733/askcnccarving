/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Owner's WhatsApp number with country code, e.g. 923001234567. Quotation requests are sent here. */
  readonly VITE_WHATSAPP_NUMBER?: string;
  /** Public website address, e.g. https://askcnc.in/. Room links in quotation requests point here. */
  readonly VITE_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
