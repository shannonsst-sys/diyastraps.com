// Site-wide configuration. Edit contact details and the inquiry endpoint here.
export const SITE = {
  name: 'Diya Custom Straps',
  domain: 'https://diyastraps.com',
  tagline: 'Custom lanyards, wristbands & straps — direct from our Dongguan factory.',
  // TODO before launch: replace with the real sales email / WhatsApp number.
  email: 'To be configured',
  whatsapp: 'To be configured',
  // Inquiry form endpoint. Set PUBLIC_INQUIRY_ENDPOINT at build/deploy time
  // (e.g. a Cloudflare Pages Function at /api/inquiry). See README.
  inquiryEndpoint: import.meta.env.PUBLIC_INQUIRY_ENDPOINT || '/api/inquiry',
};

export const CATEGORIES = [
  { id: 'lanyards', name: 'Custom Lanyards', blurb: 'Put your branding on lanyards for staff IDs, conference badges, and event passes.' },
  { id: 'wristbands', name: 'Custom Event Wristbands', blurb: 'Create branded wristbands for admission, guest identification, and event promotions.' },
  { id: 'luggage', name: 'Custom Luggage Straps', blurb: 'Make bags easier to spot with branded straps for travel programs, retail, and promotional kits.' },
  { id: 'phone', name: 'Custom Phone Lanyards', blurb: 'Keep phones close with branded lanyards for retail, events, and giveaways.' },
  { id: 'more', name: 'More Custom Straps', blurb: 'Camera straps, dog collars and leashes, shoelaces, ribbons, and webbing belts made to order.' },
];
