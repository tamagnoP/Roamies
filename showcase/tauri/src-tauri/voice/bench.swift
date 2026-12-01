// Local-only build (the owner's second queue, item 6, steps 1 and 5, his yes of 2026-12-01): the recogniser bench,
// compiled only into the debug bench build of the voice helper (build.rs: -D ROAMIES_BENCH, debug builds only, written
// to target/voice-bench, never to binaries/). The app's helper, debug or release, has none of this.
//   roamies-voice-bench --bench-status                      the models' status for this process, as JSON; asks nothing
//   roamies-voice-bench --bench-size [speech|dictation]     for the owner's run only: what macOS would download for that
//                                                           engine and how large, read from the install request's
//                                                           progress; it never starts the download (no downloadAndInstall)
//   roamies-voice-bench --bench <words> <engine> <file>...  one JSON line per file: the top text, the alternatives, and
//                                                           the time from the end of the audio to the final text.
//     words:  none, ctx (the three words the helper had before the word list), or a JSON file holding a list of strings
//     engine: speech (SpeechTranscriber, the helper's preset), dictation (DictationTranscriber, progressive short
//             dictation), dictation-lm (the same with a language model made on the Mac from the words)
// --bench-status and --bench never ask for a model: no install request and no reservation. While the engine's model
// doesn't count as installed for this process, --bench prints the status and exits 3, transcribing nothing.
#if ROAMIES_BENCH
import AVFoundation
import Foundation
import Speech

@available(macOS 26, *)
enum Bench {
    /// The context words the helper had before the word list (item 5).
    static let ctxWords = ["Mission Control", "Super Productivity", "Jarvis"]

    static func locale() async -> Locale {
        let want = ProcessInfo.processInfo.environment["BENCH_LOCALE"].map { Locale(identifier: $0) } ?? Locale.current
        if let l = await SpeechTranscriber.supportedLocale(equivalentTo: want) { return l }
        return await SpeechTranscriber.supportedLocale(equivalentTo: Locale(identifier: "en-US")) ?? Locale(identifier: "en-US")
    }

    static func describe(_ s: AssetInventory.Status) -> String {
        switch s {
        case .unsupported: return "unsupported"
        case .supported: return "supported"
        case .downloading: return "downloading"
        case .installed: return "installed"
        @unknown default: return "unknown"
        }
    }

    static func dictation(_ loc: Locale, hints: Set<DictationTranscriber.ContentHint> = [.shortForm]) -> DictationTranscriber {
        DictationTranscriber(locale: loc, contentHints: hints, transcriptionOptions: [.punctuation], reportingOptions: [.volatileResults, .alternativeTranscriptions], attributeOptions: [])
    }

    static func status() async -> [String: Any] {
        let loc = await locale()
        let plain = await AssetInventory.status(forModules: [SpeechTranscriber(locale: loc, preset: .progressiveTranscription)])
        let alts = await AssetInventory.status(forModules: [SpeechTranscriber(locale: loc, preset: AnalyzerRecognizer.withAlternatives)])
        let dict = await AssetInventory.status(forModules: [dictation(loc)])
        let installed = await SpeechTranscriber.installedLocales.map(\.identifier).sorted()
        let dictInstalled = await DictationTranscriber.installedLocales.map(\.identifier).sorted()
        let reserved = await AssetInventory.reservedLocales.map(\.identifier).sorted()
        return ["type": "bench_status", "locale": loc.identifier, "progressive": describe(plain), "withAlternatives": describe(alts), "dictation": describe(dict), "installedLocales": installed, "dictationInstalledLocales": dictInstalled, "reservedLocales": reserved, "maximumReservedLocales": AssetInventory.maximumReservedLocales, "process": ProcessInfo.processInfo.processName]
    }

    /// A language model made on the Mac from the words (each phrase counted as often as the others), for dictation-lm.
    static func languageModel(_ words: [String], locale: Locale) async throws -> SFSpeechLanguageModel.Configuration {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("roamies-voice-bench-lm-\(ProcessInfo.processInfo.processIdentifier)")
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let data = SFCustomLanguageModelData(locale: locale, identifier: "roamies.bench", version: "1")
        for w in words { data.insert(phraseCount: .init(phrase: w, count: 10)) }
        let asset = dir.appendingPathComponent("data.bin")
        try await data.export(to: asset)
        let cfg = SFSpeechLanguageModel.Configuration(languageModel: dir.appendingPathComponent("lm"), vocabulary: dir.appendingPathComponent("vocab"))
        try await SFSpeechLanguageModel.prepareCustomLanguageModel(for: asset, configuration: cfg)
        return cfg
    }

