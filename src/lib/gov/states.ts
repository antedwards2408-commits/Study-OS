// The 50 states, D.C. and the territories, with their capitals. Capitals don't change, so they
// are written here; people in office are looked up (officials.ts).

export type HomeState = {
  code: string;
  name: string;
  /** null for D.C., which is not a state and has no capital. */
  capital: string | null;
  kind: "state" | "district" | "territory";
};

const STATES: [code: string, name: string, capital: string][] = [
  ["AL", "Alabama", "Montgomery"],
  ["AK", "Alaska", "Juneau"],
  ["AZ", "Arizona", "Phoenix"],
  ["AR", "Arkansas", "Little Rock"],
  ["CA", "California", "Sacramento"],
  ["CO", "Colorado", "Denver"],
  ["CT", "Connecticut", "Hartford"],
  ["DE", "Delaware", "Dover"],
  ["FL", "Florida", "Tallahassee"],
  ["GA", "Georgia", "Atlanta"],
  ["HI", "Hawaii", "Honolulu"],
  ["ID", "Idaho", "Boise"],
  ["IL", "Illinois", "Springfield"],
  ["IN", "Indiana", "Indianapolis"],
  ["IA", "Iowa", "Des Moines"],
  ["KS", "Kansas", "Topeka"],
  ["KY", "Kentucky", "Frankfort"],
  ["LA", "Louisiana", "Baton Rouge"],
  ["ME", "Maine", "Augusta"],
  ["MD", "Maryland", "Annapolis"],
  ["MA", "Massachusetts", "Boston"],
  ["MI", "Michigan", "Lansing"],
  ["MN", "Minnesota", "Saint Paul"],
  ["MS", "Mississippi", "Jackson"],
  ["MO", "Missouri", "Jefferson City"],
  ["MT", "Montana", "Helena"],
  ["NE", "Nebraska", "Lincoln"],
  ["NV", "Nevada", "Carson City"],
  ["NH", "New Hampshire", "Concord"],
  ["NJ", "New Jersey", "Trenton"],
  ["NM", "New Mexico", "Santa Fe"],
  ["NY", "New York", "Albany"],
  ["NC", "North Carolina", "Raleigh"],
  ["ND", "North Dakota", "Bismarck"],
  ["OH", "Ohio", "Columbus"],
  ["OK", "Oklahoma", "Oklahoma City"],
  ["OR", "Oregon", "Salem"],
  ["PA", "Pennsylvania", "Harrisburg"],
  ["RI", "Rhode Island", "Providence"],
  ["SC", "South Carolina", "Columbia"],
  ["SD", "South Dakota", "Pierre"],
  ["TN", "Tennessee", "Nashville"],
  ["TX", "Texas", "Austin"],
  ["UT", "Utah", "Salt Lake City"],
  ["VT", "Vermont", "Montpelier"],
  ["VA", "Virginia", "Richmond"],
  ["WA", "Washington", "Olympia"],
  ["WV", "West Virginia", "Charleston"],
  ["WI", "Wisconsin", "Madison"],
  ["WY", "Wyoming", "Cheyenne"],
];

const TERRITORIES: [code: string, name: string, capital: string][] = [
  ["AS", "American Samoa", "Fagatogo"],
  ["GU", "Guam", "Hagåtña"],
  ["MP", "Northern Mariana Islands", "Saipan"],
  ["PR", "Puerto Rico", "San Juan"],
  ["VI", "U.S. Virgin Islands", "Charlotte Amalie"],
];

export const HOME_STATES: readonly HomeState[] = [
  ...STATES.map(([code, name, capital]) => ({ code, name, capital, kind: "state" as const })),
  { code: "DC", name: "District of Columbia", capital: null, kind: "district" },
  ...TERRITORIES.map(([code, name, capital]) => ({ code, name, capital, kind: "territory" as const })),
];

const BY_CODE = new Map(HOME_STATES.map((s) => [s.code, s]));
export const homeState = (code: string | null | undefined): HomeState | null =>
  code ? (BY_CODE.get(code) ?? null) : null;
