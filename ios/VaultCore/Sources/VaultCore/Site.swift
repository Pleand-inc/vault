import Foundation

public struct Site: Equatable {
  enum Scheme: String {
    case https
    case http

    var portThatIsNotWritten: Int {
      switch self {
      case .https: 443
      case .http: 80
      }
    }
  }

  private static let hostsOfThisComputer: Set = ["localhost", "127.0.0.1", "[::1]"]

  let scheme: Scheme
  let host: String
  let port: Int?

  init?(address: String) {
    guard let parts = URLComponents(string: address) else {
      return nil
    }
    self.init(of: parts)
  }

  init?(of parts: URLComponents) {
    guard let scheme = Scheme(rawValue: (parts.scheme ?? "").lowercased()),
      let host = parts.encodedHost?.lowercased(),
      host.wholeMatch(of: /[a-z0-9._\-]+|\[[0-9a-f:.]+\]/) != nil
    else {
      return nil
    }
    self.scheme = scheme
    self.host = host
    port = parts.port == scheme.portThatIsNotWritten ? nil : parts.port
  }

  init?(originAsABrowserWritesIt text: String) {
    guard let site = Site(address: text), site.origin == text else {
      return nil
    }
    self = site
  }

  var origin: String {
    "\(scheme.rawValue)://\(hostAndPort)"
  }

  var label: String {
    switch scheme {
    case .https: hostAndPort
    case .http: origin
    }
  }

  func isFilledFrom(_ login: Site) -> Bool {
    isSafeToFill && login.scheme == scheme && login.port == port
      && (login.host == host || host.hasSuffix(".\(login.host)"))
  }

  private var hostAndPort: String {
    guard let port else {
      return host
    }
    return "\(host):\(port)"
  }

  private var isSafeToFill: Bool {
    switch scheme {
    case .https: true
    case .http: Site.hostsOfThisComputer.contains(host)
    }
  }
}
