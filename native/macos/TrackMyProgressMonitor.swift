// TrackMyProgress Native macOS Activity Monitor Helper
// Compile on macOS with:
//   swiftc -O -framework AppKit -framework ApplicationServices native/macos/TrackMyProgressMonitor.swift -o native/macos/build/TrackMyProgressMonitor
//
// Uses only documented macOS APIs:
//   - NSWorkspace.shared.frontmostApplication
//   - macOS Accessibility API (AXUIElement) for focused window title & best-effort Chrome/Brave address bar
//   - CGEventSource.secondsSinceLastEventType for native idle detection
//
// Privacy guarantees:
//   - Requests Accessibility permission normally via AXIsProcessTrustedWithOptions (never bypasses OS security).
//   - Does NOT capture keystrokes, screenshots, clipboard, passwords, or page contents.
//   - Skips AXSecureTextField password elements.

import AppKit
import ApplicationServices
import Foundation

final class ActivityMonitor {
    private var running = true
    private var paused = false
    private var pollIntervalMs = 1500
    private var excludePrivate = true
    private let outputLock = NSLock()

    private let supportedBrowsers: Set<String> = [
        "com.google.Chrome",
        "com.brave.Browser",
    ]

    func start(onceMode: Bool) {
        if onceMode {
            emitSnapshot()
            return
        }

        let inputThread = Thread { [weak self] in
            self?.readCommands()
        }
        inputThread.start()

        let trusted = AXIsProcessTrusted()
        emitJSON([
            "type": "ready",
            "platform": "darwin",
            "permissions": trusted ? "granted" : "missing",
            "accessibility": trusted,
        ])

        while running {
            if !paused {
                emitSnapshot()
            }
            let sleepMs = paused ? 250 : max(500, min(10000, pollIntervalMs))
            Thread.sleep(forTimeInterval: Double(sleepMs) / 1000.0)
        }

        emitJSON(["type": "stopped"])
    }

    private func readCommands() {
        while let line = readLine(strippingNewline: true) {
            let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty { continue }

            if trimmed.contains("\"stop\"") {
                running = false
                return
            } else if trimmed.contains("\"pause\"") {
                paused = true
                emitJSON(["type": "status", "paused": true])
            } else if trimmed.contains("\"resume\"") {
                paused = false
                emitJSON(["type": "status", "paused": false])
            } else if trimmed.contains("\"request_permission\"") {
                let options = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
                let trusted = AXIsProcessTrustedWithOptions(options)
                emitJSON([
                    "type": "permission",
                    "permissions": trusted ? "granted" : "missing",
                    "accessibility": trusted,
                ])
            } else if trimmed.contains("\"exclude_private\"") {
                excludePrivate = trimmed.contains("true")
            } else if trimmed.contains("\"poll_interval\"") {
                if let data = trimmed.data(using: .utf8),
                   let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                   let ms = obj["ms"] as? Int {
                    pollIntervalMs = max(500, min(10000, ms))
                }
            } else if trimmed.contains("\"ping\"") {
                emitJSON([
                    "type": "pong",
                    "paused": paused,
                    "permissions": AXIsProcessTrusted() ? "granted" : "missing",
                ])
            }
        }
        // Stdin EOF -> exit cleanly to prevent orphan process
        running = false
    }

