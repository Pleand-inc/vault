import Testing

@testable import VaultCore

struct SiteTests {
  @Test(arguments: [
    ("https://team.example", true),
    ("https://login.team.example", true),
    ("https://Login.Team.example:443/start?next=1", true),
    ("https://other.team.example", false),
    ("https://team.example:8443", false),
    ("http://team.example", false),
    ("https://am.example", false),
    ("ftp://team.example", false),
  ])
  func aLoginFitsThePageOfItsHostAndOfOneUnderIt(address: String, fits: Bool) throws {
    let page = try #require(Site(address: "https://login.team.example"))
    #expect(Site(address: address).map(page.isFilledFrom) ?? false == fits)
  }

  @Test(arguments: [
    ("http://plain.example", false), ("http://localhost:3000", true),
    ("http://127.0.0.1:3000", true), ("http://[::1]:3000", true),
  ])
  func aPageWithoutEncryptionIsFilledOnThisComputerAlone(address: String, isFilled: Bool) throws {
    let page = try #require(Site(address: address))
    #expect(page.isFilledFrom(page) == isFilled)
  }

  @Test(arguments: [
    ("https://shop.example", "shop.example"),
    ("https://shop.example:8443", "shop.example:8443"),
    ("http://localhost:3000", "http://localhost:3000"),
    ("https://xn--shp-ted.example", "xn--shp-ted.example"),
  ])
  func anOriginOfABrowserIsReadAndToldByItsHost(origin: String, label: String) throws {
    #expect(try #require(Site(originAsABrowserWritesIt: origin)).label == label)
  }

  @Test(arguments: [
    ("https://쇼핑.example", "https://xn--hp4bo76a.example"),
    ("https://bücher.example", "https://xn--bcher-kva.example"),
  ])
  func aLoginFitsThePageOfAHostInTheLettersOfALanguage(address: String, origin: String) throws {
    let page = try #require(Site(originAsABrowserWritesIt: origin))
    #expect(page.isFilledFrom(try #require(Site(address: address))))
  }

  @Test(arguments: [
    "https://shop.example/admin", "https://shop.example/", "https://SHOP.example",
    "https://shop.example:443", "http://shop.example:80", "ftp://shop.example", "shop.example", "",
  ])
  func anotherTextIsNoOriginOfABrowser(text: String) {
    #expect(Site(originAsABrowserWritesIt: text) == nil)
  }
}
