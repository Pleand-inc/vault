import CryptoKit
import Foundation
import Security
import VaultCore

enum EnclaveFailure: Error {
  case noControl
  case notMade(any Error)
}

struct KeyOfTheEnclave: SignatureKey {
  let key: SecureEnclave.P256.Signing.PrivateKey

  func signature(over bytes: Data) throws(SignatureFailure) -> Data {
    do {
      return try key.signature(for: bytes).rawRepresentation
    } catch {
      throw .notSigned(error)
    }
  }
}

struct NewKeyPairs {
  let signature: SecureEnclave.P256.Signing.PrivateKey
  let encryption: SecureEnclave.P256.KeyAgreement.PrivateKey

  init() throws(EnclaveFailure) {
    guard
      let alsoWhileThePhoneIsLocked = SecAccessControlCreateWithFlags(
        nil, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly, .privateKeyUsage, nil)
    else {
      throw .noControl
    }
    do {
      signature = try SecureEnclave.P256.Signing.PrivateKey(
        accessControl: alsoWhileThePhoneIsLocked)
      encryption = try SecureEnclave.P256.KeyAgreement.PrivateKey()
    } catch {
      throw .notMade(error)
    }
  }

  var publicKeys: PublicKeys {
    PublicKeys(
      encryption: encryption.publicKey.x963Representation,
      signature: signature.publicKey.x963Representation)
  }
}
