import type { PersonOfTheFake } from "chrome-vault/test/fake-server";

export interface OfferOfTheFake {
  id: string;
  askingDevice: string;
  offeredAt: Date;
  sealedKey: string;
}

interface AskedOfTheOffers {
  person: PersonOfTheFake;
  line: string;
}

export const standingOffersOf = ({ offers, askingDevices }: PersonOfTheFake) =>
  offers.filter(({ askingDevice }) =>
    askingDevices.some(
      ({ id, endedAt }) => id === askingDevice && endedAt === null,
    ),
  );

export function toldOfTheOffers({ person, line }: AskedOfTheOffers) {
  if (line === "GET /api/offered-keys")
    return { status: 200 as const, body: { value: standingOffersOf(person) } };
  const ended = /^DELETE \/api\/offered-keys\/([^/]+)$/u.exec(line)?.[1];
  if (ended === undefined) return null;
  person.offers = person.offers.filter(({ id }) => id !== ended);
  return { status: 204 as const, body: null };
}
