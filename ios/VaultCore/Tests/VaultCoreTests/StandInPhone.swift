import CryptoKit
import Foundation

@testable import VaultCore

struct Refused: Error {}

struct StateOfThePhone {
  enum Act {
    case keepTheAccountKey
    case makeKeyPairs
    case removeTheKeys
    case readTheFile
    case writeTheFile
    case removeTheFile
    case giveTheAccountKey
    case giveTheSignatureKey
  }

  var hasAPasscode = true
  var connection: Connection?
  var accountKey: AccountKey?
  var signatureKey: KeyOfTheTests?
  var reasons: [String] = []
  var refuses: Set<Act> = []

  var holdsNothing: Bool {
    connection == nil && accountKey == nil && signatureKey == nil
  }

  func check(_ act: Act) throws(Refused) {
    if refuses.contains(act) {
      throw Refused()
    }
  }
}

struct StandInPhone: @MainActor Phone {
  let read: () -> StateOfThePhone
  let change: ((inout StateOfThePhone) -> Void) -> Void

  init(_ state: StateOfThePhone = StateOfThePhone()) {
    var held = state
    read = { held }
    change = { $0(&held) }
  }

  var hasAPasscode: Bool {
    read().hasAPasscode
  }

  func connection() throws(FileFailure) -> Connection? {
    do {
      try read().check(.readTheFile)
    } catch {
      throw .notRead(error)
    }
    return read().connection
  }

  func keep(_ connection: Connection) throws(FileFailure) {
    do {
      try read().check(.writeTheFile)
    } catch {
      throw .notWritten(error)
    }
    change { $0.connection = connection }
  }

  func removeTheConnection() throws(FileFailure) {
    do {
      try read().check(.removeTheFile)
    } catch {
      throw .notRemoved(error)
    }
    change { $0.connection = nil }
  }

  func accountKey(askingBecause reason: String) async throws(KeyFailure) -> AccountKey {
    guard let accountKey = read().accountKey else {
      throw .isGone
    }
    change { $0.reasons.append(reason) }
    do {
      try read().check(.giveTheAccountKey)
    } catch {
      throw .notGiven(error)
    }
    return accountKey
  }

  func signatureKey() throws(KeyFailure) -> any SignatureKey {
    do {
      try read().check(.giveTheSignatureKey)
    } catch {
      throw .notGiven(error)
    }
    guard let key = read().signatureKey else {
      throw .notGiven(Refused())
    }
    return key
  }

  func keep(_ accountKey: AccountKey) throws(KeysFailure) {
    do {
      try read().check(.keepTheAccountKey)
    } catch {
      throw .notMade(error)
    }
    change { $0.accountKey = accountKey }
  }

  func replaceTheKeyPairs() throws(KeysFailure) -> PublicKeys {
    do {
      try read().check(.makeKeyPairs)
    } catch {
      throw .notMade(error)
    }
    let key = KeyOfTheTests()
    change { $0.signatureKey = key }
    return PublicKeys(
      encryption: P256.KeyAgreement.PrivateKey().publicKey.x963Representation,
      signature: key.key.publicKey.x963Representation)
  }

  func removeAll() throws(KeysFailure) {
    do {
      try read().check(.removeTheKeys)
    } catch {
      throw .notMade(error)
    }
    change { state in
      state.accountKey = nil
      state.signatureKey = nil
    }
  }
}
