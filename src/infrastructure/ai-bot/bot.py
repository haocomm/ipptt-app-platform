import os
os.environ["PROTOCOL_BUFFERS_PYTHON_IMPLEMENTATION"] = "python"

try:
    import pymumble_py3 as pymumble
except ImportError:
    import pymumble.pymumble_py3 as pymumble
from google import genai
import speech_recognition as sr
from pydub import AudioSegment
from gtts import gTTS
import io
import time
import threading
import sys

# --- CONFIGURATION (from environment variables) ---
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "")
MUMBLE_HOST = os.environ.get("MUMBLE_HOST", "mumble")
MUMBLE_PORT = int(os.environ.get("MUMBLE_PORT", "64738"))
MUMBLE_USER = os.environ.get("MUMBLE_USER", "AI-bot")
MUMBLE_PASS = os.environ.get("MUMBLE_PASSWORD", "")
MUMBLE_CHANNEL = os.environ.get("MUMBLE_CHANNEL", "")
BOT_PROMPT = os.environ.get("BOT_PROMPT", "You are a helpful AI assistant. Answer briefly and politely in Thai.")
STT_LANGUAGE = os.environ.get("STT_LANGUAGE", "th-TH")
TTS_LANGUAGE = os.environ.get("TTS_LANGUAGE", "th")

SAMPLING_RATE = 48000
CHUNK_SIZE = 960

if not GEMINI_KEY:
    print("[FATAL] GEMINI_API_KEY is required", flush=True)
    sys.exit(1)

client = genai.Client(api_key=GEMINI_KEY)


