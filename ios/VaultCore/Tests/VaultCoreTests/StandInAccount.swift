import CryptoKit
import Foundation
import Testing

@testable import VaultCore

struct KeyOfTheTests: SignatureKey {
  let key = P256.Signing.PrivateKey()

  func signature(over bytes: Data) throws(SignatureFailure) -> Data {
    do {
      return try key.signature(for: bytes).rawRepresentation
    } catch {
      throw .notSigned(error)
    }
  }
}

struct EntryOfTheTests: Encodable {
  var title: String?
  var url: String?
  var username: String?
  var password = ""
  var kind: String?
  var scheme: String?
  var environment: String?
  var level: String?
  var type: String?
  var confirmation: Confirmation?

  enum Confirmation: Encodable {
    case word(String)
    case number(Int)

    func encode(to encoder: any Encoder) throws {
      var container = encoder.singleValueContainer()
      switch self {
      case .word(let word): try container.encode(word)
      case .number(let number): try container.encode(number)
      }
    }
  }

  static func key(_ name: String, holding value: String) -> EntryOfTheTests {
    .init(
      title: name, url: "https://api.example/v1", password: value, kind: "key",
      scheme: "x-api-key")
  }

  func with(
    type: String? = nil, confirmation: Confirmation? = nil, level: String? = nil
  ) -> EntryOfTheTests {
    var entry = self
    entry.type = type
    entry.confirmation = confirmation
    entry.level = level
    return entry
  }

  func inProduction() -> EntryOfTheTests {
    var entry = self
    entry.environment = "production"
    return entry
  }

  static func login(_ title: String, at url: String, as username: String) -> EntryOfTheTests {
    .init(title: title, url: url, username: username, password: "password of \(title)")
  }
}

struct AccountOfTheTests {
  let key: AccountKey

  init() throws {
    key = try #require(AccountKey(bytes: Data(ofRandomBytes: 32)))
  }

  func sealed(_ plaintext: Data, as version: VersionOfAnEntry) throws -> Data {
    let lines = [
      "pleand-vault/entry/v1", version.id, String(version.version), version.deleted ? "1" : "0",
    ]
    return try Layout(key: key.derived(.entries), bound: Data(ofLines: lines)).sealing(plaintext)
  }

  func stored(
    _ entry: EntryOfTheTests, as id: String, version: Int = 1
  ) throws -> StateOfTheServer.Stored {
    let version = VersionOfAnEntry(id: id, version: version, deleted: false)
    return .init(
      version: version, ciphertext: try sealed(JSONEncoder().encode(entry), as: version))
  }

  func wrapping(
    _ kind: KindOfAWrapping, under typed: String
  ) throws -> StateOfTheServer.StoredWrapping {
    let typed = try #require(TypedKey(typed))
    let salt = Data(ofRandomBytes: 16)
    let name = Data(kind.name.utf8)
    let wrappingKey = HKDF<SHA256>.deriveKey(
      inputKeyMaterial: SymmetricKey(data: typed.bytes), salt: salt, info: name,
      outputByteCount: 32)
    return .init(
      kind: kind.rawValue, salt: salt,
      wrappedKey: try Layout(key: wrappingKey, bound: name).sealing(key.bytes))
  }
}

struct MacOfTheTests {
  let id: Identifier
  let sealed: SealedDevice
  let questionKey: QuestionKey
  private let encryption: P256.KeyAgreement.PrivateKey

  init(named name: String = "작업실 맥", in account: AccountOfTheTests) throws {
    id = try Identifier.new()
    encryption = P256.KeyAgreement.PrivateKey()
    let publicKeys = PublicKeys(
      encryption: encryption.publicKey.x963Representation,
      signature: P256.Signing.PrivateKey().publicKey.x963Representation)
    let seal = HMAC<SHA256>.authenticationCode(
      for: publicKeys.joined, using: account.key.derived(.askingSeal))
    sealed = SealedDevice(
      publicKeys: publicKeys,
      description: try account.key.description(ofADeviceNamed: name, with: publicKeys),
      seal: Data(seal))
    questionKey = QuestionKey(of: publicKeys, in: account.key)
  }

  func sealed(_ question: some Encodable, for person: String) throws -> Data {
    try sealed(text: JSONEncoder().encode(question), for: person)
  }

  func sealed(text: Data, for person: String) throws -> Data {
    let lines = ["pleand-vault/approval/question/v1", person, id.text]
    return try Layout(
      key: SymmetricKey(data: questionKey.bytes), bound: Data(ofLines: lines)
    ).sealing(text)
  }

