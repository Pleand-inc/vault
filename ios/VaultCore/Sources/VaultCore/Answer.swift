import CryptoKit
import Foundation

public enum AnswerFailure: Error {
  case notWritten(any Error)
  case notSealed(any Error)
}

public enum Answer: Equatable {
  case keys([GivenKey])
  case keysNotGiven([KeyNotGiven])
  case login(GivenLogin)
  case noLogin

  public struct GivenKey: Encodable, Equatable {
    enum Level: String, Encodable {
      case asked
      case open
    }

    let name: String
    let environment: TextOrNull
    let level: Level
    let kind = "key"
    let url: String
    let scheme: Entry.SchemeOfAKey
    let username: TextOrNull
    let password: String
  }

  public struct KeyNotGiven: Encodable, Equatable {
    enum Reason: String, Encodable {
      case noKey = "no-key"
      case twoKeys = "two-keys"
    }

    let name: String
    let environment: TextOrNull
    let reason: Reason
  }

  public struct GivenLogin: Encodable, Equatable {
    let url: String
    let username: TextOrNull
    let password: String
  }

  struct TextOrNull: Encodable, Equatable {
    let text: String?

    init(_ text: String?) {
      self.text = text
    }

    init(orNullWhenEmpty text: String) {
      self.text = text.isEmpty ? nil : text
    }

    func encode(to encoder: any Encoder) throws(EncodingError) {
      do {
        var container = encoder.singleValueContainer()
        try container.encode(text)
      } catch {
        throw .invalidValue(
          self, .init(codingPath: encoder.codingPath, debugDescription: "", underlyingError: error))
      }
    }
  }

  private struct Plaintext<Contents: Encodable>: Encodable {
    var keys: Contents?
    var notGiven: Contents?
    var login: Contents?
  }

  var plaintext: Data {
    get throws(AnswerFailure) {
      do {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .withoutEscapingSlashes
        return switch self {
        case .keys(let keys): try encoder.encode(Plaintext(keys: keys))
        case .keysNotGiven(let keys): try encoder.encode(Plaintext(notGiven: keys))
        case .login(let login): try encoder.encode(Plaintext(login: login))
        case .noLogin: try encoder.encode(Plaintext(notGiven: "no-login"))
        }
      } catch {
        throw .notWritten(error)
      }
    }
  }
}

public struct ReaderOfAnAnswer {
  private static let nameOfAnAnswer = "pleand-vault/approval/answer/v1"

  let encryptionPublicKey: Data
  let questionKey: QuestionKey

  public init(encryptionPublicKey: Data, questionKey: QuestionKey) {
    self.encryptionPublicKey = encryptionPublicKey
    self.questionKey = questionKey
  }

  public func sealing(
    _ answer: Answer, to question: Data, of approval: String
  ) throws(AnswerFailure) -> Data {
    let plaintext = try answer.plaintext
    let digest = Base64Url(Data(SHA256.hash(data: question))).text
    do {
      let usedOnce = P256.KeyAgreement.PrivateKey()
      let reader = try P256.KeyAgreement.PublicKey(x963Representation: encryptionPublicKey)
      let key = try usedOnce.sharedSecretFromKeyAgreement(with: reader).hkdfDerivedSymmetricKey(
        using: SHA256.self, salt: questionKey.bytes,
        sharedInfo: Data(ofLines: [ReaderOfAnAnswer.nameOfAnAnswer, approval, digest]),
        outputByteCount: AccountKey.countOfBytes)
      let layout = try Layout(key: key, bound: Data()).sealing(plaintext)
      return layout.prefix(1) + usedOnce.publicKey.x963Representation + layout.dropFirst()
    } catch {
      throw .notSealed(error)
    }
  }
}
