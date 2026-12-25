import CryptoKit
import Foundation

public enum KindOfAWrapping: String {
  case connectionKey = "recovery"
  case oneTimeKey = "admission"

  var name: String {
    switch self {
    case .connectionKey: "pleand-vault/account/connection-key/v1"
    case .oneTimeKey: "pleand-vault/account/one-time-key/v1"
    }
  }

  var countOfLetters: Int {
    switch self {
    case .connectionKey: 32
    case .oneTimeKey: 16
    }
  }
}

public struct Wrapping {
  let kind: KindOfAWrapping
  let salt: Data
  let wrappedKey: Data

  var isRead: Bool {
    wrappedKey.first == Layout.version
  }
}

public struct TypedKey: Equatable {
  private static let alphabet = Array("0123456789ABCDEFGHJKMNPQRSTVWXYZ")
  private static let bitsOfALetter = 5

  public let kind: KindOfAWrapping
  let bytes: Data

  public init?(_ typed: String) {
    let letters = typed.uppercased()
      .filter { !$0.isWhitespace && $0 != "-" }
      .map(TypedKey.letterMeantBy)
    let kinds: [KindOfAWrapping] = [.connectionKey, .oneTimeKey]
    guard let kind = kinds.first(where: { $0.countOfLetters == letters.count }),
      let bytes = TypedKey.bytes(of: letters)
    else {
      return nil
    }
    self.kind = kind
    self.bytes = bytes
  }

  func accountKey(in wrapping: Wrapping) -> AccountKey? {
    guard wrapping.kind == kind else {
      return nil
    }
    let name = Data(kind.name.utf8)
    let key = HKDF<SHA256>.deriveKey(
      inputKeyMaterial: SymmetricKey(data: bytes), salt: wrapping.salt, info: name,
      outputByteCount: AccountKey.countOfBytes)
    do {
      return AccountKey(bytes: try Layout(key: key, bound: name).opening(wrapping.wrappedKey))
    } catch {
      return nil
    }
  }

  private static func letterMeantBy(_ letter: Character) -> Character {
    switch letter {
    case "O": "0"
    case "I", "L": "1"
    default: letter
    }
  }

  private static func bytes(of letters: [Character]) -> Data? {
    var bytes = Data()
    var value = 0
    var bits = 0
    for letter in letters {
      guard let digit = alphabet.firstIndex(of: letter) else {
        return nil
      }
      value = (value << bitsOfALetter | digit) & 0xFFFF
      bits += bitsOfALetter
      if bits >= UInt8.bitWidth {
        bits -= UInt8.bitWidth
        bytes.append(UInt8(truncatingIfNeeded: value >> bits))
      }
    }
    return bytes
  }
}
