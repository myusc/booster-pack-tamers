// WebSocket connection to the game server, with automatic reconnect.
export function connect({ onMessage, onOpen, onStatus }) {
  let ws = null;
  let closed = false;
  let retry = 500;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

  function open() {
    onStatus('connecting');
    ws = new WebSocket(url);
    ws.onopen = () => { retry = 500; onStatus('online'); onOpen(); };
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      onMessage(msg);
    };
    ws.onclose = () => {
      if (closed) return;
      onStatus('offline');
      setTimeout(open, retry);
      retry = Math.min(retry * 2, 5000);
    };
  }
  open();

  return {
    send(msg) {
      if (ws?.readyState === WebSocket.OPEN) { ws.send(JSON.stringify(msg)); return true; }
      return false;
    },
    close() { closed = true; ws?.close(); },
    get ready() { return ws?.readyState === WebSocket.OPEN; },
  };
}
