import CryptoKit
import Foundation

public enum LayoutFailure: Error {
  case anotherVersion
  case notOpened(any Error)
  case notSealed(any Error)
}

struct Layout {
  static let version: UInt8 = 1

  let key: SymmetricKey
  let bound: Data

  func sealing(_ plaintext: Data) throws(LayoutFailure) -> Data {
    do {
      let box = try AES.GCM.seal(plaintext, using: key, authenticating: bound)
      return Data([Layout.version]) + box.nonce + box.ciphertext + box.tag
    } catch {
      throw .notSealed(error)
    }
  }

  func opening(_ layout: Data) throws(LayoutFailure) -> Data {
    guard layout.first == Layout.version else {
      throw .anotherVersion
    }
    do {
      let box = try AES.GCM.SealedBox(combined: layout.dropFirst())
      return try AES.GCM.open(box, using: key, authenticating: bound)
    } catch {
      throw .notOpened(error)
    }
  }
}

extension Data {
  init(ofLines lines: [String]) {
    self.init(lines.joined(separator: "\n").utf8)
  }
}
