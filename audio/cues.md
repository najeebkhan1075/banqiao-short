# Banqiao Dam - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg limiter) to avoid OOM on a busy VM.
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135), gain only. Music +3 standard section targets ducked -3 dB under speech; SFX events -6 dB. Sombre memorial score, dead stop on breach (31.248 s), silent through cascade.

## Master
- mix.wav: **-14.0 LUFS** integrated, true peak **-1.35 dBTP** (ffmpeg loudnorm/ebur128 verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 67.987 s.
- Premaster -20.0 LUFS / TP -1.31; master gain +6.6 dB into ffmpeg alimiter (limit 0.85).

## Music map
| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook/setting: sombre pads Gm-Eb-Bb, sparse vibes, storm gathering |
| 11.90 | 357 | storm: darker pads, low timpani pulses as rain and reservoirs rise |
| 31.25 | 937 | DEAD STOP on 'gave way' - music silent through breach and cascade, memorial |
| 35.80 | 1074 | buckets/floodplain: gentle music-box and warm pad return |
| 43.40 | 1302 | memorial: sparse vibes, soft pads, candles |
| 54.30 | 1629 | rebuilt: warmer pads, hopeful vibes, gates and spillways |
| 62.10 | 1863 | callback: quiet final chord, remember Banqiao |

## SFX events
| # | time s | frame | cue | what | naive LU | applied LU |
|---|---|---|---|---|---|---|
| 1 | 0.000 | 0 | amb_storm (bed) | rain and wind bed (hook-setting-storm) | -28 | -28.0 |
| 2 | 2.020 | 61 | cascade_hint | distant dam water sheets in hook | -11 | -17.0 |
| 3 | 4.181 | 125 | village_air | quiet village murmur by the river | -13 | -19.0 |
| 4 | 9.148 | 274 | gate_clank | iron dam sluice gate clank | -9 | -15.0 |
| 5 | 12.590 | 378 | thunder_far | far thunder as Nina stalls | -10 | -16.0 |
| 6 | 16.576 | 497 | rain_gauge | rain hammering the gauge, water rising | -8 | -14.0 |
| 7 | 19.344 | 580 | reservoir_full | reservoir lapping at the crest | -10 | -16.0 |
| 8 | 21.524 | 646 | phone_dead | telephone line snaps, dead clink | -11 | -17.0 |
| 9 | 24.993 | 750 | sandbags | sandbags thudding onto the crest | -10 | -16.0 |
| 10 | 26.320 | 790 | overtop | water spilling over the earthen crest | -8 | -14.0 |
| 11 | 31.248 | 937 | amb_breach (bed) | low flood rumble bed (breach-cascade, restrained) | -19 | -19.0 |
| 12 | 31.248 | 937 | breach | dam gives way: deep rumble and flood rush (restrained, no voices) | -5 | -11.0 |
| 13 | 32.300 | 969 | cascade_1 | smaller dam 1 fails in sequence | -9 | -15.0 |
| 14 | 33.050 | 991 | cascade_2 | smaller dam 2 fails in sequence | -9 | -15.0 |
| 15 | 33.800 | 1014 | cascade_3 | smaller dam 3 fails in sequence | -9 | -15.0 |
| 16 | 34.550 | 1036 | cascade_4 | smaller dam 4 fails in sequence | -9 | -15.0 |
| 17 | 35.755 | 1073 | amb_calm (bed) | calm air returns (buckets-floodplain-memorial-rebuilt) | -30 | -30.0 |
| 18 | 36.450 | 1094 | bucket_pour_1 | bucket 1 tips into the next | -11 | -17.0 |
| 19 | 37.070 | 1112 | bucket_pour_2 | bucket 2 tips into the next | -11 | -17.0 |
| 20 | 37.690 | 1131 | bucket_pour_3 | bucket 3 tips into the next | -11 | -17.0 |
| 21 | 38.310 | 1149 | bucket_pour_4 | bucket 4 tips into the next | -11 | -17.0 |
| 22 | 39.416 | 1182 | floodplain | slow floodwater across the plain, rescue boat | -10 | -16.0 |
| 23 | 43.433 | 1303 | memorial_bell | single soft memorial bell | -13 | -19.0 |
| 24 | 49.520 | 1486 | memorial_quiet | quiet mourners, candle stillness | -16 | -22.0 |
| 25 | 59.770 | 1793 | spillway_open | rebuilt gates raise, controlled spillway flow | -9 | -15.0 |
| 26 | 62.076 | 1862 | calm_steps | quiet steps before the calm dam | -16 | -22.0 |
| 27 | 66.680 | 2000 | final_bell | soft bell on Remember Banqiao | -12 | -18.0 |
