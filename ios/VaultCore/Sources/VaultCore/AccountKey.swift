import CryptoKit
import Foundation

public enum DescriptionFailure: Error {
  case notWritten(any Error)
  case notRead(any Error)
}

public struct PublicKeys: Equatable {
  static let bytesOfAKey = 65

  public let encryption: Data
  public let signature: Data

  public init(encryption: Data, signature: Data) {
    self.encryption = encryption
    self.signature = signature
  }

  var areWhole: Bool {
    encryption.count == PublicKeys.bytesOfAKey && signature.count == PublicKeys.bytesOfAKey
  }

  var joined: Data {
    encryption + signature
  }
}

public struct SealedDevice: Equatable {
  public let publicKeys: PublicKeys
  public let description: Data
  public let seal: Data

  public init(publicKeys: PublicKeys, description: Data, seal: Data) {
    self.publicKeys = publicKeys
    self.description = description
    self.seal = seal
  }
}

public struct AccountKey: Equatable {
  static let countOfBytes = 32
  static let longestNameOfADevice = 64

  enum Derived: String {
    case proof = "pleand-vault/account/proof/v1"
    case seal = "pleand-vault/account/seal/v1"
    case description = "pleand-vault/account/description/v1"
    case entries = "pleand-vault/account/entries/v1"
    case askingSeal = "pleand-vault/account/asking-seal/v1"
  }

  private struct Description: Codable {
    let name: String
  }

  public let bytes: Data

  public init?(bytes: Data) {
    guard bytes.count == AccountKey.countOfBytes else {
      return nil
    }
    self.bytes = bytes
  }

  public var proof: Data {
    bytesDerived(under: Data(Derived.proof.rawValue.utf8))
  }

  public func seal(of publicKeys: PublicKeys) -> Data {
    Data(HMAC<SHA256>.authenticationCode(for: publicKeys.joined, using: derived(.seal)))
  }

  public func description(
    ofADeviceNamed name: String, with publicKeys: PublicKeys
  ) throws(DescriptionFailure) -> Data {
    do {
      let described = Description(name: String(name.prefix(AccountKey.longestNameOfADevice)))
      return try layoutOfADescription(for: publicKeys).sealing(JSONEncoder().encode(described))
    } catch {
      throw .notWritten(error)
    }
  }

  public func nameOfAnAskingDevice(_ device: SealedDevice) -> String? {
    nameUnderASeal(device, sealedWith: .askingSeal)
  }

  func nameUnderASeal(_ device: SealedDevice, sealedWith name: Derived) -> String? {
    let holds = HMAC<SHA256>.isValidAuthenticationCode(
      device.seal, authenticating: device.publicKeys.joined, using: derived(name))
    guard holds else {
      return nil
    }
    do {
      return try nameDescribed(by: device)
    } catch {
      return nil
    }
  }

  func derived(_ name: Derived) -> SymmetricKey {
    SymmetricKey(data: bytesDerived(under: Data(name.rawValue.utf8)))
  }

  func bytesDerived(under info: Data) -> Data {
    let extracted = HKDF<SHA256>.extract(
      inputKeyMaterial: SymmetricKey(data: bytes), salt: Data())
    let onlyBlock = HMAC<SHA256>.authenticationCode(
      for: info + [1], using: SymmetricKey(data: extracted))
    return Data(onlyBlock)
  }

  private func layoutOfADescription(for publicKeys: PublicKeys) -> Layout {
    Layout(key: derived(.description), bound: publicKeys.signature)
  }

  private func nameDescribed(by device: SealedDevice) throws(DescriptionFailure) -> String {
    do {
      let plaintext = try layoutOfADescription(for: device.publicKeys).opening(device.description)
      return try JSONDecoder().decode(Description.self, from: plaintext).name
    } catch {
      throw .notRead(error)
    }
  }
}
