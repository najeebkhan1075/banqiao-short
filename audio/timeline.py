# Banqiao Dam picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.735 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.181, 2: 8.061, 3: 11.858, 4: 15.957, 5: 19.344, 6: 21.524, 7: 24.993, 8: 28.352, 9: 31.711, 10: 35.755, 11: 39.416, 12: 43.433, 13: 46.490, 14: 49.520, 15: 54.304, 16: 62.076, 17: 64.339, 18: 66.684}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # Banqiao stood on the Ru River
SETTING_END = SENT[3]                    # Typhoon Nina stalled
HOOP = SENT[2]                           # iron dam
SLIP = 9.148                             # "iron"
BURST = 21.524                           # Telephones failed
BURST_SENT = SENT[6]
BLAST = SENT[9]                          # Shimantan cascade
WALL = 32.3                              # first cascade sheet
GALLONS = SENT[5]                        # reservoirs filled
WAVE = SENT[10]                          # buckets analogy
TEA = 16.576                             # metre of rain
WAKE = SENT[12]                          # official count / memorial
SNAP = 31.248                            # "gave way" breach
DIED2 = SENT[15]                         # rebuilt
LUCKILY = SENT[7]                        # workers protect crest
UNLUCKY = SENT[8]                        # after one in the morning
VAT = SENT[10]                           # buckets
HOOPS = SENT[10]
STRAIN = 36.936                          # "buckets"
BALLOON = SENT[11]                       # flood covered
POP = SENT[14]                           # exact toll disputed
AFTER = SENT[15]                         # rebuilt / consequence
CENTURY = SENT[16]
THEATRE = SENT[16]                       # a dam must not only hold
STILL = SENT[16]
END = DUR

# music dead stop on the breach, silent through cascade, returning
# gently for the buckets analogy. Memorial sections stay sparse.
QUAKE = 31.248                           # "gave way"
DROPOUT_START = QUAKE
RETURN = SENT[10]                        # buckets analogy 35.755
CRASH = SNAP
BOWL_ANALOGY = SENT[12]                  # memorial 43.433
LAKE = SENT[16]                          # callback 62.076

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
