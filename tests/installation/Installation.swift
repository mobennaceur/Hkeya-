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
  /// La sortie prévue, sur l'accueil : la preuve que HKEYA a gardé ce que la personne a préparé.
  var next: XCUIElement { button(web, "Ta prochaine sortie") }
  /// Ouvre la sortie prévue et lit son déroulé.
  func readPlan(_ tag: String) {
    XCTAssertTrue(tap(web, next, 60), "pas de prochaine sortie : \(texts(web))")
    let leaves = web.webViews.staticTexts["Départ de Tunis"].firstMatch
    XCTAssertTrue(leaves.waitForExistence(timeout: 30), "le déroulé ne vient pas : \(texts(web))")
    rest(2)
    shot("sortie-\(tag)")
    say("\(tag) : la sortie s'ouvre avec son déroulé")
  }
  /// Ce que fait ce téléphone d'un fichier de calendrier. Selon la version d'iOS, il ouvre la fiche ou demande quoi en faire :
  /// l'essai le montre en photo et ne juge pas.
  func tryCalendar() {
    guard tap(web, button(web, "Mettre au calendrier"), 20), tap(web, button(web, "Celui du téléphone"), 20) else {
      return say("le calendrier ne se propose pas : \(texts(web))")
    }
    rest(6)
    shot("calendrier")
    let front = [web, safari, XCUIApplication(bundleIdentifier: "com.apple.mobilecal")].first { $0.state == .runningForeground }
    say("calendrier : premier plan \(front?.label ?? "inconnu"), boutons \(front.map { $0.buttons.allElementsBoundByIndex.prefix(12).map(\.label).joined(separator: ", ") } ?? "")")
  }

  /// Écrit la note d'une sortie avec le clavier du téléphone : le champ reste visible au-dessus de lui, puis la page reprend sa place.
  func typeNote() {
    let field = web.webViews.textViews.firstMatch
    let back = button(web, "Retour")
    let before = place(back)?.minY ?? -1
    for _ in 0..<8 where !(place(field).map { $0.maxY < web.frame.height * 0.86 } ?? false) { web.swipeUp(velocity: .slow) }
    rest(1)
    shot("note")
    XCTAssertTrue(tap(web, field), "pas de champ pour la note : \(texts(web))")
    let keyboard = web.keyboards.firstMatch
    XCTAssertTrue(keyboard.waitForExistence(timeout: 20), "le clavier ne vient pas")
    rest(1)
    shot("note-clavier")
    field.typeText("Code 4512")
    rest(2)
    shot("note-ecrite")
    let (spot, floor) = (field.frame, keyboard.frame.minY)
    say("note : champ de \(Int(spot.minY)) à \(Int(spot.maxY)), clavier à \(Int(floor)), retour à \(Int(place(back)?.minY ?? -1))")
    XCTAssertTrue(spot.minY > 40 && spot.minY + 40 < floor, "le clavier cache la note")
    // Toucher la page à côté du champ referme le clavier.
    web.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: spot.midX, dy: max(spot.minY - 24, 90))).tap()
    rest(2)
    shot("note-fermee")
    say("clavier \(keyboard.exists ? "encore là" : "refermé"), retour de \(Int(before)) à \(Int(place(back)?.minY ?? -1))")
    XCTAssertEqual(place(back)?.minY ?? -1, before, accuracy: 3, "la page ne reprend pas sa place")
  }

  // MARK: Essais

  func testClavier() throws {
    continueAfterFailure = true
    guard let add = follow() else { return }
    add.tap()
    rest(4)
    XCTAssertTrue(openIcon(), "pas d'icône HKEYA sur l'écran d'accueil")
    XCTAssertTrue(button(web, "Trouver une sortie").waitForExistence(timeout: 90), "la version installée ne s'ouvre pas")
    tap(web, button(web, "Trouver une sortie"))
    tap(web, button(web, "Continuer"))
    tap(web, button(web, "Voir mes idées"))
    let idea = button(web, "Propose-moi une journée")
    XCTAssertTrue(idea.waitForExistence(timeout: 40), "l'accueil ne vient pas : \(texts(web))")
    for _ in 0..<4 where !tap(web, idea, 3) { web.swipeUp(velocity: .slow) }
    XCTAssertTrue(tap(web, button(web, "Créer la sortie"), 30), "pas de sortie à créer : \(texts(web))")
    XCTAssertTrue(web.webViews.staticTexts["Départ de Tunis"].firstMatch.waitForExistence(timeout: 30), "la sortie ne s'ouvre pas")
    rest(3)
    typeNote()
  }

  /// Du lien à l'icône, puis une sortie organisée dans la version installée.
  func testInstaller() throws {
    continueAfterFailure = true
    guard let add = follow() else { return }
    add.tap()
    rest(4)
    shot("ecran-d-accueil")
    XCTAssertTrue(openIcon(), "pas d'icône HKEYA sur l'écran d'accueil")
    XCTAssertTrue(button(web, "Trouver une sortie").waitForExistence(timeout: 90), "la version installée ne s'ouvre pas")
    rest(1)
    shot("installee")
    XCTAssertFalse(button(web, "Installer HKEYA").exists, "la version installée propose encore de s'installer")
    say("ouverte depuis son icône, cadre \(web.webViews.firstMatch.frame), écran \(web.frame)")

    tap(web, button(web, "Trouver une sortie"))
    tap(web, button(web, "Continuer"))
    tap(web, button(web, "Voir mes idées"))
    let idea = button(web, "Propose-moi une journée")
    XCTAssertTrue(idea.waitForExistence(timeout: 40), "l'accueil ne vient pas : \(texts(web))")
    rest(2)
    shot("accueil")
    // La proposition est un peu plus bas que le premier écran.
    for _ in 0..<4 where !tap(web, idea, 3) { web.swipeUp(velocity: .slow) }
    XCTAssertTrue(tap(web, button(web, "Créer la sortie"), 30), "pas de sortie à créer : \(texts(web))")
    XCTAssertTrue(web.webViews.staticTexts["Départ de Tunis"].firstMatch.waitForExistence(timeout: 30), "la sortie ne s'ouvre pas")
    rest(2)
    shot("sortie")

    // Fermée puis rouverte, elle retrouve la sortie. Ses réglages disent quand elle s'ouvrira sans réseau.
    var ready = false
    for opening in 2...4 where !ready {
      close()
      XCTAssertTrue(openIcon(), "l'icône ne rouvre pas HKEYA")
      XCTAssertTrue(next.waitForExistence(timeout: 60), "elle ne retrouve pas la sortie : \(texts(web))")
      if opening == 2 { shot("retrouvee") }
      XCTAssertTrue(tap(web, tab("Carnet"), 60), "pas de carnet : \(texts(web))")
      XCTAssertTrue(tap(web, button(web, "Réglages"), 30), "pas de réglages")
      ready = web.webViews.staticTexts["Prête"].firstMatch.waitForExistence(timeout: 40)
      shot("reglages-\(opening)")
      say("ouverture \(opening) : usage sans réseau \(ready ? "prêt" : "pas encore prêt")")
    }
    XCTAssertTrue(ready, "l'usage sans réseau n'est jamais prêt : \(texts(web))")
    // Une machine lente fige parfois tout l'écran du téléphone à l'ouverture, heure comprise. Une personne fermerait et rouvrirait.
    for attempt in 1...2 {
      close()
      XCTAssertTrue(openIcon(), "l'icône ne rouvre pas HKEYA")
      if next.waitForExistence(timeout: 60) { break }
      shot("figee-\(attempt)")
      say("ouverture sans contenu, essai \(attempt) : \(texts(web))")
    }
    readPlan("en-ligne")
    tryCalendar()
    close()
  }

  /// La même version, le serveur arrêté : elle s'ouvre depuis son icône et montre la sortie prévue.
  /// iOS oublie parfois, en ouvrant, qu'il garde la page. On fait alors ce que ferait une personne : fermer, puis rouvrir.
  func testSansReseau() throws {
    continueAfterFailure = true
    for attempt in 1...4 {
      XCTAssertTrue(openIcon(), "pas d'icône HKEYA")
      let opened = next.waitForExistence(timeout: 40)
      shot("sans-reseau-\(attempt)")
      say("sans réseau, ouverture \(attempt) : \(opened ? "réussie" : texts(web))")
      if opened { return readPlan("sans-reseau") }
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
