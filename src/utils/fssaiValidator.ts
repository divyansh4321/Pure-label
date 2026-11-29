/**
 * FSSAI licence number validator (Counterfeit & Safety Radar).
 *
 * An FSSAI licence / registration number is 14 digits:
 *   digit  1     kind of licence — 1 = State licence, 2 = Central licence
 *   digits 2–3   state / UT code (see FSSAI_STATE_CODES)
 *   digits 4–5   year of registration (validated here as 06–26 → 2006–2026)
 *   digits 6–14  serial number issued by the authority
 *
 * This is a *format and consistency* audit only. It can catch fakes that get
 * the structure, state or year wrong, but a well-copied number still needs
 * the live FoSCoS lookup (see the "Verify Live on FoSCoS" button).
 */

export const FSSAI_STATE_CODES: Record<string, string> = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "25": "Daman & Diu",
  "26": "Dadra & Nagar Haveli",
  "27": "Maharashtra",
  "28": "Andhra Pradesh",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman & Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
};

/** Normalises a state the user typed/selected — a name or a 2-digit code — to a code. */
export function stateCodeFor(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^\d{2}$/.test(trimmed)) return FSSAI_STATE_CODES[trimmed] ? trimmed : null;
  const lower = trimmed.toLowerCase();
  for (const [code, name] of Object.entries(FSSAI_STATE_CODES)) {
    if (name.toLowerCase() === lower) return code;
  }
  return null;
}

export function stateNameFor(input: string | null | undefined): string | null {
  const code = stateCodeFor(input);
  return code ? (FSSAI_STATE_CODES[code] ?? null) : null;
}

export type FssaiValidation = {
  /** The digits-only number that was validated (input stripped of spaces/dashes). */
  number: string;
  /** True only when every structural check passes. */
  valid: boolean;
  licenceKind: "state" | "central" | null;
  stateCode: string | null;
  stateName: string | null;
  /** 4-digit registration year, e.g. 2016 for digits "16". */
  registrationYear: number | null;
  /** Hard failures (wrong length, bad first digit, unknown state, bad year). */
  errors: string[];
  /** Soft warnings (e.g. state mismatch vs the printed manufacturer state). */
  warnings: string[];
  /**
   * Set when the caller supplied the manufacturer state printed on the pack:
   * true = matches the licence state code, false = mismatch, null = not checked.
   */
  stateMatchesManufacturer: boolean | null;
};

export function validateFssaiNumber(
  raw: string,
  manufacturerState?: string | null,
): FssaiValidation {
  const number = (raw ?? "").replace(/[\s-]/g, "");
  const errors: string[] = [];
  const warnings: string[] = [];

  let licenceKind: FssaiValidation["licenceKind"] = null;
  let stateCode: string | null = null;
  let stateName: string | null = null;
  let registrationYear: number | null = null;

  if (!/^\d+$/.test(number)) {
    errors.push("FSSAI number must contain digits only.");
  }
  if (number.length !== 14) {
    errors.push(`FSSAI number must be exactly 14 digits (got ${number.length}).`);
    return {
      number,
      valid: false,
      licenceKind,
      stateCode,
      stateName,
      registrationYear,
      errors,
      warnings,
      stateMatchesManufacturer: null,
    };
  }

  const first = number[0]!;
  if (first === "1") licenceKind = "state";
  else if (first === "2") licenceKind = "central";
  else errors.push(`First digit must be 1 (State licence) or 2 (Central licence), got "${first}".`);

  stateCode = number.slice(1, 3);
  if (stateCode === "00" && number.startsWith("100")) {
    // "00" is the FSSAI HQ code: Central licences carry no state code by design.
    licenceKind = "central";
    stateName = "Central (FSSAI HQ)";
  } else {
    stateName = FSSAI_STATE_CODES[stateCode] ?? null;
    if (!stateName) errors.push(`Digits 2–3 ("${stateCode}") are not a recognised Indian state code.`);
  }

  const yearDigits = number.slice(3, 5);
  const yearNum = Number(yearDigits);
  if (Number.isNaN(yearNum) || yearNum < 6 || yearNum > 26) {
    errors.push(`Digits 4–5 ("${yearDigits}") are not a valid registration year (expected 06–26).`);
  } else {
    registrationYear = 2000 + yearNum;
  }

  let stateMatchesManufacturer: boolean | null = null;
  if (manufacturerState && stateCode && stateCode !== "00") {
    const printed = stateCodeFor(manufacturerState);
    if (printed) {
      stateMatchesManufacturer = printed === stateCode;
      if (!stateMatchesManufacturer) {
        warnings.push(
          `Licence state is ${stateName ?? stateCode} (${stateCode}) but the pack says the manufacturer is in ${stateNameFor(manufacturerState) ?? manufacturerState} (${printed}) — a classic counterfeit tell.`,
        );
      }
    } else {
      warnings.push(`Could not recognise the manufacturer state "${manufacturerState}" to cross-check it.`);
    }
  }

  return {
    number,
    valid: errors.length === 0,
    licenceKind,
    stateCode,
    stateName,
    registrationYear,
    errors,
    warnings,
    stateMatchesManufacturer,
  };
}
