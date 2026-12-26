import SwiftUI
import VaultCore

struct ScreenOfTheApp: View {
  private static let timeBetweenTwoLooks = Duration.seconds(5)
  private static let timeWithoutATouch = Duration.seconds(5 * 60)

  private let phone: ThisPhone
  private let way: WayOfTheNetwork
  @State private var app: VaultApp
  @Environment(\.scenePhase) private var phase

  init(phone: ThisPhone, way: WayOfTheNetwork) {
    self.phone = phone
    self.way = way
    _app = State(initialValue: VaultApp(on: phone))
  }

  var body: some View {
    StageOfTheApp(app: $app)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .foregroundStyle(.words)
      .background {
        Color.page.ignoresSafeArea()
      }
      .overlay(alignment: .top) {
        Color.clear
          .frame(height: 0)
          .background(.page, ignoresSafeAreaEdges: .top)
      }
      .overlay {
        if phase != .active {
          Color.page.ignoresSafeArea()
        }
      }
      .background {
        ForEach(app.pressesUnderWay) { press in
          Color.clear.task {
            await finish(press)
          }
        }
      }
      .task(id: phase) {
        follow(phase)
      }
      .task(id: app.opening?.id) {
        await finishTheOpening()
      }
      .task(id: app.errand?.id) {
        await finishTheErrand()
      }
      .task(id: app.account?.id) {
        await lookForApprovals()
      }
      .task(id: app.touches) {
        await lockWithoutATouch(since: app.touches)
      }
  }

  private func follow(_ phase: ScenePhase) {
    switch phase {
    case .active: app.comeToTheFront()
    case .background: app.leaveTheScreen()
    case .inactive: return
    @unknown default: return
    }
  }

  private func finishTheOpening() async {
    if let opening = app.opening {
      app.take(await opening.outcome(on: phone, by: way))
    }
  }

  private func finishTheErrand() async {
    if let errand = app.errand {
      let device = ThisDevice(name: UIDevice.current.model, way: way, keys: phone)
      app.take(await errand.finding(by: device))
    }
  }

  private func lookForApprovals() async {
    while !Task.isCancelled, let account = app.account, let address = app.address {
      app.take(await account.nextLook.looked(at: Server(address: address, way: way)))
      do {
        try await Task.sleep(for: ScreenOfTheApp.timeBetweenTwoLooks)
      } catch {
        return
      }
    }
  }

  private func finish(_ press: PressUnderWay) async {
    guard let address = app.address else {
      return
    }
    let timeInTheBackground = UIApplication.shared.beginBackgroundTask()
    app.take(await press.outcome(from: Server(address: address, way: way)))
    UIApplication.shared.endBackgroundTask(timeInTheBackground)
  }

  private func lockWithoutATouch(since touch: Int) async {
    do {
      try await Task.sleep(for: ScreenOfTheApp.timeWithoutATouch)
      app.lockWithoutATouch(since: touch)
    } catch {
      return
    }
  }
}
