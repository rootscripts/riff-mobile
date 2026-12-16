import Foundation
import UIKit
import AVFoundation
import MediaPlayer
import Capacitor

@objc(RiffAudioPlugin)
public class RiffAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RiffAudioPlugin"
    public let jsName = "RiffMedia"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resolveStream", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "httpRequest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "downloadFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "backgroundStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "allowBackground", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "islandStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "allowIsland", returnType: CAPPluginReturnPromise)
    ]

    private var nowTitle = ""
    private var nowArtist = ""
    private var nowAlbum = ""
    private var nowDuration: Double = 0
    private var nowPosition: Double = 0
    private var nowPlaying = false
    private var nowLoading = false
    private var nowRate: Double = 1.0
    private var artworkUrl = ""
    private var cachedArtwork: MPMediaItemArtwork?
    private var cachedArtworkUrl = ""
    private var bgTask: UIBackgroundTaskIdentifier = .invalid
    private let stateQueue = DispatchQueue(label: "riff.audio.plugin.state")
    private var scClientId: String? = "7TU25ksePHAUljYcNwlDpH2HcSuW6ILQ"
    private var scClientAt: TimeInterval = 0
    private var scClientWaiters: [(Result<String, Error>) -> Void] = []
    private var ytVisitorData: String?
    private var ytVisitorAt: TimeInterval = 0
    private var ytVisitorWaiters: [(String?) -> Void] = []
    private var audioSessionActive = false
    private var isInBackground = false

    private let desktopUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    private let vosUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"
    private let androidVrUA = "com.google.android.apps.youtube.vr.oculus/1.61.48 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip"
    private let tvUA = "Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36"
    private let iosClientUA = "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)"

    private lazy var networkSession: URLSession = {
        let cfg = URLSessionConfiguration.default
        cfg.httpMaximumConnectionsPerHost = 8
        cfg.timeoutIntervalForRequest = 15
        cfg.timeoutIntervalForResource = 45
        cfg.waitsForConnectivity = false
        return URLSession(configuration: cfg)
    }()

    override public func load() {
        activateAudioSession(force: false)
        configureRemoteCommands()
        let nc = NotificationCenter.default
        nc.addObserver(self, selector: #selector(handleInterruption(_:)), name: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance())
        nc.addObserver(self, selector: #selector(handleRouteChange(_:)), name: AVAudioSession.routeChangeNotification, object: AVAudioSession.sharedInstance())
        nc.addObserver(self, selector: #selector(handleMediaReset(_:)), name: AVAudioSession.mediaServicesWereResetNotification, object: AVAudioSession.sharedInstance())
        nc.addObserver(self, selector: #selector(handleDidEnterBackground(_:)), name: UIApplication.didEnterBackgroundNotification, object: nil)
        nc.addObserver(self, selector: #selector(handleWillEnterForeground(_:)), name: UIApplication.willEnterForegroundNotification, object: nil)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        endBgTask()
    }

    private func activateAudioSession(force: Bool = false) {
        let session = AVAudioSession.sharedInstance()
        let needsCategory = session.category != .playback || session.mode != .default || !session.categoryOptions.contains(.mixWithOthers)
        if !force && audioSessionActive && !needsCategory {
            return
        }
        do {
            if needsCategory || force {
                try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
            }
            try session.setActive(true)
            audioSessionActive = true
        } catch {}
    }

    private func configureRemoteCommands() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            let cc = MPRemoteCommandCenter.shared()
            cc.playCommand.removeTarget(nil)
            cc.pauseCommand.removeTarget(nil)
            cc.togglePlayPauseCommand.removeTarget(nil)
            cc.stopCommand.removeTarget(nil)
            cc.nextTrackCommand.removeTarget(nil)
            cc.previousTrackCommand.removeTarget(nil)
            cc.changePlaybackPositionCommand.removeTarget(nil)
            cc.changeShuffleModeCommand.removeTarget(nil)
            cc.changeRepeatModeCommand.removeTarget(nil)

            cc.skipForwardCommand.isEnabled = false
            cc.skipBackwardCommand.isEnabled = false
            cc.seekForwardCommand.isEnabled = false
            cc.seekBackwardCommand.isEnabled = false
            cc.ratingCommand.isEnabled = false
            cc.likeCommand.isEnabled = false
            cc.dislikeCommand.isEnabled = false
            cc.bookmarkCommand.isEnabled = false

            cc.playCommand.isEnabled = true
            cc.playCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.activateAudioSession(force: false)
                self.nowPlaying = true
                self.applyNowPlayingInfo()
                self.emitAction("play")
                return .success
            }
            cc.pauseCommand.isEnabled = true
            cc.pauseCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.nowPlaying = false
                self.nowLoading = false
                self.applyNowPlayingInfo()
                self.emitAction("pause")
                return .success
            }
            cc.togglePlayPauseCommand.isEnabled = true
            cc.togglePlayPauseCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                if !self.nowPlaying {
                    self.activateAudioSession(force: false)
                }
                self.emitAction("toggle")
                return .success
            }
            cc.stopCommand.isEnabled = true
            cc.stopCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.nowPlaying = false
                self.nowLoading = false
                self.applyNowPlayingInfo()
                self.emitAction("stop")
                return .success
            }
            cc.nextTrackCommand.isEnabled = true
            cc.nextTrackCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.activateAudioSession(force: false)
                self.nowLoading = true
                self.beginBgTask()
                self.emitAction("next")
                return .success
            }
            cc.previousTrackCommand.isEnabled = true
            cc.previousTrackCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.activateAudioSession(force: false)
                self.nowLoading = true
                self.beginBgTask()
                self.emitAction("prev")
                return .success
            }
            cc.changePlaybackPositionCommand.isEnabled = true
            cc.changePlaybackPositionCommand.addTarget { [weak self] event in
                guard let self = self, let posEvent = event as? MPChangePlaybackPositionCommandEvent else {
                    return .commandFailed
                }
                let pos = max(0, posEvent.positionTime)
                self.nowPosition = pos
                self.applyNowPlayingInfo()
                self.notifyListeners("action", data: ["action": "seek", "position": pos])
                return .success
            }
            cc.changeShuffleModeCommand.isEnabled = true
            cc.changeShuffleModeCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.emitAction("shuffle")
                return .success
            }
            cc.changeRepeatModeCommand.isEnabled = true
            cc.changeRepeatModeCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.emitAction("repeat")
                return .success
            }
            UIApplication.shared.beginReceivingRemoteControlEvents()
        }
    }

    private func emitAction(_ action: String) {
        notifyListeners("action", data: ["action": action])
    }

    @objc private func handleDidEnterBackground(_ notification: Notification) {
        isInBackground = true
        if nowPlaying || nowLoading {
            activateAudioSession(force: false)
            beginBgTask()
            applyNowPlayingInfo()
        }
    }

    @objc private func handleWillEnterForeground(_ notification: Notification) {
        isInBackground = false
        if nowPlaying || nowLoading {
            activateAudioSession(force: false)
            applyNowPlayingInfo()
        }
    }

    @objc private func handleMediaReset(_ notification: Notification) {
        audioSessionActive = false
        activateAudioSession(force: true)
        configureRemoteCommands()
        applyNowPlayingInfo()
    }

    @objc private func handleInterruption(_ notification: Notification) {
        guard let info = notification.userInfo,
              let rawType = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: rawType) else { return }

        if type == .began {
            if #available(iOS 14.5, *) {
                if let rawReason = info[AVAudioSessionInterruptionReasonKey] as? UInt,
                   let reason = AVAudioSession.InterruptionReason(rawValue: rawReason),
                   reason == .appWasSuspended {
                    return
                }
            }
            if let wasSuspended = info[AVAudioSessionInterruptionWasSuspendedKey] as? Bool, wasSuspended {
                return
            }
            audioSessionActive = false
            if !nowPlaying {
                return
            }
            nowPlaying = false
            applyNowPlayingInfo()
            notifyListeners("interruption", data: ["type": "began"])
        } else if type == .ended {
            let optRaw = info[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            let opts = AVAudioSession.InterruptionOptions(rawValue: optRaw)
            let shouldResume = opts.contains(.shouldResume)
            if shouldResume {
                activateAudioSession(force: true)
            }
            notifyListeners("interruption", data: ["type": "ended", "shouldResume": shouldResume])
        }
    }

    @objc private func handleRouteChange(_ notification: Notification) {
        guard let info = notification.userInfo,
              let reasonRaw = info[AVAudioSessionRouteChangeReasonKey] as? UInt,
              let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw) else { return }
        if reason == .oldDeviceUnavailable {
            nowPlaying = false
            nowLoading = false
            applyNowPlayingInfo()
            emitAction("pause")
        }
    }

    private func beginBgTask() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.bgTask == .invalid else { return }
            self.bgTask = UIApplication.shared.beginBackgroundTask(withName: "RiffStreamLoad") { [weak self] in
                self?.endBgTask()
            }
        }
    }

    private func endBgTask() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.bgTask != .invalid else { return }
            UIApplication.shared.endBackgroundTask(self.bgTask)
            self.bgTask = .invalid
        }
    }

    private func applyNowPlayingInfo() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            var info: [String: Any] = [
                MPMediaItemPropertyTitle: self.nowTitle,
                MPMediaItemPropertyArtist: self.nowArtist,
                MPMediaItemPropertyAlbumTitle: self.nowAlbum,
                MPMediaItemPropertyPlaybackDuration: self.nowDuration,
                MPNowPlayingInfoPropertyElapsedPlaybackTime: self.nowPosition,
                MPNowPlayingInfoPropertyPlaybackRate: self.nowPlaying ? self.nowRate : 0.0,
                MPNowPlayingInfoPropertyDefaultPlaybackRate: 1.0,
                MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
                MPNowPlayingInfoPropertyIsLiveStream: false
            ]
            if let art = self.cachedArtwork, self.cachedArtworkUrl == self.artworkUrl {
                info[MPMediaItemPropertyArtwork] = art
            }
            MPNowPlayingInfoCenter.default().nowPlayingInfo = info
        }
    }

    private func loadArtwork(from urlStr: String) {
        guard (urlStr.hasPrefix("https://") || urlStr.hasPrefix("http://")), let url = URL(string: urlStr) else {
            cachedArtwork = nil
            cachedArtworkUrl = ""
            applyNowPlayingInfo()
            return
        }
        if cachedArtworkUrl == urlStr && cachedArtwork != nil {
            applyNowPlayingInfo()
            return
        }
        URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
            guard let self = self, let data = data, let image = UIImage(data: data), urlStr == self.artworkUrl else { return }
            let art = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
            self.cachedArtwork = art
            self.cachedArtworkUrl = urlStr
            self.applyNowPlayingInfo()
        }.resume()
    }

    @objc func update(_ call: CAPPluginCall) {
        let wasActive = nowPlaying || nowLoading
        nowTitle = call.getString("title") ?? ""
        nowArtist = call.getString("artist") ?? ""
        nowAlbum = call.getString("album") ?? ""
        nowDuration = max(0, call.getDouble("duration") ?? 0)
        nowPosition = max(0, call.getDouble("position") ?? 0)
        nowPlaying = call.getBool("playing") ?? false
        nowLoading = !nowPlaying && (call.getBool("loading") ?? false)
        nowRate = max(0.25, call.getDouble("rate") ?? 1.0)
        let newArt = call.getString("artwork") ?? ""

        if nowPlaying || nowLoading {
            activateAudioSession(force: false)
            if !wasActive {
                DispatchQueue.main.async {
                    UIApplication.shared.beginReceivingRemoteControlEvents()
                }
            }
        }
        if nowLoading {
            beginBgTask()
        } else if !isInBackground || !nowPlaying {
            endBgTask()
        }

        if newArt != artworkUrl {
            artworkUrl = newArt
            loadArtwork(from: newArt)
        }
        applyNowPlayingInfo()
        call.resolve()
    }

    @objc func stop(_ call: CAPPluginCall) {
        nowPlaying = false
        nowLoading = false
        endBgTask()
        DispatchQueue.main.async {
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            UIApplication.shared.endReceivingRemoteControlEvents()
        }
        call.resolve()
    }

    @objc func backgroundStatus(_ call: CAPPluginCall) {
        call.resolve(["unrestricted": true])
    }

    @objc func allowBackground(_ call: CAPPluginCall) {
        call.resolve(["unrestricted": true])
    }

    @objc func islandStatus(_ call: CAPPluginCall) {
        call.resolve(["supported": false, "notifications": true, "promoted": false, "defaultOn": false])
    }

    @objc func allowIsland(_ call: CAPPluginCall) {
        call.resolve(["supported": false, "notifications": true, "promoted": false, "defaultOn": false])
    }

    @objc func httpRequest(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"), let url = URL(string: urlStr) else {
            call.reject("Invalid URL")
            return
        }
        let method = (call.getString("method") ?? "GET").uppercased()
        let timeoutMs = call.getDouble("timeoutMs") ?? 15000.0
        let responseType = (call.getString("responseType") ?? "auto").lowercased()

        var req = URLRequest(url: url)
        req.httpMethod = method
        req.timeoutInterval = min(max(timeoutMs / 1000.0, 2.0), 30.0)

        if let hdrs = call.getObject("headers") {
            for (k, v) in hdrs {
                if let strVal = v as? String {
                    req.setValue(strVal, forHTTPHeaderField: k)
                }
            }
        }
        if method != "GET" && method != "HEAD", let bodyStr = call.getString("body") {
            req.httpBody = bodyStr.data(using: .utf8)
        }

        networkSession.dataTask(with: req) { data, resp, err in
            if let err = err {
                call.reject(err.localizedDescription)
                return
            }
            guard let httpResp = resp as? HTTPURLResponse else {
                call.reject("Invalid HTTP response")
                return
            }
            var lowerHeaders: [String: String] = [:]
            for (k, v) in httpResp.allHeaderFields {
                let key = String(describing: k).lowercased()
                lowerHeaders[key] = String(describing: v)
            }
            let rawData = data ?? Data()
            let ct = (lowerHeaders["content-type"] ?? "").lowercased()
            let looksText = ct.contains("text/") || ct.contains("json") || ct.contains("javascript") || ct.contains("xml") || ct.contains("mpegurl") || ct.contains("x-www-form-urlencoded")
            var isBase64 = true
            var payload = ""
            if responseType == "base64" {
                payload = rawData.base64EncodedString()
            } else if responseType == "text" || looksText || rawData.isEmpty {
                if let txt = String(data: rawData, encoding: .utf8) {
                    isBase64 = false
                    payload = txt
                } else {
                    payload = rawData.base64EncodedString()
                }
            } else {
                payload = rawData.base64EncodedString()
            }
            call.resolve([
                "status": httpResp.statusCode,
                "url": httpResp.url?.absoluteString ?? urlStr,
                "headers": lowerHeaders,
                "isBase64": isBase64,
                "data": payload
            ])
        }.resume()
    }

    @objc func downloadFile(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"), let url = URL(string: urlStr) else {
            call.reject("Invalid download URL")
            return
        }
        guard let relPath = call.getString("path"), !relPath.isEmpty else {
            call.reject("Invalid destination path")
            return
        }
        guard let docsDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else {
            call.reject("Documents directory unavailable")
            return
        }
        let cleanRel = relPath.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let destUrl = docsDir.appendingPathComponent(cleanRel)
        do {
            try FileManager.default.createDirectory(at: destUrl.deletingLastPathComponent(), withIntermediateDirectories: true)
        } catch {
            call.reject("Failed to create directory: \(error.localizedDescription)")
            return
        }

        var headers: [String: String] = [:]
        if let hdrs = call.getObject("headers") {
            for (k, v) in hdrs {
                if let strVal = v as? String {
                    headers[k] = strVal
                }
            }
        }
        let passedSize = Int64(call.getDouble("size") ?? 0)
        let isGoogleVideo = (url.host ?? "").lowercased().hasSuffix("googlevideo.com")

        let finishWithResult: (Result<Int64, Error>) -> Void = { result in
            switch result {
            case .success(let totalBytes):
                call.resolve(["path": destUrl.absoluteString, "size": Double(totalBytes)])
            case .failure(let err):
                call.reject(err.localizedDescription)
            }
        }

        if passedSize > 0 && isGoogleVideo {
            downloadChunked(urlStr: urlStr, destUrl: destUrl, totalSize: passedSize, headers: headers, useQueryRange: true, completion: finishWithResult)
            return
        }

        probeFileSize(url: url, headers: headers) { [weak self] probeRes in
            guard let self = self else { return }
            switch probeRes {
            case .failure(let err):
                finishWithResult(.failure(err))
            case .success(let (probedSize, supportsRange)):
                let total = passedSize > 0 ? passedSize : probedSize
                if total > 0 && (isGoogleVideo || supportsRange) {
                    self.downloadChunked(urlStr: urlStr, destUrl: destUrl, totalSize: total, headers: headers, useQueryRange: isGoogleVideo, completion: finishWithResult)
                } else if isGoogleVideo {
                    finishWithResult(.failure(NSError(domain: "RiffAudio", code: 20, userInfo: [NSLocalizedDescriptionKey: "Missing YouTube stream content length"])))
                } else {
                    self.downloadSingleStream(url: url, destUrl: destUrl, headers: headers, completion: finishWithResult)
                }
            }
        }
    }

    private func probeFileSize(url: URL, headers: [String: String], completion: @escaping (Result<(Int64, Bool), Error>) -> Void) {
        var req = URLRequest(url: url)
        req.httpMethod = "GET"
        req.timeoutInterval = 6
        for (k, v) in headers {
            req.setValue(v, forHTTPHeaderField: k)
        }
        req.setValue("bytes=0-0", forHTTPHeaderField: "Range")

        networkSession.dataTask(with: req) { _, resp, err in
            if let err = err {
                completion(.failure(err))
                return
            }
            guard let httpResp = resp as? HTTPURLResponse else {
                completion(.success((0, false)))
                return
            }
            let code = httpResp.statusCode
            if code == 401 || code == 403 || code == 404 || code == 410 {
                completion(.failure(NSError(domain: "RiffAudio", code: code, userInfo: [NSLocalizedDescriptionKey: "HTTP \(code)"])))
                return
            }
            if code == 206 {
                var contentRange = ""
                for (k, v) in httpResp.allHeaderFields {
                    if String(describing: k).lowercased() == "content-range" {
                        contentRange = String(describing: v)
                        break
                    }
                }
                if let slashIdx = contentRange.lastIndex(of: "/"),
                   let total = Int64(contentRange[contentRange.index(after: slashIdx)...].trimmingCharacters(in: .whitespaces)),
                   total > 0 {
                    completion(.success((total, true)))
                    return
                }
            }
            let expected = httpResp.expectedContentLength
            completion(.success((expected > 0 ? expected : 0, false)))
        }.resume()
    }

    private func withRangeQueryParam(_ baseUrl: String, start: Int64, end: Int64) -> URL? {
        if let regex = try? NSRegularExpression(pattern: "([?&])range=[^&]*", options: .caseInsensitive) {
            let range = NSRange(location: 0, length: (baseUrl as NSString).length)
            let stripped = regex.stringByReplacingMatches(in: baseUrl, range: range, withTemplate: "$1")
                .replacingOccurrences(of: "?&", with: "?")
                .replacingOccurrences(of: "&&", with: "&")
                .trimmingCharacters(in: CharacterSet(charactersIn: "?&"))
            let sep = stripped.contains("?") ? "&" : "?"
            return URL(string: "\(stripped)\(sep)range=\(start)-\(end)")
        }
        let sep = baseUrl.contains("?") ? "&" : "?"
        return URL(string: "\(baseUrl)\(sep)range=\(start)-\(end)")
    }

    private func downloadChunked(urlStr: String, destUrl: URL, totalSize: Int64, headers: [String: String], useQueryRange: Bool, completion: @escaping (Result<Int64, Error>) -> Void) {
        let chunkSize: Int64 = 512 * 1024
        var ranges: [(start: Int64, end: Int64)] = []
        var offset: Int64 = 0
        while offset < totalSize {
            let end = min(totalSize - 1, offset + chunkSize - 1)
            ranges.append((offset, end))
            offset += chunkSize
        }
        if ranges.isEmpty {
            completion(.failure(NSError(domain: "RiffAudio", code: 21, userInfo: [NSLocalizedDescriptionKey: "Empty download range"])))
            return
        }

        let tempUrl = FileManager.default.temporaryDirectory.appendingPathComponent("riff_dl_\(UUID().uuidString).tmp")
        FileManager.default.createFile(atPath: tempUrl.path, contents: nil)
        let fileHandle: FileHandle
        do {
            fileHandle = try FileHandle(forWritingTo: tempUrl)
        } catch {
            try? FileManager.default.removeItem(at: tempUrl)
            completion(.failure(error))
            return
        }

        let lockQueue = DispatchQueue(label: "riff.audio.chunk.\(UUID().uuidString)")
        let writeQueue = DispatchQueue(label: "riff.audio.write.\(UUID().uuidString)")
        var nextIdx = 0
        var active = 0
        var completed = 0
        var finished = false
        var fileClosed = false

        var scheduleNext: (() -> Void)!

        func failAll(_ err: Error) {
            lockQueue.async {
                guard !finished else { return }
                finished = true
                writeQueue.async {
                    if !fileClosed {
                        fileClosed = true
                        try? fileHandle.close()
                    }
                    try? FileManager.default.removeItem(at: tempUrl)
                    completion(.failure(err))
                }
            }
        }

        func runChunk(idx: Int, attempt: Int) {
            let r = ranges[idx]
            let expectedLen = Int(r.end - r.start + 1)
            let chunkUrlOpt = useQueryRange ? withRangeQueryParam(urlStr, start: r.start, end: r.end) : URL(string: urlStr)
            guard let chunkUrl = chunkUrlOpt else {
                failAll(NSError(domain: "RiffAudio", code: 22, userInfo: [NSLocalizedDescriptionKey: "Bad chunk URL"]))
                return
            }

            var req = URLRequest(url: chunkUrl)
            req.httpMethod = "GET"
            req.timeoutInterval = 12
            for (k, v) in headers {
                if k.lowercased() != "range" {
                    req.setValue(v, forHTTPHeaderField: k)
                }
            }
            if !useQueryRange {
                req.setValue("bytes=\(r.start)-\(r.end)", forHTTPHeaderField: "Range")
            }

            networkSession.dataTask(with: req) { data, resp, err in
                let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
                let validCode = (code == 200 || code == 206)
                if let err = err {
                    if attempt < 2 {
                        lockQueue.asyncAfter(deadline: .now() + .milliseconds(400 * (attempt + 1))) {
                            if !finished { runChunk(idx: idx, attempt: attempt + 1) }
                        }
                        return
                    }
                    failAll(err)
                    return
                }
                guard validCode, let data = data, data.count == expectedLen else {
                    if !validCode && code >= 400 && code < 500 {
                        failAll(NSError(domain: "RiffAudio", code: code, userInfo: [NSLocalizedDescriptionKey: "Chunk HTTP \(code)"]))
                        return
                    }
                    if attempt < 2 {
                        lockQueue.asyncAfter(deadline: .now() + .milliseconds(400 * (attempt + 1))) {
                            if !finished { runChunk(idx: idx, attempt: attempt + 1) }
                        }
                        return
                    }
                    let got = data?.count ?? 0
                    failAll(NSError(domain: "RiffAudio", code: 23, userInfo: [NSLocalizedDescriptionKey: "Incomplete chunk (\(got)/\(expectedLen), status \(code))"]))
                    return
                }

                writeQueue.async {
                    guard !fileClosed else { return }
                    do {
                        try fileHandle.seek(toOffset: UInt64(r.start))
                        try fileHandle.write(contentsOf: data)
                    } catch {
                        failAll(error)
                        return
                    }
                    lockQueue.async {
                        guard !finished else { return }
                        active -= 1
                        completed += 1
                        if completed == ranges.count {
                            finished = true
                            writeQueue.async {
                                guard !fileClosed else { return }
                                fileClosed = true
                                do {
                                    try fileHandle.close()
                                    if FileManager.default.fileExists(atPath: destUrl.path) {
                                        try FileManager.default.removeItem(at: destUrl)
                                    }
                                    try FileManager.default.moveItem(at: tempUrl, to: destUrl)
                                    completion(.success(totalSize))
                                } catch {
                                    try? FileManager.default.removeItem(at: tempUrl)
                                    completion(.failure(error))
                                }
                            }
                        } else {
                            scheduleNext()
                        }
                    }
                }
            }.resume()
        }

        scheduleNext = {
            lockQueue.async {
                while !finished && active < 4 && nextIdx < ranges.count {
                    let idx = nextIdx
                    nextIdx += 1
                    active += 1
                    runChunk(idx: idx, attempt: 0)
                }
            }
        }

        scheduleNext()
    }

    private func downloadSingleStream(url: URL, destUrl: URL, headers: [String: String], completion: @escaping (Result<Int64, Error>) -> Void) {
        var req = URLRequest(url: url)
        req.httpMethod = "GET"
        req.timeoutInterval = 25
        for (k, v) in headers {
            req.setValue(v, forHTTPHeaderField: k)
        }
        networkSession.downloadTask(with: req) { tmpLoc, resp, err in
            if let err = err {
                completion(.failure(err))
                return
            }
            if let httpResp = resp as? HTTPURLResponse, !(200...299).contains(httpResp.statusCode) {
                completion(.failure(NSError(domain: "RiffAudio", code: httpResp.statusCode, userInfo: [NSLocalizedDescriptionKey: "Download HTTP \(httpResp.statusCode)"])))
                return
            }
            guard let tmpLoc = tmpLoc else {
                completion(.failure(NSError(domain: "RiffAudio", code: 24, userInfo: [NSLocalizedDescriptionKey: "Missing downloaded file"])))
                return
            }
            do {
                if FileManager.default.fileExists(atPath: destUrl.path) {
                    try FileManager.default.removeItem(at: destUrl)
                }
                try FileManager.default.moveItem(at: tmpLoc, to: destUrl)
                let attrs = try FileManager.default.attributesOfItem(atPath: destUrl.path)
                let fileSize = (attrs[.size] as? NSNumber)?.int64Value ?? 0
                completion(.success(fileSize))
            } catch {
                completion(.failure(error))
            }
        }.resume()
    }

    @objc func resolveStream(_ call: CAPPluginCall) {
        let target = call.getString("target") ?? ""
        if target.isEmpty {
            call.reject("missing target")
            return
        }
        let trimmed = target.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.contains("soundcloud.com") || trimmed.range(of: "^\\d{6,}$", options: .regularExpression) != nil {
            resolveSoundCloudStream(pageUrl: trimmed) { result in
                switch result {
                case .success(let payload):
                    call.resolve(payload)
                case .failure(let err):
                    call.reject(err.localizedDescription)
                }
            }
            return
        }
        if let videoId = extractYouTubeId(trimmed) {
            resolveYouTubeStream(videoId: videoId) { result in
                switch result {
                case .success(let payload):
                    call.resolve(payload)
                case .failure(let err):
                    call.reject(err.localizedDescription)
                }
            }
            return
        }
        call.reject("unsupported target")
    }

    private func extractYouTubeId(_ input: String) -> String? {
        let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.count == 11, trimmed.range(of: "^[A-Za-z0-9_-]{11}$", options: .regularExpression) != nil {
            return trimmed
        }
        guard let url = URL(string: trimmed), let comp = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return nil
        }
        if let v = comp.queryItems?.first(where: { $0.name == "v" })?.value, v.count == 11 {
            return v
        }
        let host = (comp.host ?? "").lowercased()
        let parts = url.pathComponents.filter { $0 != "/" }
        if host.contains("youtu.be"), let first = parts.first, first.count == 11 {
            return first
        }
        if let idx = parts.firstIndex(of: "shorts"), idx + 1 < parts.count, parts[idx + 1].count == 11 {
            return parts[idx + 1]
        }
        return nil
    }

    private func fetchYouTubeVisitorData(force: Bool, completion: @escaping (String?) -> Void) {
        stateQueue.async {
            let now = Date().timeIntervalSince1970
            if !force, let cached = self.ytVisitorData, !cached.isEmpty, (now - self.ytVisitorAt) < 1500 {
                completion(cached)
                return
            }
            self.ytVisitorWaiters.append(completion)
            if self.ytVisitorWaiters.count > 1 {
                return
            }

            let urls = [
                "https://www.youtube.com/watch?bpctr=9999999999&has_verified=1&v=dQw4w9WgXcQ",
                "https://www.youtube.com/"
            ]

            func finish(_ val: String?) {
                self.stateQueue.async {
                    if let val = val, !val.isEmpty {
                        self.ytVisitorData = val
                        self.ytVisitorAt = Date().timeIntervalSince1970
                    }
                    let finalVal = val ?? self.ytVisitorData
                    let waiters = self.ytVisitorWaiters
                    self.ytVisitorWaiters.removeAll()
                    for w in waiters { w(finalVal) }
                }
            }

            func tryUrl(_ idx: Int) {
                if idx >= urls.count {
                    finish(nil)
                    return
                }
                guard let url = URL(string: urls[idx]) else {
                    tryUrl(idx + 1)
                    return
                }
                var req = URLRequest(url: url)
                req.timeoutInterval = 6
                req.setValue(self.desktopUA, forHTTPHeaderField: "User-Agent")
                req.setValue("en-US,en;q=0.9", forHTTPHeaderField: "Accept-Language")
                self.networkSession.dataTask(with: req) { data, resp, _ in
                    if let httpResp = resp as? HTTPURLResponse, (200...299).contains(httpResp.statusCode),
                       let data = data, let html = String(data: data, encoding: .utf8) {
                        for pat in ["\"visitorData\"\\s*:\\s*\"([^\"]{80,})\"", "\"VISITOR_DATA\"\\s*:\\s*\"([^\"]+)\""] {
                            if let regex = try? NSRegularExpression(pattern: pat) {
                                let nsHtml = html as NSString
                                if let m = regex.firstMatch(in: html, range: NSRange(location: 0, length: nsHtml.length)), m.numberOfRanges > 1 {
                                    let vd = nsHtml.substring(with: m.range(at: 1))
                                    if !vd.isEmpty {
                                        finish(vd)
                                        return
                                    }
                                }
                            }
                        }
                    }
                    tryUrl(idx + 1)
                }.resume()
            }

            tryUrl(0)
        }
    }

    private func isIosDirectUrl(_ urlStr: String) -> Bool {
        guard let url = URL(string: urlStr),
              let host = url.host?.lowercased(),
              host.hasSuffix("googlevideo.com"),
              let comp = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            return false
        }
        let cVal = comp.queryItems?.first(where: { $0.name == "c" })?.value?.uppercased() ?? ""
        return cVal == "IOS"
    }

    private func resolveYouTubeStream(videoId: String, completion: @escaping (Result<[String: Any], Error>) -> Void) {
        let visClient: [String: String] = [
            "clientName": "VISIONOS",
            "clientVersion": "1.02",
            "clientId": "101",
            "deviceMake": "Apple",
            "deviceModel": "RealityDevice17,1",
            "osName": "visionOS",
            "osVersion": "26.5.23O471",
            "ua": vosUA,
            "allowDirect": "1"
        ]
        let vrClient: [String: String] = [
            "clientName": "ANDROID_VR",
            "clientVersion": "1.61.48",
            "clientId": "28",
            "deviceMake": "Oculus",
            "deviceModel": "Quest 3",
            "osName": "Android",
            "osVersion": "12L",
            "androidSdkVersion": "32",
            "ua": androidVrUA,
            "allowDirect": "1"
        ]
        let tvClient: [String: String] = [
            "clientName": "TVHTML5_SIMPLY_EMBEDDED_PLAYER",
            "clientVersion": "2.0",
            "clientId": "85",
            "embedded": "1",
            "ua": tvUA,
            "allowDirect": "1"
        ]
        let iosHlsClient: [String: String] = [
            "clientName": "IOS",
            "clientVersion": "20.10.4",
            "clientId": "5",
            "deviceMake": "Apple",
            "deviceModel": "iPhone16,2",
            "osName": "iPhone",
            "osVersion": "18.3.2",
            "ua": iosClientUA,
            "allowDirect": "0"
        ]

        fetchYouTubeVisitorData(force: false) { [weak self] initialVd in
            guard let self = self else { return }
            var queue: [[String: String]] = [visClient, vrClient, tvClient, iosHlsClient]
            var retriedVisitor = false
            var reorderedForAge = false

            func tryClient(index: Int, curVd: String?, lastError: Error?) {
                if index >= queue.count {
                    completion(.failure(lastError ?? NSError(domain: "RiffAudio", code: 1, userInfo: [NSLocalizedDescriptionKey: "Failed to resolve YouTube stream"])))
                    return
                }
                let cfg = queue[index]
                let ua = cfg["ua"] ?? self.vosUA
                let allowDirect = cfg["allowDirect"] != "0"
                guard let endpoint = URL(string: "https://www.youtube.com/youtubei/v1/player?prettyPrint=false") else {
                    tryClient(index: index + 1, curVd: curVd, lastError: lastError)
                    return
                }
                var req = URLRequest(url: endpoint)
                req.httpMethod = "POST"
                req.timeoutInterval = 8
                req.setValue(ua, forHTTPHeaderField: "User-Agent")
                req.setValue("application/json", forHTTPHeaderField: "Content-Type")
                req.setValue("https://www.youtube.com", forHTTPHeaderField: "Origin")
                req.setValue("2", forHTTPHeaderField: "X-Goog-Api-Format-Version")
                req.setValue(cfg["clientId"], forHTTPHeaderField: "X-Youtube-Client-Name")
                req.setValue(cfg["clientVersion"], forHTTPHeaderField: "X-Youtube-Client-Version")
                if let vd = curVd, !vd.isEmpty {
                    req.setValue(vd, forHTTPHeaderField: "X-Goog-Visitor-Id")
                }

                var clientDict: [String: Any] = [
                    "clientName": cfg["clientName"] ?? "VISIONOS",
                    "clientVersion": cfg["clientVersion"] ?? "1.02",
                    "userAgent": ua,
                    "hl": "en",
                    "gl": "US",
                    "timeZone": "UTC",
                    "utcOffsetMinutes": 0
                ]
                if let vd = curVd, !vd.isEmpty {
                    clientDict["visitorData"] = vd
                }
                if let dm = cfg["deviceMake"] { clientDict["deviceMake"] = dm }
                if let dmod = cfg["deviceModel"] { clientDict["deviceModel"] = dmod }
                if let osn = cfg["osName"] { clientDict["osName"] = osn }
                if let osv = cfg["osVersion"] { clientDict["osVersion"] = osv }
                if let sdkStr = cfg["androidSdkVersion"], let sdk = Int(sdkStr) {
                    clientDict["androidSdkVersion"] = sdk
                }

                var contextObj: [String: Any] = ["client": clientDict]
                if cfg["embedded"] == "1" {
                    contextObj["thirdParty"] = ["embedUrl": "https://www.youtube.com/"]
                }

                let payload: [String: Any] = [
                    "context": contextObj,
                    "videoId": videoId,
                    "contentCheckOk": true,
                    "racyCheckOk": true
                ]
                req.httpBody = try? JSONSerialization.data(withJSONObject: payload)

                self.networkSession.dataTask(with: req) { data, _, err in
                    if let err = err {
                        tryClient(index: index + 1, curVd: curVd, lastError: err)
                        return
                    }
                    guard let data = data,
                          let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                        tryClient(index: index + 1, curVd: curVd, lastError: lastError)
                        return
                    }

                    let playability = json["playabilityStatus"] as? [String: Any] ?? [:]
                    let pStatus = playability["status"] as? String ?? "OK"
                    let pReason = playability["reason"] as? String ?? ""
                    if pStatus != "OK" {
                        if cfg["clientName"] == "VISIONOS" && !retriedVisitor &&
                           (pStatus == "LOGIN_REQUIRED" || pReason.lowercased().contains("not a bot")) {
                            retriedVisitor = true
                            self.fetchYouTubeVisitorData(force: true) { freshVd in
                                tryClient(index: index, curVd: freshVd ?? curVd, lastError: lastError)
                            }
                            return
                        }
                        if !reorderedForAge && pReason.lowercased().contains("age") && index == 0 {
                            reorderedForAge = true
                            queue = [visClient, tvClient, vrClient, iosHlsClient]
                        }
                        let pErr = NSError(domain: "RiffAudio", code: 11, userInfo: [NSLocalizedDescriptionKey: "playability: \(pStatus) \(pReason)"])
                        tryClient(index: index + 1, curVd: curVd, lastError: pErr)
                        return
                    }

                    let details = json["videoDetails"] as? [String: Any] ?? [:]
                    let rawAuthor = details["author"] as? String ?? ""
                    let artist = rawAuthor.replacingOccurrences(of: "\\s*-\\s*Topic$", with: "", options: [.regularExpression, .caseInsensitive])
                    let title = details["title"] as? String ?? ""
                    let duration = Double(details["lengthSeconds"] as? String ?? "") ?? 0
                    let streaming = json["streamingData"] as? [String: Any] ?? [:]
                    let adaptive = streaming["adaptiveFormats"] as? [[String: Any]] ?? []
                    let muxed = streaming["formats"] as? [[String: Any]] ?? []
                    let allFormats = adaptive + muxed

                    let aacFormats = allFormats.filter {
                        guard ($0["signatureCipher"] as? String) == nil, ($0["cipher"] as? String) == nil,
                              let u = $0["url"] as? String, !self.isIosDirectUrl(u) else { return false }
                        let mime = ($0["mimeType"] as? String ?? "").lowercased()
                        return mime.contains("audio/mp4")
                    }.sorted {
                        let b0 = $0["bitrate"] as? Int ?? 0
                        let b1 = $1["bitrate"] as? Int ?? 0
                        return b0 > b1
                    }

                    let tryHlsOrNext = {
                        if let hlsManifest = streaming["hlsManifestUrl"] as? String, let hlsUrl = URL(string: hlsManifest) {
                            var hlsReq = URLRequest(url: hlsUrl)
                            hlsReq.timeoutInterval = 8
                            hlsReq.setValue(ua, forHTTPHeaderField: "User-Agent")
                            self.networkSession.dataTask(with: hlsReq) { m3uData, _, _ in
                                if let m3uData = m3uData, let m3uText = String(data: m3uData, encoding: .utf8),
                                   let audioUri = self.pickHlsAudioPlaylist(from: m3uText) {
                                    completion(.success([
                                        "kind": "hls",
                                        "url": audioUri,
                                        "ext": "aac",
                                        "headers": ["User-Agent": ua],
                                        "artist": artist,
                                        "title": title,
                                        "duration": duration
                                    ]))
                                    return
                                }
                                tryClient(index: index + 1, curVd: curVd, lastError: lastError)
                            }.resume()
                            return
                        }
                        tryClient(index: index + 1, curVd: curVd, lastError: lastError)
                    }

                    if allowDirect,
                       let preferred = aacFormats.first(where: { ($0["itag"] as? Int) == 140 }) ?? aacFormats.first,
                       let directUrl = preferred["url"] as? String {
                        let sizeVal: Int64
                        if let clStr = preferred["contentLength"] as? String, let cl = Int64(clStr) {
                            sizeVal = cl
                        } else if let clNum = preferred["contentLength"] as? NSNumber {
                            sizeVal = clNum.int64Value
                        } else {
                            sizeVal = 0
                        }
                        self.verifyDirectUrl(directUrl, ua: ua) { ok in
                            if ok {
                                completion(.success([
                                    "url": directUrl,
                                    "ext": "m4a",
                                    "size": Double(sizeVal),
                                    "headers": ["User-Agent": ua],
                                    "artist": artist,
                                    "title": title,
                                    "duration": duration
                                ]))
                            } else {
                                tryHlsOrNext()
                            }
                        }
                        return
                    }

                    tryHlsOrNext()
                }.resume()
            }

            tryClient(index: 0, curVd: initialVd, lastError: nil)
        }
    }

    private func verifyDirectUrl(_ urlStr: String, ua: String, completion: @escaping (Bool) -> Void) {
        if isIosDirectUrl(urlStr) {
            completion(false)
            return
        }
        guard let url = URL(string: urlStr) else {
            completion(false)
            return
        }
        var req = URLRequest(url: url)
        req.httpMethod = "GET"
        req.timeoutInterval = 4
        req.setValue("bytes=0-1023", forHTTPHeaderField: "Range")
        req.setValue(ua, forHTTPHeaderField: "User-Agent")
        networkSession.dataTask(with: req) { _, resp, err in
            if err != nil {
                completion(false)
                return
            }
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            completion(code == 200 || code == 206)
        }.resume()
    }

    private func pickHlsAudioPlaylist(from m3u8: String) -> String? {
        let lines = m3u8.components(separatedBy: .newlines)
        let mediaLines = lines.filter { $0.hasPrefix("#EXT-X-MEDIA:") && $0.contains("TYPE=AUDIO") }
        let ordered = mediaLines.filter { $0.contains("/itag/234/") } + mediaLines.filter { $0.contains("/itag/233/") } + mediaLines
        for line in ordered {
            guard let uriStart = line.range(of: "URI=\"")?.upperBound else { continue }
            guard let uriEnd = line[uriStart...].firstIndex(of: "\"") else { continue }
            let uri = String(line[uriStart..<uriEnd])
            if !uri.isEmpty { return uri }
        }
        return nil
    }

    private func extractSoundCloudTrackId(_ raw: String) -> String? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.range(of: "^\\d{6,}$", options: .regularExpression) != nil {
            return trimmed
        }
        if let regex = try? NSRegularExpression(pattern: "^https?://api(?:-v2)?\\.soundcloud\\.com/tracks/(\\d{6,})(?:[/?#]|$)", options: .caseInsensitive) {
            let ns = trimmed as NSString
            if let m = regex.firstMatch(in: trimmed, range: NSRange(location: 0, length: ns.length)), m.numberOfRanges > 1 {
                return ns.substring(with: m.range(at: 1))
            }
        }
        return nil
    }

    private func resolveSoundCloudStream(pageUrl: String, attempt: Int = 0, completion: @escaping (Result<[String: Any], Error>) -> Void) {
        fetchSoundCloudClientId(force: attempt > 0) { [weak self] cidResult in
            guard let self = self else { return }
            switch cidResult {
            case .failure(let err):
                completion(.failure(err))
            case .success(let clientId):
                let resolveUrlOpt: URL?
                if let scTrackId = self.extractSoundCloudTrackId(pageUrl) {
                    resolveUrlOpt = URL(string: "https://api-v2.soundcloud.com/tracks/\(scTrackId)?client_id=\(clientId)")
                } else {
                    let canonical = self.canonicalSoundCloudUrl(pageUrl)
                    let encoded = canonical.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
                    resolveUrlOpt = URL(string: "https://api-v2.soundcloud.com/resolve?url=\(encoded)&client_id=\(clientId)")
                }
                guard let resolveUrl = resolveUrlOpt else {
                    completion(.failure(NSError(domain: "RiffAudio", code: 2, userInfo: [NSLocalizedDescriptionKey: "Invalid SoundCloud URL"])))
                    return
                }
                var req = URLRequest(url: resolveUrl)
                req.timeoutInterval = 10
                req.setValue(self.desktopUA, forHTTPHeaderField: "User-Agent")
                self.networkSession.dataTask(with: req) { data, resp, err in
                    if let httpResp = resp as? HTTPURLResponse, (httpResp.statusCode == 401 || httpResp.statusCode == 403) {
                        self.stateQueue.async {
                            self.scClientId = nil
                            self.scClientAt = 0
                        }
                        if attempt == 0 {
                            self.resolveSoundCloudStream(pageUrl: pageUrl, attempt: 1, completion: completion)
                            return
                        }
                    }
                    if let err = err {
                        completion(.failure(err))
                        return
                    }
                    guard let data = data,
                          let track = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                        completion(.failure(NSError(domain: "RiffAudio", code: 3, userInfo: [NSLocalizedDescriptionKey: "Invalid SoundCloud response"])))
                        return
                    }
                    let policy = (track["policy"] as? String ?? "").uppercased()
                    let media = track["media"] as? [String: Any] ?? [:]
                    let transcodings = media["transcodings"] as? [[String: Any]] ?? []
                    if policy == "SNIP" || policy == "BLOCK" || (track["snipped"] as? Bool) == true {
                        completion(.failure(NSError(domain: "RiffAudio", code: 4, userInfo: [NSLocalizedDescriptionKey: "SoundCloud preview only"])))
                        return
                    }
                    let candidates = transcodings.compactMap { tc -> (tcUrl: String, kind: String?, container: String?, ext: String, rank: Int)? in
                        guard let tcUrl = tc["url"] as? String, (tc["snipped"] as? Bool) != true else { return nil }
                        let fmt = tc["format"] as? [String: Any] ?? [:]
                        let proto = (fmt["protocol"] as? String ?? "").lowercased()
                        let mime = (fmt["mime_type"] as? String ?? "").lowercased()
                        if proto.contains("encrypted") || proto.contains("drm") || proto.contains("fairplay") || mime.contains("encrypted") || mime.contains("drm") || mime.contains("fairplay") {
                            return nil
                        }
                        if proto == "progressive" {
                            return (tcUrl, nil, nil, "mp3", 0)
                        }
                        if proto == "hls" && mime.contains("audio/mp4") {
                            return (tcUrl, "hls", "fmp4", "m4a", 1)
                        }
                        if proto == "hls" && mime.contains("audio/mpeg") {
                            return (tcUrl, "hls", "mp3", "mp3", 2)
                        }
                        return nil
                    }.sorted { $0.rank < $1.rank }

                    guard let chosen = candidates.first else {
                        completion(.failure(NSError(domain: "RiffAudio", code: 5, userInfo: [NSLocalizedDescriptionKey: "No playable SoundCloud stream"])))
                        return
                    }
                    let sep = chosen.tcUrl.contains("?") ? "&" : "?"
                    let authSuffix: String
                    if let ta = track["track_authorization"] as? String,
                       let encTa = ta.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) {
                        authSuffix = "\(sep)track_authorization=\(encTa)&client_id=\(clientId)"
                    } else {
                        authSuffix = "\(sep)client_id=\(clientId)"
                    }
                    guard let streamEndpoint = URL(string: chosen.tcUrl + authSuffix) else {
                        completion(.failure(NSError(domain: "RiffAudio", code: 6, userInfo: [NSLocalizedDescriptionKey: "Invalid SoundCloud transcoding URL"])))
                        return
                    }
                    var tcReq = URLRequest(url: streamEndpoint)
                    tcReq.timeoutInterval = 10
                    tcReq.setValue(self.desktopUA, forHTTPHeaderField: "User-Agent")
                    self.networkSession.dataTask(with: tcReq) { tcData, _, tcErr in
                        if let tcErr = tcErr {
                            completion(.failure(tcErr))
                            return
                        }
                        guard let tcData = tcData,
                              let tcJson = try? JSONSerialization.jsonObject(with: tcData) as? [String: Any],
                              let streamUrl = tcJson["url"] as? String,
                              !streamUrl.contains("/preview/"),
                              !streamUrl.contains("cf-preview-media"),
                              streamUrl.range(of: "cbc-encrypted", options: .caseInsensitive) == nil else {
                            completion(.failure(NSError(domain: "RiffAudio", code: 7, userInfo: [NSLocalizedDescriptionKey: "Missing SoundCloud stream URL"])))
                            return
                        }
                        let user = track["user"] as? [String: Any] ?? [:]
                        let artist = user["username"] as? String ?? ""
                        let title = track["title"] as? String ?? ""
                        let durMs = track["duration"] as? Double ?? 0
                        var payload: [String: Any] = [
                            "url": streamUrl,
                            "ext": chosen.ext,
                            "headers": ["User-Agent": self.desktopUA],
                            "artist": artist,
                            "title": title,
                            "duration": round(durMs / 1000.0)
                        ]
                        if let kind = chosen.kind { payload["kind"] = kind }
                        if let container = chosen.container { payload["container"] = container }
                        completion(.success(payload))
                    }.resume()
                }.resume()
            }
        }
    }

    private func canonicalSoundCloudUrl(_ raw: String) -> String {
        guard let url = URL(string: raw.trimmingCharacters(in: .whitespacesAndNewlines)) else { return raw }
        let path = url.path.replacingOccurrences(of: "/+$", with: "", options: .regularExpression)
        return "https://soundcloud.com\(path)"
    }

    private func fetchSoundCloudClientId(force: Bool, completion: @escaping (Result<String, Error>) -> Void) {
        stateQueue.async {
            let now = Date().timeIntervalSince1970
            if !force, let cid = self.scClientId, !cid.isEmpty, (self.scClientAt == 0 || (now - self.scClientAt) < 1800) {
                completion(.success(cid))
                return
            }
            self.scClientWaiters.append(completion)
            if self.scClientWaiters.count > 1 {
                return
            }

            func finish(_ result: Result<String, Error>) {
                self.stateQueue.async {
                    if case .success(let cid) = result {
                        self.scClientId = cid
                        self.scClientAt = Date().timeIntervalSince1970
                    }
                    let waiters = self.scClientWaiters
                    self.scClientWaiters.removeAll()
                    for w in waiters { w(result) }
                }
            }

            guard let homeUrl = URL(string: "https://soundcloud.com/") else {
                finish(.failure(NSError(domain: "RiffAudio", code: 8, userInfo: [NSLocalizedDescriptionKey: "Bad SoundCloud URL"])))
                return
            }
            var req = URLRequest(url: homeUrl)
            req.timeoutInterval = 8
            req.setValue(self.desktopUA, forHTTPHeaderField: "User-Agent")
            self.networkSession.dataTask(with: req) { [weak self] data, _, err in
                guard let self = self else { return }
                if let err = err {
                    finish(.failure(err))
                    return
                }
                guard let data = data, let html = String(data: data, encoding: .utf8) else {
                    finish(.failure(NSError(domain: "RiffAudio", code: 9, userInfo: [NSLocalizedDescriptionKey: "Empty SoundCloud page"])))
                    return
                }
                guard let assetRegex = try? NSRegularExpression(pattern: "https://a-v2\\.sndcdn\\.com/assets/[^\"]+\\.js") else {
                    finish(.failure(NSError(domain: "RiffAudio", code: 10, userInfo: [NSLocalizedDescriptionKey: "Regex error"])))
                    return
                }
                let nsHtml = html as NSString
                let matches = assetRegex.matches(in: html, range: NSRange(location: 0, length: nsHtml.length)).reversed()
                let urls = Array(matches.compactMap { URL(string: nsHtml.substring(with: $0.range)) }.prefix(8))

                func inspectScript(_ idx: Int) {
                    if idx >= urls.count {
                        finish(.failure(NSError(domain: "RiffAudio", code: 10, userInfo: [NSLocalizedDescriptionKey: "SoundCloud client_id not found"])))
                        return
                    }
                    var sReq = URLRequest(url: urls[idx])
                    sReq.timeoutInterval = 7
                    self.networkSession.dataTask(with: sReq) { sData, _, _ in
                        if let sData = sData, let js = String(data: sData, encoding: .utf8),
                           let idRegex = try? NSRegularExpression(pattern: "client_id\\s*[:=]\\s*\"([a-zA-Z0-9]{20,})\"") {
                            let nsJs = js as NSString
                            if let m = idRegex.firstMatch(in: js, range: NSRange(location: 0, length: nsJs.length)), m.numberOfRanges > 1 {
                                let cid = nsJs.substring(with: m.range(at: 1))
                                finish(.success(cid))
                                return
                            }
                        }
                        inspectScript(idx + 1)
                    }.resume()
                }

                inspectScript(0)
            }.resume()
        }
    }
}
