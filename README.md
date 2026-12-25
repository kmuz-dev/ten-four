# Ten-Four

**Talk to your computer. Have it understand you.**

Ten-Four is a free speech-to-text app.

Hold a shortcut, speak, let go, and the text is typed into whatever app you're using: your AI agent, your email, your notes. The name is radio slang for "message received".

## What Ten-Four does

- **Smart Format** tidies spoken rambling into clean sentences before it is pasted.
- **App Styles** adapt Smart Format to the app you're dictating into, so a chat message reads casually and an email reads properly.
- **Snippets** expand a short spoken phrase into text you type often.
- **Spoken line breaks** let you say "new line" or "new paragraph".
- **The recording island** sits in the Mac's notch and shows your words live while you speak.
- **Its own look and sound**: the Tally Light design system, the pocket-recorder icon and start and stop sounds.

## Privacy

Speech is transcribed on your Mac.
Smart Format and App Styles are the exception: when you turn them on, the transcribed text is sent to the language model provider you choose, such as Groq, OpenAI or Anthropic, using your own API key.
App Styles also sends the name of the app you're typing into, so the model can match its tone.
Your audio never leaves your Mac.
Leave them off and Ten-Four works fully offline.

## Install

Ten-Four currently runs on Apple Silicon Macs.

1. Download the latest `Ten-Four` build from [Releases](../../releases).
2. Move `Ten-Four.app` to your Applications folder.
3. Open it. Ten-Four is not notarised by Apple yet, so macOS will block the first launch.
   Go to **System Settings > Privacy & Security**, scroll down and choose **Open Anyway**.
4. Grant **Microphone** and **Accessibility** access when asked.
5. Pick a speech model in the setup screen.
6. Hold **Option + Space**, speak, and let go.

Ten-Four does not update itself.
Check [Releases](../../releases) for new versions.

## Windows, Linux and Intel Macs

There is no ready-made Ten-Four download for these yet, but you can build it yourself.
The code is cross-platform, but I have only tested it on a Mac, so expect rough edges.
Follow [BUILD.md](BUILD.md) for your system.
It lists the extra tools that Windows and Linux need, and the [build command](BUILD.md#4-build-for-production) for each system.
On Windows and Linux, a few things work differently:

- **App Styles** can't tell which app you're typing into yet, so Smart Format always uses its default style.
- **The recording island** appears as a floating bar, since there's no notch.
- Windows will warn that the app is unrecognised the first time. Choose **More info**, then **Run anyway**.

If you try it, please [open an issue](../../issues) saying what worked and what didn't.
That's how a proper Windows and Linux release will happen.

## Build from source

See [BUILD.md](BUILD.md) for what each system needs first.

```bash
bun install
bun run tauri dev
```

The command-line flags are listed in [AGENTS.md](AGENTS.md#cli-parameters).

## Reporting problems

Please [open an issue](../../issues) here.

## Credits

Ten-Four uses [Whisper](https://github.com/openai/whisper) by OpenAI, [ggml](https://github.com/ggml-org/ggml), [Silero VAD](https://github.com/snakers4/silero-vad) and [Tauri](https://tauri.app).

## License

MIT, see [LICENSE](LICENSE) for the copyright notices.