class GeminiMumbleBot:
    def __init__(self):
        self.mumble = pymumble.Mumble(
            MUMBLE_HOST,
            MUMBLE_USER,
            port=MUMBLE_PORT,
            password=MUMBLE_PASS,
            reconnect=True,
        )

        self.mumble.callbacks.set_callback(
            pymumble.constants.PYMUMBLE_CLBK_SOUNDRECEIVED,
            self.on_audio,
        )
        self.mumble.callbacks.set_callback(
            pymumble.constants.PYMUMBLE_CLBK_CONNECTED,
            self.on_connected,
        )

        self.user_buffers = {}
        self.last_audio_time = {}
        self.is_processing = False

    def _try_enable_receive_sound(self):
        candidates = [
            ("mumble.set_receive_sound", lambda: self.mumble.set_receive_sound(True)),
            ("mumble.sound_output.set_receive_sound", lambda: self.mumble.sound_output.set_receive_sound(True)),
        ]
        for name, fn in candidates:
            try:
                fn()
                print(f"[INFO] Enabled receive sound via {name}", flush=True)
                return
            except Exception:
                pass
        print("[WARN] Could not enable receive sound", flush=True)

    def _play_audiosegment(self, audio_seg: AudioSegment):
        raw = audio_seg.raw_data
        frame_bytes = CHUNK_SIZE * 2
        for i in range(0, len(raw), frame_bytes):
            chunk = raw[i : i + frame_bytes]
            if chunk:
                self.mumble.sound_output.add_sound(chunk)
                time.sleep(0.02)

    def on_connected(self):
        print("[INFO] Connected to Mumble server", flush=True)
        # Run connection tasks in a background thread to avoid blocking
        # the pymumble message processing thread.
        threading.Thread(target=self._on_connected_async, daemon=True).start()

    def _on_connected_async(self):
        """Run after connection established (background thread)."""
        self._move_to_channel()
        self._play_startup_sound()

    def _play_startup_sound(self):
        try:
            tts = gTTS(text="AI Bot is ready", lang="en")
            mp3_io = io.BytesIO()
            tts.write_to_fp(mp3_io)
            mp3_io.seek(0)
            audio = AudioSegment.from_file(mp3_io, format="mp3")
            audio = audio.set_frame_rate(SAMPLING_RATE).set_channels(1).set_sample_width(2)
            self._play_audiosegment(audio)
        except Exception as e:
            print(f"[WARN] Startup sound failed: {e}", flush=True)

    def _move_to_channel(self):
        """Move bot to configured Mumble channel. Safe to call any time."""
        if not MUMBLE_CHANNEL:
            return
        # Wait briefly for user state to be available (may not be set yet
        # when on_connected fires — UserState arrives after ServerSync)
        for _ in range(50):
            try:
                if self.mumble.users.myself is not None:
                    break
            except AttributeError:
                pass
            time.sleep(0.1)
        if self.mumble.users.myself is None:
            print("[WARN] Cannot move to channel: user state not available", flush=True)
            return
        # Wait for channel list to sync from server before find_by_name
        channel = None
        for _ in range(50):
            try:
                channel = self.mumble.channels.find_by_name(MUMBLE_CHANNEL)
                if channel:
                    break
            except Exception:
                pass
            time.sleep(0.1)
        if channel:
            try:
                self.mumble.users.myself.move_in(channel["channel_id"])
                print(f"[INFO] Moved to channel: {MUMBLE_CHANNEL}", flush=True)
            except Exception as e:
                print(f"[WARN] Could not move to channel '{MUMBLE_CHANNEL}': {e}", flush=True)
        else:
            print(f"[WARN] Channel '{MUMBLE_CHANNEL}' not found after 5s — channel list may not be synced", flush=True)

    def on_audio(self, user, sound):
        session = user.get("session")
        name = user.get("name", str(session))

        if name == MUMBLE_USER:
            return

        pcm = getattr(sound, "pcm", None)
        if not pcm:
            return

        if session not in self.user_buffers:
            self.user_buffers[session] = []
            print(f"[AUDIO] Receiving from: {name}", flush=True)

        self.user_buffers[session].append(pcm)
        self.last_audio_time[session] = time.time()

    def process_and_reply(self, session):
        if self.is_processing:
            return

        self.is_processing = True
        try:
            chunks = self.user_buffers.get(session, [])
            if not chunks:
                return

            raw_data = b"".join(chunks)
            self.user_buffers[session] = []

            audio_seg = AudioSegment(
                raw_data, sample_width=2, frame_rate=SAMPLING_RATE, channels=1
            )

            if len(audio_seg) < 500:
                return

            wav_io = io.BytesIO()
            audio_seg.export(wav_io, format="wav")
            wav_io.seek(0)

            recognizer = sr.Recognizer()
            with sr.AudioFile(wav_io) as source:
                audio_captured = recognizer.record(source)

            query = recognizer.recognize_google(audio_captured, language=STT_LANGUAGE)
            print(f"[STT] {query}", flush=True)

            response = client.models.generate_content(
                model="gemini-2.0-flash",
                contents=f"{BOT_PROMPT}: {query}",
            )

            reply_text = (response.text or "").strip()
            if not reply_text:
                reply_text = "I'm not sure what you need."

            print(f"[AI] {reply_text}", flush=True)

            tts = gTTS(text=reply_text, lang=TTS_LANGUAGE)
            mp3_io = io.BytesIO()
            tts.write_to_fp(mp3_io)
            mp3_io.seek(0)

            reply_audio = AudioSegment.from_file(mp3_io, format="mp3")
            reply_audio = reply_audio.set_frame_rate(SAMPLING_RATE).set_channels(1).set_sample_width(2)
            self._play_audiosegment(reply_audio)

        except sr.UnknownValueError:
            print("[STT] Could not understand audio", flush=True)
        except Exception as e:
            print(f"[ERROR] {e}", flush=True)
        finally:
            self.is_processing = False

    def _fresh_mumble(self):
        # Stop old mumble thread if still running (prevent thread leak on retry)
        if self.mumble is not None and self.mumble.is_alive():
            try:
                self.mumble.stop()
            except Exception:
                pass

        self.mumble = pymumble.Mumble(
            MUMBLE_HOST, MUMBLE_USER, port=MUMBLE_PORT,
            password=MUMBLE_PASS, reconnect=True,
        )
        self.mumble.callbacks.set_callback(pymumble.constants.PYMUMBLE_CLBK_SOUNDRECEIVED, self.on_audio)
        self.mumble.callbacks.set_callback(pymumble.constants.PYMUMBLE_CLBK_CONNECTED, self.on_connected)
        self.mumble.set_application_string("IPPTT AI Bot")

    def start(self):
        MAX_RETRIES = 10
        attempt = 0

        while attempt < MAX_RETRIES:
            attempt += 1
            print(f"[INFO] Connecting to {MUMBLE_HOST}:{MUMBLE_PORT} as {MUMBLE_USER} (attempt {attempt}/{MAX_RETRIES})...", flush=True)

            try:
                self._fresh_mumble()
                self.mumble.start()
                self.mumble.is_ready()
                print("[INFO] Connected!", flush=True)

                for _ in range(50):
                    if self.mumble.users.myself is not None:
                        break
                    time.sleep(0.1)

                if self.mumble.users.myself is None:
                    print(f"[WARN] Server did not return user state (attempt {attempt}/{MAX_RETRIES}), retrying in 30s...", flush=True)
                    time.sleep(30)
                    continue

                self.mumble.users.myself.unmute()
                self.mumble.users.myself.undeafen()
                self._try_enable_receive_sound()

                # Channel move is handled by _move_to_channel() in the
                # on_connected callback — runs on every connection including
                # auto-reconnections.

                break

            except pymumble.errors.ConnectionRejectedError as e:
                print(f"[WARN] Connection rejected: {e} (attempt {attempt}/{MAX_RETRIES}), retrying in 30s...", flush=True)
                time.sleep(30)
            except Exception as e:
                print(f"[WARN] Connection failed: {e} (attempt {attempt}/{MAX_RETRIES}), retrying in 30s...", flush=True)
                time.sleep(30)

        if self.mumble.users.myself is None:
            print(f"[FATAL] Failed to connect after {MAX_RETRIES} attempts", flush=True)
            sys.exit(1)

        print("[INFO] Bot is running. Listening for audio...", flush=True)

        while True:
            time.sleep(0.2)
            now = time.time()
            for session in list(self.user_buffers.keys()):
                if self.user_buffers.get(session) and (
                    now - self.last_audio_time.get(session, 0) > 1.2
                ):
                    threading.Thread(
                        target=self.process_and_reply, args=(session,), daemon=True
                    ).start()


if __name__ == "__main__":
    bot = GeminiMumbleBot()
    bot.start()
