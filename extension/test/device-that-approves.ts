import assert from "node:assert/strict";

import { sealedAnswer } from "chrome-vault/src/answer-to-an-approval";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { openedQuestion } from "chrome-vault/src/question-of-an-approval";
import type { AccountOfAMac } from "chrome-vault/test/asking-mac";
import type { ApprovalOfTheFake } from "chrome-vault/test/fake-approvals";
import { bytesAskedAs } from "chrome-vault/test/fake-server";

type AnswerOfADevice = Parameters<typeof sealedAnswer>[2];

export class DeviceThatApproves {
  private readonly account: AccountOfAMac;

  constructor(account: AccountOfAMac) {
    this.account = account;
  }

  private get person() {
    return this.account.fake.personOf(this.account.address);
  }

  get approvals() {
    return this.person.approvals;
  }

  waiting() {
    return this.approvals.find(({ state }) => state === "waits");
  }

  private macOf({ askingDevice }: ApprovalOfTheFake) {
    const mac = this.person.askingDevices.find(({ id }) => id === askingDevice);
    assert.ok(mac);
    return mac;
  }

  private async readerOf(approval: ApprovalOfTheFake) {
    const mac = this.macOf(approval);
    const encryptionPublicKey = bytesAskedAs(mac.encryptionPublicKey);
    return {
      encryptionPublicKey,
      keyOfTheQuestions: await keyOfTheQuestionsOf(
        this.account.keyOfTheAccount,
        {
          encryption: encryptionPublicKey,
          signature: bytesAskedAs(mac.signaturePublicKey),
        },
      ),
    };
  }

  async questionOf(approval: ApprovalOfTheFake) {
    const { keyOfTheQuestions } = await this.readerOf(approval);
    return openedQuestion(
      keyOfTheQuestions,
      { person: this.person.id, device: approval.askingDevice },
      bytesAskedAs(approval.question),
    );
  }

  async answers(approval: ApprovalOfTheFake, contents: AnswerOfADevice) {
    approval.answer = base64UrlOf(
      await sealedAnswer(
        { approval: approval.id, question: bytesAskedAs(approval.question) },
        await this.readerOf(approval),
        contents,
      ),
    );
    approval.state = "given";
  }

  refuses(approval: ApprovalOfTheFake) {
    approval.state = "refused";
  }

  endsTheMacOf(approval: ApprovalOfTheFake) {
    this.macOf(approval).endedAt ??= new Date();
  }
}
