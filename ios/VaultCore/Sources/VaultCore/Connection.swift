import Foundation

public struct Connection: Codable, Equatable {
  public let address: ServerAddress
  public let name: String
  public let email: String
  public let person: String
  public let device: String

  public init(settings: ServerSettings, email: String, added: AddedDevice) {
    address = settings.address
    name = settings.name
    self.email = email
    person = added.person.text
    device = added.device.text
  }
}

public enum KeysFailure: Error {
  case notMade(any Error)
  case refused(status: Int)
}

public protocol KeysOfThisDevice {
  func keep(_ accountKey: AccountKey) throws(KeysFailure)
  func replaceTheKeyPairs() throws(KeysFailure) -> PublicKeys
  func removeAll() throws(KeysFailure)
}

public struct FilledText: Decodable, Equatable {
  public let text: String

  public init(from decoder: any Decoder) throws(DecodingError) {
    do {
      text = try decoder.singleValueContainer().decode(String.self)
    } catch {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no text", underlyingError: error))
    }
    if text.isEmpty {
      throw .dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "empty"))
    }
  }
}

public struct AddedDevice: Decodable, Equatable {
  let person: FilledText
  let device: FilledText
}

struct GivenTicket: Decodable {
  let ticket: FilledText
}

struct ListedKeys: Decodable {
  struct ListedKey: Decodable {
    let kind: String
    let salt: Base64Url
    let wrappedKey: Base64Url

    var wrapping: Wrapping? {
      KindOfAWrapping(rawValue: kind).map {
        Wrapping(kind: $0, salt: salt.bytes, wrappedKey: wrappedKey.bytes)
      }
    }
  }

  let keys: [ListedKey]
  let hasProof: Bool

  var wrappings: [Wrapping] {
    keys.compactMap(\.wrapping)
  }
}

extension Request where Body == ServerSettings {
  static var settings: Request {
    .init(method: .get, path: "/api/settings")
  }
}

extension Request where Body == Void {
  static func code(for email: String) -> Request {
    .init(
      method: .post, path: "/api/codes", fields: ["email": email], statuses: .init(taken: [202]))
  }
}

extension Request where Body == GivenTicket {
  static func ticket(for email: String, code: String) -> Request {
    .init(
      method: .post, path: "/api/tickets", fields: ["email": email, "code": code],
      statuses: .init(taken: [201], refused: [401]))
  }
}

extension Request where Body == ListedKeys {
  static var keys: Request {
    .init(method: .get, path: "/api/keys", statuses: .init(refused: [401]))
  }
}

extension Request where Body == AddedDevice {
  static func addition(of device: SealedDevice, provenBy key: AccountKey) -> Request {
    .init(
      method: .post, path: "/api/devices",
      fields: [
        "proof": Base64Url(key.proof).text,
        "encryptionPublicKey": Base64Url(device.publicKeys.encryption).text,
        "signaturePublicKey": Base64Url(device.publicKeys.signature).text,
        "description": Base64Url(device.description).text,
        "seal": Base64Url(device.seal).text,
      ],
      statuses: .init(taken: [200, 201], refused: [401, 403, 409]))
  }
}
