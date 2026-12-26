import CryptoKit
import Foundation

public enum QuestionFailure: Error {
  case notOpened(LayoutFailure)
  case notAQuestion(any Error)
  case unfit
}

public struct AskedKey: Decodable, Hashable {
  private enum Field: CodingKey {
    case name
    case environment
  }

  public let name: String
  public let environment: String?

  public init(name: String, environment: String?) {
    self.name = name
    self.environment = environment
  }

  public init(from decoder: any Decoder) throws(DecodingError) {
    do {
      let fields = try decoder.container(keyedBy: Field.self)
      name = try fields.decode(String.self, forKey: .name)
      environment = try fields.decode(String?.self, forKey: .environment)
    } catch {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no key", underlyingError: error))
    }
  }
}

public struct Question: Equatable {
  public enum Asked: Equatable {
    case run(program: String, keys: [AskedKey], minutes: MinutesOfARun)
    case login(page: Site, minutes: Int)
  }

  public struct MinutesOfARun: Equatable {
    public let ofAKey: Int
    public let ofAnAskedKey: Int

    public init(ofAKey: Int, ofAnAskedKey: Int) {
      self.ofAKey = ofAKey
      self.ofAnAskedKey = ofAnAskedKey
    }
  }

  public let askedAt: Date
  public let asked: Asked
}

public struct AskingDevice {
  public let person: String
  public let id: String

  public init(person: String, id: String) {
    self.person = person
    self.id = id
  }
}

public struct QuestionKey: Equatable {
  private static let nameOfTheKey = "pleand-vault/account/question/v1"
  private static let nameOfAQuestion = "pleand-vault/approval/question/v1"

  public let bytes: Data

  public init(of publicKeys: PublicKeys, in accountKey: AccountKey) {
    bytes = accountKey.bytesDerived(
      under: Data(QuestionKey.nameOfTheKey.utf8) + publicKeys.joined)
  }

  public func question(
    sealedAs sealed: Data, by device: AskingDevice
  ) throws(QuestionFailure) -> Question {
    let lines = [QuestionKey.nameOfAQuestion, device.person, device.id]
    let layout = Layout(key: SymmetricKey(data: bytes), bound: Data(ofLines: lines))
    let plaintext: Data
    do {
      plaintext = try layout.opening(sealed)
    } catch {
      throw .notOpened(error)
    }
    let question: Question?
    do {
      let names = try JSONDecoder().decode(NamesOfTheFields.self, from: plaintext).names
      question = try JSONDecoder().decode(FieldsOfAQuestion.self, from: plaintext)
        .question(ofFieldsNamed: names)
    } catch {
      throw .notAQuestion(error)
    }
    guard let question else {
      throw .unfit
    }
    return question
  }
}

private struct NamesOfTheFields: Decodable {
  private struct Name: CodingKey {
    let stringValue: String
    let intValue: Int? = nil

    init(stringValue: String) {
      self.stringValue = stringValue
    }

    init?(intValue: Int) {
      nil
    }
  }

  let names: Set<String>

  init(from decoder: any Decoder) throws(DecodingError) {
    do {
      names = Set(try decoder.container(keyedBy: Name.self).allKeys.map(\.stringValue))
    } catch {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no object", underlyingError: error)
      )
    }
  }
}

private struct FieldsOfAQuestion: Decodable {
  private static let ofALogin: Set = ["nonce", "askedAt", "kind", "page", "minutes"]
  private static let bytesOfANonce = 16
  private static let minutesOfAKey = 1...1440
  private static let minutesOfAnAskedKey = 1...480

  let nonce: Base64Url
  let askedAt: String
  let kind: String?
  let program: String?
  let keyMinutes: Int?
  let askedMinutes: Int?
  let keys: [AskedKey]?
  let page: String?
  let minutes: Int?

  func question(ofFieldsNamed names: Set<String>) -> Question? {
    guard nonce.bytes.count == FieldsOfAQuestion.bytesOfANonce,
      let askedAt = Date(writtenInISO8601: askedAt),
      let asked = names.contains("kind") ? login(ofFieldsNamed: names) : run
    else {
      return nil
    }
    return Question(askedAt: askedAt, asked: asked)
  }

  private var run: Question.Asked? {
    guard let program, let keys, !keys.isEmpty,
      let keyMinutes, FieldsOfAQuestion.minutesOfAKey.contains(keyMinutes),
      let askedMinutes, FieldsOfAQuestion.minutesOfAnAskedKey.contains(askedMinutes)
    else {
      return nil
    }
    return .run(
      program: program, keys: keys,
      minutes: .init(ofAKey: keyMinutes, ofAnAskedKey: askedMinutes))
  }

  private func login(ofFieldsNamed names: Set<String>) -> Question.Asked? {
    guard names == FieldsOfAQuestion.ofALogin, kind == "login",
      let page, let site = Site(originAsABrowserWritesIt: page),
      let minutes, FieldsOfAQuestion.minutesOfAKey.contains(minutes)
    else {
      return nil
    }
    return .login(page: site, minutes: minutes)
  }
}

extension Date {
  init?(writtenInISO8601 text: String) {
    for hasAFraction in [false, true] {
      do {
        self = try Date.ISO8601FormatStyle(includingFractionalSeconds: hasAFraction).parse(text)
        return
      } catch {
        continue
      }
    }
    return nil
  }
}
