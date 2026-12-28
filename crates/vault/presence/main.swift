import CryptoKit
import Foundation
import LocalAuthentication

enum Failure: Error {
  case theActIsNotNamed
  case theRequestIsNoJSON(any Error)
  case noKeyMayAskForPresence
  case noKeyMayBeUsedWithoutPresence
  case theKeyWasNotMade(any Error)
  case theKeyIsNotOfThisMac(any Error)
  case thePeerIsNoKey(any Error)
  case thePersonCancelledThePrompt(any Error)
  case theKeyWasNotUsed(any Error)
  case theScreenIsLocked(any Error)
  case theCiphertextWasNotOpened(any Error)
  case theAnswerWasNotWritten(any Error)
}

enum Act: String {
  case make
  case agree
  case makeAskingKeys = "make-asking-keys"
  case sign
  case open
}

struct MadeKey: Encodable {
  let key: Data
  let publicKey: Data
}

struct Request: Decodable {
  let key: Data
  let publicKeyOfThePeer: Data
  let reason: String
}

struct Agreed: Encodable {
  let secret: Data
}

struct MadeAskingKeys: Encodable {
  let encryption: MadeKey
  let signature: MadeKey
}

struct RequestToSign: Decodable {
  let key: Data
  let text: Data
}

struct Signed: Encodable {
  let signature: Data
}

struct RequestToOpen: Decodable {
  let key: Data
  let publicKeyOfThePeer: Data
  let salt: Data
  let info: Data
  let sealed: Data
  let associatedData: Data
}

struct Opened: Encodable {
  let opened: Data
}

func act(namedBy words: ArraySlice<String>) throws(Failure) -> Act {
  guard let name = words.first, let act = Act(rawValue: name) else {
    throw Failure.theActIsNotNamed
  }
  return act
}

func madeKey() throws(Failure) -> MadeKey {
  guard
    let access = SecAccessControlCreateWithFlags(
      nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, [.privateKeyUsage, .userPresence], nil)
  else {
    throw Failure.noKeyMayAskForPresence
  }
  do {
    let key = try SecureEnclave.P256.KeyAgreement.PrivateKey(accessControl: access)
    return MadeKey(key: key.dataRepresentation, publicKey: key.publicKey.x963Representation)
  } catch {
    throw Failure.theKeyWasNotMade(error)
  }
}

func madeAskingKeys() throws(Failure) -> MadeAskingKeys {
  guard
    let access = SecAccessControlCreateWithFlags(
      nil, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly, [.privateKeyUsage], nil)
  else {
    throw Failure.noKeyMayBeUsedWithoutPresence
  }
  do {
    let encryption = try SecureEnclave.P256.KeyAgreement.PrivateKey(accessControl: access)
    let signature = try SecureEnclave.P256.Signing.PrivateKey(accessControl: access)
    return MadeAskingKeys(
      encryption: MadeKey(
        key: encryption.dataRepresentation, publicKey: encryption.publicKey.x963Representation),
      signature: MadeKey(
        key: signature.dataRepresentation, publicKey: signature.publicKey.x963Representation))
  } catch {
    throw Failure.theKeyWasNotMade(error)
  }
}

func request<Asked: Decodable>(_ kind: Asked.Type, from input: Data) throws(Failure) -> Asked {
  do {
    return try JSONDecoder().decode(kind, from: input)
  } catch {
    throw Failure.theRequestIsNoJSON(error)
  }
}

func key(of request: Request) throws(Failure) -> SecureEnclave.P256.KeyAgreement.PrivateKey {
  let context = LAContext()
  context.localizedReason = request.reason
  do {
    return try SecureEnclave.P256.KeyAgreement.PrivateKey(
      dataRepresentation: request.key, authenticationContext: context)
  } catch {
    throw Failure.theKeyIsNotOfThisMac(error)
  }
}

func peer(from publicKey: Data) throws(Failure) -> P256.KeyAgreement.PublicKey {
  do {
    return try P256.KeyAgreement.PublicKey(x963Representation: publicKey)
  } catch {
    throw Failure.thePeerIsNoKey(error)
  }
}

func isACancelOfThePrompt(_ failure: NSError) -> Bool {
  let cancels = [
    LAError.userCancel.rawValue, LAError.systemCancel.rawValue, LAError.appCancel.rawValue,
  ]
  if failure.domain == LAError.errorDomain && cancels.contains(failure.code) {
    return true
  }
  if failure.domain == NSOSStatusErrorDomain && failure.code == Int(errSecUserCanceled) {
    return true
  }
  guard let cause = failure.userInfo[NSUnderlyingErrorKey] as? NSError else {
    return false
  }
  return isACancelOfThePrompt(cause)
}

func secret(for request: Request) throws(Failure) -> Data {
  let own = try key(of: request)
  let other = try peer(from: request.publicKeyOfThePeer)
  do {
    let shared = try own.sharedSecretFromKeyAgreement(with: other)
    let derived = shared.hkdfDerivedSymmetricKey(
      using: SHA256.self, salt: Data(), sharedInfo: Data("vault-key".utf8), outputByteCount: 32)
    return Data(HMAC<SHA256>.authenticationCode(for: Data("presence".utf8), using: derived))
  } catch {
    if isACancelOfThePrompt(error as NSError) {
      throw Failure.thePersonCancelledThePrompt(error)
    }
    throw Failure.theKeyWasNotUsed(error)
  }
}

