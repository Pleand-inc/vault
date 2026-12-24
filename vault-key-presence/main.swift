import CryptoKit
import Foundation
import LocalAuthentication

enum Failure: Error {
  case theActIsNotNamed
  case theRequestIsNoJSON(any Error)
  case noKeyMayAskForPresence
  case theKeyWasNotMade(any Error)
  case theKeyIsNotOfThisMac(any Error)
  case thePeerIsNoKey(any Error)
  case thePersonCancelledThePrompt(any Error)
  case theKeyWasNotUsed(any Error)
  case theAnswerWasNotWritten(any Error)
}

enum Act: String {
  case make
  case agree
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

func act(namedBy arguments: [String]) throws(Failure) -> Act {
  guard let name = arguments.dropFirst().first, let act = Act(rawValue: name) else {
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

func request(from input: Data) throws(Failure) -> Request {
  do {
    return try JSONDecoder().decode(Request.self, from: input)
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

func peer(of request: Request) throws(Failure) -> P256.KeyAgreement.PublicKey {
  do {
    return try P256.KeyAgreement.PublicKey(x963Representation: request.publicKeyOfThePeer)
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
  let other = try peer(of: request)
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

func text(of answer: some Encodable) throws(Failure) -> String {
  do {
    return String(decoding: try JSONEncoder().encode(answer), as: UTF8.self)
  } catch {
    throw Failure.theAnswerWasNotWritten(error)
  }
}

func answer(to arguments: [String]) throws(Failure) -> String {
  switch try act(namedBy: arguments) {
  case .make:
    return try text(of: madeKey())
  case .agree:
    let asked = try request(from: FileHandle.standardInput.readDataToEndOfFile())
    return try text(of: Agreed(secret: secret(for: asked)))
  }
}

func message(of failure: Failure) -> String {
  switch failure {
  case .theActIsNotNamed:
    return "usage: vault-key-presence make | agree"
  case .theRequestIsNoJSON(let cause):
    return "the request is not the JSON of a key, a public key and a reason: \(cause)"
  case .noKeyMayAskForPresence:
    return "this Mac gives no key that asks for the presence of a person"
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
  case .theAnswerWasNotWritten(let cause):
    return "the answer was not written as JSON: \(cause)"
  }
}

func status(of failure: Failure) -> Int32 {
  switch failure {
  case .theActIsNotNamed, .theRequestIsNoJSON, .thePeerIsNoKey:
    return 2
  case .noKeyMayAskForPresence, .theKeyWasNotMade, .theKeyIsNotOfThisMac, .theKeyWasNotUsed,
    .theAnswerWasNotWritten:
    return 1
  case .thePersonCancelledThePrompt:
    return 3
  }
}

do throws(Failure) {
  print(try answer(to: CommandLine.arguments))
} catch {
  FileHandle.standardError.write(Data((message(of: error) + "\n").utf8))
  exit(status(of: error))
}
