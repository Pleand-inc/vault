import CryptoKit
import Foundation

public struct VersionOfAnEntry: Decodable, Equatable {
  public let id: String
  public let version: Int
  public let deleted: Bool

  public init(id: String, version: Int, deleted: Bool) {
    self.id = id
    self.version = version
    self.deleted = deleted
  }
}

enum EntryFailure: Error {
  case notRead(any Error)
}

public struct Entry: Equatable {
  struct Key: Equatable {
    let name: AskedKey
    let isAskedEachTime: Bool
    let url: String
    let scheme: SchemeOfAKey
    let username: String
    let password: String
  }

  struct Login: Equatable {
    let id: String
    let title: String
    let url: String
    let site: Site?
    let username: String
    let password: String

    var name: String {
      title.isEmpty ? site?.label ?? "" : title
    }
  }

  enum Content: Equatable {
    case key(Key)
    case login(Login)
    case other
  }

  enum SchemeOfAKey: String, Codable {
    case header = "x-api-key"
    case headerAndBearer = "apikey-and-bearer"
    case signature = "sigv4"
    case bearer
  }

  let id: String
  let content: Content
}

struct EntryKey {
  private static let nameOfTheLayout = "pleand-vault/entry/v1"

  private let key: SymmetricKey

  init(of accountKey: AccountKey) {
    key = accountKey.derived(.entries)
  }

  func entry(
    _ version: VersionOfAnEntry, sealedAs ciphertext: Data
  ) throws(EntryFailure) -> Entry {
    let lines = [
      EntryKey.nameOfTheLayout, version.id, String(version.version), version.deleted ? "1" : "0",
    ]
    do {
      let plaintext = try Layout(key: key, bound: Data(ofLines: lines)).opening(ciphertext)
      let fields = try JSONDecoder().decode(FieldsOfAnEntry.self, from: plaintext)
      return Entry(id: version.id, content: fields.content(of: version.id))
    } catch {
      throw .notRead(error)
    }
  }
}

private struct FieldsOfAnEntry: Decodable {
  enum Kind: String, Decodable {
    case key
  }

  struct TextOrAnotherValue: Decodable {
    let text: String?

    init(from decoder: any Decoder) {
      do {
        text = try decoder.singleValueContainer().decode(String.self)
      } catch {
        text = nil
      }
    }
  }

  let title: String?
  let url: String?
  let username: String?
  let password: String
  let kind: Kind?
  let scheme: Entry.SchemeOfAKey?
  let environment: TextOrAnotherValue?
  let level: TextOrAnotherValue?

  func content(of id: String) -> Entry.Content {
    switch kind {
    case .key:
      guard let key else {
        return .other
      }
      return .key(key)
    case nil:
      return .login(
        .init(
          id: id, title: title ?? "", url: url ?? "", site: Site(address: url ?? ""),
          username: username ?? "", password: password))
    }
  }

  private var key: Entry.Key? {
    guard let url, url.wholeMatch(of: /https:\/\/[A-Za-z0-9.:\-]+(\/[^?#]*)?/) != nil, let scheme,
      hasAnEnvironmentOfAKey, level == nil || level?.text == "asked"
    else {
      return nil
    }
    return .init(
      name: AskedKey(name: title ?? "", environment: environment?.text),
      isAskedEachTime: level != nil, url: url, scheme: scheme, username: username ?? "",
      password: password)
  }

  private var hasAnEnvironmentOfAKey: Bool {
    guard let environment else {
      return true
    }
    return environment.text?.wholeMatch(of: /[a-z0-9\-]{1,32}/) != nil
  }
}
