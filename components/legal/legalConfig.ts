export const LEGAL_ENTITY = {
  brandName: 'Phollo',
  lastUpdated: '13 December 2026',
  companyName: '[Company Name]',
  rcNumber: '[RC Number]',
  address: '[Company Address]',
  country: 'Nigeria',
  jurisdictionState: 'Lagos State',
  supportEmail: '[support@phollo.com]',
  privacyEmail: '[privacy@phollo.com]',
  hostingRegion: 'outside Nigeria (cloud hosting infrastructure)',
  paymentPartner: 'Flutterwave',
  recordRetentionYears: '6 years',
  mt5DeletionWindow: '30 days',
  privacyResponseWindow: 'one month',
} as const;

export const LEGAL_PAGES = [
  {
    id: 'terms',
    label: 'Terms & Conditions',
    shortLabel: 'Terms',
    href: '/terms',
  },
  {
    id: 'privacy',
    label: 'Privacy Policy',
    shortLabel: 'Privacy',
    href: '/privacy',
  },
  {
    id: 'risk-warning',
    label: 'Risk Warning',
    shortLabel: 'Risk Warning',
    href: '/risk-warning',
  },
] as const;

export type LegalPageId = (typeof LEGAL_PAGES)[number]['id'];
