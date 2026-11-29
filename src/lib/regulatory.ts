/**
 * "Legal here, banned there" — regulatory status by region for the
 * additives where the rules genuinely differ between countries.
 *
 * There is no live API for this; every entry below is hand-checked
 * against the regulator's own published decision (named in `source`)
 * and dated by it. Additives without a notable split are simply
 * absent — the report shows nothing rather than a guess.
 *
 * Keyed by the additive `code` used in src/lib/additives.ts.
 * Status check current as of Nov 2026.
 */

export type RegStatusKind = "banned" | "warning" | "restricted" | "allowed";

export type RegionStatus = {
  region: "IN" | "EU" | "US";
  status: RegStatusKind;
};

export type RegulatoryInfo = {
  regions: RegionStatus[];
  /** One plain sentence on the split. */
  note: string;
  /** The regulators and instruments behind the statuses. */
  source: string;
};

export const REGULATORY_STATUS_LABEL: Record<RegStatusKind, string> = {
  banned: "Banned",
  warning: "Warning label",
  restricted: "Strict limit",
  allowed: "Allowed",
};

const WARNING_DYES_NOTE =
  "In the EU this colour must carry the label \u201Cmay have an adverse effect on activity and attention in children\u201D; India and the US require no such warning.";

export const REGULATORY: Record<string, RegulatoryInfo> = {
  "ADULT-BROMATE": {
    regions: [
      { region: "IN", status: "banned" },
      { region: "EU", status: "banned" },
      { region: "US", status: "allowed" },
    ],
    note: "India removed potassium bromate from permitted additives in 2016 after it was linked to cancer; the US still permits it in flour.",
    source: "FSSAI removal order, Jun 2016 · EU Reg. 1333/2008 · US FDA 21 CFR 137",
  },
  E171: {
    regions: [
      { region: "IN", status: "allowed" },
      { region: "EU", status: "banned" },
      { region: "US", status: "allowed" },
    ],
    note: "The EU withdrew titanium dioxide in 2022 because damage to DNA could not be ruled out; India still permits it at GMP levels, the US at up to 1% of the food.",
    source: "Regulation (EU) 2022/63 · FSSAI, FSS Regulations 2011 · US FDA 21 CFR 73.575",
  },
  E952: {
    regions: [
      { region: "IN", status: "banned" },
      { region: "EU", status: "allowed" },
      { region: "US", status: "banned" },
    ],
    note: "India removed cyclamate from its permitted additives in 2016, in the same order that removed potassium bromate; the US banned it in 1970. Only the EU still permits it, within limits.",
    source: "FSSAI final additives list, Jun 2016 · US FDA ban, 1970 · EU Reg. 1333/2008",
  },
  E102: {
    regions: [
      { region: "IN", status: "allowed" },
      { region: "EU", status: "warning" },
      { region: "US", status: "allowed" },
    ],
    note: WARNING_DYES_NOTE,
    source: "EU Reg. 1333/2008, Annex V · US FDA (FD&C Yellow 5) · FSSAI permitted colours",
  },
  E110: {
    regions: [
      { region: "IN", status: "allowed" },
      { region: "EU", status: "warning" },
      { region: "US", status: "allowed" },
    ],
    note: WARNING_DYES_NOTE,
    source: "EU Reg. 1333/2008, Annex V · US FDA (FD&C Yellow 6) · FSSAI permitted colours",
  },
  E129: {
    regions: [
      { region: "IN", status: "allowed" },
      { region: "EU", status: "warning" },
      { region: "US", status: "allowed" },
    ],
    note: WARNING_DYES_NOTE,
    source: "EU Reg. 1333/2008, Annex V · US FDA (FD&C Red 40) · FSSAI permitted colours",
  },
  E122: {
    regions: [
      { region: "IN", status: "allowed" },
      { region: "EU", status: "warning" },
      { region: "US", status: "banned" },
    ],
    note: "Carmoisine has never been approved as a food colour in the US; in the EU it is allowed only with the children's warning label.",
    source: "US FDA colour additive listings · EU Reg. 1333/2008, Annex V · FSSAI permitted colours",
  },
  E124: {
    regions: [
      { region: "IN", status: "allowed" },
      { region: "EU", status: "warning" },
      { region: "US", status: "banned" },
    ],
    note: "Ponceau 4R has never been approved as a food colour in the US; in the EU it is allowed only with the children's warning label.",
    source: "US FDA colour additive listings · EU Reg. 1333/2008, Annex V · FSSAI permitted colours",
  },
  TFA: {
    regions: [
      { region: "IN", status: "restricted" },
      { region: "EU", status: "restricted" },
      { region: "US", status: "banned" },
    ],
    note: "The US removed partially hydrogenated oils from \u201Cgenerally recognised as safe\u201D (final compliance 2021); India and the EU cap industrial trans fat at 2%.",
    source: "US FDA PHO determination, 2015 · FSSAI trans-fat cap, Jan 2022 · EU Reg. 2019/649",
  },
  "ADULT-PARABEN": {
    regions: [
      { region: "EU", status: "banned" },
      { region: "US", status: "allowed" },
    ],
    note: "The EU withdrew propyl paraben (E216) from food use in 2006 over effects on sex hormones in animal studies; the US still permits it — California bans it from 2027.",
    source: "EU Directive 2006/52/EC · US FDA · California Food Safety Act, 2023",
  },
};

export function regulatoryFor(code: string): RegulatoryInfo | undefined {
  return REGULATORY[code];
}
