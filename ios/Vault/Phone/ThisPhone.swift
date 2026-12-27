import CryptoKit
import Foundation
import LocalAuthentication
import VaultCore

struct ThisPhone: @MainActor Phone {
  private let keychain = KeychainOfTheApp()
  private let file = FileOfTheConnection()

  var hasAPasscode: Bool {
    QuestionOfThePhone().canBeAsked
  }

  func connection() throws(FileFailure) -> Connection? {
    try file.connection()
  }

  func keep(_ connection: Connection) throws(FileFailure) {
    try file.keep(connection)
  }

  func removeTheConnection() throws(FileFailure) {
    try file.remove()
  }

  func accountKey(askingBecause reason: String) async throws(KeyFailure) -> AccountKey {
    guard try holdsTheAccountKey() else {
      throw .isGone
    }
    let answered: LAContext
    do {
      answered = try await QuestionOfThePhone().answered(askingBecause: reason)
    } catch {
      throw .notGiven(error)
    }
    guard let bytes = try bytes(of: .accountKey, openedWith: answered) else {
      throw .isGone
    }
    guard let accountKey = AccountKey(bytes: bytes) else {
      throw .notGiven(KeychainFailure.unfit(.accountKey))
    }
    return accountKey
  }

  func signatureKey() throws(KeyFailure) -> any SignatureKey {
    guard let kept = try bytes(of: .signatureKey, openedWith: LAContext()) else {
      throw .isGone
    }
    do {
      return KeyOfTheEnclave(
        key: try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: kept))
    } catch {
      throw .notGiven(error)
    }
  }

  func keep(_ accountKey: AccountKey) throws(KeysFailure) {
    try keychain.replace(.accountKey, with: accountKey.bytes)
  }

  func replaceTheKeyPairs() throws(KeysFailure) -> PublicKeys {
    let made: NewKeyPairs
    do {
      made = try NewKeyPairs()
    } catch {
      throw .notMade(error)
    }
    try keychain.replace(.signatureKey, with: made.signature.dataRepresentation)
    try keychain.replace(.encryptionKey, with: made.encryption.dataRepresentation)
    return made.publicKeys
  }

  func removeAll() throws(KeysFailure) {
    try keychain.removeAll()
  }

  private func holdsTheAccountKey() throws(KeyFailure) -> Bool {
    do {
      return try keychain.holds(.accountKey)
    } catch {
      throw .notGiven(error)
    }
  }

  private func bytes(
    of item: KeychainOfTheApp.Item, openedWith context: LAContext
  ) throws(KeyFailure) -> Data? {
    do {
      return try keychain.bytes(of: item, openedWith: context)
    } catch {
      throw .notGiven(error)
    }
  }
}
