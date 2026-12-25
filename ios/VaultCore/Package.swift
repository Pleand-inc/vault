// swift-tools-version: 6.2
import PackageDescription

let settings: [SwiftSetting] = [
  .strictMemorySafety(),
  .treatAllWarnings(as: .error),
  .defaultIsolation(MainActor.self),
]

let package = Package(
  name: "VaultCore",
  platforms: [.iOS(.v18), .macOS(.v15)],
  products: [.library(name: "VaultCore", targets: ["VaultCore"])],
  targets: [
    .target(name: "VaultCore", swiftSettings: settings),
    .testTarget(name: "VaultCoreTests", dependencies: ["VaultCore"], swiftSettings: settings),
  ],
  swiftLanguageModes: [.v6]
)
