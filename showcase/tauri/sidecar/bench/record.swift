// The recordings helper's recorder (the owner, 2026-12-03). Not in the app: bench/record.mjs compiles it with
// /usr/bin/swiftc into bench/record (git-ignored) and starts it. Records from the default microphone to AAC .m4a,
// mono, 48 kHz. Nothing reaches the network.
//
//   record --status               {"access":"granted|denied|restricted|notDetermined","device":"<input's name>"}
//   record --check                the same, asking for the microphone first if macOS hasn't been told yet
//   record <file.m4a> [--seconds N]
//                                 records until a line (or the end) comes on stdin, or for N seconds;
//                                 {"ok":true,"seconds":2.4} or {"ok":false,"error":"..."}
import AVFoundation
import CoreAudio
import Foundation

func emit(_ d: [String: Any]) {
    let data = try! JSONSerialization.data(withJSONObject: d)
    FileHandle.standardOutput.write(data)
    FileHandle.standardOutput.write("\n".data(using: .utf8)!)
}

func accessName(_ s: AVAuthorizationStatus) -> String {
    switch s {
    case .authorized: return "granted"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "notDetermined"
    @unknown default: return "unknown"
    }
}

func defaultInputName() -> String {
    var id = AudioDeviceID(0)
    var size = UInt32(MemoryLayout<AudioDeviceID>.size)
    var addr = AudioObjectPropertyAddress(
        mSelector: kAudioHardwarePropertyDefaultInputDevice,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain)
    guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &addr, 0, nil, &size, &id) == noErr, id != 0
    else { return "" }
    var name: Unmanaged<CFString>?
    var nameSize = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
    addr.mSelector = kAudioObjectPropertyName
    guard AudioObjectGetPropertyData(id, &addr, 0, nil, &nameSize, &name) == noErr, let n = name else { return "" }
    return n.takeRetainedValue() as String
}

func status() -> [String: Any] {
    ["access": accessName(AVCaptureDevice.authorizationStatus(for: .audio)), "device": defaultInputName()]
}

let args = Array(CommandLine.arguments.dropFirst())

if args.first == "--status" {
    emit(status())
    exit(0)
}

if args.first == "--check" {
    if AVCaptureDevice.authorizationStatus(for: .audio) == .notDetermined {
        let done = DispatchSemaphore(value: 0)
        AVCaptureDevice.requestAccess(for: .audio) { _ in done.signal() }
        done.wait()
    }
    emit(status())
    exit(0)
}

guard let file = args.first, file.hasSuffix(".m4a") else {
    emit(["ok": false, "error": "usage: record <file.m4a> [--seconds N] | --check | --status"])
    exit(2)
}
var seconds: Double? = nil
if let i = args.firstIndex(of: "--seconds"), i + 1 < args.count { seconds = Double(args[i + 1]) }

guard AVCaptureDevice.authorizationStatus(for: .audio) == .authorized else {
    emit(["ok": false, "error": "microphone"])
    exit(1)
}

let settings: [String: Any] = [
    AVFormatIDKey: kAudioFormatMPEG4AAC,
    AVSampleRateKey: 48_000,
    AVNumberOfChannelsKey: 1,
    AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue,
]
let recorder: AVAudioRecorder
do {
    recorder = try AVAudioRecorder(url: URL(fileURLWithPath: file), settings: settings)
} catch {
    emit(["ok": false, "error": "could not start: \(error.localizedDescription)"])
    exit(1)
}
guard recorder.prepareToRecord(), recorder.record() else {
    emit(["ok": false, "error": "could not start recording"])
    exit(1)
}

// Stop on a line or the end of stdin (the Node side sends one when a key is pressed), or after --seconds.
// At most 120 s either way: the sentences are short.
final class Flag: @unchecked Sendable { var stop = false }
let flag = Flag()
if seconds == nil {
    Thread.detachNewThread {
        _ = readLine()
        flag.stop = true
    }
}
let limit = Date().addingTimeInterval(min(seconds ?? 120, 120))
while !flag.stop && Date() < limit {
    RunLoop.main.run(until: Date().addingTimeInterval(0.02))
}
let took = recorder.currentTime
recorder.stop()
let size = (try? FileManager.default.attributesOfItem(atPath: file)[.size] as? NSNumber)?.intValue ?? 0
if size == 0 {
    emit(["ok": false, "error": "nothing was written"])
    exit(1)
}
emit(["ok": true, "seconds": (took * 10).rounded() / 10])
