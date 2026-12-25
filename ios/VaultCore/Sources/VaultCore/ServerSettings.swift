import Foundation

public struct ServerAddress: Codable, Equatable {
  private static let hostWithoutEncryption = "127.0.0.1"

  public let text: String

  public init?(typed: String) {
    let trimmed = typed.trimmingCharacters(in: .whitespacesAndNewlines)
    let startsWithAScheme = trimmed.prefixMatch(of: /[A-Za-z][A-Za-z0-9+.\-]*:\/\//) != nil
    guard
      let parts = URLComponents(string: startsWithAScheme ? trimmed : "https://\(trimmed)"),
      parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
      ["", "/"].contains(parts.path),
      let site = Site(of: parts),
      site.scheme == .https || site.host == ServerAddress.hostWithoutEncryption
    else {
      return nil
    }
    text = site.origin
  }

  public init(from decoder: any Decoder) throws(DecodingError) {
    let written: String
    do {
      written = try decoder.singleValueContainer().decode(String.self)
    } catch {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no text", underlyingError: error))
    }
    guard let address = ServerAddress(typed: written), address.text == written else {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no address of a server"))
    }
    self = address
  }

  public func encode(to encoder: any Encoder) throws(EncodingError) {
    do {
      var container = encoder.singleValueContainer()
      try container.encode(text)
    } catch {
      throw .invalidValue(
        self, .init(codingPath: encoder.codingPath, debugDescription: "", underlyingError: error))
    }
  }
}

public struct ServerSettings: Decodable, Equatable {
  private struct Name: Decodable {
    static let mostCharacters = 64

    let text: String

    init(from decoder: any Decoder) throws(DecodingError) {
      do {
        text = try decoder.singleValueContainer().decode(String.self)
      } catch {
        throw .dataCorrupted(
          .init(codingPath: decoder.codingPath, debugDescription: "no text", underlyingError: error)
        )
      }
      let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
      let scalars = text.unicodeScalars
      guard !text.isEmpty, scalars.count <= Name.mostCharacters, trimmed == text,
        !scalars.contains(where: Name.hasNoShape)
      else {
        throw .dataCorrupted(
          .init(codingPath: decoder.codingPath, debugDescription: "no name of a server"))
      }
    }

    private static func hasNoShape(_ scalar: Unicode.Scalar) -> Bool {
      switch scalar.properties.generalCategory {
      case .control, .format, .lineSeparator, .paragraphSeparator: true
      default: false
      }
    }
  }

  private struct Domain: Decodable {
    let text: String

    init(from decoder: any Decoder) throws(DecodingError) {
      do {
        text = try decoder.singleValueContainer().decode(String.self)
      } catch {
        throw .dataCorrupted(
          .init(codingPath: decoder.codingPath, debugDescription: "no text", underlyingError: error)
        )
      }
      let form = /(?:[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?\.)*[a-z](?:[a-z0-9\-]*[a-z0-9])?/
      guard text.wholeMatch(of: form) != nil else {
        throw .dataCorrupted(
          .init(codingPath: decoder.codingPath, debugDescription: "no name of a domain"))
      }
    }
  }

  private enum Field: CodingKey {
    case address
    case name
    case mailDomain
    case passkeyDomain
  }

  public let address: ServerAddress
  public let name: String
  public let mailDomain: String
  let passkeyDomain: String

  public init(from decoder: any Decoder) throws(DecodingError) {
    do {
      let fields = try decoder.container(keyedBy: Field.self)
      address = try fields.decode(ServerAddress.self, forKey: .address)
      name = try fields.decode(Name.self, forKey: .name).text
      mailDomain = try fields.decode(Domain.self, forKey: .mailDomain).text
      passkeyDomain = try fields.decode(Domain.self, forKey: .passkeyDomain).text
    } catch {
      throw .dataCorrupted(
        .init(
          codingPath: decoder.codingPath, debugDescription: "no settings", underlyingError: error))
    }
  }
}
