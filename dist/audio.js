// Only one spoken instruction can be playing. Use the same audio element
// throughout so later prompts also work with mobile autoplay restrictions.
window.odysseyAudio = (() => {
  let muted = false, voiceId = 0, playing = "", queue = [], last = [], ctx, master, motor, music, noise, nextChord = 0;
  const speaker = new Audio('voice/welcome.mp3');
  speaker.preload = 'auto';
  const synth = window.speechSynthesis;
  function stop() {
    voiceId++;playing="";queue=[];
    speaker.onended = speaker.onerror = null;
    speaker.pause();
    synth?.cancel();
  }
  function say(...keys) {
    stop();
    last = keys;queue = [...keys];
    if (muted) return;
    const id = voiceId;

    function next() {
      if (id !== voiceId || muted) return;
      playing = queue.shift() || "";
      if (!playing) return;
      const key = playing;
      const words = scripts[key];
      document.getElementById('live').textContent = words;
      let failed = false;
      function fallback() {
        if (failed || id !== voiceId || !synth) return;
        failed = true;
        const line = new SpeechSynthesisUtterance(words);
        const preferred = synth.getVoices().find(v => /^en/.test(v.lang) && /Samantha|Karen|Sonia|Ava|Aria|Moira|Tara|Female|Jenny/i.test(v.name));
        if (preferred) line.voice = preferred;
        line.lang = preferred?.lang || 'en-US';
        line.rate = .86; line.onend = next;
        synth.speak(line);
      }
      speaker.src = 'voice/' + key + '.mp3';
      speaker.onended = next;
      speaker.onerror = fallback;
      speaker.play().catch(fallback);
    }
    next();
  }
  function start() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(()=>{}); return; }
    ctx = new Audio();
    master = ctx.createGain(); master.gain.value = muted ? 0 : .7;
    master.connect(ctx.destination);
    const buffer = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i=0; i<samples.length; i++) samples[i]=Math.random()*2-1;
    noise=ctx.createBufferSource(); noise.buffer=buffer; noise.loop=true;
    motor=ctx.createGain(); motor.gain.value=0;
    const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=410;
    noise.connect(filter);filter.connect(motor);motor.connect(master);noise.start();
    music = window.setInterval(score, 5200);
    score();
  }
  function note(hz, volume=.1, delay=0, duration=.52, rise=.012, type='sine') {
    if (!ctx || muted) return;
    const t=ctx.currentTime+delay, osc=ctx.createOscillator(), amp=ctx.createGain();
    osc.type=type; osc.frequency.value=hz;
    amp.gain.setValueAtTime(.00001,t);
    amp.gain.exponentialRampToValueAtTime(volume,t+rise);
    amp.gain.exponentialRampToValueAtTime(.00001,t+duration);
    osc.connect(amp);amp.connect(master);
    osc.start(t);osc.stop(t+duration+.02);
  }
  function score() {
    if (document.hidden || document.getElementById('game').dataset.view==='title') return;
    const chord = [[146.83,220,277.18,329.63],[123.47,185,277.18,369.99],[98,146.83,220,293.66],[110,164.81,246.94,329.63]][nextChord++%4];
    for (const hz of chord) {
      note(hz,.026,0,9,1.7);
      note(hz*1.003,.012,.02,8,1.9,'triangle');
    }
    note(chord[2]*2,.026,2.2,3);
    note(chord[3]*2,.022,3.5,3);
  }
  function engine(amount) {
    if(motor)motor.gain.setTargetAtTime(.26*amount,ctx.currentTime,.09);
  }
  function chime(index=0) {
    const hz=[523,659,784,1046,1318][index];
    note(hz,.14); note(hz*2,.025,0,.27);
  }
  function win() {
    [523,659,784,1046,1318,1568].forEach((f,i)=>note(f,.11,i*.105,1.25));
  }
  function toggle() {
    muted=!muted;
    if(master)master.gain.setTargetAtTime(muted?0:.7,ctx.currentTime,.025);
    if(muted)stop();else{start();chime();if(last.length)say(...last)}
    return muted;
  }
  return {say,stop,start,engine,chime,note,win,toggle,
    afterFact(...keys){
      if (playing.startsWith('planet')) {queue=keys;last=keys}
      else say(...keys);
    },
    quietFlight(){
      if (['fly','all','launch'].includes(last[0])) {stop();last=[]}
    },
    clear(){stop();last=[];engine(0)},
    pause(){speaker.pause();synth?.pause();ctx?.suspend()},
    resume(){if(!muted && speaker.onended && !speaker.ended)speaker.play().catch(()=>{});synth?.resume();ctx?.resume()}
  };
})();
