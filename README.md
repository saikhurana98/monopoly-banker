# MONOPOLY Banker

[Banker for iPhone](https://saikhurana98.github.io/monopoly-banker/iphone/) · [Open the app](https://saikhurana98.github.io/monopoly-banker/) · [Explore the design system](https://saikhurana98.github.io/monopoly-banker/design-system.html) · [Hasbro manual](https://instructions.hasbro.com/api/download/01612_en-us_monopoly-here-now-world-edition.pdf)

Independent, single-device cashier for the Here & Now World Edition. Two to six players share a banker phone. Start with $15M per player and collect $2M for passing GO. Payments range from $10K to $20M. K means thousands and M means millions.

## iPhone

Open [Banker for iPhone](https://saikhurana98.github.io/monopoly-banker/iphone/) in Safari. Choose Share → Add to Home Screen → Open as Web App → Add. Launch it while connected once and check Settings for offline readiness. Start your game inside the installed app. Safari, other devices and the installed app can have different saved games.

- In Cards, select **Show player QR cards** and print or screenshot the codes. Use **Scan player QR** to open an account or the scan icons in a transfer to select a player. Camera frames are processed locally. A code selects only a player in the current roster.
- For NFC, use Safari throughout the game. In Cards, select a player, then Apple Shortcuts NFC setup. Create a personal NFC automation for a compatible tag that opens the generated player link in the same Safari profile. This depends on iOS recognizing the tag. It does not provide Android-style continuous reading in the web app.
- For details, see [Apple’s web app instructions](https://support.apple.com/guide/iphone/iphea86e5236/ios) and [Shortcuts NFC triggers](https://support.apple.com/guide/shortcuts/apde31e9638b/ios).

The QR bundle uses jsQR and qrcode-generator. See [licenses](iphone/licenses.txt).

## Start a session

1. Open the site in Android Chrome while online. In Settings, wait for **Ready for offline play**. Choose **Install app** or use Chrome’s Add to Home screen menu.
2. Choose **New game** for the player count and amounts. Select a mover to change its name or token. Go to **Cards** to pair a card with each player.
3. Hold a linked card to the phone while Banker NFC is open, or select a player manually. To transfer money, tap the payer’s card, choose Transfer, then tap the recipient’s card. Enter an amount or choose a preset and confirm. **Pass GO** on the player account immediately credits the displayed salary. Use the Undo button on the receipt to reverse it.
4. Use **History → Undo last** to reverse an error. Starting a new game replaces balances and history. You can keep existing cards.

## Card support

- **Android Chrome** uses Web NFC. Choose Enable NFC and grant the site permission. The reader stays available for the session while visible. Use dedicated NDEF-compatible tags with stable serial numbers. The app reads IDs and never writes to cards. Some tags lack serial numbers or change them.
- **USB or Bluetooth RFID** works with keyboard-style readers. Put the cursor in Card ID and scan. An Enter suffix submits the ID. A typed code works too. Use the same reader mode to recall a card.
- **iPhone** can use URL tags. Play in Safari. Create an NFC link in Cards and write the link as a URL record to a blank tag using an NFC writing app. On supported iPhones, tap the tag and open the notification in the same browser. A Home Screen app may use separate storage.
- No compatibility with the original plastic cards is assumed. Do not use actual payment or access cards. IDs are labels and can be copied. Scanning alone never moves money.

Game data stays in local storage in the banker’s browser. There is no account, server database or cross-device sync. Clearing browser data or evicting site storage removes the session. The app is for game money only.

## Running locally

Serve this folder on localhost with `python3 -m http.server 8000`. Use HTTPS on a phone. No build step is required. When updating offline files, bump the cache version in sw.js. GitHub Pages publishes from the root of main.

The interface uses original illustrations and a typographic interpretation of the manual. MONOPOLY is a trademark of Hasbro. This companion is independent and is neither sponsored nor endorsed by Hasbro. Font and Lucide icon licenses are in [assets/licenses.txt](assets/licenses.txt).


## Android reader edition

[Banker NFC for Android](https://github.com/saikhurana98/monopoly-banker/releases/download/v1.3/Banker.apk) bundles this interface for offline use. It requests NFC only. Scanning starts automatically when the app opens and pauses in the background. A balance check over a filled payment form can be dismissed to return to the draft. It reads the NFC-A discovery ID using Android reader mode with NDEF checks disabled. No sector, payment application or protected data is accessed. This supports stable IDs on cards such as ISO-DEP over NFC-A and MIFARE Classic. Lift and tap the card twice to pair. Changing identifiers are unsuitable for reliable mapping.

The Android app has separate storage from the browser. In either edition you can use Cards → Paste card setup link to import a private setup link or a list of comma-separated hex IDs. Review the order and confirm the pairings. A setup link contains card IDs in its fragment. Keep it private. It does not contain player names or balances.

To build the Android version, use JDK 17, Android build tools 35 and platform 35. Put build tools on PATH. Set ANDROID_JAR to the absolute path to android.jar, BANKER_KEYSTORE to your own signing keystore and BANKER_PASS to its password, then run `bash android/build.sh /absolute/path/to/Banker.apk`. Use a current Android System WebView.

## Sound pack

In Settings, adjust the volume, mute the banker, or preview all ten effects. The APK uses Android SoundPool and the web version uses Web Audio after a user gesture. The WAV files are bundled offline. Run `python3 tools/tones.py` to render the original synthetic tones again.

The [World Edition demo](https://www.youtube.com/watch?v=fbxze-fS4kU&t=259s) illustrates how checking a card and applying a payment are separate operations. The manual describes beeps for card detection and reset. These sounds are a new interpretation. The pack contains no audio from the video.
