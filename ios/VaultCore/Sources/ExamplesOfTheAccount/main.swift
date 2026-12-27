import Foundation

guard let path = CommandLine.arguments.dropFirst().first else {
  print("사용법: swift run ExamplesOfTheAccount <test-vectors/account.json 의 경로>")
  exit(2)
}

do {
  let file = URL(filePath: path)
  var examples = try JSONDecoder().decode(Examples.self, from: Data(contentsOf: file))
  examples.ofTheApp = try await MakerOfTheExamples(with: examples.ofTheExtension).examples()
  let encoder = JSONEncoder()
  encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
  try (encoder.encode(examples) + Data("\n".utf8)).write(to: file, options: .atomic)
  print("앱의 예시: \(path)")
} catch {
  print("예시를 쓰지 못했습니다: \(error)")
  exit(1)
}