  func opened(
    _ answer: Data, to question: Data, of approval: Identifier
  ) throws -> OpenedAnswer {
    try reader.opened(answer, to: question, of: approval.text)
  }

  func plaintext(
    of answer: Data, to question: Data, of approval: Identifier
  ) throws -> Data {
    try reader.plaintext(of: answer, to: question, of: approval.text)
  }

  private var reader: ReaderOfTheTests {
    ReaderOfTheTests(encryption: encryption, saltOfTheKey: questionKey.bytes)
  }
}

struct ReaderOfTheTests {
  let encryption: P256.KeyAgreement.PrivateKey
  let saltOfTheKey: Data

  func opened(
    _ answer: Data, to question: Data, of approval: String
  ) throws -> OpenedAnswer {
    try JSONDecoder().decode(
      OpenedAnswer.self, from: plaintext(of: answer, to: question, of: approval))
  }

  func plaintext(
    of answer: Data, to question: Data, of approval: String
  ) throws -> Data {
    let point = answer.dropFirst().prefix(PublicKeys.bytesOfAKey)
    let sender = try P256.KeyAgreement.PublicKey(x963Representation: point)
    let digest = Base64Url(question.digest).text
    let key = try encryption.sharedSecretFromKeyAgreement(with: sender).hkdfDerivedSymmetricKey(
      using: SHA256.self, salt: saltOfTheKey,
      sharedInfo: Data(ofLines: ["pleand-vault/approval/answer/v1", approval, digest]),
      outputByteCount: 32)
    let layout = answer.prefix(1) + answer.dropFirst(1 + PublicKeys.bytesOfAKey)
    return try Layout(key: key, bound: Data()).opening(layout)
  }
}

struct RunOfTheTests: Encodable {
  struct Key: Encodable {
    private enum Field: CodingKey {
      case name
      case environment
    }

    let name: String
    let environment: String?

    func encode(to encoder: any Encoder) throws {
      var fields = encoder.container(keyedBy: Field.self)
      try fields.encode(name, forKey: .name)
      try fields.encode(environment, forKey: .environment)
    }
  }

  var nonce = "AAECAwQFBgcICQoLDA0ODw"
  var askedAt = Date().ISO8601Format()
  var program = "deploy"
  var keyMinutes = 480
  var askedMinutes = 15
  var takesOpensFor: Bool? = true
  var keys: [Key]

  init(for names: String..., inProduction others: [String] = []) {
    keys =
      names.map { Key(name: $0, environment: nil) }
      + others.map { Key(name: $0, environment: "production") }
  }
}

struct LoginAskedOfTheTests: Encodable {
  var nonce = "AAECAwQFBgcICQoLDA0ODw"
  var askedAt = Date().ISO8601Format()
  let kind = "login"
  let page: String
  var minutes = 15
}

struct OpenedAnswer: Decodable, Equatable {
  struct Key: Decodable, Equatable {
    let name: String
    let environment: String?
    let level: String
    let kind: String
    let url: String
    let scheme: String
    let username: String?
    let password: String
  }

  struct NotGiven: Decodable, Equatable {
    let name: String
    let environment: String?
    let reason: String
  }

  struct Login: Decodable, Equatable {
    let url: String
    let username: String?
    let password: String
  }

  var keys: [Key]?
  var login: Login?
  var notGiven: [NotGiven]?
  var hasNoLogin = false
}

extension OpenedAnswer {
  private enum Field: CodingKey {
    case keys
    case notGiven
    case login
  }

  init(from decoder: any Decoder) throws {
    let fields = try decoder.container(keyedBy: Field.self)
    keys = try fields.decodeIfPresent([Key].self, forKey: .keys)
    login = try fields.decodeIfPresent(Login.self, forKey: .login)
    hasNoLogin = login == nil && keys == nil && fields.holds("no-login", for: .notGiven)
    notGiven = hasNoLogin ? nil : try fields.decodeIfPresent([NotGiven].self, forKey: .notGiven)
  }
}

extension KeyedDecodingContainer {
  fileprivate func holds(_ text: String, for key: Key) -> Bool {
    do {
      return try decode(String.self, forKey: key) == text
    } catch {
      return false
    }
  }
}

extension Identifier {
  static func new() throws -> Identifier {
    try #require(Identifier(UUID().uuidString.lowercased()))
  }
}

extension Data {
  init(ofRandomBytes count: Int) {
    self.init((0..<count).map { _ in UInt8.random(in: 0...255) })
  }

  var digest: Data {
    Data(SHA256.hash(data: self))
  }
}
