# Breathing analyser

Estimates a dog's resting breaths per minute from a phone microphone, using only the **loudness envelope** (one number per short block). No audio is stored or sent anywhere.

```js
const {analyseBreathing, breathBlockRms} = require('./breath.js');
const env = breathBlockRms(samples, blockSize);          // samples: Float32Array of mic audio
const r = analyseBreathing(env, blockSize / sampleRate); // {ok, bpm, conf, reason, why}
```

It returns `ok:true` with `bpm` only when two independent methods agree. Otherwise `ok:false` with a `reason` (`short`, `quiet`, `steady`, `panting`, `unclear`) and a plain-language `why`. It never guesses.

How it works: resample the envelope, remove the slow baseline, limit single loud bumps (a thump or a bark must not decide the result), then find the rhythm by autocorrelation and cross-check it by counting peaks. A fast, shallow rhythm is reported as panting.

Run the tests with `node test.js`. They use synthetic breathing at different rates and noise levels, plus fans, thumps, speech and panting.

**Limit:** validated on synthetic signals only. It has not been tested on recordings of real dogs, so treat the numbers as unproven.
