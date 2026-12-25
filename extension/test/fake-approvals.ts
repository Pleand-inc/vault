import { randomUUID } from "node:crypto";

import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import { z } from "chrome-vault/src/schemas";
import type {
  AskedOfAskingDevices,
  AskingDeviceOfTheFake,
} from "chrome-vault/test/fake-asking-devices";
import type {
  PersonOfTheFake,
  StatusOfTheTests,
} from "chrome-vault/test/fake-server";

type StateOfAnApproval = "waits" | "given" | "refused" | "ended";

export interface ApprovalOfTheFake {
  id: string;
  askingDevice: string;
  question: string;
  askedAt: Date;
  state: StateOfAnApproval;
  answer: string | null;
}

const millisecondsOfAnApproval = 10 * 60 * 1000;
const mostBytesOfAnAnswer = 65_536;

const answerAsked = z.strictObject({
  answer: z
    .string()
    .refine((text) => {
      const length = bytesOfBase64Url(text)?.length ?? 0;
      return length >= 1 && length <= mostBytesOfAnAnswer;
    })
    .nullable(),
});

const questionAsked = z.strictObject({ question: z.string() });

interface AskedByAnAskingDevice {
  person: PersonOfTheFake;
  askingDevice: AskingDeviceOfTheFake;
  line: string;
  text: string;
}

const endOf = ({ askedAt }: ApprovalOfTheFake) =>
  new Date(askedAt.getTime() + millisecondsOfAnApproval);

const refusedWith = (status: StatusOfTheTests, reason: string) => ({
  status,
  body: { reason },
});

export function approvalsOfTheTests({ now }: { now: () => Date }) {
  const waits = (person: PersonOfTheFake, approval: ApprovalOfTheFake) =>
    approval.state === "waits" &&
    now() < endOf(approval) &&
    !person.askingDevices.some(
      ({ id, endedAt }) => id === approval.askingDevice && endedAt !== null,
    );

  function answered({ person, text }: AskedOfAskingDevices, id: string) {
    const read = answerAsked.safeParse(JSON.parse(text));
    if (!read.success) return refusedWith(400, "does-not-fit");
    const found = person.approvals.find((each) => each.id === id);
    if (found === undefined) return refusedWith(404, "not-found");
    if (!waits(person, found)) return refusedWith(409, "another-state");
    found.answer = read.data.answer;
    found.state = found.answer === null ? "refused" : "given";
    return { status: 200 as const, body: null };
  }

  function added({ person, askingDevice, text }: AskedByAnAskingDevice) {
    const standing = person.approvals.find(
      (each) => each.askingDevice === askingDevice.id && waits(person, each),
    );
    if (standing !== undefined)
      return {
        status: 409 as const,
        body: { reason: "another-state", id: standing.id },
      };
    const approval = {
      id: randomUUID(),
      askingDevice: askingDevice.id,
      question: questionAsked.parse(JSON.parse(text)).question,
      askedAt: now(),
      state: "waits",
      answer: null,
    } satisfies ApprovalOfTheFake;
    person.approvals.push(approval);
    return {
      status: 201 as const,
      body: { id: approval.id, endsAt: endOf(approval) },
    };
  }

  function stateOf(approval: ApprovalOfTheFake) {
    const { state, answer } = approval;
    return now() < endOf(approval)
      ? { state, answer }
      : { state: "ended", answer: null };
  }

  return {
    toldToAnAskingDevice(asked: AskedByAnAskingDevice) {
      const { person, askingDevice, line } = asked;
      if (line === "POST /api/approvals") return added(asked);
      const read = /^(GET|DELETE) \/api\/approvals\/([^/]+)$/u.exec(line);
      if (read === null) return null;
      const [, method, id] = read;
      const found = person.approvals.find(
        (each) => each.id === id && each.askingDevice === askingDevice.id,
      );
      if (found === undefined) return refusedWith(404, "not-found");
      if (method === "GET")
        return { status: 200 as const, body: stateOf(found) };
      if (found.state === "waits") found.state = "ended";
      found.answer = null;
      return { status: 200 as const, body: null };
    },
    told(asked: AskedOfAskingDevices) {
      const { person, line } = asked;
      if (line === "GET /api/approvals")
        return {
          status: 200 as const,
          body: {
            approvals: person.approvals
              .filter((approval) => waits(person, approval))
              .map((approval) => ({
                id: approval.id,
                askingDevice: approval.askingDevice,
                question: approval.question,
                askedAt: approval.askedAt,
                endsAt: endOf(approval),
              })),
          },
        };
      const id = /^PUT \/api\/approvals\/([^/]+)$/u.exec(line)?.[1];
      return id === undefined ? null : answered(asked, id);
    },
  };
}
