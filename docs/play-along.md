# Play-along and playable kits

Opening a kit mounts the 3D viewer and a play deck. The deck is a separate script, loaded only then. The gallery does not load the audio code.

The voices are synthesized in the browser with the Web Audio API. They are not samples of a Ludwig, Gretsch, Yamaha, or any other brand, and they are not "the" recording of a catalog kit. `soundProfile` on each kit picks a character bucket. The bucket only scales pitch, decay, brightness, and noise. Piece diameter and depth move the pitch and the tom decay. A calfskin head softens the attack. A snare adds a high noise layer for the wires.

## Buckets

| Bucket | What the voice does |
| --- | --- |
| vintage-maple-warm | Lower pitch, longer decay, less brightness |
| vintage-jazz-bronze | A bit higher, longer, and more cymbal wash |
| vintage-brass-snare | Brighter, shorter, more noise |
| vintage-german-beech | Controlled, shorter decay, less noise |
| vintage-japanese-rock | Tighter decay, a bit brighter |
| modern-maple-pro | The neutral reference |
| modern-hybrid | Slightly brighter than the reference |
| metal-shell-snare | Highest pitch, shortest, brightest |
| exotic-hardwood | Lower, drier, less noise |
| cymbals-bell-bronze | Darker partials, longer cymbal decay |

A kick is a falling sine plus a short click. A tom is the same idea at a pitch set by diameter. A snare is a triangle tone, a band-passed noise, and a brighter wire layer. A hi-hat is six slightly out-of-tune squares plus noise; H is closed and O is open. A crash or ride is filtered noise plus a few inharmonic partials. Hitting the same cymbal again within about 220 ms, or pressing X, chokes it.

No sample library is vendored. A search for a small CC0 kit that could be retuned per bucket and still stay light was not worth the download: the synthesized voice stays in the script, has no extra licence, and can follow shell size. It also sounds like a synthesizer. That limit is intentional and should stay visible in the deck: "SYNTHESIZED CHARACTER, NOT A RECORDING OF THIS KIT."

## Playing

- Click or tap a drum or cymbal in the viewer. A drag is an orbit, not a hit. The piece scales for a moment. Shift is louder.
- Pads under the viewer, and these keys: B bass, S snare, 1–4 toms, H hat, O open hat, C crash, R ride, X choke. Shift is louder. Alt is softer.
- Keys are ignored while a text field is focused.

## Play-along

The file input and the drop zone accept MP3, WAV, M4A, and OGG. `decodeAudioData` reads the bytes in memory. Nothing is uploaded. A bad type or a file the browser cannot decode shows: "COULD NOT READ THAT FILE. USE MP3, WAV, M4A, OR OGG." If the browser has no Web Audio, the deck says so.

Transport: play, pause, return to the start, click the waveform to seek, mark in and mark out, loop that section, speed from 0.5x to 1.25x. Kit volume and track volume are separate. Track delay is in milliseconds. A positive delay starts the file later. A negative delay starts it further into the file so the track sits earlier against your hands.

The metronome is a click. Tap sets the tempo from the gaps between taps. Loading a file also runs a short autocorrelation on the first 30 seconds and fills BPM with a guess. The guess is often wrong on rubato or on material without a clear pulse. Edit it.

Record take mixes the kit, the track, and the metronome into a local blob and plays that blob back in the page. The blob is not uploaded. Recording needs `MediaRecorder`. If the browser does not have it, the deck says recording is unavailable.

## Limits

- The voices are simple synthesizer drums. They do not have a recorded shell, a real snare bed, or a recorded cymbal.
- The first hit waits on the audio context resume, so it can be late. Later hits are scheduled immediately.
- Velocity is three keyboard steps, or a small random range on a click. It is not a measured stick speed.
- Track delay is a start offset, not a continuously variable latency compensator.
- BPM detection is an estimate.
- A recorded take is the mix as the speakers heard it. It is not a multitrack export.
- One play deck is mounted for the open card. The keyboard follows that kit.
