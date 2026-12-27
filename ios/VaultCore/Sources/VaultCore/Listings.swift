import Foundation

public struct Identifier: Decodable, Hashable {
  public let text: String

  public init?(_ text: String) {
    let form = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/
    guard text.wholeMatch(of: form) != nil else {
      return nil
    }
    self.text = text
  }

  public init(from decoder: any Decoder) throws(DecodingError) {
    let text: String
    do {
      text = try decoder.singleValueContainer().decode(String.self)
    } catch {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no text", underlyingError: error))
    }
    guard let read = Identifier(text) else {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no identifier"))
    }
    self = read
  }
}

struct Approval: Decodable, Equatable {
  let id: Identifier
  let askingDevice: Identifier
  let question: Base64Url
}

struct AskingMac: Decodable, Equatable {
  private enum Field: CodingKey {
    case id
    case encryptionPublicKey
    case signaturePublicKey
    case description
    case seal
  }

  let id: Identifier
  let sealed: SealedDevice

  init(from decoder: any Decoder) throws(DecodingError) {
    do {
      let fields = try decoder.container(keyedBy: Field.self)
      id = try fields.decode(Identifier.self, forKey: .id)
      sealed = SealedDevice(
        publicKeys: PublicKeys(
          encryption: try fields.decode(Base64Url.self, forKey: .encryptionPublicKey).bytes,
          signature: try fields.decode(Base64Url.self, forKey: .signaturePublicKey).bytes),
        description: try fields.decode(Base64Url.self, forKey: .description).bytes,
        seal: try fields.decode(Base64Url.self, forKey: .seal).bytes)
    } catch {
      throw .dataCorrupted(
        .init(
          codingPath: decoder.codingPath, debugDescription: "no asking device",
          underlyingError: error))
    }
    guard sealed.publicKeys.areWhole else {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no public key"))
    }
  }
}

struct SealedEntry: Decodable {
  let id: String
  let version: Int
  let deleted: Bool
  let ciphertext: Base64Url
}

struct ListedApprovals: Decodable {
  let approvals: [Approval]
}

struct ListedMacs: Decodable {
  let devices: [AskingMac]
}

struct ListedEntries: Decodable {
  let entries: [VersionOfAnEntry]
}

struct ListedCiphertexts: Decodable {
  let entries: [SealedEntry]
}

extension Request where Body == ListedApprovals {
  static var approvals: Request {
    .init(method: .get, path: "/api/approvals")
  }
}

extension Request where Body == ListedMacs {
  static var askingDevices: Request {
    .init(method: .get, path: "/api/asking-devices")
  }
}

extension Request where Body == ListedEntries {
  static var entries: Request {
    .init(method: .get, path: "/api/entries")
  }
}

extension Request where Body == ListedCiphertexts {
  static func ciphertexts(of identifiers: [String]) -> Request {
    let query = identifiers.map { "id=\($0.asAPartOfAnAddress)" }.joined(separator: "&")
    return .init(method: .get, path: "/api/entries?\(query)")
  }
}

extension Request where Body == Void {
  static func answer(_ answer: Data?, to approval: Identifier) -> Request {
    .init(
      method: .put, path: "/api/approvals/\(approval.text)",
      fields: ["answer": answer.map { Base64Url($0).text }],
      statuses: .init(refused: [404, 409]))
  }

  static func end(ofDevice id: String) -> Request {
    .init(
      method: .post, path: "/api/devices/\(id.asAPartOfAnAddress)/end",
      statuses: .init(refused: [404]))
  }
}

extension String {
  var asAPartOfAnAddress: String {
    utf8.map { byte in
      let letter = Character(Unicode.Scalar(byte))
      return letter.isAPlainPartOfAnAddress ? String(letter) : byte.asAnEscape
    }
    .joined()
  }
}

extension Character {
  fileprivate var isAPlainPartOfAnAddress: Bool {
    isASCII && (isLetter || isNumber || "-._~".contains(self))
  }
}

extension UInt8 {
  fileprivate var asAnEscape: String {
    let digits = String(self, radix: 16, uppercase: true)
    return digits.count == 1 ? "%0\(digits)" : "%\(digits)"
  }
}
