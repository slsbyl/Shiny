/**
 * Checkout field rules, checked in the browser before anything is sent.
 * The API applies the same rules (fluffy-backend/validators/schemas.js), so a hand-made request cannot skip them.
 */

export interface CheckoutFields {
  customerName: string;
  email: string;
  phone: string;
  governorate: string;
  area: string;
  street: string;
  building: string;
  floor: string;
  apartment: string;
  landmark: string;
  notes: string;
}

export type CheckoutErrors = Partial<Record<keyof CheckoutFields, string>>;

/** Eastern Arabic digits (٠١٢ / ۰۱۲) from Arabic keyboards become 0-9. */
export const toLatinDigits = (value: string) =>
  value.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));

const EGYPT_MOBILE = /^(?:(?:\+20|0020)1[0125]\d{8}|01[0125]\d{8})$/;
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)*\.[A-Za-z]{2,}$/;
const NAME_CHARS = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;
const HOUSE_NUMBER = /^[1-9]\d{0,4}[A-Za-zء-ي]?$/;
const APARTMENT = /^[1-9]\d{0,3}[A-Za-zء-ي]?$/;
const FLOOR = /^(?:[1-9]?\d|g|ground|أرضي|ارضي)$/i;

const letters = (value: string) => (value.match(/\p{L}/gu) ?? []).length;

/** The phone as the API stores it: 01XXXXXXXXX, or null when it is not an Egyptian mobile number. */
export function normalizePhone(value: string): string | null {
  const compact = toLatinDigits(value).replace(/[\s().-]/g, "");
  return EGYPT_MOBILE.test(compact) ? `0${compact.slice(-10)}` : null;
}

/** Every problem with the form, one message per field (empty object when it can be sent). */
export function checkoutErrors(form: CheckoutFields): CheckoutErrors {
  const errors: CheckoutErrors = {};
  const name = form.customerName.trim().replace(/\s+/g, " ");
  if (!name) errors.customerName = "Enter your full name.";
  else if (!NAME_CHARS.test(name))
    errors.customerName = "Use letters only in your name.";
  else if (name.split(" ").filter((word) => letters(word) >= 2).length < 2)
    errors.customerName = "Enter your first and last name.";

  const email = form.email.trim();
  if (!email) errors.email = "Enter your email; we send the order code there.";
  else if (!EMAIL.test(email) || email.length > 254)
    errors.email = "Enter a valid email, like name@example.com.";

  if (!form.phone.trim()) errors.phone = "Enter your mobile number.";
  else if (!normalizePhone(form.phone))
    errors.phone =
      "Enter an Egyptian mobile: 11 digits starting with 010, 011, 012 or 015.";

  if (!form.governorate) errors.governorate = "Choose your governorate.";

  const area = form.area.trim();
  if (!area) errors.area = "Enter your city or area.";
  else if (letters(area) < 2)
    errors.area = "Enter the name of your city or area.";

  const street = form.street.trim();
  if (!street) errors.street = "Enter the street name or number.";
  else if (!/[\p{L}\d٠-٩]/u.test(street))
    errors.street = "Enter a real street name or number.";

  const building = toLatinDigits(form.building.trim());
  if (!building) errors.building = "Enter the building number.";
  else if (!HOUSE_NUMBER.test(building))
    errors.building = "Numbers only, like 12 or 12A.";

  const floor = toLatinDigits(form.floor.trim());
  if (floor && !FLOOR.test(floor)) errors.floor = "0 (ground) to 99.";

  const apartment = toLatinDigits(form.apartment.trim());
  if (apartment && !APARTMENT.test(apartment))
    errors.apartment = "Numbers only, like 5 or 5B.";

  return errors;
}
