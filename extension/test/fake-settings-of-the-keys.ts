export type PeriodOfTheTests = readonly [count: unknown, unit: string];

const periodOf = ([count, unit]: PeriodOfTheTests) => ({ count, unit });

export interface SettingsToSet {
  usual?: PeriodOfTheTests;
  important?: PeriodOfTheTests | "each-use";
  importantTypes?: readonly string[];
}

export const typesOfTheStart = [
  "service-management",
  "sending-and-malls",
  "customer-data",
  "server-secrets",
];

export const settingsWith = ({
  usual = [8, "hour"],
  important = [15, "minute"],
  importantTypes = typesOfTheStart,
}: SettingsToSet = {}) => ({
  usual: periodOf(usual),
  important: important === "each-use" ? { each: "use" } : periodOf(important),
  importantTypes: [...importantTypes],
});

export function settingsOfTheKeysOfTheTests(
  companiesOf: (person: string) => string[],
) {
  const setBy = new Map<string, SettingsToSet>();
  const settingsOf = (owner: string) => settingsWith(setBy.get(owner));
  return {
    set(owner: string, settings: SettingsToSet) {
      setBy.set(owner, { ...setBy.get(owner), ...settings });
    },
    toldTo: (person: string) => ({
      person: settingsOf(person),
      companies: companiesOf(person).map((company) => ({
        company,
        ...settingsOf(company),
      })),
    }),
  };
}
