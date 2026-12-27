import Foundation

public struct Base64Url: Codable, Equatable {
  public let bytes: Data

  public init(_ bytes: Data) {
    self.bytes = bytes
  }

  public init?(text: String) {
    guard text.utf8.allSatisfy(Base64Url.isALetter), text.utf8.count % 4 != 1 else {
      return nil
    }
    let letters = text.replacing("-", with: "+").replacing("_", with: "/")
    let padding = String(repeating: "=", count: (4 - letters.utf8.count % 4) % 4)
    guard let bytes = Data(base64Encoded: letters + padding) else {
      return nil
    }
    self.bytes = bytes
  }

  public init(from decoder: any Decoder) throws(DecodingError) {
    let text: String
    do {
      text = try decoder.singleValueContainer().decode(String.self)
    } catch {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "no text", underlyingError: error))
    }
    guard let read = Base64Url(text: text) else {
      throw .dataCorrupted(
        .init(codingPath: decoder.codingPath, debugDescription: "not base64url"))
    }
    self = read
  }

  public var text: String {
    bytes.base64EncodedString()
      .replacing("+", with: "-")
      .replacing("/", with: "_")
      .replacing("=", with: "")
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

  private static func isALetter(_ byte: UInt8) -> Bool {
    switch byte {
    case UInt8(ascii: "a")...UInt8(ascii: "z"), UInt8(ascii: "A")...UInt8(ascii: "Z"),
      UInt8(ascii: "0")...UInt8(ascii: "9"), UInt8(ascii: "-"), UInt8(ascii: "_"):
      true
    default:
      false
    }
  }
}
