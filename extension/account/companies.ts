import * as words from "chrome-vault/src/account-words";
import type { NamedCompany } from "chrome-vault/src/device-that-a-company-needs";
import type {
  PartOfACompany,
  RowOfACompany,
} from "chrome-vault/src/parts-of-the-companies";
import type {
  DeviceOfACompany,
  NewRootToAccept,
} from "chrome-vault/src/state-of-the-companies";
import { h } from "chrome-vault/src/ui";

export interface PressesOnACompany {
  approve: (company: string, device: DeviceOfACompany) => void;
  approveOnThisDevice: (company: string) => void;
  accept: (company: string, offered: NewRootToAccept) => void;
  end: (company: NamedCompany, device: DeviceOfACompany) => void;
}

const sentence = (text: string) => h("p", {}, text);

const fingerprint = (letters: string, id?: string) =>
  h(
    "p",
    { class: "fingerprint", id },
    h("span", { class: "label" }, words.labelOfAFingerprint),
    " ",
    h("span", { class: "letters" }, letters),
  );

const buttonOf = (button: {
  id: string;
  text: string;
  describedBy: string;
  press: () => void;
}) =>
  h(
    "button",
    {
      class: "btn",
      type: "button",
      id: button.id,
      "aria-describedby": button.describedBy,
      onclick: button.press,
    },
    button.text,
  );

function newRootOf(part: PartOfACompany, presses: PressesOnACompany) {
  if (part.newRoot === null) return null;
  const { offered, member, fingerprint: letters } = part.newRoot;
  const described = `new-root-${part.company}` as const;
  return h(
    "div",
    { class: "choice" },
    h(
      "div",
      { class: "told", id: described },
      sentence(words.anotherDeviceApprovesNow),
      h("p", { class: "address" }, member),
      fingerprint(letters),
    ),
    buttonOf({
      id: `accept-${part.company}` as const,
      text: words.accept,
      describedBy: described,
      press: () => presses.accept(part.company, offered),
    }),
  );
}

function offerOf(part: PartOfACompany, presses: PressesOnACompany) {
  if (!part.mayBecomeTheRoot) return null;
  const described = `nobody-approves-${part.company}` as const;
  return h(
    "div",
    { class: "choice" },
    h("p", { id: described }, words.nobodyApprovesButThisDeviceMay),
    buttonOf({
      id: `approve-here-${part.company}` as const,
      text: words.approveOnThisDevice,
      describedBy: described,
      press: () => presses.approveOnThisDevice(part.company),
    }),
  );
}

function rowOf(
  part: PartOfACompany,
  { device, member, fingerprint: letters, added, isThisDevice }: RowOfACompany,
  press: { approve?: () => void; end: () => void },
) {
  const name = `member-${part.company}-${device.device}` as const;
  const nameOfTheFingerprint = `${name}-fingerprint` as const;
  const describedBy = `${name} ${nameOfTheFingerprint}` as const;
  return h(
    "li",
    {},
    h(
      "div",
      { class: "device" },
      h(
        "p",
        { class: "name", id: name },
        member,
        isThisDevice && h("span", { class: "this-device" }, words.thisDevice),
      ),
      fingerprint(letters, nameOfTheFingerprint),
      h("p", { class: "added" }, added),
    ),
    !isThisDevice &&
      h(
        "div",
        { class: "actions" },
        press.approve &&
          buttonOf({
            id: `approve-${part.company}-${device.device}` as const,
            text: words.approve,
            describedBy,
            press: press.approve,
          }),
        buttonOf({
          id: `end-${part.company}-${device.device}` as const,
          text: words.endInACompany,
          describedBy,
          press: press.end,
        }),
      ),
  );
}

const waitingOf = (part: PartOfACompany, presses: PressesOnACompany) =>
  part.waiting.length > 0 && [
    h("h3", {}, words.headingOfTheDevicesThatWait),
    sentence(words.compareWithThePageOfTheDevice),
    h(
      "ul",
      { class: "rows" },
      part.waiting.map((row) =>
        rowOf(part, row, {
          approve: () => presses.approve(part.company, row.device),
          end: () =>
            presses.end({ id: part.company, name: part.name }, row.device),
        }),
      ),
    ),
  ];

const signedOf = (part: PartOfACompany, presses: PressesOnACompany) =>
  part.signed !== null && [
    part.signed.rows.length > 0 && [
      h("h3", {}, words.headingOfTheDevicesOfACompany),
      h(
        "ul",
        { class: "rows" },
        part.signed.rows.map((row) =>
          rowOf(part, row, {
            end: () =>
              presses.end({ id: part.company, name: part.name }, row.device),
          }),
        ),
      ),
    ],
    part.signed.rootToCompare !== null &&
      h(
        "div",
        { class: "told" },
        sentence(words.labelOfTheRootToCompare),
        h("p", { class: "address" }, part.signed.rootToCompare.member),
        h(
          "p",
          { class: "fingerprint" },
          h(
            "span",
            { class: "letters" },
            part.signed.rootToCompare.fingerprint,
          ),
        ),
      ),
  ];

export const partOfACompany = (
  part: PartOfACompany,
  presses: PressesOnACompany,
) =>
  h(
    "section",
    { class: "company" },
    h("h2", {}, part.name),
    part.sentence !== null && sentence(part.sentence),
    part.sentencesOfWhatDidNotGoThrough.map(sentence),
    part.fingerprintOfThisDevice !== null && [
      fingerprint(part.fingerprintOfThisDevice),
      sentence(words.compareWithThePageOfAnAdmin),
    ],
    newRootOf(part, presses),
    offerOf(part, presses),
    waitingOf(part, presses),
    signedOf(part, presses),
  );
