import XCTest

/// Ce que fait une personne : ouvrir la page dans Safari, suivre les étapes que la page montre, puis se servir de HKEYA depuis son icône.
/// Les mots des menus ne sont pas écrits ici : l'essai lit ceux que la page affiche entre guillemets, et les cherche sur le téléphone.
final class Installation: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  /// Une page installée sur l'écran d'accueil tourne dans cette application du système.
  let web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let page = ProcessInfo.processInfo.environment["PAGE"] ?? "https://mobennaceur.github.io/Hkeya-/"
  let language = ProcessInfo.processInfo.environment["PHONE_LANGUAGE"] ?? "en"
  var count = 0

  // MARK: Outils

  func shot(_ name: String) {
    count += 1
    let picture = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    picture.name = String(format: "%02d-%@", count, name)
    picture.lifetime = .keepAlways
    add(picture)
  }
  func say(_ text: String) { print("HKEYA \(text)") }
  /// Une machine chargée ne rend pas toujours la photo demandée. Il manque alors une photo, pas un résultat.
  override func record(_ issue: XCTIssue) {
    if issue.compactDescription.contains("Failed to get screenshot") { return say("une photo manque") }
    super.record(issue)
  }
  func rest(_ seconds: Double) { Thread.sleep(forTimeInterval: seconds) }
  /// Au moins trois regards : sur une machine chargée, un seul peut prendre une minute.
  func within(_ seconds: Double, _ test: () -> Bool) -> Bool {
    let end = Date().addingTimeInterval(seconds)
    var looks = 0
    repeat {
      if test() { return true }
      looks += 1
      rest(0.4)
    } while Date() < end || looks < 3
    return false
  }
  /// Où se trouve un élément, ou rien. Une page peut se redessiner à cet instant : l'élément disparu n'est pas une panne.
  func place(_ element: XCUIElement) -> CGRect? {
    guard let seen = try? element.snapshot(), seen.frame.width > 1, seen.frame.height > 1 else { return nil }
    return seen.frame
  }
  /// Appuie au milieu d'un élément dès qu'il est à l'écran.
  @discardableResult func tap(_ app: XCUIApplication, _ element: XCUIElement, _ seconds: Double = 20) -> Bool {
    var spot: CGPoint?
    _ = within(seconds) {
      // Le cadre se relit à chaque regard : pendant qu'une application s'ouvre, le sien n'est pas encore celui de l'écran.
      guard let frame = place(element), app.frame.contains(CGPoint(x: frame.midX, y: frame.midY)) else { return false }
      spot = CGPoint(x: frame.midX, y: frame.midY)
      return true
    }
    guard let spot else { return false }
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: spot.x, dy: spot.y)).tap()
    return true
  }
  func button(_ app: XCUIApplication, _ start: String) -> XCUIElement {
    app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", start)).firstMatch
  }
  /// Un onglet de la barre du bas.
  func tab(_ name: String) -> XCUIElement {
    web.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", name)).firstMatch
  }
  func texts(_ app: XCUIApplication) -> String {
    String(app.webViews.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " | ").prefix(600))
  }

  // MARK: Safari

  /// Les trois points à côté de l'adresse. Leur nom change avec la langue : on les reconnaît à leur place, dernier bouton rond du bas.
  func dots() -> XCUICoordinate? {
    var round: [CGRect] = []
    let height = safari.frame.height
    func look(_ element: XCUIElementSnapshot) {
      // Les boutons de la page ne sont pas ceux de Safari.
      if element.elementType == .webView { return }
      let f = element.frame
      if element.elementType == .button, f.midY > height - 100, f.midY < height - 20, 38...66 ~= f.width, 38...66 ~= f.height {
        round.append(f)
      }
      element.children.forEach(look)
    }
    _ = within(20) {
      round = []
      if let seen = try? safari.snapshot() { look(seen) }
      return !round.isEmpty
    }
    round.sort { $0.minX < $1.minX }
    guard let last = language == "ar" ? round.first : round.last else { return nil }
    return safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: last.midX, dy: last.midY))
  }
  /// Safari montre parfois une astuce par-dessus ses boutons.
  func closeTip() {
    let close = safari.descendants(matching: .any).matching(NSPredicate(format: "identifier == %@", "xmark.circle.fill")).firstMatch
    guard close.waitForExistence(timeout: 4), close.isHittable else { return }
    close.tap()
    rest(1)
  }
  /// Les mots entre guillemets, dans la feuille « Installer HKEYA ».
  func quoted() -> [String] {
    let all = safari.webViews.staticTexts.allElementsBoundByIndex.map(\.label).joined(separator: " ")
    let marks = try! NSRegularExpression(pattern: "«\\s*([^«»]+?)\\s*»")
    return marks.matches(in: all, range: NSRange(all.startIndex..., in: all)).map { String(all[Range($0.range(at: 1), in: all)!]) }
  }
  /// Ouvre la page, sa feuille d'installation, et suit les étapes jusqu'au dernier bouton.
  func follow() -> XCUIElement? {
    // La langue de l'application suit celle du téléphone au premier lancement, puis le choix de la personne.
    let open = safari.webViews.buttons.matching(
      NSPredicate(format: "label BEGINSWITH %@ OR label BEGINSWITH %@", "Installer HKEYA", "تثبيت التطبيق")
    ).firstMatch
    for attempt in 1...3 {
      safari.launch()
      safari.open(URL(string: page)!)
      guard open.waitForExistence(timeout: 150) else {
        shot("safari-\(attempt)-sans-bouton")
        say("la page ne propose pas l'installation : \(texts(safari))")
        safari.terminate()
        continue
      }
      rest(2)
      shot("safari")
      var words: [String] = []
      // L'astuce de Safari arrive parfois après coup et prend l'appui : on la ferme et on recommence, comme une personne.
      for _ in 1...3 where words.count < 3 {
        closeTip()
        tap(safari, open)
        _ = within(8) {
          words = quoted()
          return words.count >= 3
        }
      }
      shot("etapes")
      guard words.count >= 3 else {
        XCTFail("la feuille ne montre pas les étapes : \(texts(safari))")
        return nil
      }
      say("mots affichés : \(words.prefix(3).joined(separator: ", "))")
      if let add = menus(words) { return add }
      shot("arret-\(attempt)")
      safari.terminate()
      rest(3)
    }
    XCTFail("les étapes affichées ne mènent pas au bout")
    return nil
  }
  func menus(_ words: [String]) -> XCUIElement? {
    guard let dots = dots() else {
      say("pas de trois points")
      return nil
    }
    dots.tap()
    rest(1.5)
    shot("trois-points")
    let share = safari.buttons[words[0]].firstMatch
    guard share.waitForExistence(timeout: 10) else {
      say("pas de « \(words[0]) »")
      return nil
    }
    share.tap()
    rest(4)
    let row = safari.cells[words[1]].firstMatch
    _ = row.waitForExistence(timeout: 45)
    for _ in 0..<8 where !(row.exists && row.isHittable) {
      let from = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.8))
      from.press(forDuration: 0.05, thenDragTo: safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25)))
      rest(1.5)
    }
    shot("partager")
    guard row.exists && row.isHittable else {
      say("pas de « \(words[1]) »")
      return nil
    }
    row.tap()
    let add = safari.buttons[words[2]].firstMatch
    guard within(90, { add.exists && add.isEnabled }) else {
      say("pas de « \(words[2]) »")
      return nil
    }
    rest(1)
    shot("ajouter")
    return add
  }

  // MARK: L'icône

  func openIcon() -> Bool {
    let icon = home.icons["HKEYA"].firstMatch
    for attempt in 0..<6 {
      XCUIDevice.shared.press(.home)
      rest(1.5)
      if attempt > 1 {
        home.swipeLeft()
        rest(1.5)
      }
      if icon.exists && icon.isHittable {
        icon.tap()
        return web.wait(for: .runningForeground, timeout: 40)
      }
    }
    return false
  }
  /// Revient à l'écran d'accueil, laisse au téléphone le temps de ranger, puis ferme HKEYA comme il le ferait pour libérer de la mémoire.
  func close() {
    XCUIDevice.shared.press(.home)
    rest(6)
    web.terminate()
    rest(2)
  }
  /// L'autorisation du micro se demande une ou deux fois, par le téléphone puis par la page.
  func allowMicrophone() {
    for _ in 0..<4 {
      let asked = within(4) {
        for app in [home, web] {
          for name in ["Allow", "OK", "Autoriser"] where app.buttons[name].firstMatch.exists {
            app.buttons[name].firstMatch.tap()
            return true
          }
        }
        return false
      }
      if !asked { return }
      rest(1)
    }
  }
  /// Le bouton de l'histoire du jour : « Écouter », ou « Reprendre » quand elle est commencée.
  var play: XCUIElement {
    web.webViews.buttons.matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", "Écouter", "Reprendre")).firstMatch
  }
  /// Lance l'histoire du jour et vérifie que le son avance.
  func listen(_ tag: String) {
    XCTAssertTrue(tap(web, play, 60), "pas de bouton « Écouter » : \(texts(web))")
    XCTAssertTrue(tap(web, button(web, "Ouvrir le lecteur"), 30), "le lecteur ne vient pas")
    let position = web.webViews.sliders["Position dans l’histoire"].firstMatch
    XCTAssertTrue(position.waitForExistence(timeout: 20), "pas de curseur")
    func seconds() -> Int { Int((position.value as? String ?? "").prefix { $0.isNumber }) ?? 0 }
    // Une machine chargée met parfois plusieurs secondes à ouvrir sa sortie audio.
    let (first, asked) = (seconds(), Date())
    let starts = within(60) { seconds() > first }
    let delay = Int(Date().timeIntervalSince(asked))
    rest(6)
    let last = seconds()
    shot("lecteur-\(tag)")
    say("\(tag) : le son part en \(delay) s et passe de \(first) à \(last) s")
    XCTAssertTrue(starts && last >= first + 4, "le son n'avance pas")
    tap(web, button(web, "Mettre en pause"), 5)
    tap(web, button(web, "Fermer"), 10)
  }

  // MARK: Essais

  /// Du lien à l'icône, puis une écoute et un récit dans la version installée.
  func testInstaller() throws {
    continueAfterFailure = true
    guard let add = follow() else { return }
    add.tap()
    rest(4)
    shot("ecran-d-accueil")
    XCTAssertTrue(openIcon(), "pas d'icône HKEYA sur l'écran d'accueil")
    XCTAssertTrue(button(web, "Continuer").waitForExistence(timeout: 90), "la version installée ne s'ouvre pas")
    rest(1)
    shot("installee")
    XCTAssertFalse(button(web, "Installer HKEYA").exists, "la version installée propose encore de s'installer")
    say("ouverte depuis son icône, cadre \(web.webViews.firstMatch.frame), écran \(web.frame)")

    tap(web, button(web, "Continuer"))
    tap(web, button(web, "Passer"))
    tap(web, button(web, "Commencer à écouter"))
    XCTAssertTrue(play.waitForExistence(timeout: 40), "l'accueil ne vient pas : \(texts(web))")
    rest(1)
    shot("accueil")
    listen("en ligne")

    tap(web, tab("Raconter"))
    XCTAssertTrue(tap(web, button(web, "Commencer l’enregistrement"), 30), "pas de porte pour enregistrer : \(texts(web))")
    allowMicrophone()
    if button(web, "Terminer").waitForExistence(timeout: 20) {
      rest(5)
      shot("on-t-ecoute")
      tap(web, button(web, "Terminer"))
      let title = web.webViews.textFields["Titre"].firstMatch
      XCTAssertTrue(title.waitForExistence(timeout: 30), "la prise ne mène pas à la publication : \(texts(web))")
      shot("publier")
      say("une prise de voix est gardée")
    } else {
      shot("micro")
      say("le micro ne s'ouvre pas sur ce téléphone simulé : \(texts(web))")
    }

    // Fermée puis rouverte, elle retrouve la personne. Ses paramètres disent quand elle s'ouvrira et s'écoutera sans réseau.
    var ready = false
    for opening in 2...4 where !ready {
      close()
      XCTAssertTrue(openIcon(), "l'icône ne rouvre pas HKEYA")
      XCTAssertTrue(tap(web, tab("Profil"), 60), "elle ne se rouvre pas sur l'accueil : \(texts(web))")
      XCTAssertTrue(tap(web, button(web, "Paramètres"), 30), "pas de paramètres")
      ready = web.webViews.staticTexts["Prête"].firstMatch.waitForExistence(timeout: 40)
      shot("parametres-\(opening)")
      say("ouverture \(opening) : écoute sans réseau \(ready ? "prête" : "pas encore prête")")
    }
    XCTAssertTrue(ready, "l'écoute sans réseau n'est jamais prête : \(texts(web))")
    close()
  }

  /// La même version, le serveur arrêté : elle s'ouvre depuis son icône, se souvient de la personne, et la voix se lit.
  /// iOS oublie parfois, en ouvrant, qu'il garde la page. On fait alors ce que ferait une personne : fermer, puis rouvrir.
  func testSansReseau() throws {
    continueAfterFailure = true
    for attempt in 1...4 {
      XCTAssertTrue(openIcon(), "pas d'icône HKEYA")
      let opened = play.waitForExistence(timeout: 40)
      shot("sans-reseau-\(attempt)")
      say("sans réseau, ouverture \(attempt) : \(opened ? "réussie" : texts(web))")
      if opened { return listen("sans réseau") }
      close()
    }
    XCTFail("elle ne s'ouvre pas sans réseau")
    // Pour situer la panne : Safari garde sa propre copie de la page.
    safari.launch()
    safari.open(URL(string: page)!)
    let kept = button(safari, "Installer HKEYA").waitForExistence(timeout: 60)
    shot("sans-reseau-safari")
    say("dans Safari, sans réseau : \(kept ? "elle s'ouvre" : texts(safari))")
  }

  /// Les mots de la feuille, comparés aux menus du même téléphone dans une autre langue.
  func testMots() throws {
    continueAfterFailure = false
    XCTAssertNotNil(follow())
  }
}