func isARefusalOfALockedMac(_ failure: NSError) -> Bool {
  if failure.domain == NSOSStatusErrorDomain && failure.code == Int(errSecInteractionNotAllowed) {
    return true
  }
  guard let cause = failure.userInfo[NSUnderlyingErrorKey] as? NSError else {
    return false
  }
  return isARefusalOfALockedMac(cause)
}

func lockedScreen(in error: any Error, orElse failure: Failure) -> Failure {
  isARefusalOfALockedMac(error as NSError) ? .theScreenIsLocked(error) : failure
}

func signature(for request: RequestToSign) throws(Failure) -> Data {
  let key: SecureEnclave.P256.Signing.PrivateKey
  do {
    key = try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: request.key)
  } catch {
    throw lockedScreen(in: error, orElse: .theKeyIsNotOfThisMac(error))
  }
  do {
    return try key.signature(for: request.text).rawRepresentation
  } catch {
    throw lockedScreen(in: error, orElse: .theKeyWasNotUsed(error))
  }
}

func keyOfTheCiphertext(for request: RequestToOpen) throws(Failure) -> SymmetricKey {
  let own: SecureEnclave.P256.KeyAgreement.PrivateKey
  do {
    own = try SecureEnclave.P256.KeyAgreement.PrivateKey(dataRepresentation: request.key)
  } catch {
    throw lockedScreen(in: error, orElse: .theKeyIsNotOfThisMac(error))
  }
  let other = try peer(from: request.publicKeyOfThePeer)
  do {
    return try own.sharedSecretFromKeyAgreement(with: other).hkdfDerivedSymmetricKey(
      using: SHA256.self, salt: request.salt, sharedInfo: request.info, outputByteCount: 32)
  } catch {
    throw lockedScreen(in: error, orElse: .theKeyWasNotUsed(error))
  }
}

func opened(_ request: RequestToOpen) throws(Failure) -> Data {
  let key = try keyOfTheCiphertext(for: request)
  do {
    return try AES.GCM.open(
      AES.GCM.SealedBox(combined: request.sealed), using: key,
      authenticating: request.associatedData)
  } catch {
    throw Failure.theCiphertextWasNotOpened(error)
  }
}

func text(of answer: some Encodable) throws(Failure) -> String {
  do {
    return String(decoding: try JSONEncoder().encode(answer), as: UTF8.self)
  } catch {
    throw Failure.theAnswerWasNotWritten(error)
  }
}

func answer(to words: ArraySlice<String>) throws(Failure) -> String {
  switch try act(namedBy: words) {
  case .make:
    return try text(of: madeKey())
  case .agree:
    let asked = try request(Request.self, from: FileHandle.standardInput.readDataToEndOfFile())
    return try text(of: Agreed(secret: secret(for: asked)))
  case .makeAskingKeys:
    return try text(of: madeAskingKeys())
  case .sign:
    let asked = try request(
      RequestToSign.self, from: FileHandle.standardInput.readDataToEndOfFile())
    return try text(of: Signed(signature: signature(for: asked)))
  case .open:
    let asked = try request(
      RequestToOpen.self, from: FileHandle.standardInput.readDataToEndOfFile())
    return try text(of: Opened(opened: opened(asked)))
  }
}

func message(of failure: Failure) -> String {
  switch failure {
  case .theActIsNotNamed:
    return "usage: make | agree | make-asking-keys | sign | open"
  case .theRequestIsNoJSON(let cause):
    return "the request is not the JSON that the act takes: \(cause)"
  case .noKeyMayAskForPresence:
    return "this Mac gives no key that asks for the presence of a person"
  case .noKeyMayBeUsedWithoutPresence:
    return "this Mac gives no key that is used without the presence of a person"
  case .theKeyWasNotMade(let cause):
    return "the Secure Enclave made no key: \(cause)"
  case .theKeyIsNotOfThisMac(let cause):
    return "the key is not a key of the Secure Enclave of this Mac: \(cause)"
  case .thePeerIsNoKey(let cause):
    return "the public key of the peer is no P-256 key: \(cause)"
  case .thePersonCancelledThePrompt(let cause):
    return "the prompt was cancelled: \(cause)"
  case .theKeyWasNotUsed(let cause):
    return "the key was not used: \(cause)"
  case .theScreenIsLocked(let cause):
    return "the key was not used, because the screen of this Mac is locked: \(cause)"
  case .theCiphertextWasNotOpened(let cause):
    return "the ciphertext does not open with the key: \(cause)"
  case .theAnswerWasNotWritten(let cause):
    return "the answer was not written as JSON: \(cause)"
  }
}

func status(of failure: Failure) -> Int32 {
  switch failure {
  case .theActIsNotNamed, .theRequestIsNoJSON, .thePeerIsNoKey:
    return 2
  case .noKeyMayAskForPresence, .noKeyMayBeUsedWithoutPresence, .theKeyWasNotMade,
    .theKeyIsNotOfThisMac, .theKeyWasNotUsed, .theAnswerWasNotWritten:
    return 1
  case .thePersonCancelledThePrompt:
    return 3
  case .theCiphertextWasNotOpened:
    return 4
  case .theScreenIsLocked:
    return 5
  }
}

@section("__DATA,__mod_init_func")
@used
let partOfPresenceBeforeMain: @convention(c) () -> Void = {
  let words = CommandLine.arguments.dropFirst()
  guard words.starts(with: ["part", "presence"]) else {
    return
  }
  do throws(Failure) {
    print(try answer(to: words.dropFirst(2)))
    exit(0)
  } catch {
    FileHandle.standardError.write(Data((message(of: error) + "\n").utf8))
    exit(status(of: error))
  }
}
