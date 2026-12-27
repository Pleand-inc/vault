import SwiftUI
import VaultCore

@main
struct AppOfThePhone: App {
  private let phone = ThisPhone()
  private let way = WayOfTheNetwork()

  var body: some Scene {
    WindowGroup {
      ScreenOfTheApp(phone: phone, way: way)
    }
  }
}
