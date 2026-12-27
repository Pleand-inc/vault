import CryptoKit
import Foundation

@testable import VaultCore

enum ExamplesFailure: Error {
  case noKeyOfAnAccount
  case noAddress
  case notDescribed(DescriptionFailure)
  case notSigned(SignatureFailure)
  case notRead(NotTaken)
  case notAsked(QuestionFailure)
  case notAnswered(AnswerFailure)
  case noAnswer
}

struct KeyOfTheExamples: SignatureKey {
  let key = P256.Signing.PrivateKey()

  func signature(over bytes: Data) throws(SignatureFailure) -> Data {
    do {
      return try key.signature(for: bytes).rawRepresentation
    } catch {
      throw .notSigned(error)
    }
  }
}

struct WayToTheEntries: Way {
  private struct Listed: Encodable {
    let entries: [OfTheExtension.ExampleOfAnEntry]
  }

  let entries: [OfTheExtension.ExampleOfAnEntry]

  func answer(to letter: Letter, by delivery: Delivery) async throws(WayFailure) -> Answered {
    do {
      return Answered(status: 200, body: try JSONEncoder().encode(Listed(entries: entries)))
    } catch {
      throw .noAnswer(error)
    }
  }
}

struct MakerOfTheExamples {
  private static let name = "내 iPhone"

  private let given: OfTheExtension
  private let accountKey: AccountKey
  private let address: ServerAddress
  private let signature = KeyOfTheExamples()
  private let encryption = P256.KeyAgreement.PrivateKey()

  init(with given: OfTheExtension) throws(ExamplesFailure) {
    guard let accountKey = AccountKey(bytes: given.key.bytes) else {
      throw .noKeyOfAnAccount
    }
    guard let address = given.requests.first.flatMap({ ServerAddress(typed: $0.address) }) else {
      throw .noAddress
    }
    self.given = given
    self.accountKey = accountKey
    self.address = address
  }

  func examples() async throws(ExamplesFailure) -> OfTheApp {
    let entries = try await entries()
    let id = UUID().uuidString.lowercased()
    return OfTheApp(
      device: try device(),
      requests: [
        try request(Letter(method: .get, path: "/api/entries?id=\(id)")),
        try request(
          Letter(
            method: .put, path: "/api/approvals/\(id)", body: Data(#"{"answer":null}"#.utf8))),
      ],
      answers: OfEachAnswer(
        keys: try answer(to: given.approvals.keys, from: entries),
        keysNotGiven: try answer(to: given.approvals.keysNotGiven, from: entries),
        login: try answer(to: given.approvals.login, from: entries),
        noLogin: try answer(to: given.approvals.noLogin, from: entries)))
  }

  private var signer: SigningDevice {
    SigningDevice(person: given.askingDevice.person, id: UUID().uuidString, key: signature)
  }

  private func device() throws(ExamplesFailure) -> ExampleOfADevice {
    let publicKeys = PublicKeys(
      encryption: encryption.publicKey.x963Representation,
      signature: signature.key.publicKey.x963Representation)
    do {
      return ExampleOfADevice(
        name: MakerOfTheExamples.name,
        encryptionPublicKey: Base64Url(publicKeys.encryption),
        signaturePublicKey: Base64Url(publicKeys.signature),
        description: Base64Url(
          try accountKey.description(ofADeviceNamed: MakerOfTheExamples.name, with: publicKeys)),
        seal: Base64Url(accountKey.seal(of: publicKeys)))
    } catch {
      throw .notDescribed(error)
    }
  }

  private func request(_ letter: Letter) throws(ExamplesFailure) -> ExampleOfARequest {
    let second = Int(Date().timeIntervalSince1970)
    let headers: [String: String]
    do {
      headers = try signer.headers(for: letter, to: address, at: second)
    } catch {
      throw .notSigned(error)
    }
    guard let signature = headers["vault-signature"].flatMap(Base64Url.init(text:)) else {
      throw .noAnswer
    }
    return ExampleOfARequest(
      address: address.text, method: letter.method.rawValue, path: letter.path,
      body: letter.body.map { String(decoding: $0, as: UTF8.self) }, time: String(second),
      signature: signature)
  }

  private func entries() async throws(ExamplesFailure) -> HeldEntries {
    let server = Server(address: address, way: WayToTheEntries(entries: given.entries))
    var asks = Asks(server: server, device: signer)
    do {
      return try await HeldEntries().readAnew(with: &asks, openedBy: accountKey)
    } catch {
      throw .notRead(error)
    }
  }

  private func answer(
    to approval: OfTheExtension.ExampleOfAnApproval, from entries: HeldEntries
  ) throws(ExamplesFailure) -> OfTheApp.ExampleOfAnAnswer {
    let mac = given.askingDevice
    let publicKeys = PublicKeys(
      encryption: mac.encryptionPublicKey.bytes, signature: mac.signaturePublicKey.bytes)
    let questionKey = QuestionKey(of: publicKeys, in: accountKey)
    let question: Question
    do {
      question = try questionKey.question(
        sealedAs: approval.question.bytes, by: AskingDevice(person: mac.person, id: mac.id))
    } catch {
      throw .notAsked(error)
    }
    guard let answer = entries.answer(to: question.asked, picked: nil) else {
      throw .noAnswer
    }
    let reader = ReaderOfAnAnswer(
      encryptionPublicKey: publicKeys.encryption, questionKey: questionKey)
    do {
      let sealed = try reader.sealing(answer, to: approval.question.bytes, of: approval.approval)
      return OfTheApp.ExampleOfAnAnswer(
        approval: approval.approval, answer: Base64Url(sealed),
        gives: String(decoding: try answer.plaintext, as: UTF8.self))
    } catch {
      throw .notAnswered(error)
    }
  }
}
