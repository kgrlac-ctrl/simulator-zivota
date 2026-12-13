// Croatian speech and room sounds. Audio starts on the first player gesture.
(() => {
  "use strict";
  const swears = [
    "A jebiga, takav je dan.",
    "Jebote, ni kave više nema.",
    "Koji je sad ovo kurac?",
    "A u kurac, opet račun za struju.",
    "Ma idi kvragu s tim računima.",
    "Jebemti daljinski, uvijek ispod kauča.",
    "Jebeš ručak bez kruha.",
    "Koji mi je vrag danas?",
    "Ma daj, nemoj me jebat.",
    "U tri krasne, gdje su ključevi?",
    "Jebemti ovu škripavu dasku.",
    "Kvragu, opet sam nešto zaboravio.",
    "Jebote život, pa tek je srijeda.",
    "A u pizdu materinu, prolilo se.",
    "Ma koji me vrag tjerao da ustanem?",
    "Pas mater, sav sam se zacoprao.",
    "Jebemti patku, kud baš sad?",
    "Koji kurac ovaj frižider tako zuji?",
    "Dođavola, opet ista pjesma kod susjeda.",
    "Sve je otišlo kvragu čim sam skuhao kavu.",
    "Jebiga, ne stane plaća u pola mjeseca.",
    "Jebo me pas ako znam gdje je otvarač.",
    "A sranja, ostavio sam veš u mašini.",
    "Jebemti propuh, opet lupa prozor.",
    "Jebeš takav odmor kad moraš usisat.",
    "Koji se klinac čuje iz kuhinje?",
    "Jebote, nestala mi je druga papuča.",
    "Ma nosi to sve kvragu!",
    "A kvragu i paprikaš, zagorio je.",
    "Jebemu miša, pa sad sam to pospremio!",
    "Jebiga, trebalo je kupit dvije.",
    "Jebote, opet sam sjeo na mrvice.",
    "Dovraga, jesam li zaključao vrata?",
    "Ma u kurac i ova žarulja!",
    "Jebemti taj ponedjeljak unaprijed.",
    "Jebo te led, pa ovdje je još hladno!"
  ];
  const replies = [
    "Dobro, čuo te i susjed preko puta.",
    "Točno tim riječima sam i ja jutros pozdravio račun za plin.",
    "Kavu prvo. Onda nastavi s priopćenjem.",
    "Kaj je bilo, opet ti je pao kruh na namazanu stranu?",
    "Lakše malo, bosiljak sve čuje.",
    "Zapisat ću ti to na popis za dućan.",
    "A meni kažu da sam ja nervozan.",
    "Ako je zbog suđa, namočio sam ga. To je već pola posla.",
    "Tak' je. Sad kad si to riješio, tko kuha?",
    "Čuvaj bar koju riječ za kad stignu režije."
  ];
  const reactions = [
    "Ej! Ruke k sebi.",
    "Koji ti je vrag? Reci kaj te muči.",
    "Halo! Pa nisam ja izmislio pričuvu.",
    "Dobro, evo ti kauč. Samo reci drugi put.",
    "Ajde, dosta. Lijepo razgovaraj sa mnom.",
    "Jebote, skoro mi je ispala plomba!",
    "Kaj ti je? Nisam ja popio zadnje pivo.",
    "Dobro sam te čuo i prvi put.",
    "Opa! Dogovorili smo se da šišanje plaćam frizeru.",
    "A da probamo s običnim pozdravom?",
    "Ostavi mi obraz na miru.",
    "E, sad ti pereš suđe."
  ];
  // Reuse Croatian lines with local recordings for the angry response.
  const spitReplies = [2,8,27,29];
  const chats = [
    ["Kaj ima za ručak?", "Imamo luk i optimizam. Ti kreni s lukom."],
    ["Jesi vidio moj ključ?", "U bravi je. Izvana. Već drugi put ovaj tjedan."],
    ["Hoćeš kavu?", "Može. I nemoj mi opet onu šalicu na kojoj piše šef."],
    ["Gorane, gdje je otvarač?", "U ladici s alatom. Tehnički gledano, tamo i spada."],
    ["Čuješ li i ti to kapanje?", "Čujem. Ako uhvati ritam, snimit ćemo album."],
    ["Je l' ostalo išta u frižideru?", "Pola limuna, senf i svjetlo. Svjetlo bar radi."],
    ["Tko je na redu za suđe?", "Ja sam jučer bio na redu da te podsjetim da si ti na redu."],
    ["Hoćemo na balkon?", "Idemo. Tamo barem ne vidim što sve moram pospremit."],
    ["Zašto nam sat kasni?", "Da imamo još pet minuta mira prije posla."],
    ["Kakvo je vrijeme vani?", "Susjed suši veš, znači da će kiša za deset minuta."],
    ["Je l' ovaj kauč oduvijek škripi?", "Samo kad sjedneš. Dok stojiš, vrhunski komad namještaja."],
    ["Kad ćemo u dućan?", "Čim potrošimo sve iz smočnice. Znači, kad naučimo jesti lovor."],
    ["Jesi ti zalio biljku?", "Jesam. Sad se obojica pravimo da joj je bolje."],
    ["Je l' opet nestalo interneta?", "Pusti ga. I on ima pravo na pauzu za gablec."]
  ];

  // Draw without replacement and avoid repeating across a shuffle boundary.
  function deck(size) {
    let order = [];
    let last = -1;
    return () => {
      if (!order.length) {
        order = Array.from({length: size}, (_, i) => i);
        for (let i = size - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
        if (order[size - 1] === last && size > 1) {
          [order[0], order[size - 1]] = [order[size - 1], order[0]];
        }
      }
      last = order.pop();
      return last;
    };
  }

  window.createGameAudio = function createGameAudio(onCaption) {
    const pickSwear = deck(swears.length);
    const pickReply = deck(replies.length);
    const pickReaction = deck(reactions.length);
    const pickSpitReply = deck(spitReplies.length);
    const pickChat = deck(chats.length);
    const synth = window.speechSynthesis;
    let voice;
    let ctx, master, noise;
    let muted = false, paused = false, unlocked = false;
    let generation = 0, speechTimer = 0, clip = null, utterance = null;
    let liquid = null;
    let activeEffects = new Set();
    const selectVoice = () => {
      voice = synth?.getVoices().find(v => v.localService && /^hr(?:[-_]|$)/i.test(v.lang));
    };
    selectVoice();
    synth?.addEventListener("voiceschanged", selectVoice);

    function stopVoice() {
      generation++;
      clearTimeout(speechTimer);
      if (utterance) {
        utterance.onend = utterance.onerror = utterance.onstart = null;
        utterance = null;
        synth.cancel();
      }
      if (clip) {
        clip.onended = clip.onerror = null;
        clip.pause();
        clip = null;
      }
    }

    // One sequence owns the voice channel; newer interactions can interrupt it.
    function sequence(lines) {
      stopVoice();
      if (paused) return;
      const current = generation;
      function next(index) {
        if (current !== generation || paused || index >= lines.length) return;
        const [speaker, words, id] = lines[index];
        onCaption(speaker, words);
        let finished = false;
        const advance = () => {
          if (finished || current !== generation) return;
          finished = true;
          clearTimeout(speechTimer);
          clip = utterance = null;
          speechTimer = setTimeout(() => next(index + 1), 360);
        };
        const readingTime = Math.max(1750, words.length * 52);
        if (muted || !unlocked) {
          speechTimer = setTimeout(advance, readingTime);
          return;
        }
        function recorded() {
          if (current !== generation || finished) return;
          clearTimeout(speechTimer);
          if (utterance) {
            utterance.onend = utterance.onerror = utterance.onstart = null;
            utterance = null;
            synth.cancel();
          }
          const sound = new Audio("assets/audio/" + id + ".mp3");
          clip = sound;
          sound.volume = 0.83;
          sound.onended = advance;
          sound.onerror = () => { speechTimer = setTimeout(advance, readingTime); };
          sound.play().catch(() => {
            if (current === generation && !finished) {
              clearTimeout(speechTimer);
              speechTimer = setTimeout(advance, readingTime);
            }
          });
        }
        if (!voice || !window.SpeechSynthesisUtterance) {
          recorded();
          return;
        }
        const u = new SpeechSynthesisUtterance(words);
        utterance = u;
        u.voice = voice;
        u.lang = "hr-HR";
        u.rate = speaker === "Ti" ? 1.05 : 0.98;
        u.pitch = speaker === "Ti" ? 1.06 : 0.92;
        u.volume = 0.85;
        u.onstart = () => {
          clearTimeout(speechTimer);
          speechTimer = setTimeout(recorded, Math.max(9000, words.length * 170));
        };
        u.onend = advance;
        u.onerror = recorded;
        speechTimer = setTimeout(recorded, 1800);
        try { synth.speak(u); } catch { recorded(); }
      }
      next(0);
    }

    function unlock() {
      unlocked = true;
      selectVoice();
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!ctx) {
        ctx = new Context({latencyHint: "interactive"});
        master = ctx.createGain();
        master.gain.value = muted || paused ? 0 : 0.76;
        master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        // Distant city air, low-passed to sit below close-up sounds.
        const room = ctx.createBufferSource();
        const wall = ctx.createBiquadFilter();
        const level = ctx.createGain();
        wall.type = "lowpass";
        wall.frequency.value = 380;
        level.gain.value = 0.026;
        room.buffer = noise;
        room.loop = true;
        room.connect(wall).connect(level).connect(master);
        room.start();
      }
      if (ctx.state !== "running" && !paused) ctx.resume().catch(() => {});
    }

    function mix() {
      if (ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(muted || paused ? 0 : 0.76, ctx.currentTime, 0.015);
      }
    }

    function connectMedia(element, position, amplification=1) {
      if(!ctx)return null;
      const source=ctx.createMediaElementSource(element);
      if(!position){source.connect(master);return null;}
      const panner=ctx.createPanner();
      panner.panningModel='equalpower';
      panner.distanceModel='inverse';
      panner.refDistance=.8;
      panner.maxDistance=20;
      panner.rolloffFactor=1.35;
      panner.setPosition(position.x,position.y,position.z);
      source.connect(panner);
      if(amplification!==1){
        const volume=ctx.createGain();
        volume.gain.value=amplification;
        panner.connect(volume).connect(master);
      }else panner.connect(master);
      return panner;
    }

    function placeListener(camera) {
      if(!ctx)return;
      const p=camera.getPosition(),f=camera.forward,u=camera.up;
      ctx.listener.setPosition(p.x,p.y,p.z);
      ctx.listener.setOrientation(f.x,f.y,f.z,u.x,u.y,u.z);
    }

    function urine(active) {
      if(!active){
        if(!liquid)return;
        const {src,level,air,contact,wet}=liquid,t=ctx.currentTime;
        level.gain.setTargetAtTime(0,t,.024);
        wet.gain.setTargetAtTime(0,t,.024);
        src.onended=()=>{src.disconnect();air.disconnect();contact.disconnect();level.disconnect();wet.disconnect()};
        src.stop(t+.12);liquid=null;
      }else if(ctx&&!paused&&!liquid){
        const src=ctx.createBufferSource(),air=ctx.createBiquadFilter(),contact=ctx.createBiquadFilter();
        const level=ctx.createGain(),wet=ctx.createGain(),t=ctx.currentTime;
        src.buffer=noise;src.loop=true;src.playbackRate.value=.83;
        air.type='bandpass';air.frequency.value=2050;air.Q.value=.82;
        contact.type='bandpass';contact.frequency.value=935;contact.Q.value=1.09;
        level.gain.value=0;wet.gain.value=0;
        level.gain.setTargetAtTime(.0875,t,.038);
        src.connect(air).connect(level).connect(master);
        src.connect(contact).connect(wet).connect(master);
        src.start();liquid={src,air,contact,level,wet,touching:false};
      }
    }

    function urineContact(touching) {
      if(!liquid||touching===liquid.touching)return;
      liquid.touching=touching;
      liquid.wet.gain.setTargetAtTime(touching?.1275:0,ctx.currentTime,.045);
    }

    function envelope(source, filter, start, duration, level) {
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(level, start + Math.min(0.016, duration / 5));
      amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      if (filter) source.connect(filter).connect(amp);
      else source.connect(amp);
      amp.connect(master);
      activeEffects.add(source);
      source.onended = () => {
        activeEffects.delete(source);
        source.disconnect();
        filter?.disconnect();
        amp.disconnect();
      };
      source.start(start);
      source.stop(start + duration + 0.01);
    }
    function rustle(delay, duration, level, freq, q = 0.8) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = freq;
      filter.Q.value = q;
      envelope(src, filter, ctx.currentTime + delay, duration, level);
    }
    function tone(delay, duration, level, from, to, type = "sine") {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + duration);
      envelope(osc, null, t, duration, level);
    }
    function effect(name) {
      if (!ctx || muted || paused) return;
      const drift = 0.91 + Math.random() * 0.18;
      switch (name) {
        case "sniff":
          rustle(0,.29,.26,1050*drift,1.3);
          rustle(.034,.17,.17,2060*drift,.79);
          rustle(.14,.20,.09,439*drift,1.05);
          break;
        case "step": case "run": {
          const heft = name === "run" ? 1.15 : 0.76;
          rustle(0, 0.105, 0.32 * heft, 460 * drift);
          tone(0.012, 0.11, 0.092 * heft, 118 * drift, 62);
          rustle(0.074, 0.13, 0.08 * heft, 1450 * drift);
          break;
        }
        case "swing":
          rustle(.034, .108, .14, 890 * drift, .62);
          rustle(.068, .081, .085, 1690 * drift, .88);
          break;
        case "punch":
          rustle(0, .105, .52, 840 * drift, .79);
          tone(0, .135, .37, 155 * drift, 48);
          rustle(.027, .12, .19, 375, .88);
          break;
        case "spit":
          // Short low throat rasp followed by the mouth's wet transient.
          rustle(0, .13, .27, 530 * drift, 1.8);
          rustle(.028, .117, .26, 1050 * drift, 1.3);
          tone(.015, .099, .079, 124 * drift, 78, 'triangle');
          rustle(.141, .041, .54, 2500 * drift, .71);
          rustle(.160, .069, .24, 1320 * drift, 1.1);
          tone(.155, .041, .052, 718, 281);
          break;
        case "spitImpact":
          rustle(0, .051, .19, 2300 * drift, 1.3);
          tone(.012, .038, .049, 806, 259);
          break;
        case "burgerThrow":
          rustle(.02,.15,.13,1030*drift,.70);
          break;
        case "burgerHit":
          rustle(0,.086,.36,580*drift,.92);
          tone(.005,.15,.24,127*drift,52);
          break;
        case "gulp": case "beer":
          tone(0.02, 0.11, 0.105, 1120, 1085);
          for (const delay of [0.46, 0.75, 1.04]) {
            tone(delay, 0.095, 0.19, 470 * drift, 165);
            rustle(delay, 0.13, 0.12, 750);
          }
          break;
        case "ignite": case "smoke":
          rustle(0, 0.05, 0.57, 3100);
          tone(0.025, 0.047, 0.1, 960, 680, "triangle");
          rustle(0.085, 0.39, 0.21, 2400);
          rustle(0.65, 0.98, 0.095, 1150, 0.55);
          break;
        case "door":
          rustle(0, 0.05, 0.35, 1550);
          tone(0.03, 0.12, 0.105, 183, 91);
          tone(0.12, 0.32, 0.037, 410 * drift, 575 * drift, "triangle");
          rustle(0.32, 0.10, 0.13, 420);
          break;
        case "glass":
          tone(0, 0.30, 0.11, 1720, 1712);
          tone(0, 0.15, 0.034, 2630, 2622);
          break;
        case "water":
          rustle(0.015, 0.85, 0.32, 2450, 0.38);
          tone(0.53, 0.09, 0.08, 700, 1600);
          break;
        case "tv":
          tone(0.03, 0.12, 0.105, 349, 349);
          tone(0.16, 0.22, 0.075, 523, 523);
          break;
        case "switch": case "click":
          rustle(0, 0.035, 0.49, 1800);
          tone(0, 0.027, 0.1, 500, 300);
          break;
      }
    }
    function reactToSplash() {
      const i=spitReplies[pickSpitReply()];
      sequence([["Goran",swears[i],"psovka-"+i]]);
    }

    return {
      unlock, effect, urine, urineContact, connectMedia, placeListener,
      mute(value) {
        muted = Boolean(value);
        if (muted) stopVoice();
        mix();
      },
      pause(value) {
        paused = Boolean(value);
        if (paused) {
          urine(false);
          stopVoice();
          for (const src of activeEffects) {
            try { src.stop(); } catch { /* Already ended. */ }
          }
          mix();
          ctx?.suspend().catch(() => {});
        } else {
          mix();
          if (unlocked) ctx?.resume().catch(() => {});
        }
      },
      talk() {
        const i = pickChat();
        sequence([["Ti", chats[i][0], "pitanje-" + i], ["Goran", chats[i][1], "odgovor-" + i]]);
      },
      swear(inEarshot = false) {
        const i = pickSwear();
        const lines = [["Ti", swears[i], "psovka-" + i]];
        if (inEarshot) {
          const j = pickReply();
          lines.push(["Goran", replies[j], "uzvrat-" + j]);
        }
        sequence(lines);
      },
      react() {
        const i = pickReaction();
        sequence([["Goran", reactions[i], "reakcija-" + i]]);
      },
      reactToSpit:reactToSplash, reactToSplash
    };
  };
})();
