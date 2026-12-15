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
    private var scClientId: String?
    private var audioSessionActive = false
    private var isInBackground = false
    private var keepAlivePlayer: AVAudioPlayer?

    private let desktopUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    private let iosClientUA = "com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)"
    private let androidClientUA = "com.google.android.youtube/19.29.37 (Linux; U; Android 14) gzip"

    override public func load() {
        activateAudioSession(force: true)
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
        stopKeepAlive()
        endBgTask()
    }

    private func buildSilentWavData() -> Data {
        let sampleRate: UInt32 = 8000
        let channels: UInt16 = 1
        let bitsPerSample: UInt16 = 16
        let numSamples: UInt32 = sampleRate
        let dataBytes: UInt32 = numSamples * UInt32(channels) * UInt32(bitsPerSample / 8)
        let byteRate: UInt32 = sampleRate * UInt32(channels) * UInt32(bitsPerSample / 8)
        let blockAlign: UInt16 = channels * (bitsPerSample / 8)
        let riffSize: UInt32 = 36 + dataBytes
        var data = Data(capacity: Int(44 + dataBytes))
        func appendLE<T: FixedWidthInteger>(_ val: T) {
            var le = val.littleEndian
            withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
        }
        data.append(contentsOf: "RIFF".utf8)
        appendLE(riffSize)
        data.append(contentsOf: "WAVE".utf8)
        data.append(contentsOf: "fmt ".utf8)
        appendLE(UInt32(16))
        appendLE(UInt16(1))
        appendLE(channels)
        appendLE(sampleRate)
        appendLE(byteRate)
        appendLE(blockAlign)
        appendLE(bitsPerSample)
        data.append(contentsOf: "data".utf8)
        appendLE(dataBytes)
        data.append(Data(count: Int(dataBytes)))
        return data
    }

    private func startKeepAlive() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if self.keepAlivePlayer == nil {
                do {
                    let player = try AVAudioPlayer(data: self.buildSilentWavData())
                    player.numberOfLoops = -1
                    player.volume = 0.01
                    player.prepareToPlay()
                    self.keepAlivePlayer = player
                } catch {
                    return
                }
            }
            if let player = self.keepAlivePlayer, !player.isPlaying {
                player.play()
            }
        }
    }

    private func stopKeepAlive() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if let player = self.keepAlivePlayer, player.isPlaying {
                player.stop()
            }
        }
    }

    private func syncKeepAlive() {
        if nowLoading || (isInBackground && nowPlaying) {
            activateAudioSession(force: false)
            startKeepAlive()
        } else {
            stopKeepAlive()
        }
    }

    private func activateAudioSession(force: Bool = false) {
        let session = AVAudioSession.sharedInstance()
        let needsCategory = session.category != .playback || session.mode != .default || !session.categoryOptions.isEmpty
        if !force && audioSessionActive && !needsCategory {
            return
        }
        do {
            if needsCategory || force {
                try session.setCategory(.playback, mode: .default, options: [])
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
                self.activateAudioSession(force: true)
                self.nowPlaying = true
                self.syncKeepAlive()
                self.applyNowPlayingInfo()
                self.emitAction("play")
                return .success
            }
            cc.pauseCommand.isEnabled = true
            cc.pauseCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.nowPlaying = false
                self.nowLoading = false
                self.syncKeepAlive()
                self.applyNowPlayingInfo()
                self.emitAction("pause")
                return .success
            }
            cc.togglePlayPauseCommand.isEnabled = true
            cc.togglePlayPauseCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                let action = self.nowPlaying ? "pause" : "play"
                if action == "play" {
                    self.activateAudioSession(force: true)
                    self.nowPlaying = true
                } else {
                    self.nowPlaying = false
                    self.nowLoading = false
                }
                self.syncKeepAlive()
                self.applyNowPlayingInfo()
                self.emitAction(action)
                return .success
            }
            cc.stopCommand.isEnabled = true
            cc.stopCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.nowPlaying = false
                self.nowLoading = false
                self.syncKeepAlive()
                self.applyNowPlayingInfo()
                self.emitAction("stop")
                return .success
            }
            cc.nextTrackCommand.isEnabled = true
            cc.nextTrackCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.activateAudioSession(force: true)
                self.nowLoading = true
                self.beginBgTask()
                self.startKeepAlive()
                self.emitAction("next")
                return .success
            }
            cc.previousTrackCommand.isEnabled = true
            cc.previousTrackCommand.addTarget { [weak self] _ in
                guard let self = self else { return .commandFailed }
                self.activateAudioSession(force: true)
                self.nowLoading = true
                self.beginBgTask()
                self.startKeepAlive()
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
            startKeepAlive()
            applyNowPlayingInfo()
        }
    }

    @objc private func handleWillEnterForeground(_ notification: Notification) {
        isInBackground = false
        if nowPlaying || nowLoading {
            activateAudioSession(force: false)
            applyNowPlayingInfo()
        }
        syncKeepAlive()
    }

    @objc private func handleMediaReset(_ notification: Notification) {
        audioSessionActive = false
        keepAlivePlayer = nil
        activateAudioSession(force: true)
        configureRemoteCommands()
        syncKeepAlive()
        applyNowPlayingInfo()
    }

    @objc private func handleInterruption(_ notification: Notification) {
        guard let info = notification.userInfo,
              let rawType = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: rawType) else { return }

        if type == .began {
            audioSessionActive = false
            stopKeepAlive()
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
            syncKeepAlive()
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
            activateAudioSession(force: !wasActive)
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
        syncKeepAlive()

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
        stopKeepAlive()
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

    @objc func resolveStream(_ call: CAPPluginCall) {
        let target = call.getString("target") ?? ""
        if target.isEmpty {
            call.reject("missing target")
            return
        }
        if target.contains("soundcloud.com") {
            resolveSoundCloudStream(pageUrl: target) { result in
                switch result {
                case .success(let payload):
                    call.resolve(payload)
                case .failure(let err):
                    call.reject(err.localizedDescription)
                }
            }
            return
        }
        if let videoId = extractYouTubeId(target) {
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

    private func resolveYouTubeStream(videoId: String, completion: @escaping (Result<[String: Any], Error>) -> Void) {
        let clients: [[String: String]] = [
            [
                "clientName": "IOS",
                "clientVersion": "19.29.1",
                "clientId": "5",
                "deviceMake": "Apple",
                "deviceModel": "iPhone16,2",
                "osName": "iPhone",
                "osVersion": "17.5.1.21F90",
                "ua": iosClientUA
            ],
            [
                "clientName": "ANDROID",
                "clientVersion": "19.29.37",
                "clientId": "3",
                "deviceMake": "Google",
                "deviceModel": "Pixel 8 Pro",
                "osName": "Android",
                "osVersion": "14",
                "ua": androidClientUA
            ]
        ]

        func tryClient(index: Int, lastError: Error?) {
            if index >= clients.count {
                completion(.failure(lastError ?? NSError(domain: "RiffAudio", code: 1, userInfo: [NSLocalizedDescriptionKey: "Failed to resolve YouTube stream"])))
                return
            }
            let cfg = clients[index]
            let ua = cfg["ua"] ?? iosClientUA
            guard let endpoint = URL(string: "https://www.youtube.com/youtubei/v1/player?prettyPrint=false") else {
                tryClient(index: index + 1, lastError: lastError)
                return
            }
            var req = URLRequest(url: endpoint)
            req.httpMethod = "POST"
            req.timeoutInterval = 15
            req.setValue(ua, forHTTPHeaderField: "User-Agent")
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.setValue(cfg["clientId"], forHTTPHeaderField: "X-Youtube-Client-Name")
            req.setValue(cfg["clientVersion"], forHTTPHeaderField: "X-Youtube-Client-Version")

            var clientDict: [String: Any] = [
                "clientName": cfg["clientName"] ?? "IOS",
                "clientVersion": cfg["clientVersion"] ?? "19.29.1",
                "deviceMake": cfg["deviceMake"] ?? "Apple",
                "deviceModel": cfg["deviceModel"] ?? "iPhone16,2",
                "osName": cfg["osName"] ?? "iPhone",
                "osVersion": cfg["osVersion"] ?? "17.5.1.21F90",
                "hl": "en",
                "timeZone": "UTC",
                "utcOffsetMinutes": 0
            ]
            if cfg["clientName"] == "ANDROID" {
                clientDict["androidSdkVersion"] = 34
            }
            let payload: [String: Any] = [
                "context": ["client": clientDict],
                "videoId": videoId,
                "contentCheckOk": true,
                "racyCheckOk": true
            ]
            req.httpBody = try? JSONSerialization.data(withJSONObject: payload)

            URLSession.shared.dataTask(with: req) { data, _, err in
                if let err = err {
                    tryClient(index: index + 1, lastError: err)
                    return
                }
                guard let data = data,
                      let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                    tryClient(index: index + 1, lastError: lastError)
                    return
                }
                let details = json["videoDetails"] as? [String: Any] ?? [:]
                let rawAuthor = details["author"] as? String ?? ""
                let artist = rawAuthor.replacingOccurrences(of: "\\s*-\\s*Topic$", with: "", options: [.regularExpression, .caseInsensitive])
                let title = details["title"] as? String ?? ""
                let duration = Double(details["lengthSeconds"] as? String ?? "") ?? 0
                let streaming = json["streamingData"] as? [String: Any] ?? [:]
                let formats = streaming["adaptiveFormats"] as? [[String: Any]] ?? []

                let aacFormats = formats.filter {
                    let mime = ($0["mimeType"] as? String ?? "").lowercased()
                    return ($0["url"] as? String) != nil && mime.contains("audio/mp4")
                }.sorted {
                    let b0 = $0["bitrate"] as? Int ?? 0
                    let b1 = $1["bitrate"] as? Int ?? 0
                    return b0 > b1
                }

                let tryHlsOrNext = {
                    if let hlsManifest = streaming["hlsManifestUrl"] as? String, let hlsUrl = URL(string: hlsManifest) {
                        var hlsReq = URLRequest(url: hlsUrl)
                        hlsReq.timeoutInterval = 15
                        hlsReq.setValue(ua, forHTTPHeaderField: "User-Agent")
                        URLSession.shared.dataTask(with: hlsReq) { m3uData, _, _ in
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
                            tryClient(index: index + 1, lastError: lastError)
                        }.resume()
                        return
                    }
                    tryClient(index: index + 1, lastError: lastError)
                }

                if let preferred = aacFormats.first(where: { ($0["itag"] as? Int) == 140 }) ?? aacFormats.first,
                   let directUrl = preferred["url"] as? String {
                    self.verifyDirectUrl(directUrl, ua: ua) { ok in
                        if ok {
                            completion(.success([
                                "url": directUrl,
                                "ext": "m4a",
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

        tryClient(index: 0, lastError: nil)
    }

    private func verifyDirectUrl(_ urlStr: String, ua: String, completion: @escaping (Bool) -> Void) {
        guard let url = URL(string: urlStr) else {
            completion(false)
            return
        }
        var req = URLRequest(url: url)
        req.httpMethod = "GET"
        req.timeoutInterval = 8
        req.setValue("bytes=0-1023", forHTTPHeaderField: "Range")
        req.setValue(ua, forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: req) { _, resp, err in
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

    private func resolveSoundCloudStream(pageUrl: String, completion: @escaping (Result<[String: Any], Error>) -> Void) {
        fetchSoundCloudClientId(force: false) { [weak self] cidResult in
            guard let self = self else { return }
            switch cidResult {
            case .failure(let err):
                completion(.failure(err))
            case .success(let clientId):
                let canonical = self.canonicalSoundCloudUrl(pageUrl)
                guard let encoded = canonical.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
                      let resolveUrl = URL(string: "https://api-v2.soundcloud.com/resolve?url=\(encoded)&client_id=\(clientId)") else {
                    completion(.failure(NSError(domain: "RiffAudio", code: 2, userInfo: [NSLocalizedDescriptionKey: "Invalid SoundCloud URL"])))
                    return
                }
                var req = URLRequest(url: resolveUrl)
                req.timeoutInterval = 15
                req.setValue(self.desktopUA, forHTTPHeaderField: "User-Agent")
                URLSession.shared.dataTask(with: req) { data, resp, err in
                    if let httpResp = resp as? HTTPURLResponse, (httpResp.statusCode == 401 || httpResp.statusCode == 403) {
                        self.scClientId = nil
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
                    let policy = track["policy"] as? String ?? ""
                    let media = track["media"] as? [String: Any] ?? [:]
                    let transcodings = media["transcodings"] as? [[String: Any]] ?? []
                    if policy == "SNIP" || transcodings.contains(where: { ($0["snipped"] as? Bool) == true }) {
                        completion(.failure(NSError(domain: "RiffAudio", code: 4, userInfo: [NSLocalizedDescriptionKey: "SoundCloud preview only"])))
                        return
                    }
                    let candidates = transcodings.compactMap { tc -> (tcUrl: String, kind: String?, container: String?, ext: String, rank: Int)? in
                        guard let tcUrl = tc["url"] as? String, (tc["snipped"] as? Bool) != true else { return nil }
                        let fmt = tc["format"] as? [String: Any] ?? [:]
                        let proto = fmt["protocol"] as? String ?? ""
                        let mime = (fmt["mime_type"] as? String ?? "").lowercased()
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
                    let auth = (track["track_authorization"] as? String).map { "?track_authorization=\($0)&client_id=\(clientId)" } ?? "?client_id=\(clientId)"
                    guard let streamEndpoint = URL(string: chosen.tcUrl + auth) else {
                        completion(.failure(NSError(domain: "RiffAudio", code: 6, userInfo: [NSLocalizedDescriptionKey: "Invalid SoundCloud transcoding URL"])))
                        return
                    }
                    var tcReq = URLRequest(url: streamEndpoint)
                    tcReq.timeoutInterval = 15
                    tcReq.setValue(self.desktopUA, forHTTPHeaderField: "User-Agent")
                    URLSession.shared.dataTask(with: tcReq) { tcData, _, tcErr in
                        if let tcErr = tcErr {
                            completion(.failure(tcErr))
                            return
                        }
                        guard let tcData = tcData,
                              let tcJson = try? JSONSerialization.jsonObject(with: tcData) as? [String: Any],
                              let streamUrl = tcJson["url"] as? String else {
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
        if let cid = scClientId, !force {
            completion(.success(cid))
            return
        }
        guard let homeUrl = URL(string: "https://soundcloud.com/") else {
            completion(.failure(NSError(domain: "RiffAudio", code: 8, userInfo: [NSLocalizedDescriptionKey: "Bad SoundCloud URL"])))
            return
        }
        var req = URLRequest(url: homeUrl)
        req.timeoutInterval = 15
        req.setValue(desktopUA, forHTTPHeaderField: "User-Agent")
        URLSession.shared.dataTask(with: req) { [weak self] data, _, err in
            guard let self = self else { return }
            if let err = err {
                completion(.failure(err))
                return
            }
            guard let data = data, let html = String(data: data, encoding: .utf8) else {
                completion(.failure(NSError(domain: "RiffAudio", code: 9, userInfo: [NSLocalizedDescriptionKey: "Empty SoundCloud page"])))
                return
            }
            guard let assetRegex = try? NSRegularExpression(pattern: "https://a-v2\\.sndcdn\\.com/assets/[^\"]+\\.js") else { return }
            let nsHtml = html as NSString
            let matches = assetRegex.matches(in: html, range: NSRange(location: 0, length: nsHtml.length)).reversed()
            let urls = matches.compactMap { URL(string: nsHtml.substring(with: $0.range)) }

            func inspectScript(_ idx: Int) {
                if idx >= urls.count {
                    completion(.failure(NSError(domain: "RiffAudio", code: 10, userInfo: [NSLocalizedDescriptionKey: "SoundCloud client_id not found"])))
                    return
                }
                var sReq = URLRequest(url: urls[idx])
                sReq.timeoutInterval = 15
                URLSession.shared.dataTask(with: sReq) { sData, _, _ in
                    if let sData = sData, let js = String(data: sData, encoding: .utf8),
                       let idRegex = try? NSRegularExpression(pattern: "client_id\\s*[:=]\\s*\"([a-zA-Z0-9]{20,})\"") {
                        let nsJs = js as NSString
                        if let m = idRegex.firstMatch(in: js, range: NSRange(location: 0, length: nsJs.length)), m.numberOfRanges > 1 {
                            let cid = nsJs.substring(with: m.range(at: 1))
                            self.scClientId = cid
                            completion(.success(cid))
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
