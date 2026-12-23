let promise;
function api() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (promise) return promise;
  promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      script.remove();
      promise = null;
      reject(new Error('api'));
    };
    const timer = setTimeout(fail, 13000);
    script.src = 'https://www.youtube.com/iframe_api';
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(window.YT);
    };
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    document.head.appendChild(script);
  });
  return promise;
}

// The API can announce onReady before it reports a video-level error. Never
// engage the mechanism until the selected media actually has a duration.
export function embed(container, url, events) {
  const link = new URL(url),
    id = link.searchParams.get('v');
  const start = parseInt(link.searchParams.get('t'), 10) || 0;
  let player,
    alive = true,
    ready = false,
    timeout,
    poll;
  function stopChecks() {
    clearTimeout(timeout);
    clearInterval(poll);
  }
  function fail(n) {
    if (alive) {
      stopChecks();
      events.error(n);
    }
  }
  function check(target) {
    if (!alive || ready) return;
    const duration = target.getDuration(),
      state = target.getPlayerState();
    if (!Number.isFinite(duration) || duration <= 0 || ![5, 1, 2].includes(state)) return;
    ready = true;
    stopChecks();
    events.ready(target, start);
    events.change(state);
  }
  api()
    .then((YT) => {
      if (!alive) return;
      const el = document.createElement('div');
      container.replaceChildren(el);
      timeout = setTimeout(() => fail(0), 15000);
      player = new YT.Player(el, {
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        videoId: id,
        playerVars: { controls: 0, disablekb: 1, rel: 0, playsinline: 1, start, origin: location.origin },
        events: {
          onReady(e) {
            if (!alive || ready) return;
            poll = setInterval(() => check(e.target), 120);
            check(e.target);
          },
          onStateChange(e) {
            if (!alive) return;
            if (ready) events.change(e.data);
            else check(e.target);
          },
          onPlaybackRateChange: () => {
            if (alive && ready) events.change(player.getPlayerState());
          },
          onAutoplayBlocked: () => {
            if (alive && ready) events.blocked();
          },
          onError: (e) => fail(e.data),
        },
      });
    })
    .catch(() => fail(0));
  return () => {
    alive = false;
    stopChecks();
    player?.destroy?.();
    container.replaceChildren();
  };
}
