public enum FileFailure: Error {
  case notRead(any Error)
  case notWritten(any Error)
  case notRemoved(any Error)
}

public enum KeyFailure: Error {
  case isGone
  case notGiven(any Error)
}

public protocol Phone: KeysOfThisDevice {
  var hasAPasscode: Bool { get }

  func connection() throws(FileFailure) -> Connection?
  func keep(_ connection: Connection) throws(FileFailure)
  func removeTheConnection() throws(FileFailure)

  func accountKey(askingBecause reason: String) async throws(KeyFailure) -> AccountKey
  func signatureKey() throws(KeyFailure) -> any SignatureKey
}
