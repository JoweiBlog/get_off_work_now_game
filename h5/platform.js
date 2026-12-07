function createAudioBackend() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context;
  const buffers = new Map();

  return {
    unlock() {
      if (!AudioContext) return;
      try {
        context ??= new AudioContext();
        if (context.state !== 'running') context.resume().catch(() => {});
      } catch {}
    },
    createVoice() {
      if (!context) return;
      let active;
      let revision = 0;
      return {
        src: '',
        volume: 1,
        async play() {
          const token = ++revision;
          const src = this.src;
          try {
            if (!buffers.has(src)) {
              const buffer = fetch(src).then(response => {
                if (!response.ok) throw new Error('Unable to load game audio');
                return response.arrayBuffer();
              }).then(data => context.decodeAudioData(data)).catch(error => {
                buffers.delete(src);
                throw error;
              });
              buffers.set(src, buffer);
            }
            const buffer = await buffers.get(src);
            if (token !== revision || context.state !== 'running') return;
            const source = context.createBufferSource();
            const gain = context.createGain();
            source.buffer = buffer;
            gain.gain.value = this.volume;
            source.connect(gain).connect(context.destination);
            source.onended = () => {
              source.disconnect();
              gain.disconnect();
              if (active === source) active = null;
            };
            source.start();
            active = source;
          } catch {}
        },
        stop() {
          revision++;
          active?.stop();
          active = null;
        },
      };
    },
  };
}

export function createBrowserPlatform(canvas, safeAreaProbe) {
  const audio = createAudioBackend();
  const pointers = new Map();
  const listeners = {};

  function emit(type, touch) {
    listeners[type]?.({ touches: [...pointers.values()], changedTouches: [touch] });
  }

  function handlePointer(event) {
    const starting = event.type === 'pointerdown';
    if (starting ? event.button !== 0 : !pointers.has(event.pointerId)) return;
    const rect = canvas.getBoundingClientRect();
    const touch = {
      identifier: event.pointerId,
      clientX: event.clientX - rect.left,
      clientY: event.clientY - rect.top,
    };
    if (starting) {
      audio.unlock();
      canvas.setPointerCapture(event.pointerId);
    }
    if (starting || event.type === 'pointermove') pointers.set(event.pointerId, touch);
    else pointers.delete(event.pointerId);
    emit(event.type, touch);
  }

  function cancelPointers() {
    for (const [id, touch] of pointers) {
      pointers.delete(id);
      emit('pointercancel', touch);
    }
  }

  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    canvas.addEventListener(type, handlePointer);
  }
  canvas.addEventListener('lostpointercapture', event => {
    const touch = pointers.get(event.pointerId);
    if (!touch) return;
    pointers.delete(event.pointerId);
    emit('pointercancel', touch);
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());

  const readStorage = key => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };

  return {
    createCanvas: () => canvas,
    // The TapTap host can overlay the top-right of the WebView.
    centerMenuButton: true,
    windowInfo() {
      const { width, height } = canvas.getBoundingClientRect();
      const style = getComputedStyle(safeAreaProbe);
      return {
        windowWidth: width,
        windowHeight: height,
        pixelRatio: window.devicePixelRatio,
        safeArea: { top: parseFloat(style.paddingTop), bottom: height - parseFloat(style.paddingBottom) },
      };
    },
    onTouchStart: listener => { listeners.pointerdown = listener; },
    onTouchMove: listener => { listeners.pointermove = listener; },
    onTouchEnd: listener => { listeners.pointerup = listener; },
    onTouchCancel: listener => { listeners.pointercancel = listener; },
    onResize(listener) {
      window.addEventListener('resize', () => {
        cancelPointers();
        listener();
      });
    },
    onHide(listener) {
      const hide = () => {
        cancelPointers();
        listener();
      };
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) hide();
      });
      window.addEventListener('pagehide', hide);
    },
    frame: listener => window.requestAnimationFrame(listener),
    getStorage: readStorage,
    setStorage(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    },
    removeStorage(key) {
      try { localStorage.removeItem(key); } catch {}
    },
    vibrate: typeof navigator.vibrate === 'function' ? () => navigator.vibrate(15) : undefined,
    createAudio: audio.createVoice,
  };
}
