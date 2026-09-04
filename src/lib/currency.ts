export interface CountryConfig {
  code: string;
  name: string;
  currency: string;
  locale: string;
  fiscalYearLabel: string;
  timezone: string;
  timezones: string[];
}

export interface CurrencyMeta {
  code: string;
  symbol: string;
  locale: string;
}

export const COUNTRIES: CountryConfig[] = [
  { code: "US", name: "United States", currency: "USD", locale: "en-US", fiscalYearLabel: "January 1", timezone: "America/New_York", timezones: ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu"] },
  { code: "GB", name: "United Kingdom", currency: "GBP", locale: "en-GB", fiscalYearLabel: "April 6", timezone: "Europe/London", timezones: ["Europe/London"] },
  { code: "IN", name: "India", currency: "INR", locale: "en-IN", fiscalYearLabel: "April 1", timezone: "Asia/Kolkata", timezones: ["Asia/Kolkata"] },
  { code: "AE", name: "United Arab Emirates", currency: "AED", locale: "en-AE", fiscalYearLabel: "January 1", timezone: "Asia/Dubai", timezones: ["Asia/Dubai"] },
  { code: "SG", name: "Singapore", currency: "SGD", locale: "en-SG", fiscalYearLabel: "January 1", timezone: "Asia/Singapore", timezones: ["Asia/Singapore"] },
  { code: "AU", name: "Australia", currency: "AUD", locale: "en-AU", fiscalYearLabel: "July 1", timezone: "Australia/Sydney", timezones: ["Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", "Australia/Adelaide", "Australia/Perth"] },
  { code: "NZ", name: "New Zealand", currency: "NZD", locale: "en-NZ", fiscalYearLabel: "April 1", timezone: "Pacific/Auckland", timezones: ["Pacific/Auckland", "Pacific/Chatham"] },
  { code: "CA", name: "Canada", currency: "CAD", locale: "en-CA", fiscalYearLabel: "January 1", timezone: "America/Toronto", timezones: ["America/Toronto", "America/Vancouver", "America/Winnipeg", "America/Edmonton", "America/Halifax", "America/St_Johns"] },
  { code: "JP", name: "Japan", currency: "JPY", locale: "ja-JP", fiscalYearLabel: "April 1", timezone: "Asia/Tokyo", timezones: ["Asia/Tokyo"] },
  { code: "DE", name: "Germany", currency: "EUR", locale: "de-DE", fiscalYearLabel: "January 1", timezone: "Europe/Berlin", timezones: ["Europe/Berlin"] },
  { code: "FR", name: "France", currency: "EUR", locale: "fr-FR", fiscalYearLabel: "January 1", timezone: "Europe/Paris", timezones: ["Europe/Paris"] },
  { code: "NL", name: "Netherlands", currency: "EUR", locale: "nl-NL", fiscalYearLabel: "January 1", timezone: "Europe/Amsterdam", timezones: ["Europe/Amsterdam"] },
  { code: "ES", name: "Spain", currency: "EUR", locale: "es-ES", fiscalYearLabel: "January 1", timezone: "Europe/Madrid", timezones: ["Europe/Madrid", "Atlantic/Canary"] },
  { code: "IT", name: "Italy", currency: "EUR", locale: "it-IT", fiscalYearLabel: "January 1", timezone: "Europe/Rome", timezones: ["Europe/Rome"] },
  { code: "BR", name: "Brazil", currency: "BRL", locale: "pt-BR", fiscalYearLabel: "January 1", timezone: "America/Sao_Paulo", timezones: ["America/Sao_Paulo", "America/Manaus", "America/Belem"] },
  { code: "MX", name: "Mexico", currency: "MXN", locale: "es-MX", fiscalYearLabel: "January 1", timezone: "America/Mexico_City", timezones: ["America/Mexico_City", "America/Tijuana", "America/Monterrey"] },
  { code: "CN", name: "China", currency: "CNY", locale: "zh-CN", fiscalYearLabel: "January 1", timezone: "Asia/Shanghai", timezones: ["Asia/Shanghai"] },
  { code: "HK", name: "Hong Kong", currency: "HKD", locale: "zh-HK", fiscalYearLabel: "April 1", timezone: "Asia/Hong_Kong", timezones: ["Asia/Hong_Kong"] },
  { code: "SE", name: "Sweden", currency: "SEK", locale: "sv-SE", fiscalYearLabel: "January 1", timezone: "Europe/Stockholm", timezones: ["Europe/Stockholm"] },
  { code: "NO", name: "Norway", currency: "NOK", locale: "nb-NO", fiscalYearLabel: "January 1", timezone: "Europe/Oslo", timezones: ["Europe/Oslo"] },
  { code: "DK", name: "Denmark", currency: "DKK", locale: "da-DK", fiscalYearLabel: "January 1", timezone: "Europe/Copenhagen", timezones: ["Europe/Copenhagen"] },
  { code: "CH", name: "Switzerland", currency: "CHF", locale: "de-CH", fiscalYearLabel: "January 1", timezone: "Europe/Zurich", timezones: ["Europe/Zurich"] },
  { code: "SA", name: "Saudi Arabia", currency: "SAR", locale: "ar-SA", fiscalYearLabel: "January 1", timezone: "Asia/Riyadh", timezones: ["Asia/Riyadh"] },
];

export const CURRENCIES: CurrencyMeta[] = [
  { code: "USD", symbol: "$", locale: "en-US" },
  { code: "EUR", symbol: "€", locale: "de-DE" },
  { code: "GBP", symbol: "£", locale: "en-GB" },
  { code: "INR", symbol: "₹", locale: "en-IN" },
  { code: "JPY", symbol: "¥", locale: "ja-JP" },
  { code: "CAD", symbol: "C$", locale: "en-CA" },
  { code: "AUD", symbol: "A$", locale: "en-AU" },
  { code: "NZD", symbol: "NZ$", locale: "en-NZ" },
  { code: "SGD", symbol: "S$", locale: "en-SG" },
  { code: "AED", symbol: "د.إ", locale: "ar-AE" },
  { code: "SAR", symbol: "ر.س", locale: "ar-SA" },
  { code: "CHF", symbol: "Fr", locale: "de-CH" },
  { code: "CNY", symbol: "¥", locale: "zh-CN" },
  { code: "HKD", symbol: "HK$", locale: "zh-HK" },
  { code: "SEK", symbol: "kr", locale: "sv-SE" },
  { code: "NOK", symbol: "kr", locale: "nb-NO" },
  { code: "DKK", symbol: "kr", locale: "da-DK" },
  { code: "BRL", symbol: "R$", locale: "pt-BR" },
  { code: "MXN", symbol: "MX$", locale: "es-MX" },
];

export const DEFAULT_COUNTRY = "US";

export function getCountryDefaults(countryCode: string | null | undefined): CountryConfig | null {
  if (!countryCode) return null;
  return COUNTRIES.find((c) => c.code === countryCode) ?? null;
}

export function getTimezonesForCountry(countryCode: string | null | undefined): string[] {
  const country = getCountryDefaults(countryCode);
  return country?.timezones?.length ? country.timezones : ["UTC"];
}

export function getDefaultTimezoneForCountry(countryCode: string | null | undefined): string {
  return getCountryDefaults(countryCode)?.timezone ?? "UTC";
}

export function getCurrencyMeta(currency: string | null | undefined): CurrencyMeta | null {
  if (!currency) return null;
  return CURRENCIES.find((c) => c.code === currency) ?? null;
}

export function getLocaleForCurrency(currency: string | null | undefined): string {
  return getCurrencyMeta(currency)?.locale ?? "en-US";
}
