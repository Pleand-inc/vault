import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import { z } from "chrome-vault/src/schemas";
import type { AskedOfAskingDevices } from "chrome-vault/test/fake-asking-devices";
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

  return {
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
