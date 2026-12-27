import Foundation
import VaultCore

struct Examples: Codable {
  private enum CodingKeys: String, CodingKey {
    case ofTheExtension = "extension"
    case ofTheApp = "app"
  }

  let ofTheExtension: OfTheExtension
  var ofTheApp: OfTheApp?
}

struct OfTheExtension: Codable {
  struct DerivedKeys: Codable, Equatable {
    let proof: Base64Url
    let seal: Base64Url
    let description: Base64Url
    let entries: Base64Url
    let askingSeal: Base64Url
  }

  struct ExampleOfAWrapping: Codable {
    let kind: String
    let typed: String
    let salt: Base64Url
    let wrappedKey: Base64Url
  }

  struct ExampleOfAnEntry: Codable {
    let id: String
    let version: Int
    let deleted: Bool
    let ciphertext: Base64Url
    let holds: String
  }

  struct ExampleOfAnAskingDevice: Codable {
    let name: String
    let encryptionPublicKey: Base64Url
    let signaturePublicKey: Base64Url
    let description: Base64Url
    let seal: Base64Url
    let person: String
    let id: String
    let encryptionPrivateKey: Base64Url
    let questionKey: Base64Url
  }

  struct ExampleOfAnApproval: Codable {
    let approval: String
    let question: Base64Url
    let asks: String
    let answer: Base64Url
    let gives: String
  }

  let key: Base64Url
  let derivedKeys: DerivedKeys
  let wrappings: [ExampleOfAWrapping]
  let device: ExampleOfADevice
  let requests: [ExampleOfARequest]
  let entries: [ExampleOfAnEntry]
  let askingDevice: ExampleOfAnAskingDevice
  let approvals: OfEachAnswer<ExampleOfAnApproval>
}

struct OfTheApp: Codable {
  struct ExampleOfAnAnswer: Codable {
    let approval: String
    let answer: Base64Url
    let gives: String
  }

  let device: ExampleOfADevice
  let requests: [ExampleOfARequest]
  let answers: OfEachAnswer<ExampleOfAnAnswer>
}

struct ExampleOfADevice: Codable {
  let name: String
  let encryptionPublicKey: Base64Url
  let signaturePublicKey: Base64Url
  let description: Base64Url
  let seal: Base64Url
}

struct ExampleOfARequest: Codable {
  private enum CodingKeys: CodingKey {
    case address
    case method
    case path
    case body
    case time
    case signature
  }

  let address: String
  let method: String
  let path: String
  let body: String?
  let time: String
  let signature: Base64Url

  func encode(to encoder: any Encoder) throws(EncodingError) {
    do {
      var fields = encoder.container(keyedBy: CodingKeys.self)
      try fields.encode(address, forKey: .address)
      try fields.encode(method, forKey: .method)
      try fields.encode(path, forKey: .path)
      try fields.encode(body, forKey: .body)
      try fields.encode(time, forKey: .time)
      try fields.encode(signature, forKey: .signature)
    } catch {
      throw .invalidValue(
        self, .init(codingPath: encoder.codingPath, debugDescription: "", underlyingError: error))
    }
  }
}

struct OfEachAnswer<Example: Codable>: Codable {
  let keys: Example
  let keysNotGiven: Example
  let login: Example
  let noLogin: Example

  var all: [Example] {
    [keys, keysNotGiven, login, noLogin]
  }
}