    /// One file, fed in real time in 100 ms buffers as the microphone would give it.
    static func transcribe(_ path: String, words: [String], engine: String, lm: SFSpeechLanguageModel.Configuration?, locale: Locale) async throws -> [String: Any] {
        let module: any SpeechModule
        let reader: Task<[(String, [String])], Error>
        if engine == "speech" {
            let tr = SpeechTranscriber(locale: locale, preset: AnalyzerRecognizer.withAlternatives)
            module = tr
            reader = Task {
                var out: [(String, [String])] = []
                for try await r in tr.results where r.isFinal { out.append((String(r.text.characters), r.alternatives.map { String($0.characters) })) }
                return out
            }
        } else {
            let tr = dictation(locale, hints: lm.map { [.shortForm, .customizedLanguage(modelConfiguration: $0)] } ?? [.shortForm])
            module = tr
            reader = Task {
                var out: [(String, [String])] = []
                for try await r in tr.results where r.isFinal { out.append((String(r.text.characters), r.alternatives.map { String($0.characters) })) }
                return out
            }
        }
        let analyzer = SpeechAnalyzer(modules: [module])
        if !words.isEmpty { let c = AnalysisContext(); c.contextualStrings[.general] = words; try await analyzer.setContext(c) }
        let file = try AVAudioFile(forReading: URL(fileURLWithPath: path))
        let target = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: [module]) ?? file.processingFormat
        let (stream, cont) = AsyncStream<AnalyzerInput>.makeStream()
        try await analyzer.start(inputSequence: stream)
        let chunk = AVAudioFrameCount(file.processingFormat.sampleRate / 10)
        let conv = file.processingFormat == target ? nil : AVAudioConverter(from: file.processingFormat, to: target)
        let t0 = Date()
        var seconds = 0.0
        while file.framePosition < file.length {
            guard let buf = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: chunk) else { break }
            try file.read(into: buf, frameCount: chunk)
            if buf.frameLength == 0 { break }
            seconds += Double(buf.frameLength) / file.processingFormat.sampleRate
            if let conv {
                let cap = AVAudioFrameCount(Double(buf.frameLength) * target.sampleRate / buf.format.sampleRate) + 32
                guard let o = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: cap) else { break }
                var fed = false, err: NSError?
                conv.convert(to: o, error: &err) { _, st in if fed { st.pointee = .noDataNow; return nil }; fed = true; st.pointee = .haveData; return buf }
                if err == nil && o.frameLength > 0 { cont.yield(AnalyzerInput(buffer: o)) }
            } else { cont.yield(AnalyzerInput(buffer: buf)) }
            let ahead = seconds - Date().timeIntervalSince(t0)
            if ahead > 0 { try await Task.sleep(nanoseconds: UInt64(ahead * 1e9)) }
        }
        let end = Date()
        cont.finish()
        try await analyzer.finalizeAndFinishThroughEndOfInput()
        let segs = try await reader.value
        let joined: (String, String) -> String = { a, b in a.isEmpty ? b : b.isEmpty ? a : a + " " + b }
        let top = segs.map(\.0).reduce("", joined).trimmingCharacters(in: .whitespaces)
        let alts = Context.wholeAlternatives(segs.map { (text: $0.0, alts: $0.1) }, join: joined)
        return ["file": path, "engine": engine, "words": words.count, "top": top, "alts": alts, "audioSeconds": (seconds * 100).rounded() / 100, "endToFinalMs": Int(Date().timeIntervalSince(end) * 1000)]
    }

    static func line(_ o: [String: Any]) {
        if let d = try? JSONSerialization.data(withJSONObject: o), let s = String(data: d, encoding: .utf8) { print(s) }
    }

    static func words(_ arg: String) -> [String]? {
        if arg == "none" { return [] }
        if arg == "ctx" { return ctxWords }
        guard let d = FileManager.default.contents(atPath: arg), let a = try? JSONSerialization.jsonObject(with: d) as? [String] else { return nil }
        return Array(a.prefix(100))
    }

    static func run(_ args: [String]) async -> Int32 {
        let st = await status()
        if args.contains("--bench-status") { line(st); return 0 }
        if let s = args.firstIndex(of: "--bench-size") {
            let loc = await locale(), which = s + 1 < args.count ? args[s + 1] : "speech"
            let module: any SpeechModule = which == "dictation" ? dictation(loc) : SpeechTranscriber(locale: loc, preset: AnalyzerRecognizer.withAlternatives)
            do {
                guard let req = try await AssetInventory.assetInstallationRequest(supporting: [module]) else { line(["type": "bench_size", "engine": which, "locale": loc.identifier, "download": "nothing: already installed"]); return 0 }
                let p = req.progress
                line(["type": "bench_size", "engine": which, "locale": loc.identifier, "download": "\(which == "dictation" ? "dictation" : "speech") model for \(loc.identifier)", "totalBytes": p.totalUnitCount, "completedBytes": p.completedUnitCount, "described": p.localizedAdditionalDescription ?? "", "started": false])
            } catch { line(["type": "bench_size", "engine": which, "error": error.localizedDescription]) }
            return 0
        }
        guard let i = args.firstIndex(of: "--bench"), i + 2 < args.count, let words = words(args[i + 1]), ["speech", "dictation", "dictation-lm"].contains(args[i + 2]) else { return 2 }
        let engine = args[i + 2]
        guard st[engine == "speech" ? "withAlternatives" : "dictation"] as? String == "installed" else { line(st); return 3 }
        let loc = await locale()
        var lm: SFSpeechLanguageModel.Configuration?
        if engine == "dictation-lm" {
            do { lm = try await languageModel(words.isEmpty ? ctxWords : words, locale: loc) } catch { line(["type": "bench_lm", "error": error.localizedDescription]); return 4 }
        }
        for f in args[(i + 3)...] {
            do { line(try await transcribe(f, words: words, engine: engine, lm: lm, locale: loc)) } catch { line(["file": f, "error": error.localizedDescription]) }
        }
        return 0
    }
}

func runBench(_ args: [String]) -> Never {
    setvbuf(stdout, nil, _IOLBF, 0)
    guard #available(macOS 26, *) else { print("{\"type\":\"bench_status\",\"error\":\"needs macOS 26\"}"); exit(2) }
    let done = DispatchSemaphore(value: 0)
    var code: Int32 = 0
    Task { code = await Bench.run(args); done.signal() }
    done.wait()
    exit(code)
}
#endif
