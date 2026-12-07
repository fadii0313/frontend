export const COUNTRIES = [
  'Pakistan',
  'United Arab Emirates',
  'Saudi Arabia',
  'United Kingdom',
  'United States',
  'Canada',
  'Other',
] as const;

export const CITIES_BY_COUNTRY: Record<string, string[]> = {
  Pakistan: [
    'Islamabad',
    'Lahore',
    'Karachi',
    'Rawalpindi',
    'Peshawar',
    'Quetta',
    'Multan',
    'Faisalabad',
    'Sialkot',
    'Gujranwala',
    'Abbottabad',
    'Bahawalpur',
    'Hyderabad',
    'Sukkur',
    'Other',
  ],
  'United Arab Emirates': ['Dubai', 'Abu Dhabi', 'Sharjah', 'Other'],
  'Saudi Arabia': ['Riyadh', 'Jeddah', 'Dammam', 'Other'],
  'United Kingdom': ['London', 'Manchester', 'Birmingham', 'Other'],
  'United States': ['New York', 'Washington, D.C.', 'Chicago', 'Other'],
  Canada: ['Toronto', 'Ottawa', 'Vancouver', 'Other'],
};

export const BANKS = [
  'Meezan Bank',
  'HBL (Habib Bank Limited)',
  'UBL (United Bank Limited)',
  'MCB Bank',
  'Allied Bank (ABL)',
  'Bank Alfalah',
  'Faysal Bank',
  'Askari Bank',
  'National Bank of Pakistan (NBP)',
  'Bank of Punjab (BOP)',
  'Standard Chartered',
  'Bank Al Habib',
  'HabibMetro',
  'JS Bank',
  'Soneri Bank',
  'Dubai Islamic Bank',
  'Other',
] as const;

export function getCitiesForCountry(country: string): string[] {
  return CITIES_BY_COUNTRY[country] ?? ['Other'];
}