    private func emitSnapshot() {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let timestamp = formatter.string(from: Date())
        let idleSeconds = CGEventSource.secondsSinceLastEventType(
            .combinedSessionState,
            eventType: CGEventType(rawValue: ~0)!
        )
        let idleMs = max(0, Int(idleSeconds * 1000))
        let hasAccessibility = AXIsProcessTrusted()

        guard let frontApp = NSWorkspace.shared.frontmostApplication else {
            emitJSON([
                "type": "snapshot",
                "timestamp": timestamp,
                "hwnd": 0,
                "pid": 0,
                "processName": "",
                "appName": "",
                "executablePath": "",
                "bundleId": "",
                "windowTitle": "",
                "url": "",
                "urlStatus": "no_window",
                "detectionMethod": "app_only",
                "permissions": hasAccessibility ? "granted" : "missing",
                "isBrowser": false,
                "isPrivate": false,
                "idleMs": idleMs,
            ])
            return
        }

        let pid = frontApp.processIdentifier
        let appName = frontApp.localizedName ?? "Unknown"
        let bundleId = frontApp.bundleIdentifier ?? ""
        let execPath = frontApp.executableURL?.path ?? ""
        let processName = (!bundleId.isEmpty ? bundleId : (frontApp.executableURL?.lastPathComponent ?? appName)).lowercased()
        let isBrowser = supportedBrowsers.contains(bundleId)

        var windowTitle = ""
        var url = ""
        var urlStatus = isBrowser ? "unavailable" : "not_browser"
        var detectionMethod = "app_only"
        var isPrivate = false

        if hasAccessibility {
            let appElement = AXUIElementCreateApplication(pid)
            var focusedWindowObj: CFTypeRef?
            let err = AXUIElementCopyAttributeValue(appElement, kAXFocusedWindowAttribute as CFString, &focusedWindowObj)

            if err == .success, let focusedWindow = focusedWindowObj {
                let winEl = focusedWindow as! AXUIElement
                var titleObj: CFTypeRef?
                if AXUIElementCopyAttributeValue(winEl, kAXTitleAttribute as CFString, &titleObj) == .success,
                   let title = titleObj as? String {
                    windowTitle = title
                }

                if isBrowser {
                    let lowerTitle = windowTitle.lowercased()
                    isPrivate = lowerTitle.hasSuffix(" - incognito")
                        || lowerTitle.hasSuffix(" - private")
                        || lowerTitle.contains("tor window")

                    if isPrivate && excludePrivate {
                        windowTitle = "Private Browsing"
                        url = ""
                        urlStatus = "private_excluded"
                        detectionMethod = "app_only"
                    } else if let foundUrl = findBrowserAddressBarUrl(in: winEl, depth: 0) {
                        url = foundUrl
                        urlStatus = "ok"
                        detectionMethod = "ax_url"
                    } else if !windowTitle.isEmpty {
                        detectionMethod = "window_title"
                    }
                } else if !windowTitle.isEmpty {
                    detectionMethod = "window_title"
                }
            }
        } else {
            urlStatus = isBrowser ? "permission_missing" : "not_browser"
            detectionMethod = "app_only"
        }

        emitJSON([
            "type": "snapshot",
            "timestamp": timestamp,
            "hwnd": Int(pid),
            "pid": Int(pid),
            "processName": processName,
            "appName": appName,
            "executablePath": execPath,
            "bundleId": bundleId,
            "windowTitle": windowTitle,
            "url": url,
            "urlStatus": urlStatus,
            "detectionMethod": detectionMethod,
            "permissions": hasAccessibility ? "granted" : "missing",
            "isBrowser": isBrowser,
            "isPrivate": isPrivate,
            "idleMs": idleMs,
        ])
    }

    private func findBrowserAddressBarUrl(in element: AXUIElement, depth: Int) -> String? {
        if depth > 7 { return nil }

        var roleObj: CFTypeRef?
        AXUIElementCopyAttributeValue(element, kAXRoleAttribute as CFString, &roleObj)
        let role = roleObj as? String ?? ""

        // Strictly skip password/secure fields
        if role == "AXSecureTextField" { return nil }

        if role == kAXTextFieldRole as String {
            var descObj: CFTypeRef?
            var titleObj: CFTypeRef?
            AXUIElementCopyAttributeValue(element, kAXDescriptionAttribute as CFString, &descObj)
            AXUIElementCopyAttributeValue(element, kAXTitleAttribute as CFString, &titleObj)
            let desc = (descObj as? String ?? "").lowercased()
            let title = (titleObj as? String ?? "").lowercased()

            let looksLikeAddressBar =
                desc.contains("address") || desc.contains("location") ||
                title.contains("address") || title.contains("location")

            if looksLikeAddressBar {
                var valueObj: CFTypeRef?
                if AXUIElementCopyAttributeValue(element, kAXValueAttribute as CFString, &valueObj) == .success,
                   let value = valueObj as? String {
                    let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
                    if looksLikeUrlOrHost(trimmed) {
                        return trimmed
                    }
                }
            }
        }

        // Only traverse toolbar/group containers (never document/web content area)
        if role == "AXWebArea" { return nil }

        var childrenObj: CFTypeRef?
        if AXUIElementCopyAttributeValue(element, kAXChildrenAttribute as CFString, &childrenObj) == .success,
           let children = childrenObj as? [AXUIElement] {
            for child in children {
                if let url = findBrowserAddressBarUrl(in: child, depth: depth + 1) {
                    return url
                }
            }
        }

        return nil
    }

    private func looksLikeUrlOrHost(_ value: String) -> Bool {
        if value.isEmpty || value.contains(" ") { return false }
        let lower = value.lowercased()
        if lower.hasPrefix("http://") || lower.hasPrefix("https://") { return true }
        if lower.hasPrefix("chrome://") || lower.hasPrefix("brave://") || lower.hasPrefix("about:") {
            return false
        }
        if lower.hasPrefix("localhost") || lower.hasPrefix("127.0.0.1") { return true }
        let host = value.split(separator: "/", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? value
        return host.contains(".") && !host.hasPrefix(".") && !host.hasSuffix(".")
    }

    private func emitJSON(_ object: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: object, options: []),
              let line = String(data: data, encoding: .utf8) else {
            return
        }
        outputLock.lock()
        print(line)
        fflush(stdout)
        outputLock.unlock()
    }
}

let onceMode = CommandLine.arguments.contains("--once")
ActivityMonitor().start(onceMode: onceMode)
