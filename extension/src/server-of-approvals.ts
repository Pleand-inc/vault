import { bytesOfTheServer } from "chrome-vault/src/base64url";
import { z } from "chrome-vault/src/schemas";
import { answeredTo, readAs } from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";

const identifier = z.uuid().lowercase();

const approvalOfTheServer = z.object({
  id: identifier,
  askingDevice: identifier,
  question: bytesOfTheServer,
});

const approvalsOfTheServer = z.object({
  approvals: z.array(approvalOfTheServer),
});

export type ApprovalOfTheServer = z.infer<typeof approvalOfTheServer>;

export interface AnswerToAnApproval {
  approval: string;
  answer: string | null;
}

export async function approvalsOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, { method: "GET", path: "/api/approvals" }),
    { form: approvalsOfTheServer, taken: [200], refused: [401] },
  );
}

export async function answerAnApproval(
  server: Server,
  device: SigningDevice,
  { approval, answer }: AnswerToAnApproval,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: `/api/approvals/${encodeURIComponent(approval)}` as const,
      body: { answer },
    }),
    { form: z.unknown(), taken: [200], refused: [401, 404, 409] },
  );
}
