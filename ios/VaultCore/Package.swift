// swift-tools-version: 6.2
import PackageDescription

let settings: [SwiftSetting] = [
  .strictMemorySafety(),
  .defaultIsolation(MainActor.self),
]

let package = Package(
  name: "VaultCore",
  platforms: [.iOS("27.0"), .macOS(.v15)],
  products: [.library(name: "VaultCore", targets: ["VaultCore"])],
  targets: [
    .target(name: "VaultCore", swiftSettings: settings),
    .executableTarget(
      name: "ExamplesOfTheAccount", dependencies: ["VaultCore"], swiftSettings: settings),
    .testTarget(
      name: "VaultCoreTests", dependencies: ["VaultCore", "ExamplesOfTheAccount"],
      swiftSettings: settings),
  ],
  swiftLanguageModes: [.v6]
)
