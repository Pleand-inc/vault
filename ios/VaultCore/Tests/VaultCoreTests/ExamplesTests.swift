import CryptoKit
import Foundation
import Testing

@testable import ExamplesOfTheAccount
@testable import VaultCore

struct ExamplesTests {
  private struct Given {
    let approval: String
    let answer: Data
    let gives: OpenedAnswer
  }

  private let ofTheExtension: OfTheExtension
  private let ofTheApp: OfTheApp
  private let key: AccountKey

  init() throws {
    let file = URL(filePath: #filePath).appending(path: "../../../../../test-vectors/account.json")
    let examples = try JSONDecoder().decode(
      Examples.self, from: Data(contentsOf: file.standardized))
    ofTheExtension = examples.ofTheExtension
    ofTheApp = try #require(examples.ofTheApp)
    key = try #require(AccountKey(bytes: examples.ofTheExtension.key.bytes))
  }

  private var questionKey: QuestionKey {
    let mac = ofTheExtension.askingDevice
    return QuestionKey(
      of: PublicKeys(
        encryption: mac.encryptionPublicKey.bytes, signature: mac.signaturePublicKey.bytes),
      in: key)
  }

  @Test func theKeysThatComeFromTheKeyOfTheAccountAreThoseOfTheExamples() {
    func derived(_ name: AccountKey.Derived) -> Base64Url {
      Base64Url(key.bytesDerived(under: Data(name.rawValue.utf8)))
    }

    #expect(
      ofTheExtension.derivedKeys
        == .init(
          proof: Base64Url(key.proof), seal: derived(.seal), description: derived(.description),
          entries: derived(.entries), askingSeal: derived(.askingSeal)))
  }

  @Test func eachWrappingOpensWithItsTypedKey() throws {
    for example in ofTheExtension.wrappings {
      let typed = try #require(TypedKey(example.typed))
      let kind = try #require(KindOfAWrapping(rawValue: example.kind))
      let wrapping = Wrapping(
        kind: kind, salt: example.salt.bytes, wrappedKey: example.wrappedKey.bytes)
      #expect(typed.accountKey(in: wrapping) == key)
    }
    #expect(ofTheExtension.wrappings.map(\.kind) == ["recovery", "admission"])
  }

  @Test func theDevicesHoldTheirSealsAndTheirNames() {
    for example in [ofTheExtension.device, ofTheApp.device] {
      let device = SealedDevice(
        publicKeys: PublicKeys(
          encryption: example.encryptionPublicKey.bytes,
          signature: example.signaturePublicKey.bytes),
        description: example.description.bytes, seal: example.seal.bytes)
      #expect(key.seal(of: device.publicKeys) == device.seal)
      #expect(key.nameUnderASeal(device, sealedWith: .seal) == example.name)
    }
    let mac = ofTheExtension.askingDevice
    let device = SealedDevice(
      publicKeys: PublicKeys(
        encryption: mac.encryptionPublicKey.bytes, signature: mac.signaturePublicKey.bytes),
      description: mac.description.bytes, seal: mac.seal.bytes)
    #expect(key.nameOfAnAskingDevice(device) == mac.name)
  }

  @Test func theRequestsAreSignedOverTheirFiveLines() throws {
    let signed = [
      (ofTheExtension.device, ofTheExtension.requests), (ofTheApp.device, ofTheApp.requests),
    ]
    for (device, requests) in signed {
      let publicKey = try P256.Signing.PublicKey(
        x963Representation: device.signaturePublicKey.bytes)
      #expect(requests.count == 2)
      for request in requests {
        let digest = Base64Url(Data((request.body ?? "").utf8).digest).text
        let lines = [request.address, request.method, request.path, request.time, digest]
        let signature = try P256.Signing.ECDSASignature(
          rawRepresentation: request.signature.bytes)
        #expect(publicKey.isValidSignature(signature, for: Data(ofLines: lines)))
      }
    }
  }

  @Test func theEntriesOpenToWhatTheyHold() throws {
    for example in ofTheExtension.entries {
      let version = VersionOfAnEntry(
        id: example.id, version: example.version, deleted: example.deleted)
      let lines = [
        "pleand-vault/entry/v1", example.id, String(example.version), example.deleted ? "1" : "0",
      ]
      let layout = Layout(key: key.derived(.entries), bound: Data(ofLines: lines))
      #expect(try layout.opening(example.ciphertext.bytes) == Data(example.holds.utf8))
      if !example.deleted {
        let opened = try EntryKey(of: key).entry(version, sealedAs: example.ciphertext.bytes)
        #expect(opened.id == example.id)
        #expect(opened.content != .other)
      }
    }
  }

  @Test func theQuestionsOpenUnderTheKeyThatTheMacGivesThem() throws {
    let mac = ofTheExtension.askingDevice
    #expect(questionKey.bytes == mac.questionKey.bytes)
    let asked = try ofTheExtension.approvals.all.map { example in
      try questionKey.question(
        sealedAs: example.question.bytes, by: AskingDevice(person: mac.person, id: mac.id)
      ).asked
    }
    let shop = try #require(Site(address: "https://shop.example"))
    let other = try #require(Site(address: "https://other.example"))
    let minutes = Question.MinutesOfARun(ofAKey: 480, ofAnAskedKey: 15)
    let store = AskedKey(name: "store", environment: nil)
    #expect(
      asked == [
        .run(
          program: "claude", keys: [.init(name: "records", environment: "production"), store],
          minutes: minutes),
        .run(
          program: "claude", keys: [.init(name: "missing", environment: nil), store],
          minutes: minutes),
        .login(page: shop, minutes: 15), .login(page: other, minutes: 15),
      ])
  }

  @Test func theAnswersOpenForTheMacThatAskedAndTheAppGivesWhatTheExtensionGives() throws {
    let mac = ofTheExtension.askingDevice
    let reader = ReaderOfTheTests(
      encryption: try .init(derRepresentation: mac.encryptionPrivateKey.bytes),
      saltOfTheKey: mac.questionKey.bytes)
    for (asked, answer) in zip(ofTheExtension.approvals.all, ofTheApp.answers.all) {
      let gives = try JSONDecoder().decode(OpenedAnswer.self, from: Data(asked.gives.utf8))
      for sealed in [asked.answer.bytes, answer.answer.bytes] {
        #expect(
          try reader.opened(sealed, to: asked.question.bytes, of: asked.approval) == gives)
      }
      #expect(answer.approval == asked.approval)
    }
  }
}
