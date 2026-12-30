// OBS Studio vezérlés az obs-websocket 5 protokollon (OBS 28+ beépítve: Eszközök → WebSocket-kiszolgáló beállításai).
export async function obsAuth(password: string, salt: string, challenge: string): Promise<string> {
  const sha = async (s: string) => {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
    let bin = '';
    for (const b of h) bin += String.fromCharCode(b);
    return btoa(bin);
  };
  return sha((await sha(password + salt)) + challenge);
}

export class Obs {
  private ws: WebSocket | null = null;
  private n = 0;
  private wait = new Map<string, (d: any) => void>();

  async connect(url: string, password: string, timeoutMs = 5000): Promise<void> {
    this.close();
    const ws = new WebSocket(url);
    this.ws = ws;
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('OBS: nincs válasz')), timeoutMs);
      ws.onerror = () => { clearTimeout(t); reject(new Error('OBS: nem érhető el')); };
      ws.onclose = (e) => { clearTimeout(t); reject(new Error(e.code === 4009 ? 'OBS: hibás jelszó' : 'OBS: a kapcsolat bezárult')); };
      ws.onmessage = async (ev) => {
        const m = JSON.parse(String(ev.data));
        if (m.op === 0) {
          const a = m.d.authentication;
          const d: Record<string, unknown> = { rpcVersion: 1, eventSubscriptions: 0 };
          if (a) d.authentication = await obsAuth(password, a.salt, a.challenge);
          ws.send(JSON.stringify({ op: 1, d }));
        } else if (m.op === 2) {
          clearTimeout(t);
          ws.onclose = () => { this.ws = null; };
          resolve();
        } else if (m.op === 7) {
          this.wait.get(m.d.requestId)?.(m.d);
          this.wait.delete(m.d.requestId);
        }
      };
    });
  }

  request(requestType: string, requestData?: object): Promise<any> {
    const ws = this.ws;
    if (!ws) return Promise.reject(new Error('OBS: nincs kapcsolat'));
    const requestId = `gaag-${++this.n}`;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.wait.delete(requestId); reject(new Error(`OBS: ${requestType} időtúllépés`)); }, 5000);
      this.wait.set(requestId, (d) => {
        clearTimeout(t);
        if (d.requestStatus?.result) resolve(d.responseData ?? {});
        else reject(new Error(`OBS: ${requestType}: ${d.requestStatus?.comment ?? d.requestStatus?.code}`));
      });
      ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, ...(requestData ? { requestData } : {}) } }));
    });
  }

  startRecord() { return this.request('StartRecord'); }
  async stopRecord(): Promise<string> { const r = await this.request('StopRecord'); return r.outputPath ?? ''; }
  get connected() { return this.ws !== null; }
  close() { try { this.ws?.close(); } catch { /* */ } this.ws = null; }
}
